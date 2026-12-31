---
title: Recording, HLS and video on demand
sidebar:
  order: 11
---

This page explains how ZLMediaKit writes a stream into files, and how it turns files back into a stream. It has four parts: HLS live segments, MP4 recording, event recording and MP4 video on demand (VOD).

This page matches the master branch as of 2026-12-29 (commit `8f3293b`). All config items are described with their default values.

```mermaid
flowchart TB
    M["MultiMediaSourceMuxer"] --> H["HlsRecorder<br/>HlsFMP4Recorder"]
    M --> R["MP4Recorder"]
    M --> C["Frame cache"]
    H --> HF["Segment files<br/>m3u8, mpd"]
    R --> MF["MP4 files"]
    C -->|"startRecordTask"| MF
    MF --> V["MP4Reader"]
    V --> M2["New MultiMediaSourceMuxer<br/>becomes a stream"]
```

|        Feature         | How to enable                                                                         | Default |
| :--------------------: | :------------------------------------------------------------------------------------ | :-----: |
|  HLS with TS segments  | `protocol.enable_hls`, or the `startRecord` API with `type=0`                         |   On    |
| HLS with fMP4 segments | `protocol.enable_hls_fmp4`, or the `startRecord` API with `type=2`. You also get DASH |   Off   |
|     MP4 recording      | `protocol.enable_mp4`, or the `startRecord` API with `type=1`                         |   Off   |
|    Event recording     | The `startRecordTask` API                                                             |    -    |
|        MP4 VOD         | Play an address under the `record` app, or use the `loadMP4File` API                  |    -    |

The options in `[protocol]` can be set per stream: for a push, the reply to `on_publish` decides them. For a pull, the parameters of `addStreamProxy` decide them. For API usage, see [HTTP API](/guide/media_server/restful_api).

## HLS live segments

### What the four classes do

|              Class               | Role                                                           |
| :------------------------------: | :------------------------------------------------------------- |
| `HlsRecorder`, `HlsFMP4Recorder` | Mux frames into TS or fMP4 and pass them to the next layer     |
|            `HlsMaker`            | Decides when to cut and generates the content of m3u8 and mpd  |
|          `HlsMakerImp`           | Creates, writes and deletes files                              |
|         `HlsMediaSource`         | Keeps the latest m3u8 and mpd in memory and counts the viewers |

Muxing and file writing both run on the [owner thread](/reference/architecture/threads#which-thread-a-stream-belongs-to) of the stream. When disk writes are too slow, other connections on the same thread are also affected.

### Where the files go

The directory is `{protocol.hls_save_path}/app/stream/`. The default of `hls_save_path` is `./hls_root`. When `general.enableVhost` is on, there is one more vhost level in front.

|                     File                     | Description                                                                      |
| :------------------------------------------: | :------------------------------------------------------------------------------- |
|                  `hls.m3u8`                  | Playlist of TS segments                                                          |
|               `hls.fmp4.m3u8`                | Playlist of fMP4 segments                                                        |
|                  `dash.mpd`                  | DASH manifest. It uses the same segments as `hls.fmp4.m3u8`                      |
|                  `init.mp4`                  | Initialization data of fMP4 segments                                             |
| `year-month-day/hour/minute-second_index.ts` | TS segment. The extension of fMP4 segments is decided by `hls.fmp4SegExt` (.mp4) |

### When a segment is cut

- A cut happens only at a keyframe, and only when at least `hls.segDur` (2 seconds) has passed since the last cut. So the actual segment duration depends on the keyframe interval of the encoder: with a keyframe interval of 5 seconds, segments are 5 seconds long.
- With audio only, there is no keyframe restriction. A cut happens as soon as the duration is reached.
- With `hls.fastRegister=1`, the first segment ends at the next keyframe without having to reach `segDur`, so HLS can start playing earlier.

### After a segment is cut

These steps happen in order:

1. Close the segment file.
2. If `hls.broadcastRecordTs=1` is set, send `on_record_ts`.
3. Update the m3u8 to list the latest `hls.segNum` (3) segments, and write it to both disk and memory.
4. If `hls.segDelay` is set, also write `hls_delay.m3u8` (`hls.fmp4_delay.m3u8` for fMP4 segments), which lists the latest `segNum + segDelay` segments. It is written to disk only.
5. For fMP4 segments, `dash.mpd` is also updated.

`HlsMediaSource` is registered only when the m3u8 is written for the first time. Only then can the stream be played over HLS.

Between two cuts, as long as data is being written, the time information in the in-memory mpd is also updated, at most once every 500 ms. The segment list does not change. A code comment explains that this keeps the playback progress of DASH players moving smoothly.

### When segments are deleted

For finished segments, the latest `segNum + segDelay + hls.segRetain` (5) are kept on disk, 8 in total by default. Older ones are deleted immediately. The extra ones are kept so that a segment is not deleted right after a player has received the m3u8.

When the stream ends, the last segment is finished, `#EXT-X-ENDLIST` is added at the end of the m3u8, and after `hls.deleteDelaySec` (10 seconds) all files are deleted.

The current version has a problem: with `enable_hls_fmp4` on, if a stream with the same name starts segmenting again within 10 seconds after the stream ends, for example after a new push or a pull proxy reconnect, the `init.mp4` of the new stream is deleted by the delayed deletion of the previous one. After that, HLS fMP4 and DASH cannot be played.

### Recording with HLS

|                       | `hls.segNum=0`                              | `hls.segKeep=1`                         |
| :-------------------- | :------------------------------------------ | :-------------------------------------- |
| Segments              | All kept                                    | All kept                                |
| `hls.m3u8`            | Lists all segments from the start until now | Same as live: lists only the latest few |
| After the stream ends | All files kept                              | All files kept                          |
| `hls_demand`          | Has no effect, segments are always made     | Still works                             |

Both ways generate a `vod.m3u8` (`vod.fmp4.m3u8` for fMP4 segments) in the directory of each hour. It lists the segments of that hour and can be used directly for playback. It is written only when the next hour begins or the stream ends, so you cannot see the one for the current hour yet.

Cleaning up old recordings is your application's job. ZLMediaKit does not delete them. If you push again with the same name after the stream ends, `hls.m3u8` starts recording from the beginning. If it is still within the same hour, the `vod.m3u8` of that hour is also overwritten with the new content.

### No segments when nobody is watching

`protocol.hls_demand` is 0 by default, so segments are always made. With it set to 1:

- When the stream has just come online, the first segment is still made to complete registration. Then it is cleared and segmenting pauses. The media source is kept, so the stream can still be found.
- When someone requests the m3u8, segmenting resumes, and the request is not answered until the new first segment is written. The first viewer has to wait for the next keyframe and then for one segment duration.
- After all viewers leave, the old segments are deleted (kept with `hls.segKeep=1`) and segmenting pauses again.

### How viewers are counted

HLS has no long-lived connection, so `HttpFileManager` identifies players by cookie:

1. When a player requests an address that ends with `/hls.m3u8`, `/hls.fmp4.m3u8` or `/dash.mpd`, it is treated as playback and `kBroadcastMediaPlayed` (`on_play`) is broadcast.
2. The authentication result is stored in a cookie named `ZLM_HTTP_COOKIE`, valid for 60 seconds. Each later request for the m3u8 or a segment restarts the timer. `on_play` is not triggered again while it is valid.
3. Each cookie counts as one viewer, so the player must support cookies, otherwise the count is wrong. The viewer count goes down only after the cookie expires, and `on_flow_report` is sent if the traffic reaches `general.flowThreshold` (1024 KB).

So after a player closes, it takes about 60 to 70 seconds before it is removed from the viewer count. The timer for nobody watching (`general.streamNoneReaderDelayMS`, 20 seconds) also starts only at that point.

The m3u8 and mpd are returned from memory, and segments are read from disk. If the stream does not exist, `on_stream_not_found` is triggered and the request waits, the same as with other protocols. If the stream still does not appear, the server tries to return the file of the same name on disk. If there is no file either, it returns 404.

## MP4 recording

### File names and directories

The directory is `{protocol.mp4_save_path}/record/app/stream/year-month-day/`. The default of `mp4_save_path` is `./mp4_root`, and `record` in it is the value of `record.appName`. When `general.enableVhost` is on, there is one more vhost level before `record`.

The file name is `year-month-day-hour-minute-second-index.mp4`, with the time taken from the moment recording starts. **While the file is being written, its name starts with a `.`**, which is removed only after writing is done. A file that starts with `.` is being recorded, is being finished, or the program exited abnormally while recording it.

### From start to finish

1. **Start**: the file is created only when a video keyframe arrives. When you start with the `startRecord` API, the cached GOP (one by default) is written first, so the recording begins slightly earlier than the moment of the API call.
2. **Write**: writing happens on the owner thread of the stream, and data first collects in a buffer of `record.fileBufSize` (65536 bytes).
3. **Switch files**: after the duration exceeds `protocol.mp4_max_second` (3600 seconds), the switch waits for the next video keyframe, so each file is slightly longer than the setting. With audio only, the switch happens immediately.
4. **Close**: handed to a background thread. A code comment explains that closing an MP4 can be very slow.
5. **Rename and notify**: remove the `.` at the start of the file name and send `on_record_mp4` on a background thread. A file smaller than 1024 bytes is deleted directly, with no notification.

When the media source is destroyed, the current file is closed with it. By default, a pull proxy recreates the whole protocol conversion process on reconnect, so there are two files, one before and one after the reconnect. Note here: if recording was started with the `startRecord` API, it **does not resume automatically** after a reconnect. For recording to continue after a reconnect, add the proxy with `enable_mp4=1`.

With `general.resetWhenRePlay` set to 0, recording continues after a reconnect, and a new file is started only if the codec parameters have changed. A push is similar: after RTMP or RTSP disconnects abnormally, if the stream is pushed again within `protocol.continue_push_ms` (15 seconds), recording continues. After that time, or if you push with another protocol, a recording started with `startRecord` does not resume.

An unsupported codec does not make the recording fail. The recording just does not contain that track, and there is a warning in the log.

### Some options

|            Config            | Effect                                                                                    |
| :--------------------------: | :---------------------------------------------------------------------------------------- |
|   `record.enableFmp4` (0)    | With 1, records fMP4, so a file that was not finished because of a power loss still opens |
|    `record.fastStart` (0)    | With 1, writes the keyframe index to the head of the file after recording finishes        |
| `protocol.mp4_as_player` (0) | With 1, an ongoing recording also counts as a viewer, so nobody watching is not triggered |

When `mp4_as_player` is 0, a stream that is only being recorded and has no viewers still triggers `on_stream_none_reader`. If your application server asks to close it, the recording ends with it.

## Event recording

`startRecordTask` saves a clip around a moment. For example, when a highlight appears in a live stream, you can save the 10 seconds before and the 20 seconds after. It does not affect MP4 recording, so both can run at the same time, and several tasks can also run at the same time.

- `back_ms`: how far back to go. The data comes from the frame cache of `MultiMediaSourceMuxer`.
- `forward_ms`: how long to record from now on.
- `path`: used as is if it starts with `/`, otherwise placed under the MP4 recording directory of the stream.

Things to know when you use it:

- **How far back you can go is decided by `rtp_proxy.gop_cache` (1).** By default only the current GOP is kept. With a keyframe interval of 2 seconds, you can go back 0 to 2 seconds, depending on how long ago the last keyframe was. With the same interval, you need to set it to 6 to get the previous 10 seconds. The cache holds at most 1024 frames in total, which is about 14 seconds for 25 fps video plus AAC audio. A larger value does not give more. For an audio-only stream, with the default config you get almost nothing from the past.
- The start is always aligned to a keyframe, so when the cache is large enough, the actual time you go back is slightly longer than `back_ms`.
- When you only go back (`forward_ms` is 0), the file is already written when the API returns. When you also record forward, the API returns first and the file is finished some time later. There is currently no completion notification. In neither case is `on_record_mp4` sent, and there is no temporary file name starting with `.` during writing.
- While recording forward, the task counts as a viewer. It ends when the time is up. If the timestamps of the live stream do not advance normally, it waits at most 3 more seconds and ends when the next frame arrives.
- Call it after audio and video are ready. If you call it too early, it returns an error.

## MP4 video on demand

VOD means that `MP4Reader` reads a file and hands frames to a new `MultiMediaSourceMuxer` at playback speed, which makes it an ordinary stream. Protocol conversion and distribution after that are exactly the same as for live streams.

If you only want a browser to play an MP4 file, a direct HTTP download address is simpler and does not go through this process. For how to write both kinds of address, see [Playback URL rules](/guide/media_server/play_url_rules).

### Two ways to trigger it

|                  |                    Direct playback                     |                                                                         The `loadMP4File` API                                                                         |
| :--------------- | :----------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| Address          |   The app name must be the value of `record.appName`   |                                                                        Any app and stream name                                                                        |
| File             |              `{mp4_save_path}/app/stream`              |                                                                  Given by the `file_path` parameter                                                                   |
| Usable protocols |           All protocols except HLS and DASH            |                                              Decided by the API parameters and `[protocol]`. HLS is included by default                                               |
| Nobody watching  | Closed automatically after 20 seconds, no notification | After 20 seconds, `on_stream_none_reader` is sent first (not sent when the app name is `record`), then the stream is closed automatically without waiting for a reply |

For example, `rtsp://server/record/live/test/2026-12-30/2026-12-30-10-00-00-0.mp4` reads one recording of the stream `live/test`.

With direct playback, the server first looks for a stream of the same name and reads the file only if there is none. So when several people play the same address, they see **the same stream and the same progress**, and when one person seeks, the picture jumps for the others too. If each person needs independent playback, use `loadMP4File` to create a stream with a different name for each of them.

A code comment explains why HLS cannot trigger VOD directly: HLS can also be used for recording.

### How the file is read

1. **Open the file**: this happens on the thread of the player connection, or on the thread that handles the request when you use the API. This step reads the index and keeps reading until audio and video are ready. When the file is very large or the disk is slow, other connections on the same thread are affected.
2. **Start playback**: the owner thread of the stream switches to a background thread, where a timer reads every `record.sampleMS` (500 ms). Each time, it reads at once all frames before the current progress that have not been read yet, so data is sent in batches. Lower this value if you want smoother output.
3. **Reach the end**: by default the stream is destroyed and players are disconnected. With `record.fileRepeat=1`, or the API parameter `file_repeat=1`, it loops from the start.

### Seek, playback speed, pause

|     Operation      | How to trigger                                                           | Behavior                                                                                                          |
| :----------------: | :----------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- |
|      **Seek**      | The seek command of an RTSP or RTMP player, or the `seekRecordStamp` API | Moves to the given time, then finds a keyframe and starts playing. Fails if beyond the total duration of the file |
| **Playback speed** | A command of an RTSP or RTMP player, or the `setRecordSpeed` API         | 0.1 to 20 times is allowed. It changes how fast the file is read. Timestamps in the frames do not change          |
|     **Pause**      | The pause command of an RTSP or RTMP player                              | Stops reading. It resumes automatically after a seek or a speed change                                            |

All players share the same stream, so an operation by any player also applies to the others. HTTP-FLV and HTTP-TS players do not have these commands, so you can only operate through the API.

### Playing several files in a row

The address or `file_path` can point to a directory. Then all `.mp4` files in it, including subdirectories, are read, sorted by path and joined end to end. Files being recorded start with `.` and are skipped. `file_path` can also contain several files separated by `;`. Timestamps grow continuously, and seeking is based on the total duration, so you can for example play a full day of recordings as one file.

The information about audio and video tracks is taken only from the first file.

## Related classes

|              Class              | Location     | Role                                                                               |
| :-----------------------------: | :----------- | :--------------------------------------------------------------------------------- |
|           `Recorder`            | `src/Record` | Creates recorders by type and generates save paths                                 |
|    `HlsMaker`, `HlsMakerImp`    | `src/Record` | Segments, m3u8, mpd, creation and deletion of files                                |
|        `HlsMediaSource`         | `src/Record` | The HLS media source, and the `HlsCookieData` of each viewer                       |
|        `HttpFileManager`        | `src/Http`   | Returns m3u8, segments and ordinary files, HLS playback authentication             |
|          `MP4Recorder`          | `src/Record` | MP4 recording: when to create and switch files, rename, notify                     |
|  `MP4Muxer`, `MP4MuxerMemory`   | `src/Record` | Writes MP4 files, or generates fMP4 in memory                                      |
| `MP4Demuxer`, `MultiMP4Demuxer` | `src/Record` | Reads one or more MP4 files                                                        |
|           `MP4Reader`           | `src/Record` | VOD: controls read progress, seek, playback speed, looping                         |
|     `MultiMediaSourceMuxer`     | `src/Common` | `setupRecord` turns recording on and off, `startRecord` implements event recording |
