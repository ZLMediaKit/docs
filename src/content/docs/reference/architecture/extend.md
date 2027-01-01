---
title: Adding protocols and codecs
sidebar:
  order: 13
---

This page is for people who want to add features to ZLMediaKit. For each kind of change, it lists which classes to write and which files to modify, with an existing implementation as an example. Before you start, we suggest reading [Overall architecture](/reference/architecture/overview) and [A frame, from input to playback](/reference/architecture/frame_path).

The content matches the master branch of 2026-12-29 (commit `8f3293b`), and config options are described with their default values.

Source files under `src/` are collected automatically by CMake, only one level of subdirectories. `ext-codec/` is also collected automatically. After adding a file, run `cmake` again. A standalone module such as `srt/` needs its own `CMakeLists.txt`, plus a build switch and `add_subdirectory` in the root `CMakeLists.txt`.

## A new push protocol

There is only one core job: turn the received data back into `Track` and `Frame` objects and hand them to `MultiMediaSourceMuxer`. It takes care of protocol conversion, recording, playback and the case where nobody is watching.

Take SRT as an example. The SRT protocol itself is complex, but the code that connects it to the media core is all in one file, `srt/SrtTransportImp.cpp`, which makes a good reference.

```mermaid
flowchart TB
    A["SrtSession<br/>receives UDP"] --> B["SrtTransportImp<br/>parses app and<br/>stream name"]
    B -->|"kBroadcastMediaPublish"| C["Authentication"]
    C -->|"passed"| D["Create MultiMediaSourceMuxer<br/>set the listener"]
    B -->|"received data"| E["DecoderImp<br/>rebuilds frames"]
    E -->|"addTrack, inputFrame"| D
```

1. **Receive data**. Write a class that inherits `Session` and implement `onRecv`, `onError` and `onManager`. Each connection has one object, and all callbacks run on the same thread.
2. **Get the stream name**. Fill in `schema`, `vhost`, `app`, `stream` and `params` in `MediaInfo`, see `parseStreamid`.
3. **Authenticate**. Broadcast `kBroadcastMediaPublish` with `NOTICE_EMIT`. It returns the number of listeners. 0 means nobody handles it, and you should allow the push directly. The answer may come from another thread, so switch back to your own thread before you continue, see `emitOnPublish`.
4. **Check for a stream with the same name**. After authentication passes, RTMP first looks for a media source with the same name and rejects the push if there is one. If that source was kept after a disconnect, it is reused, see `onCmd_publish` in `RtmpSession`. SRT does not have this step. Without the check, the exception is not thrown by `MediaSource::regist` until the media source is registered.
5. **Create `MultiMediaSourceMuxer`**. Pass in the `MediaInfo` and the `ProtocolOption` from the authentication answer, then call `setMediaListener` to set yourself as the listener.
6. **Feed data**. First call `addTrack` for each track, call `addTrackCompleted` after all are added, then keep calling `inputFrame`.

Notes for step 6:

- When the data is TS or PS, use `DecoderImp` directly. It creates the tracks and frames. For other formats you have to demux yourself. Create tracks with `Factory::getTrackByCodecId` and frames with `Factory::getFrameFromPtr`.
- A `Track` and a `Frame` are matched by `getIndex`. When it is not set, audio and video each use a default index. When there are several tracks of the same type, use `setIndex` to give each `Track` and its frames the same index. By default there are at most 2 tracks in total. If you need more, increase `max_track` in `ProtocolOption`.
- It also works without calling `addTrackCompleted`, but with only one track you wait 3 more seconds to confirm there is no other one.
- Create the `MultiMediaSourceMuxer` and feed frames on the same thread.
- You have to decide what to do with data received during authentication. SRT caches it first and delivers it after authentication passes.

As the listener, inherit `MediaSourceEvent` and override these functions:

|            Function             | Role                                                                                                              |
| :-----------------------------: | :---------------------------------------------------------------------------------------------------------------- |
|             `close`             | Called when closed through the API or when nobody is watching. Disconnect and release the `MultiMediaSourceMuxer` |
|         `getOriginType`         | Returns the input method, shown in APIs such as `getMediaList`                                                    |
| `getOriginUrl`, `getOriginSock` | The origin URL, and the peer's IP and port                                                                        |

When the object is destroyed, you should also broadcast `kBroadcastFlowReport`, otherwise there is no `on_flow_report` notification. Existing protocols broadcast it only when the traffic reaches `general.flowThreshold` (1024 KB).

Besides the protocol code, you also need to change these places:

|                     File                      | What to change                                                                                                                   |
| :-------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------- |
| `src/Common/MediaSource.h`, `MediaSource.cpp` | Add a value to `MediaOriginType` and the matching name to `getOriginTypeString`                                                  |
|               `server/main.cpp`               | Read the port, create a `TcpServer` or `UdpServer`, and start it in `start_main`. Do not start it when the port is 0             |
|               `conf/config.ini`               | Config options such as the port. Default values are written in the protocol's own code and filled in at startup with `onceToken` |
|     `api/source/mk_common.cpp` (optional)     | Let the C API start this server too, for example `mk_srt_server_start`                                                           |

Multiple connections of a UDP protocol share one port, so a received packet may land on another thread. SRT and WebRTC use `setOnCreateSocket` to find the thread of the connection from the packet content, see `SrtSession::queryPoller`.

If you want players of the same protocol to receive the original packets directly, you have to write your own media source, see `RtmpMediaSourceImp`. It also works without direct forwarding.

## A new pull protocol

`PlayerProxy` takes care of reconnecting, creating the `MultiMediaSourceMuxer` and closing. A new protocol only needs to provide a client. The simplest example is HTTP-TS, in `TsPlayer` and `TsPlayerImp` under `src/Http`.

1. **Write the protocol client**, inheriting `PlayerBase`, for example `TsPlayer`. Implement `play` and `teardown`, and optionally `getRecvSpeed` and `getRecvTotalBytes`. You can read the parameters passed by the API directly, in the form `(*this)[Client::kTimeoutMS]`.
2. **Write the implementation class**, inheriting `PlayerImp<TsPlayer, PlayerBase>`, for example `TsPlayerImp`. It demuxes frames and provides tracks through `getTracks`.
3. **Report results**. `onPlayResult` reports the result of each connection, and `onShutdown` reports a disconnect after success. `PlayerProxy` relies only on these two functions to decide whether to reconnect. If you miss `onShutdown`, it does not reconnect.
4. **Register**. Add a branch in `PlayerBase::createPlayer` based on the prefix or suffix of the URL.

When you report success, `getTracks` must already be able to return the tracks, because `PlayerProxy` reads them at that moment. `TsPlayerImp` does not report when it receives HTTP data. It reports only after `HlsDemuxer` notifies it that the tracks are ready.

`onShutdown` should carry an error. Otherwise it still reconnects, but `kBroadcastPlayerProxyFailed` is not broadcast. When the other side closes the connection normally, `TsPlayerImp` uses `translateShutdownException` to change "success" into an error before reporting it.

There are a few more places to change as needed. All of them branch on the protocol:

- `PlayerProxy::setDirectProxy`: when direct forwarding is supported, create the matching media source.
- `PlayerProxy::onPlaySuccess`: when direct forwarding is supported, turn off the output of the same protocol in `MultiMediaSourceMuxer`, otherwise the duplicate registration throws an exception.
- `getMaxTrackSize` in `src/Player/PlayerProxy.cpp`: to allow several audio tracks, add the new protocol here, otherwise there are at most 2 tracks.
- `src/Pusher/PusherBase.cpp`: to support pushing out with this protocol, write a client that inherits `PusherBase` and register it in `createPusher` and `checkMediaSourceAndUrlMatch`.

## A new playback protocol

First see whether an existing container format works. The data held by the existing media sources is:

|   Media source    | Data           | Playback protocols already using it |
| :---------------: | :------------- | :---------------------------------- |
| `RtmpMediaSource` | RTMP packets   | RTMP, HTTP-FLV, WS-FLV              |
| `RtspMediaSource` | RTP packets    | RTSP, WebRTC                        |
|  `TSMediaSource`  | TS data        | HTTP-TS, WS-TS, SRT                 |
| `FMP4MediaSource` | fMP4 fragments | HTTP-fMP4, WS-fMP4                  |

### Using an existing format

You only need to write the session and do not have to touch the media core. Take SRT playback as an example (`emitOnPlay` and `doPlay` in `SrtTransportImp`):

1. Broadcast `kBroadcastMediaPlayed` for playback authentication. When it returns 0, allow playback directly.
2. Change the `schema` of `MediaInfo` to the media source you want to read. SRT uses `TS_SCHEMA`.
3. Call `MediaSource::findAsync`. When the stream does not exist, it triggers `on_stream_not_found` and waits. If the stream never appears, the callback receives a null pointer, and the session must then return an error or disconnect.
4. Call `getRing()->attach()` on the media source to get a reader. Use `setReadCB` to receive data and `setDetachCB` to handle destruction of the media source.
5. Use `setGetInfoCB` to return the session object, so that the `getMediaPlayerList` API can list this player.

The reader counts as one viewer for as long as it exists. Destroying it counts as leaving. `attach` takes the thread of the session, and callbacks run on that thread.

### Using a new format

Adding a media source requires changes in many places. The list below was compiled from all the places where TS and fMP4 appear in the code:

|                        File                         | What to change                                                                                                                                                                                                  |
| :-------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                `src/Common/macros.h`                | The protocol name, for example `TS_SCHEMA`                                                                                                                                                                      |
|         `src/Common/config.h`, `config.cpp`         | Config options `protocol.enable_xxx` and `protocol.xxx_demand` and their default values                                                                                                                         |
|             `src/Common/MediaSource.h`              | Add two fields to `ProtocolOption` and put them in the `OPT_VALUE` list. Once in the list, APIs such as `addStreamProxy` and the answer to `on_publish` support them automatically                              |
|            Class of the new media source            | Follow `TSMediaSource`: inherit `MediaSource`, `RingDelegate` and `PacketCache`, and call `regist` when the first data arrives                                                                                  |
|               Class of the new muxer                | Follow `TSMediaSourceMuxer`: implement `addTrack`, `inputFrame`, `resetTracks` and `addTrackCompleted`. `isEnabled` and `onReaderChanged` implement "convert only when someone is watching"                     |
|       `src/Record/Recorder.h`, `Recorder.cpp`       | Add a value to `Recorder::type` and create the muxer in `createRecorder`                                                                                                                                        |
|    `src/Common/MultiMediaSourceMuxer.h`, `.cpp`     | Add a member variable, see below                                                                                                                                                                                |
|            `src/Common/MediaSource.cpp`             | `MediaSource::find` without a protocol searches protocol by protocol in order. Add the new protocol                                                                                                             |
|          `src/Http/HttpSession.h`, `.cpp`           | For playback over HTTP and WebSocket: following `checkLiveStreamTS`, add one call each in `onHttpRequest_GET` and `checkWebSocket`. `Content-Type` is looked up by suffix in `HttpConst.cpp`; add it if missing |
|                `server/WebHook.cpp`                 | The default value of `hook.stream_changed_schemas`. If you miss it, `on_stream_changed` is not sent when a media source of the new protocol comes online                                                        |
|                  `conf/config.ini`                  | All the config options mentioned above                                                                                                                                                                          |
| `server/pyinvoker.cpp`, `api/include/mk_recorder.h` | The export of `Recorder::type` in the Python plugin, and the comment on type numbers in the C API                                                                                                               |
|             `src/Pusher/PusherBase.cpp`             | When this media source needs to be pushed out, add the matching push client                                                                                                                                     |
|                     `postman/`                      | The `enable_xxx` and `xxx_demand` parameters in the API collection                                                                                                                                              |

In `MultiMediaSourceMuxer.cpp`, each protocol is written out one by one. There is no unified list. The functions to add to are: the constructor, `setMediaListener`, `totalReaderCount`, `setupRecord`, `isRecording`, `close`, `onTrackReady`, `onAllTrackReady`, `resetTracks`, `onTrackFrame_l` and `isEnabled`. The safest way is to search for `_ts` and add code next to every match.

Missing some of these does not cause an error, and only causes problems in certain cases:

- If you miss `totalReaderCount`, people watching with the new protocol are not counted, and the stream may be closed as if nobody is watching.
- If you miss `resetTracks`, when `general.resetWhenRePlay` is set to 0 and the codec parameters change after a pull reconnects, muxing still uses the old tracks.
- If you miss `isEnabled`, the publisher side may think that no protocol conversion is needed, and so skip demuxing.

## A new codec

Each codec is a plugin in `ext-codec/`. The simplest example is `L16.h` and `L16.cpp`, a little over a hundred lines in total, which supports only RTP and not RTMP.

1. **Register the codec**. Add a line to `CODEC_MAP` in `src/Extension/Frame.h`, with the ID, whether it is audio or video, the name in SDP, and its IDs in TS/PS and MP4. When there is no matching ID, fill in `PSI_STREAM_RESERVED` or `MOV_OBJECT_NONE`, and that container then does not include this track.
2. **Write the track class**. Audio inherits `AudioTrackImp`, video inherits `VideoTrackImp`. Override `clone`. When SDP needs extra parameters, override `getSdp`. Video also has to override `inputFrame` to parse width and height from the data, otherwise the track never becomes ready and is dropped after 10 seconds. A codec that needs decoder configuration overrides `getExtraData` and `setExtraData`, and `ready` if necessary.
3. **Write the plugin**. Define a `CodecPlugin` and fill in the 8 functions in the table below.
4. **Register the plugin**. Add a line `REGISTER_CODEC(xxx_plugin)` in `src/Extension/Factory.cpp`. This cannot be left out: `ext-codec` is a static library, and without this reference the linker does not link the plugin into the program.

|                      Function                      | Role                                                          | What L16 does                                  |
| :------------------------------------------------: | :------------------------------------------------------------ | :--------------------------------------------- |
|                     `getCodec`                     | Returns the codec ID                                          | `CodecL16`                                     |
|                `getTrackByCodecId`                 | Creates a track by codec, used for TS, RTMP and similar input | Creates `L16Track`                             |
|                  `getTrackBySdp`                   | Creates a track from SDP, used for RTSP input                 | Takes sample rate and channel count from SDP   |
| `getRtpEncoderByCodecId`, `getRtpDecoderByCodecId` | RTP mux and demux                                             | Generic `CommonRtpEncoder`, `CommonRtpDecoder` |
|  `getRtmpEncoderByTrack`, `getRtmpDecoderByTrack`  | RTMP mux and demux                                            | Not supported, returns empty                   |
|                 `getFrameFromPtr`                  | Wraps a piece of data into a frame                            | Creates `FrameFromPtr`                         |

A codec without a plugin is not completely unusable. `Factory` uses a generic track and generic RTP and RTMP muxing, and logs `Unsupported codec`.

More complex examples: `MP3` has its own RTP packet format and uses the generic `CommonRtmpEncoder` for RTMP. `VP8` is video, so it has to detect keyframes and also handle decoder configuration.

Besides the plugin, the following tables and branches also depend on the codec. Change the ones for the protocols you need:

|                Protocol                | Location                                                                                                                                                                                                                              |
| :------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|               RTMP, FLV                | The codec list in `src/Rtmp/Rtmp.h`, `parseVideoRtmpPacket` and `getAudioRtmpFlags` in `Rtmp.cpp`, the functions in `Factory.cpp` that convert between AMF and codecs, and `fourCcList` in `RtmpPlayer.cpp` and `RtmpPusher.cpp`      |
|       RTSP, fixed payload types        | `RTP_PT_MAP` in `src/Rtsp/Rtsp.h`                                                                                                                                                                                                     |
|                 WebRTC                 | `createMediaOfferEach` in `webrtc/Sdp.cpp`, the checks during negotiation, and the default values of `rtc.preferredCodecA` and `rtc.preferredCodecV`. A codec that is not in these two lists is not selected when pushing over WebRTC |
|     RTP push, not through PS or TS     | The branches by payload type in `src/Rtp/GB28181Process.cpp`                                                                                                                                                                          |
| When decoding or transcoding is needed | `src/Codec/Transcode.cpp`                                                                                                                                                                                                             |
|                  DASH                  | The `codecs` string in `src/Record/DashCodec.h`                                                                                                                                                                                       |
| Video with multiple NALUs in one frame | The H264 and H265 branches in `src/Extension/Frame.cpp`, `src/Record/MPEG.cpp`, `MP4Muxer.cpp` and `MP4Demuxer.cpp`                                                                                                                   |
|                 C API                  | The codec constants in `api/include/mk_frame.h`                                                                                                                                                                                       |

## APIs, Web Hooks and events

### Adding an HTTP API

Call `api_regist` in `installWebApi` in `server/WebApi.cpp`, passing the path and the handler function. The handler's parameters decide its form:

|  Parameter macro  | Parameters received                                                                            |
| :---------------: | :--------------------------------------------------------------------------------------------- |
|  `API_ARGS_MAP`   | URL parameters, form and the first level of JSON, all merged into key-value pairs. Most common |
|  `API_ARGS_JSON`  | The full JSON. The request's `Content-Type` must be `application/json`                         |
| `API_ARGS_STRING` | The raw request body                                                                           |

- At the start, write `CHECK_SECRET()` to check the secret, and `CHECK_ARGS(...)` to check required parameters.
- Write the result into `val`. `code` is 0 by default. The reply is sent automatically after the function returns.
- When you need to wait for a result, use the parameter macros with `_ASYNC` and call `invoker` yourself when done. Call it on every code path, otherwise the request gets no reply until the HTTP connection times out and is disconnected.
- On error, throw `ApiRetException`, where you can set `code`. All other exceptions return -400.
- The handler runs on the thread of the HTTP connection and must not do slow operations. To operate on a stream, switch to its thread first, see `startRecord`.
- For objects that must be kept for a long time, follow `s_player_proxy`: store them with `ServiceController` and clear them in `unInstallWebApi`.

### Adding an event and Web Hook

The core code only broadcasts events. `server/WebHook.cpp` turns them into HTTP requests:

1. Declare the event name and the argument macro `BroadcastXxxArgs` in `src/Common/config.h`, and define the name in `config.cpp`.
2. Broadcast with `NOTICE_EMIT` where the thing happens. A return value of 0 means nobody is listening. For an event that needs an answer, perform the default action in that case.
3. Add the config option `hook.on_xxx` in `server/WebHook.cpp`, with an empty default value, and also write it into `conf/config.ini`.
4. Listen for the event in `installWebHook`. When `hook.enable` is not on, or the URL is empty, return directly. For an event that needs an answer, call `invoker` before returning.
5. Send the request with `do_http_hook`. It adds `mediaServerId` and `hook_index` automatically.

`do_http_hook` retries on a network error, on a status code other than 200, on a reply that is not valid JSON, or on a reply without an integer `code`. The number of retries is `hook.retry` (1) and the interval is `hook.retry_delay` (3 seconds). A `code` other than 0 in the reply is treated as a rejection and is not retried.

To provide the event to Python plugins, add a matching function in `server/pyinvoker.cpp` and call it first in the listener function in `WebHook.cpp`. To provide it to the C API, modify `mk_events` in `api/include/mk_events.h` and `api/source/mk_events.cpp`.

## Testing your changes

Each `.cpp` in the `tests/` directory is built into one program, and they are built by default (`ENABLE_TESTS`). There are two kinds.

**Automated tests** are run by `ctest`. The list is `GATING_TESTS` in `tests/CMakeLists.txt`, which currently has 40 entries. A program on this list must not need a network, command line arguments or external files, must exit by itself when done, and must report the result with its exit code. Each runs for at most 120 seconds. When you add a feature, we suggest writing a test that meets these requirements. Run in the build directory:

```bash
ctest --output-on-failure
```

**Manual tools** need arguments to run, or do not exit by themselves:

|                 Program                  | Purpose                                                                                                    |
| :--------------------------------------: | :--------------------------------------------------------------------------------------------------------- |
|   `test_bench_pull`, `test_bench_push`   | Open many pulls or pushes at the same time, for load testing                                               |
| `test_bench_proxy`, `test_bench_forward` | Load test pull proxies, and pull then push out                                                             |
|             `test_pusherMp4`             | Push an MP4 file to a given URL                                                                            |
|          `test_flv`, `test_ps`           | Take an FLV or PS file as a live stream input. The program has its own server, so you can play it directly |
|           `tests/integration/`           | Python scripts, most of which start a real `MediaServer` and then check the result                         |

After you submit code, GitHub Actions runs:

- `linux`, `macos`, `windows`: build and run `ctest`.
- `linux_arm64`, `android`, `linux_py`, `macos_py`, `windows_py`: build only.
- `memory_check`: builds with AddressSanitizer and runs `ctest`. It fails on out-of-bounds access, use after free or memory leaks.
- `codeql`: static code analysis.
- `docker`, `docker_py`: build images, only on pushes to branches such as `master`.
- `style`: checks PRs only. Changed `.c`, `.cc`, `.cpp` and `.h` files must be UTF-8 with BOM, otherwise the check fails.

CI does not run the scripts in `tests/integration/`. You have to run them on your own machine.
