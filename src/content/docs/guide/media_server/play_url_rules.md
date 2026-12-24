---
title: Playing URL Rules
sidebar:
  order: 5
---

## 1. Components of a URL

Take `rtsp://somedomain.com:554/live/0?token=abcdefg&field=value` as an example. The URL has these parts:

- `Protocol (schema)`: the rtsp protocol, default port 554
- `Virtual host (vhost)`: somedomain.com. This field can be a domain name or an IP. If it is an IP, the virtual host is `__defaultVhost__`
- `Server port (port)`: 554. If you give no port, the default port of the protocol is used
- `App name (app)`: live
- `Stream ID (streamid)`: 0
- `Parameters (args)`: token=abcdefg&field=value

## 2. Stream Media Source in ZLMediaKit

In ZLMediaKit, a stream media source is a data object that can be used for functions such as live forwarding and push forwarding. This project calls it `MediaSource`. There are currently 5 types of stream media sources: `RtspMediaSource`, `RtmpMediaSource`, `HlsMediaSource`, `TSMediaSource` and `FMP4MediaSource`. `HlsMediaSource` has two schemas: `hls` (mpegts segments) and `hls.fmp4` (fmp4 segments).

Four elements (called the 4-tuple below) locate a stream media source:

- `Protocol (schema)`
- `Virtual host (vhost)`
- `App name (app)`
- `Stream ID (streamid)`

`RtspMediaSource` supports rtsp playback, rtsp push, webrtc playback and webrtc push.

`RtmpMediaSource` supports rtmp push/playback, http-flv playback and ws-flv playback.

`HlsMediaSource` supports HLS playback, and `hls.fmp4` also supports DASH playback.

`TSMediaSource` supports http-ts playback, ws-ts playback and srt playback.

`FMP4MediaSource` supports http-fmp4 playback and ws-fmp4 playback.

Each playback method is controlled by a protocol conversion switch (in the `[protocol]` section of the configuration file; you can also set it for a single stream in the `on_publish` hook, `addStreamProxy` and so on):

| Playback method               | schema     | Switch            | Default |
| ----------------------------- | ---------- | ----------------- | :-----: |
| rtsp, rtsps, webrtc           | `rtsp`     | `enable_rtsp`     |    1    |
| rtmp, rtmps, http-flv, ws-flv | `rtmp`     | `enable_rtmp`     |    1    |
| HLS (mpegts)                  | `hls`      | `enable_hls`      |    1    |
| HLS (fmp4), DASH              | `hls.fmp4` | `enable_hls_fmp4` |    0    |
| http-ts, ws-ts, srt           | `ts`       | `enable_ts`       |    1    |
| http-fmp4, ws-fmp4            | `fmp4`     | `enable_fmp4`     |    1    |

:::note
rtsp and rtmp pushes use direct proxy mode by default (`rtsp.directProxy`, `rtmp.directProxy`). In this case, the stream media source with the same protocol as the push is not controlled by `enable_rtsp`/`enable_rtmp`.
:::

## 3. Playback URLs Corresponding to the Stream Media Source

Suppose there is a `RtspMediaSource` with the 4-tuple `rtsp (always rtsp for RtspMediaSource)`, `somedomain.com`, `live`, `0`.
The URLs to play this stream media source are:

- `rtsp://somedomain.com/live/0`
- `rtsps://somedomain.com/live/0`
- `rtsp://127.0.0.1/live/0?vhost=somedomain.com`
- `rtsps://127.0.0.1/live/0?vhost=somedomain.com`

:::note

- Virtual hosts are off by default (`general.enableVhost=0`). All streams then belong to `__defaultVhost__`, and the domain name and the `vhost` parameter in the URL do not affect the stream lookup. The URLs with `somedomain.com` on this page require `general.enableVhost=1`.
- In the default configuration file, `rtsp.sslport` and `rtmp.sslport` are 0 (not listening). Set the ports before you use rtsps or rtmps (the usual values are 322 and 19350). https and wss use `http.sslport` (default 443).

:::

If there is a `RtmpMediaSource` with the 4-tuple `rtmp (always rtmp for RtmpMediaSource)`, `somedomain.com`, `live`, `0`,
the URLs to play this stream media source are:

- `rtmp://somedomain.com/live/0`
- `rtmps://somedomain.com/live/0`
- `rtmp://127.0.0.1/live/0?vhost=somedomain.com`
- `rtmps://127.0.0.1/live/0?vhost=somedomain.com`

A stream media source of the rtmp type also supports `http-flv` and `websocket` live streaming. The URLs are:

:::caution[In old code the flv live suffix is .flv. Only new code changed it to .live.flv]

:::

- `http://somedomain.com/live/0.live.flv`
- `https://somedomain.com/live/0.live.flv`
- `http://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `https://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `ws://somedomain.com/live/0.live.flv`
- `wss://somedomain.com/live/0.live.flv`
- `ws://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `wss://127.0.0.1/live/0.live.flv?vhost=somedomain.com`

ZLMediaKit also usually converts rtsp and rtmp stream media sources into each other, and into hls/http-ts/ws-ts/http-fmp4/ws-fmp4. The playback URLs are:

- HLS(mpegts)

  - `http://somedomain.com/live/0/hls.m3u8`
  - `https://somedomain.com/live/0/hls.m3u8`
  - `http://127.0.0.1/live/0/hls.m3u8?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/hls.m3u8?vhost=somedomain.com`

- HLS(fmp4) (requires `enable_hls_fmp4=1`)

  - `http://somedomain.com/live/0/hls.fmp4.m3u8`
  - `https://somedomain.com/live/0/hls.fmp4.m3u8`
  - `http://127.0.0.1/live/0/hls.fmp4.m3u8?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/hls.fmp4.m3u8?vhost=somedomain.com`

- DASH (requires `enable_hls_fmp4=1`, shares the segment files with HLS(fmp4))

  - `http://somedomain.com/live/0/dash.mpd`
  - `https://somedomain.com/live/0/dash.mpd`
  - `http://127.0.0.1/live/0/dash.mpd?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/dash.mpd?vhost=somedomain.com`

- SRT (requires `enable_ts=1` and the build option `ENABLE_SRT`, default port `srt.port=9000` (udp))

  - `srt://somedomain.com:9000?streamid=#!::h=somedomain.com,r=live/0`
  - `srt://127.0.0.1:9000?streamid=#!::h=somedomain.com,r=live/0`

  SRT uses `streamid` to select the stream: `r` is `app name/stream ID`, `h` is the virtual host, `m=publish` means push and no `m` means playback. Other key-value pairs are used as authentication parameters. The URL contains characters such as `#`, so put it in quotes on the command line.

- HTTP-TS/WS-TS (the suffix is .live.ts, to avoid a conflict with hls)

  - `http://somedomain.com/live/0.live.ts`
  - `https://somedomain.com/live/0.live.ts`
  - `http://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `https://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `ws://somedomain.com/live/0.live.ts`
  - `wss://somedomain.com/live/0.live.ts`
  - `ws://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `wss://127.0.0.1/live/0.live.ts?vhost=somedomain.com`

- HTTP-fMP4/WS-fMP4 (the suffix is .live.mp4, to avoid a conflict with mp4 VOD playback)
  - `http://somedomain.com/live/0.live.mp4`
  - `https://somedomain.com/live/0.live.mp4`
  - `http://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `https://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `ws://somedomain.com/live/0.live.mp4`
  - `wss://somedomain.com/live/0.live.mp4`
  - `ws://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `wss://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`

In general, all the URLs above work in ZLMediaKit, because ZLMediaKit converts stream media sources by default. HLS(fmp4) and DASH are off by default, and rtsps/rtmps do not listen on a port by default. Turn them on as described above.

http(s) and ws(s) live URLs can also leave out suffixes such as `.live.flv` and use the `schema` parameter to select the type of stream media source, for example `http://somedomain.com/live/0?schema=rtmp` (http-flv), `?schema=ts`, `?schema=fmp4`.

## 4. Video-on-Demand URL

VOD playback in ZLMediaKit usually uses mp4 files. We recommend http mp4 VOD playback: it is the simplest, and the server does not need to demultiplex the mp4 file. ZLMediaKit also supports mp4 VOD playback over rtsp, rtmp, http-flv, websocket-flv, http-ts, http-fmp4, webrtc and srt (requires the build option `ENABLE_MP4`).
The URLs are similar to the live URLs, so they are not repeated here. Only the differences are described.

- ZLMediaKit restricts the app name for VOD playback. The default is `record` (setting `record.appName`).
- VOD playback that needs the server to demultiplex the file (rtsp, rtmp, `.live.flv` and so on) reads files from the recording root directory `protocol.mp4_save_path` (default `./mp4_root`). http file download reads from the http root directory `http.rootPath` (default `./www`). The two directories are different by default. Relative paths are based on the directory of the MediaServer executable.
- Suppose `mp4_save_path` and `http.rootPath` point to the same directory (`www` in this example) and the path of an mp4 file is `www/record/0.mp4`. The VOD playback URLs are then:
  - `rtsp://somedomain.com/record/0.mp4`
  - `rtmp://somedomain.com/record/0.mp4`
  - `http://somedomain.com/record/0.mp4` (this is generic http file VOD playback, the server does not need to demultiplex the file)
  - `http://somedomain.com/record/0.mp4.live.flv` (this is http-flv live streaming, not http VOD playback, the server needs to demultiplex the file)
  - `ws://somedomain.com/record/0.mp4.live.flv`
  - `http://somedomain.com/record/0.mp4.live.ts` (this is http-ts live streaming, not http VOD playback, the server needs to demultiplex the file)
  - `ws://somedomain.com/record/0.mp4.live.ts`
  - `http://somedomain.com/record/0.mp4.live.mp4` (this is http-fmp4 live streaming, not http VOD playback, the server needs to demultiplex the file)
  - `ws://somedomain.com/record/0.mp4.live.mp4`
  - `srt://somedomain.com:9000?streamid=#!::h=somedomain.com,r=record/0.mp4`
- If virtual hosts are on, put the VOD file at `www/somedomain.com/record/0.mp4`.
- The mp4 files recorded by ZLMediaKit are at `mp4_save_path/record/<app name>/<stream ID>/<date>/<file name>.mp4`. The VOD playback URL looks like `rtmp://somedomain.com/record/live/0/2026-01-01/2026-01-01-10-00-00-0.mp4`.
- Folder VOD playback: if the playback path is a folder, ZLMediaKit loads all mp4 files in this folder (including its subfolders) and plays them one after another, in the dictionary order of their paths. It works the same way as a single mp4 file, and you can seek over the total duration. For example, if the recordings are in the folder `mp4_save_path/record/live/test/2026-01-01/`, the VOD urls are:
  - `rtsp://somedomain.com/record/live/test/2026-01-01`
  - `rtmp://somedomain.com/record/live/test/2026-01-01`
  - `http://somedomain.com/record/live/test/2026-01-01.live.flv`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.flv`
  - `http://somedomain.com/record/live/test/2026-01-01.live.ts`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.ts`
  - `http://somedomain.com/record/live/test/2026-01-01.live.mp4`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.mp4`
- mp4 VOD playback does not generate HLS or DASH.
- Several players of the same VOD URL share one stream media source. Pause and seek affect all of them. The VOD source closes automatically when nobody is watching. The stream ends when the file has been read. With `record.fileRepeat=1` it plays in a loop.

Seeking and playback speed:

| Method   | Usage                                                                                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| rtsp     | `Range: npt=<seconds>-` in the `PLAY` request seeks, `Scale` sets the speed                                                                                                                                     |
| rtmp     | seek command (in milliseconds), pause command                                                                                                                                                                   |
| http-flv | URL parameter `starPts` (in milliseconds, note the spelling): drops data with a timestamp below this value. It does not jump: VOD playback still reads at normal speed up to this position before output starts |
| HTTP API | `seekRecordStamp`, `setRecordSpeed`, see [restful api](/guide/media_server/restful_api)                                                                                                                         |
| http mp4 | Standard http `Range` request                                                                                                                                                                                   |

To play an mp4 file at any path, use the `loadMP4File` endpoint.

## 5. WebRTC Push/Pull

`webrtc` playback differs from the methods above. The webrtc protocol does not define a signaling protocol, and users implement the `sdp+icecandidate` exchange themselves. So `webrtc` has no standard player, and you need to implement playback with js or a native sdk. (WHIP/WHEP are common signaling protocols. Players and publishers that support them can be used directly.)

`zlmediakit` exchanges `webrtc sdp+icecandidate` with `http post`. The endpoint is `/index/api/webrtc`. It takes the `offer sdp` in the post content, and takes the `app` and `stream` of the media source 4-tuple in the url query parameters. The http protocol already supports `vhost`, so you do not need to give `vhost` separately. In `zlmediakit`, `webrtc` can be seen as another form of the rtsp protocol. Push and playback of both use the same data source, `RtspMediaSource`.

For webrtc push, the http post URL that exchanges `webrtc sdp+icecandidate` looks like this: `http://127.0.0.1/index/api/webrtc?app=live&stream=test&type=push`

For webrtc playback, the http post URL that exchanges `webrtc sdp+icecandidate` looks like this: `http://127.0.0.1/index/api/webrtc?app=live&stream=test&type=play`.

`ZLMediaKit` also supports the standard WHIP (push) and WHEP (playback) protocols. The request body is the offer sdp. On success it returns 201 and the answer sdp:

- WHIP push: `http://127.0.0.1/index/api/whip?app=live&stream=test`
- WHEP playback: `http://127.0.0.1/index/api/whep?app=live&stream=test`

The zlmediakit project includes a webrtc test player/publisher. After you start zlmediakit, open `http://127.0.0.1/webrtc/` in a browser.

zlmediakit also supports playing mp4 files with webrtc. The http post URL looks like this: `http://127.0.0.1/index/api/webrtc?app=record&stream=test.mp4&type=play`.

webrtc media transport uses `rtc.port` (udp) and `rtc.tcpPort` (tcp) by default, both 8000. If the server is behind NAT, set `rtc.externIP`. See [WebRTC](/guide/protocol/webrtc) for details.

## 6. URL Parameters

ZLMediaKit reads the string after the question mark in a URL as URL parameters, in the same format as http. The parameter `vhost` is built into ZLMediaKit and sets the vhost.
URL parameters are mainly used for playback and push authentication. When a hook API is triggered, these parameters are sent to the third-party business server.

In addition, http(s) and ws(s) live streaming reads the `schema` parameter (see section 3), and http-flv reads the `starPts` parameter (see section 4).
