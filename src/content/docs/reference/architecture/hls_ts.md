---
title: HLS and HTTP-TS pull
sidebar:
  order: 5
---

When you take a stream from another server or a CDN, HLS and HTTP-TS are the most common choices. Both carry TS data and differ only in how it is downloaded, so they share this page. ZLMediaKit can only pull these two kinds of stream. It cannot receive pushes of them.

This page stops where the data becomes frames. For the later steps, see [A frame, from input to playback](/reference/architecture/frame_path). It is based on the master branch as of 2026-12-29 (commit `8f3293b`). Configuration items are described with their default values.

```mermaid
flowchart TB
    A["m3u8 and segments<br/>on the origin server"] -->|"repeated downloads"| H["HlsPlayer"]
    B["HTTP-TS<br/>on the origin server"] -->|"one long connection"| T["TsPlayer"]
    H --> D["DecoderImp<br/>splits TS into frames"]
    T --> D
    D --> C["HlsDemuxer<br/>waits for tracks to be ready<br/>releases by timestamp"]
    C --> M["MultiMediaSourceMuxer"]
```

`PlayerProxy` manages both. For how to create, retry and close them, see [Pull proxies, pushers and clusters](/reference/architecture/proxy).

## How the client is chosen

|                 URL                  | Client      |
| :----------------------------------: | :---------- |
| `http(s)://`, path ends with `.m3u8` | `HlsPlayer` |
|  `http(s)://`, path ends with `.ts`  | `TsPlayer`  |

Many URLs do not show the protocol at the end. In that case, set it with the API parameter `schema`: `hls` for HLS, `ts` for HTTP-TS.

## Downloading

### HLS

`HlsPlayer` does two things at the same time:

- **Refresh the m3u8**: if the list changed, it waits one target duration (`#EXT-X-TARGETDURATION`) before the next refresh. If it did not change, it waits half that time. When all known segments are downloaded, it refreshes at once.
- **Download segments**: in list order, one at a time, slightly faster than playback. Each segment must be downloaded within 2 to 5 times its duration. Otherwise it counts as failed, and it is skipped in favor of the next one.

When it first gets the m3u8, it starts downloading from the **oldest** segment in the list, not the newest. So from the start it is behind the origin server by about the duration of the whole list. When the list is longer than 30 seconds, it falls behind somewhat less because of the buffering rules below.

When the m3u8 lists several bitrates, the one with the highest bandwidth is chosen, and it does not switch afterwards.

Currently only plain TS segments are supported. fMP4 segments (`#EXT-X-MAP`) and encrypted segments (`#EXT-X-KEY`) are not.

### HTTP-TS

`TsPlayer` sends one HTTP request and keeps receiving data on the same connection. The HTTP status code must be 200 or 206.

## How it becomes frames

1. `DecoderImp` splits TS into `Frame` objects. This needs `ENABLE_HLS` at build time (on by default).
2. Before the audio and video tracks are ready, `HlsDemuxer` passes frames straight to its internal `MediaSink`. The waiting rules are basically the same as in [step 3](/reference/architecture/frame_path#step-3-wait-until-audio-and-video-are-ready). The pull counts as successful only once the tracks are ready, and `PlayerProxy` then creates the `MultiMediaSourceMuxer`.
3. Once ready, `HlsDemuxer` puts frames into a buffer, checks it every 50 milliseconds, and hands the frames that are due, by timestamp, to `MultiMediaSourceMuxer`.

HLS data arrives one segment at a time. It becomes even only after step 3. The buffering rules are:

- When the buffer holds less than 3 seconds, frames are released more slowly, so that it does not run out all at once.
- When the buffer holds more than 30 seconds, part of it is released at once, down to 15 seconds.

TS can carry several audio and video tracks. If there is video, only the first video track is taken and all audio tracks are kept. If there is no video, only the first audio track is taken. RTMP and RTSP support only one audio track, so playback over these two protocols, HTTP-FLV or WebRTC has only the first one.

When the stream has no audio, `HlsDemuxer` adds a silent AAC track itself. So for this kind of pull, setting `protocol.add_mute_audio` to 0 currently has no effect. To remove the silent audio, set `protocol.enable_audio` to 0.

## No direct forwarding

Players receive re-muxed data, even when they also play over HTTP-TS or HLS. ZLMediaKit segments the stream again, and the segment boundaries differ from those of the origin server.

If you only want many people to watch and do not need other protocols, you can set the unused `protocol.enable_*` items to 0 to reduce muxing overhead.

## After a disconnect

|             | When it counts as a disconnect                                                                                                                                                                                                                                                                                                                    |
| :---------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **HTTP-TS** | The connection closes, or no audio or video data arrives for more than 5 seconds                                                                                                                                                                                                                                                                  |
|   **HLS**   | An occasional single download failure does not count. It counts as a disconnect only when the m3u8 repeatedly cannot be fetched or is not updated for a long time, or segment downloads fail in a row, and several retries still do not work. When the m3u8 has `#EXT-X-ENDLIST`, it also counts as a disconnect once all segments are downloaded |

After a disconnect, the buffered frames are played out first, then `PlayerProxy` reconnects. Reconnecting creates a new client, and HLS again starts from the oldest segment in the m3u8, so a short piece that was already played may repeat.

These two kinds of pull have no direct forwarding, so when `general.resetWhenRePlay` is 0, all media sources are kept while reconnecting. See [Pull disconnect](/reference/architecture/frame_path#a-pull-disconnects) for the rules. The default is 1, and players are disconnected.

### Pulling an HLS stream that has ended

`#EXT-X-ENDLIST` in the m3u8 means the content has ended, for example a video on demand file. After playing it out, `PlayerProxy` treats it as a disconnect and reconnects. As long as the URL is still reachable, it plays again from the start, in an endless loop.

Every successful reconnect resets the failure count to zero, so setting `retry_count` to 1 or more does not stop it either. To play it only once, set `retry_count` to 0.

### Not a single audio or video track can be parsed

When there is still no usable track after waiting 10 seconds (`general.wait_track_ready_ms`):

- HTTP-TS disconnects and is handled as a failed pull: if this is the first time the proxy is added and `force=1` was not given, the proxy is deleted. In other cases it reconnects.
- HLS currently does not necessarily disconnect and may stay in the connecting state. You need to delete it with `delStreamProxy` and add it again.

## Latency

The latency of an HLS pull comes mainly from two places: it is behind by the duration of the whole list from the start, plus the time the origin server takes to cut segments. HTTP-TS has neither. Both go through the `HlsDemuxer` buffer, which adds about 3 seconds when the network is stable. When the origin server delivers a lot of data at once, for example the GOP cache right after connecting, or a resend after a stall, the extra part stays in the buffer. It does not catch up on its own until the buffer exceeds 30 seconds and drops to 15 seconds.

For latency in other stages, see [Where latency comes from](/reference/architecture/frame_path#where-latency-comes-from).

## Related classes

|            Class            | Location   | Role                                                                                                  |
| :-------------------------: | :--------- | :---------------------------------------------------------------------------------------------------- |
| `HlsPlayer`, `HlsPlayerImp` | `src/Http` | Refresh the m3u8, download segments, detect disconnects                                               |
|         `HlsParser`         | `src/Http` | Parses the m3u8                                                                                       |
|  `TsPlayer`, `TsPlayerImp`  | `src/Http` | HTTP-TS client                                                                                        |
|       `HttpTSPlayer`        | `src/Http` | Downloads a piece of TS, HLS uses it to download segments                                             |
|        `HlsDemuxer`         | `src/Http` | Waits for tracks to be ready, buffers frames and releases them by timestamp, defined in `HlsPlayer.h` |
|  `DecoderImp`, `TSDecoder`  | `src/Rtp`  | Split TS into frames, shared with SRT and RTP input                                                   |
