---
title: FFmpeg and program input
sidebar:
  order: 9
---

Besides push and pull over protocols, there are three more ways to create a stream: let FFmpeg read a source and push it to ZLMediaKit, feed audio and video frames through the C API, or create the stream directly in C++ code.

This page goes as far as the data becoming frames. For the steps after that, see [A frame, from input to playback](/reference/architecture/frame_path). The content matches the master branch of 2026-12-29 (commit `8f3293b`), and config options are described with their default values.

```mermaid
flowchart TB
    A["addFFmpegSource API"] --> F["FFmpegSource<br/>starts and checks<br/>FFmpeg"]
    F --> X["FFmpeg process"]
    X -->|"RTMP or RTSP push"| S["RtmpSession<br/>RtspSession"]
    C["C API<br/>mk_media_*"] --> D["DevChannel"]
    P["C++ code"] --> D
    P -->|"can also use directly"| M["MultiMediaSourceMuxer"]
    S --> M
    D --> M
```

|                           | FFmpeg                                                                                                                       | C API, `DevChannel`                              |
| :-----------------------: | :--------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
|   Triggers `on_publish`   | Yes, because FFmpeg comes in over a push protocol                                                                            | No                                               |
|     Direct forwarding     | Same as the push protocol used                                                                                               | None, what you feed in is already frames         |
| What counts as disconnect | For a push to this server, whether the stream is online. For a push to another server, whether the FFmpeg process has exited | No disconnect detection, the program releases it |
|    After a disconnect     | FFmpeg is restarted automatically                                                                                            | The program decides                              |

For reading MP4 files to produce a live stream or video on demand (VOD), see [Recording, HLS and video on demand](/reference/architecture/record).

## Input with FFmpeg

When ZLMediaKit does not support the protocol of the source, or when you need to re-encode, you can use the `addFFmpegSource` API. It starts a separate FFmpeg process that reads from `src_url` and pushes to `dst_url`. `dst_url` is usually ZLMediaKit itself, but can also be another server.

This uses the FFmpeg program installed on the system. Its path is set by `ffmpeg.bin` (`/usr/bin/ffmpeg` in the bundled config file). It is unrelated to the build option `ENABLE_FFMPEG`.

### Startup

The command is generated from the template `ffmpeg.cmd`. The three `%s` in it are, in order, the FFmpeg path, `src_url` and `dst_url`. The default template encodes video to H264 and audio to AAC, then pushes in FLV format, which uses a lot of CPU. If you only need forwarding, you can write another template without re-encoding in the config file, and give its name with the API parameter `ffmpeg_cmd_key`.

FFmpeg's output is written to `ffmpeg.log` (./ffmpeg/ffmpeg.log), with the process ID appended to the file name (the start time on Windows), one file per process. When startup fails, check this file first.

### What counts as success

| `dst_url` points to | How it is judged                                                                                                                                     |
| :-----------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
|     This server     | It succeeds if the matching media source registers within `timeout_ms`                                                                               |
|   Another server    | It succeeds if the FFmpeg process is still running after waiting `timeout_ms`. Whether the other side really receives the stream cannot be confirmed |

If the host of `dst_url` is `127.0.0.1`, `localhost` or the IP of a local network interface, it is treated as this server. Use `rtmp` when you push to this server. To use `rtsp`, you need to write another template with `-f rtsp` and select it with `ffmpeg_cmd_key`, because the default template always outputs FLV. An `srt` URL passes the check, but currently the matching media source cannot be found, so it always returns failure.

When pushing to this server, if a stream with the same name is already online, success is also returned, but FFmpeg's push is actually rejected. So make sure there is no duplicate name before adding.

If the first attempt does not succeed, the API returns an error, closes FFmpeg, and does not retry. Adding the same `dst_url` again returns success directly and does not start another process.

### Relation to a normal push

To ZLMediaKit, what FFmpeg pushes is just a normal RTMP or RTSP push. Authentication, demuxing and direct forwarding are the same as on the corresponding pages.

The difference is that after the stream registers, `FFmpegSource` attaches itself to the events of `MultiMediaSourceMuxer`, which brings two changes:

- The origin type you get from a query is `ffmpeg_pull`, and the origin URL is `src_url`.
- If the stream is closed through the API, or closed automatically because nobody is watching, `FFmpegSource` is deleted with it. The FFmpeg process also stops and is not restarted.

When pushing to another server, there is no such link. You can only stop it with `delFFmpegSource`.

### Disconnect and restart

After success, a check runs every second:

- **Push to this server**: if the stream is not online and more than 20 seconds have passed since the last restart, FFmpeg is started again. A source code comment explains that this time used to be 10 seconds. It was later found to be too short and changed to 20 seconds.
- **Push to another server**: if the FFmpeg process exits, it is restarted immediately. If it still fails after the restart, it is retried about every 10 seconds.

There is no limit on the number of restarts. The only way to stop is to delete it.

When FFmpeg exits abnormally, the local media source is first kept for `protocol.continue_push_ms` (15 seconds), following the rules of the push protocol. The stream still counts as online during this time, so the restart happens only afterwards.

`ffmpeg.restart_sec` (0, off) makes FFmpeg restart at a fixed interval, to avoid audio and video going out of sync after a long run. When pushing to this server, each scheduled restart causes an interruption of about 20 seconds, and this value must be greater than 20, otherwise currently FFmpeg is not started again after it is closed. Pushing to another server does not have this restriction.

## Input with the C API

If your program already has audio and video data, for example from capture or encoding, you can link the `mk_api` library and hand frames directly to ZLMediaKit. For a full example, see [Create a live stream](/guide/sdk/how_to_create_a_live_steam). For build and release rules, see [C API](/guide/sdk/c_api).

1. **Create**: `mk_media_create` or `mk_media_create2` sets the vhost, app and stream name. The latter accepts all options in `[protocol]`. The former can only set whether to generate HLS and MP4, and the rest use the values in the config file.
2. **Add tracks**: `mk_media_init_video`, `mk_media_init_audio` or `mk_media_init_track`.
3. **Declare that all tracks are added**: `mk_media_init_complete`. With only one audio or video track, not calling it means waiting `general.wait_add_track_ms` (3 seconds) longer.
4. **Feed data**: the `mk_media_input_*` functions.
5. **Release**: `mk_media_release`. The media source is destroyed with it.

Inside each `mk_media` is a `MediaHelper`. It holds a `DevChannel` and receives events such as close, seek and registration.

### What you can feed in

|                   Function                   | Data                                                                                |
| :------------------------------------------: | :---------------------------------------------------------------------------------- |
| `mk_media_input_h264`, `mk_media_input_h265` | One encoded video frame, with a `00 00 01` or `00 00 00 01` start code              |
|             `mk_media_input_aac`             | One AAC frame. The ADTS header can be passed separately                             |
|            `mk_media_input_audio`            | One Opus or G711 frame                                                              |
|            `mk_media_input_frame`            | A frame created with `mk_frame`. Use this function for other codecs                 |
|             `mk_media_input_yuv`             | Unencoded YUV420P, encoded internally to H264. Requires `ENABLE_X264` at build time |
|             `mk_media_input_pcm`             | Unencoded PCM, encoded internally to AAC. Requires `ENABLE_FAAC` at build time      |

`ENABLE_X264` and `ENABLE_FAAC` are both off by default. In that case the last two functions only print a warning and do nothing.

You must call `mk_media_init_audio` before `mk_media_input_audio` or `mk_media_input_pcm`, and `mk_media_init_video` before `mk_media_input_yuv`. You cannot use only `mk_media_init_track`, otherwise the program crashes.

Timestamps are in milliseconds. When `dts` is 0 in functions such as `mk_media_input_h264`, it is generated internally from the elapsed time.

### Threads

The functions that feed data can be called from any thread. `DevChannel` makes a copy of the data and hands it to the stream's owner thread, so you can free your own memory after the function returns. The exception is a frame created with `mk_frame_create` with a release callback: it is not copied, and you can only free it after the callback is called. A successful return only means the data was handed over, not that it was processed successfully.

The functions that add tracks return only after the owner thread has finished them. YUV and PCM encoding runs in the caller's thread. Do not feed the same stream from multiple threads at the same time.

### Closing

ZLMediaKit does not judge whether the program is still sending data. After you stop feeding, the media source still exists, and players just receive no new data. The program must call `mk_media_release` to release it.

When the stream is closed through the API, or closed automatically because nobody is watching, the callback set with `mk_media_set_on_close` is called. When the program receives it, it should stop feeding data and release the `mk_media`. If no callback is set, the media source is still destroyed, but the program is not notified, and data fed afterwards has no effect.

## Input from C++ code

When you modify or extend ZLMediaKit, you can use these two classes directly:

|                          |                             `DevChannel`                             |                                    `MultiMediaSourceMuxer`                                    |
| :----------------------- | :------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------: |
| Thread that feeds frames |                                 Any                                  |                                Only the stream's owner thread                                 |
| Data                     | Accepts raw pointers, fills in timestamps, also supports YUV and PCM |                                     Only accepts `Frame`                                      |
| Suited for               |                    Data fed in from other threads                    | Code that receives data is already on an event thread, such as the receivers of each protocol |

`DevChannel` is a subclass of `MultiMediaSourceMuxer`. It overrides the functions that add tracks and feed frames, and forwards them to the thread that owns the stream. Both are used the same way:

1. Create the object, passing the vhost, app, stream name and `ProtocolOption`.
2. Call `setMediaListener` to set a `MediaSourceEvent` object, which receives notifications such as close and provides the origin type and origin URL. Without this step, the API can still close the stream, but the code that created it is not notified.
3. Add tracks with `addTrack`, then call `addTrackCompleted`.
4. Keep calling `inputFrame`.
5. Release the object. The media source is destroyed with it.

This way does not trigger `on_publish`. If a stream with the same name already exists, registering the media source throws an exception: with `MultiMediaSourceMuxer` it is thrown from `inputFrame`. With `DevChannel` and the C API it is only written to the log, and the caller is not notified.

Examples in the source code: `server/VideoStack.cpp` uses `DevChannel` to output the combined picture. `PlayerProxy`, `RtpProcess`, `SrtTransportImp` and `MP4Reader` use `MultiMediaSourceMuxer` directly.

## Related classes

|            Class            | Location                  | Role                                                               |
| :-------------------------: | :------------------------ | :----------------------------------------------------------------- |
|       `FFmpegSource`        | `server/`                 | Starts FFmpeg, judges success, checks and restarts periodically    |
|          `Process`          | `server/`                 | Creates the child process, checks whether it has exited, closes it |
|        `MediaHelper`        | `api/source/mk_media.cpp` | The object behind `mk_media` in the C API                          |
|        `DevChannel`         | `src/Common/Device.h`     | A `MultiMediaSourceMuxer` that can be used across threads          |
|   `MultiMediaSourceMuxer`   | `src/Common`              | Receives frames and converts them to other protocols               |
| `H264Encoder`, `AACEncoder` | `src/Codec`               | Encode YUV and PCM                                                 |
