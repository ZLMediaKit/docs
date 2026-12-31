---
title: RTMP and HTTP-FLV input
sidebar:
  order: 3
---

RTMP is the protocol most commonly used by publishing software such as OBS. ZLMediaKit can receive an RTMP push, and it can also pull an RTMP or HTTP-FLV stream from another server. FLV carries the same data as RTMP, so both are in the same chapter.

This page stops where the data becomes frames. For the steps after that, see [A frame, from input to playback](/reference/architecture/frame_path). The content matches the master branch of 2026-12-29 (commit `8f3293b`), and all config options are described with their default values.

```mermaid
flowchart TB
    P["Publishers<br/>such as OBS"] -->|"RTMP push"| S["RtmpSession"]
    O["Another server"] -->|"RTMP pull"| R["RtmpPlayer"]
    O -->|"HTTP-FLV pull"| F["FlvPlayer"]
    S --> D["RtmpDemuxer<br/>split into frames"]
    R --> D
    F --> D
    D --> M["MultiMediaSourceMuxer"]
    S -.->|"direct forwarding"| RS["RtmpMediaSource"]
    R -.->|"direct forwarding"| RS
```

HTTP-FLV can only be used to pull and play, not to push.

## How a push comes in

The server listens on `rtmp.port`(1935). RTMPS uses `rtmp.sslport`, which is 0 in the bundled config file, meaning it is not enabled. Each connection is one `RtmpSession`, and its parent class `RtmpProtocol` handles the protocol handshake and chunking.

1. **Handshake**: both the simple and the complex handshake are supported. If OpenSSL was not enabled at build time, there is only the simple handshake.
2. **`connect`, `createStream`, `publish`**: the vhost, app and stream name are taken from these.
3. **Authentication**: after `publish` is received, `kBroadcastMediaPublish` (`on_publish`) is broadcast, and ZLMediaKit waits for your business server to answer.
4. **Duplicate check**: if a stream with the same name already exists (including one pulled by a pull proxy), it replies `NetStream.Publish.BadName` and disconnects.
5. **Create the media source**: an `RtmpMediaSourceImp` is created, which contains the `RtmpDemuxer` for demux and the `MultiMediaSourceMuxer` for protocol conversion.

While waiting for authentication, if the publisher has already started to send data, only the codec config packets are kept. Other audio and video packets are dropped.

The time from connecting to finishing step 5 must not exceed `rtmp.handshakeSecond`(15 seconds), otherwise the connection is closed. A business server that answers `on_publish` too slowly also triggers this limit.

## How a pull comes in

`PlayerProxy` picks the client from the URL:

|                URL                | Client       | Description                                                                                                                                    |
| :-------------------------------: | :----------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
|       `rtmp://`, `rtmps://`       | `RtmpPlayer` | Without a port, `rtmp` uses 1935 and `rtmps` uses 443                                                                                          |
| `http(s)://`, path ends in `.flv` | `FlvPlayer`  | When the path does not end this way, set the API parameter `schema=flv`. The response `Content-Type` must be `video/x-flv`, otherwise it fails |

When a pull counts as successful depends on the metadata sent by the origin server:

- The metadata states the audio and video codecs: success as soon as the first audio or video packet is received.
- It does not: success only after the audio and video tracks are ready. For the waiting rules, see [step 3](/reference/architecture/frame_path#step-3-wait-until-audio-and-video-are-ready).

The timeouts are also calculated differently: for RTMP, the time from starting to connect to receiving the first audio or video packet must not exceed 10 seconds; for HTTP-FLV, the 10 seconds only run until the response headers are received, and after that, more than 5 seconds without data also counts as failure. You can change the 10 seconds with the API parameter `timeout_sec`.

## How it becomes frames

`RtmpDemuxer` first looks at `videocodecid` and `audiocodecid` in the metadata, and from these knows how many tracks there are and which codecs they use. When the metadata does not have this information, it is detected from the received audio and video packets; if only one track appears, it waits 3 more seconds to confirm there is no other one. On push, `RtmpMediaSourceImp` also completes the metadata after the tracks are ready.

On pull, if the metadata does not have this information and `RtmpDemuxer` finds that the stream has no audio, it adds a silent AAC audio track itself. In this case, setting `protocol.add_mute_audio` to 0 currently has no effect.

H265, AV1, VP8 and VP9 are written in two ways in RTMP: the Enhanced RTMP standard, and an extension commonly used in China. Both are recognized on push and pull. `rtmp.enhanced`(1) only decides which one ZLMediaKit uses when it muxes; 1 means Enhanced RTMP.

## Direct forwarding

Both RTMP push and RTMP pull write the received packets unchanged into `RtmpMediaSource`, for RTMP, HTTP-FLV and WS-FLV players. So players receive the codec written in the same way as at the source, and `rtmp.enhanced` does not affect it. If a player only supports the other way, you can set `rtmp.directProxy` to 0 to mux again instead.

HTTP-FLV pull has no direct forwarding; `RtmpMediaSource` holds re-muxed data.

## After a disconnect

### Push

| Cause of disconnect                                                                                         | Handling                                                                                                                               |
| :---------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| The publisher sends `deleteStream` to stop normally, or is closed through an API                            | The media source is destroyed at once and players are disconnected with it                                                             |
| The connection closes without `deleteStream`, for example the publishing software crashes                   | The media source is kept for `protocol.continue_push_ms`(15 seconds)                                                                   |
| No data at all for more than `rtmp.keepAliveSecond`(15 seconds), for example the publisher's network is cut | The connection is closed, then kept for another 15 seconds. A new push before the connection is closed is rejected as a duplicate push |
| Malformed data, or still not a single usable audio or video track after waiting 10 seconds                  | The connection is closed and the media source is destroyed at once                                                                     |

If you push again to the same URL during the grace period, the original media source is reused and players are not disconnected. The new push is still authenticated, but the protocol conversion options stay as before; only `continue_push_ms` in this answer takes effect.

The grace period only works when `rtmp.directProxy` is on. When it is off, a new push within these 15 seconds is rejected as a duplicate push.

### Pull

The connection closing, or no data for more than 5 seconds, counts as a disconnect. `PlayerProxy` reconnects automatically; for the rules see [pull proxies](/reference/architecture/proxy).

When `general.resetWhenRePlay` is set to 0, the re-muxed media sources are kept during reconnection, but the directly forwarded `RtmpMediaSource` is still destroyed. So when pulling an RTMP stream, RTMP and FLV players are still disconnected; when pulling an HTTP-FLV stream there is no direct forwarding, so all media sources are kept. There are also cases where kept media sources disconnect players, see [a pull disconnects](/reference/architecture/frame_path#a-pull-disconnects).

## Related classes

All are in `src/Rtmp`.

|           Class            | Purpose                                                                          |
| :------------------------: | :------------------------------------------------------------------------------- |
|       `RtmpProtocol`       | Handshake, chunking and control messages, shared by server and client            |
|       `RtmpSession`        | Server connection, handles push and play commands                                |
|        `RtmpPlayer`        | RTMP pull client                                                                 |
| `FlvPlayer`, `FlvSplitter` | HTTP-FLV pull client, splits FLV into the same packets as RTMP                   |
|       `RtmpDemuxer`        | Parses the metadata, passes packets to each codec's decoder to get frames        |
|     `RtmpMediaSource`      | Holds the metadata, codec config and ring buffer for players to read             |
|    `RtmpMediaSourceImp`    | Media source for push, does direct forwarding, demux and protocol conversion     |
|        `RtmpMuxer`         | Muxes frames into RTMP, used to convert other protocols to RTMP                  |
|         `FlvMuxer`         | Adds the FLV header and trailer to RTMP packets for HTTP-FLV and WS-FLV playback |

The packing and unpacking of each codec in RTMP is in `ext-codec/`, for example `H264Rtmp.cpp`.
