---
title: A frame, from input to playback
sidebar:
  order: 2
---

A stream comes in one of two ways: someone pushes it to ZLMediaKit, or ZLMediaKit pulls it. Whichever way and whichever protocol, once the data is split into frames it goes through the same code.

This page covers the rules and steps shared by all input methods. The parts specific to each input method have their own chapter:

|                           Chapter                           |       Push       |       Pull       | Direct forwarding     |
| :---------------------------------------------------------: | :--------------: | :--------------: | :-------------------- |
|      [RTMP and HTTP-FLV](/reference/architecture/rtmp)      |       Yes        |       Yes        | RTMP yes, HTTP-FLV no |
|            [RTSP](/reference/architecture/rtsp)             |       Yes        |       Yes        | Yes                   |
|      [HLS and HTTP-TS](/reference/architecture/hls_ts)      |        No        |       Yes        | No                    |
|          [WebRTC](/reference/architecture/webrtc)           |       Yes        |       Yes        | Yes                   |
|             [SRT](/reference/architecture/srt)              |       Yes        |       Yes        | No                    |
|       [GB28181 and RTP](/reference/architecture/rtp)        |       Yes        |        No        | No                    |
| [FFmpeg and program input](/reference/architecture/program) | See that chapter | See that chapter | See that chapter      |

For MP4 video on demand, see [Recording, HLS and video on demand](/reference/architecture/record).

The content matches the master branch of 2026-12-29 (commit `8f3293b`), and all config options are described with their default values. For the meaning of terms such as `Frame`, `Track` and `MediaSource`, see [Overall architecture](/reference/architecture/overview).

## The whole path

```mermaid
flowchart TB
    P["Push"] -->|"authenticate first"| S["Receiver of<br/>each protocol"]
    C["Pull"] -->|"connect out"| X["PlayerProxy"]
    S -->|"split into frames"| M["MultiMediaSourceMuxer<br/>converts to other protocols"]
    X -->|"split into frames"| M
    S -.->|"direct forwarding"| D["Media source of<br/>the same protocol"]
    X -.->|"direct forwarding"| D
    M --> R1["RtmpMediaSource"]
    M --> R2["RtspMediaSource"]
    M --> R3["TSMediaSource"]
    M --> R4["FMP4MediaSource"]
    M --> R5["HLS segment files<br/>HlsMediaSource"]
    R1 --> V1["RTMP<br/>HTTP-FLV<br/>WS-FLV"]
    R2 --> V2["RTSP<br/>WebRTC"]
    R3 --> V3["HTTP-TS<br/>WS-TS<br/>SRT"]
    R4 --> V4["HTTP-fMP4<br/>WS-fMP4"]
    R5 --> V5["HLS"]
```

The arrows show the direction of data. Dashed lines are original packets that are not converted, which exist only for RTMP, RTSP and WebRTC input. "Media source of the same protocol" means `RtmpMediaSource` or `RtspMediaSource`. The same protocol is never produced twice: if it is already forwarded directly, `MultiMediaSourceMuxer` does not generate it again.

## Step 1: input

### Push: wait for the data, authenticate first

When a push request arrives, the `kBroadcastMediaPublish` event is broadcast first, and ZLMediaKit waits for your business server to answer through `on_publish`. When Web Hook is not enabled, the push is allowed right away.

The answer can carry options for this stream, such as which protocols to convert to and whether to record (`ProtocolOption`). Options that are not given use the values in `[protocol]` of the config file. So each stream can have different settings.

If a stream with the same name already exists (including one pulled by a pull proxy), the new push is rejected. SRT and RTP push do not do this check separately; they fail only when the media source is registered in step 5.

### Pull: connect out, no push authentication needed

Pull proxies are handled by `PlayerProxy`, one per stream. There are three ways to create one:

- Your business server calls the `addStreamProxy` API.
- When someone plays a stream that does not exist, your business server receives `on_stream_not_found` and then calls this API. See [On-Demand Streaming](/guide/media_server/on-demand_streaming).
- When `cluster.origin_url` is configured, a stream that does not exist is pulled from the origin server automatically, and `on_stream_not_found` is no longer triggered.

`PlayerProxy` picks the client of the matching protocol from the URL. After the pull succeeds, it creates a `MultiMediaSourceMuxer`, and from then on the process is the same as for push.

A pull does not trigger `on_publish`. Which protocols to convert to and whether to record are decided by the parameters of the API call. Parameters that are not given also use the values in `[protocol]`.

If the first connection fails, the API returns an error and deletes this proxy. If you want it to keep retrying, pass `force=1` in the call. For more details, see [Pull proxies, pushers and clusters](/reference/architecture/proxy).

## Step 2: split into frames, and forward directly at the same time if possible

All received data is split into `Frame` objects and passed to `MultiMediaSourceMuxer` to convert to other protocols. Each protocol uses a different demux class:

|            Input method            | Demux class   | Where direct forwarding writes to              |
| :--------------------------------: | :------------ | :--------------------------------------------- |
|                RTMP                | `RtmpDemuxer` | `RtmpMediaSource`, for RTMP and FLV players    |
|              HTTP-FLV              | `RtmpDemuxer` | None                                           |
|            RTSP, WebRTC            | `RtspDemuxer` | `RtspMediaSource`, for RTSP and WebRTC players |
| HLS, HTTP-TS, SRT, GB28181(PS, TS) | `DecoderImp`  | None                                           |

Direct forwarding writes the received packets unchanged into the media source of the same protocol. So the timestamps in the packets are the same as at the source, and the timestamp fixing in step 4 has no effect on them. Set `rtmp.directProxy` or `rtsp.directProxy` to 0 to turn off direct forwarding for that protocol, so that `MultiMediaSourceMuxer` muxes it again instead.

Direct forwarding differs between push and pull in two ways:

|                                                   |                           Push                           |                                   Pull                                    |
| :------------------------------------------------ | :------------------------------------------------------: | :-----------------------------------------------------------------------: |
| When no protocol needs conversion                 | Skips demux after step 3 is done, only forwards directly |                               Still demuxes                               |
| `protocol.enable_rtmp` and `protocol.enable_rtsp` |             Do not affect direct forwarding              | When set to 0, the protocol is neither forwarded directly nor muxed again |

"No protocol needs conversion" means: the other protocols are all turned off, or are set to convert only when someone is watching and nobody is watching them; there is no recording; and features such as `startSendRtp` are not in use. This does not happen with the default config.

## Step 3: wait until audio and video are ready

Before muxing, each protocol must know the decoding information such as SPS/PPS and sample rate, which comes from the first few frames. This work is done by `MediaSink`, the parent class of `MultiMediaSourceMuxer`: while a track is not ready, frames are cached, and they are sent after it is ready. Each stream caches at most `general.unready_frame_cache`(100) frames. Beyond that, the cache is cleared and starts over.

When pulling from HLS, HTTP-TS or SRT, `HlsDemuxer` first waits once by basically the same rules, and creates `MultiMediaSourceMuxer` only after the tracks are ready.

|                                Case                                 | Handling                                                                                                                                                                |
| :-----------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|             All tracks have their decoding information              | Protocol conversion starts at once. The RTMP metadata, RTSP SDP and TS program table state in advance how many tracks there are, and they are trusted                   |
| The number of tracks is not known in advance, only one has appeared | Wait another `general.wait_add_track_ms`(3 seconds), and start if the other one has not arrived. The same applies when TS has only one audio track                      |
|             Audio was announced but no data ever comes              | After `general.wait_audio_track_data_ms`(1 second), audio is ignored                                                                                                    |
|           Some track never gets its decoding information            | Wait at most `general.wait_track_ready_ms`(10 seconds) and keep only the ready tracks. If none is ready, most input methods disconnect; see each chapter for exceptions |

When the stream has no audio, a silent AAC audio track is added by default (`protocol.add_mute_audio`). Directly forwarded protocols do not go through this step, so they still have no sound. When pulling from HLS, HTTP-TS or SRT, setting it to 0 currently has no effect. The same is true when pulling RTMP or HTTP-FLV if the metadata does not state the codecs. In these cases, to remove the silent audio, set `protocol.enable_audio` to 0.

## Step 4: convert to other protocols

Once ready, each frame first goes through timestamp fixing and then to each muxer in turn. `protocol.modify_stamp` decides how timestamps are fixed. By default it uses relative timestamps and handles jumps and rollbacks.

|     Mux result     | Written to                         | Switch (default)              | Played by              |
| :----------------: | :--------------------------------- | :---------------------------- | :--------------------- |
|        RTMP        | `RtmpMediaSource`                  | `protocol.enable_rtmp`(1)     | RTMP, HTTP-FLV, WS-FLV |
|        RTP         | `RtspMediaSource`                  | `protocol.enable_rtsp`(1)     | RTSP, WebRTC           |
|         TS         | `TSMediaSource`                    | `protocol.enable_ts`(1)       | HTTP-TS, WS-TS, SRT    |
|        fMP4        | `FMP4MediaSource`                  | `protocol.enable_fmp4`(1)     | HTTP-fMP4, WS-fMP4     |
|  HLS, TS segments  | Segment files and `HlsMediaSource` | `protocol.enable_hls`(1)      | HLS                    |
| HLS, fMP4 segments | Segment files and `HlsMediaSource` | `protocol.enable_hls_fmp4`(0) | HLS(fMP4), DASH        |
|      MP4 file      | Recording file                     | `protocol.enable_mp4`(0)      | VOD after recording    |

Protocols that are already forwarded directly are not muxed here: with RTMP input the first row is absent, and with RTSP or WebRTC input the second row is absent.

Muxing only changes the container, without re-encoding. If a protocol does not support a codec, the matching media source does not have that audio or video track.

Frames are also written to a cache owned by `MultiMediaSourceMuxer` itself, used by `startSendRtp` (GB28181 cascading) and `startRecordTask` (event recording).

## Step 5: the media source registers and players can find it

When a media source receives its first data, it registers itself in a global table keyed by protocol, vhost, app and stream. The protocols of one stream **register separately, and at different times**:

1. A directly forwarded protocol registers when it receives the first audio or video packet, without waiting for step 3. RTMP codec config packets do not count as data packets.
2. Re-muxed RTMP, RTSP, TS and fMP4 register after step 3 is done.
3. HLS must wait until the first segment is written. Segments are only cut at keyframes and are at least `hls.segDur`(2 seconds) long, so HLS appears last. Set `hls.fastRegister=1` to make it earlier.

Each time a protocol registers, `kBroadcastMediaChanged` is broadcast once, which corresponds to the Web Hook `on_stream_changed`. This is why one stream produces several notifications.

## Step 6: write into the ring buffer

Except HLS, every media source stores data in a `RingBuffer`, which by default keeps the latest GOP (the data from one keyframe to the next) and distributes new data to all players.

The buffer holds at most 512 items. Beyond that it is cleared and starts again from the next keyframe. Take RTMP input as an example: with 25 fps video plus AAC audio, a keyframe interval longer than about 7 seconds exceeds this limit, and a new player waits a bit longer for the picture.

```mermaid
flowchart LR
    W["Owner thread<br/>of this stream<br/>writes once"] -->|"one task"| T1["Thread 1"]
    W -->|"one task"| T2["Thread 2"]
    T1 --> A["Player A"]
    T1 --> B["Player B"]
    T2 --> C["Player C"]
    T2 --> D["Player D"]
```

- Each stream has an owner thread, and demux and protocol conversion happen in it. See [Threads and asynchronous work](/reference/architecture/threads#which-thread-a-stream-belongs-to).
- On a write, one task is posted to each **thread that has players**, and that thread then sends to its own players one by one. The number of thread switches depends on the number of threads, not on the number of players.
- All threads and players share the same data. Only a reference count is increased; the content is not copied.

Before writing, `PacketCache` may combine several packets into one batch to reduce the number of writes:

- By default, RTP packets are merged by timestamp and written only when a packet with the next timestamp arrives, which adds at most one frame of latency. Set `rtsp.lowLatency=1` to turn merging off.
- Other protocols are not merged by default.
- After you set `general.mergeWriteMS`, all protocols collect data for the given duration before writing, which gives better performance and higher latency. Only RTP with `rtsp.lowLatency` on is not affected.

## Step 7: players take the data

After a player connects, `kBroadcastMediaPlayed` is broadcast first for playback authentication (`on_play`). After it passes, the stream is looked up in the global table.

If the stream is not found, it does not fail at once. Instead `kBroadcastNotFoundStream` (`on_stream_not_found`) is broadcast, and then ZLMediaKit waits at most `general.maxStreamWaitMS`(15 seconds). If the stream appears while waiting, playback continues. Both "play before push" and "on-demand pull" rely on this mechanism. RTMP and RTSP players are also limited by their own `handshakeSecond`(15 seconds); to wait longer, raise both.

After the stream is found, each kind of player works as follows:

- **RTMP**: the metadata and codec config are sent first, then data is read from the ring buffer. A new player receives the cached GOP at once, so it shows the picture quickly, and then follows the live data.
- **HTTP-FLV, WS-FLV**: read the same `RtmpMediaSource`, and `FlvMuxer` adds the FLV header and trailer to each packet.
- **WebRTC**: reads `RtspMediaSource`, because both transport RTP. So after `protocol.enable_rtsp` is turned off, no stream can be played with WebRTC except streams pushed by RTSP or WebRTC.
- **HLS**: there is no long connection. The m3u8 is returned from memory and segments are read from disk. To count viewers, `HttpFileManager` identifies each player with a cookie.

Sending is asynchronous, so a player with a slow network does not block others. If its backlog cannot be sent for longer than `keepAliveSecond`, the connection is closed. `[rtmp]`, `[rtsp]` and `[http]` each have their own `keepAliveSecond`.

## Disconnect, or nobody is watching

### A push disconnects

When the publisher stops normally, or is closed through an API, the media source is destroyed at once and players are disconnected with it.

When it disconnects without stopping normally, for example when the publishing program crashes, the handling depends on the protocol:

- **RTMP, RTSP**: kept for `protocol.continue_push_ms`(15 seconds). If you push again to the same URL within this time, the original media source is reused and players are not disconnected. This requires the matching `directProxy` to be on. On RTSP push, WebRTC players are currently an exception, see [RTSP input](/reference/architecture/rtsp#after-a-disconnect).
- **Other push methods**: not kept, destroyed at once.

If the network is cut, the server receives no notice and judges the disconnect only after a timeout (for RTMP and RTSP, their own `keepAliveSecond`, 15 seconds). A new push before that is rejected as a duplicate push.

### A pull disconnects

`PlayerProxy` reconnects automatically. The interval grows each time, up to 60 seconds. The maximum number of consecutive retries is set by `retry_count` in the API call, unlimited by default; for automatic pulls from the origin server it is set by `cluster.retry_count`(3). The current version has one exception: an SRT pull that disconnects after it has started is not reconnected automatically.

What counts as a disconnect differs between protocols; see each chapter.

Whether players are disconnected during reconnection is decided by `general.resetWhenRePlay`:

- **1 (default)**: all media sources are destroyed first, players are disconnected with them, and the sources are created again after a successful reconnect.
- **0**: until reconnection is given up, the media sources produced by `MultiMediaSourceMuxer` are kept, and their players are not actively disconnected. Directly forwarded media sources are still destroyed, so players using them are still disconnected.

When set to 0, players using HTTP-FLV, HTTP-TS or HTTP-fMP4 are still disconnected if there is no data for more than `http.keepAliveSecond` (30 seconds in the bundled config file). If the codec parameters change after reconnection, HTTP-fMP4 players are also disconnected, and WebRTC players must play again to get the picture.

`continue_push_ms` is only for push and has no effect on pull.

### Nobody is watching

Push and pull are handled the same way: after `general.streamNoneReaderDelayMS`(20 seconds), `kBroadcastStreamNoneReader` (`on_stream_none_reader`) is broadcast, and your business server decides whether to close the stream. When `protocol.auto_close=1` is set, ZLMediaKit also waits 20 seconds and then closes it automatically, without needing an answer from your business server.

A pull proxy closed this way does not reconnect. When `cluster.origin_url` is configured, all pull proxies are closed automatically when nobody is watching, including those added through the API, and `on_stream_none_reader` is no longer triggered.

## Where latency comes from

|             Stage              | Effect and related config                                                                                                                                                                                                                                                                     |
| :----------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|        Pull start point        | Only affects pulling from HLS. `HlsPlayer` starts downloading from the earliest segment in the m3u8, so from the start it is behind the origin server by about the duration of the whole list                                                                                                 |
|           Pull cache           | Affects pulling from HLS, HTTP-TS and SRT. About 3 seconds when the network is stable, more when the origin server sends a lot of data at once. See [HLS and HTTP-TS pull](/reference/architecture/hls_ts#latency)                                                                            |
| Waiting for tracks to be ready | Only when the stream has just come in; delays the time when it can be played. Controlled by the three wait times in step 3. Directly forwarded protocols are not affected                                                                                                                     |
|     Waiting for next frame     | When H264 or H265 is converted to other protocols, the next frame must arrive before the previous one is known to be complete, about one frame. Direct forwarding has no such delay. For RTP, `rtp.lowLatency=1` removes it, but H264 with one frame split into several slices may be garbled |
|       RTP packet merging       | On top of "waiting for next frame", at most one more frame. Remove it with `rtsp.lowLatency=1`                                                                                                                                                                                                |
|           GOP cache            | A new player starts receiving from the latest keyframe. If the player does not catch up, it stays that far behind. A shorter keyframe interval in the encoder reduces this                                                                                                                    |
|         Merged writing         | About the same as the set duration. Controlled by `general.mergeWriteMS`, off by default                                                                                                                                                                                                      |
|         Paced sending          | Sends frames that arrive in bursts at an even pace. Controlled by `protocol.paced_sender_ms`, off by default                                                                                                                                                                                  |
|          HLS segments          | Players usually buffer a few segments first, so latency is in seconds. It depends on `hls.segDur` and the keyframe interval                                                                                                                                                                   |

The player's own buffer also accounts for a large part. See [The Nature of Live Streaming Latency](/reference/documents/the_nature_of_live_broadcast_delay).
