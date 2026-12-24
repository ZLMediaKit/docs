---
title: Push and Playback Testing
sidebar:
  order: 6
---

## Push Testing

ZLMediaKit supports rtsp/rtmp/rtp/srt/webrtc push. You usually test pushing with obs/ffmpeg. These FFmpeg push commands are supported:

- 1. Push with rtsp

```bash
# h264 push
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtsp -rtsp_transport tcp rtsp://127.0.0.1/live/test
# h265 push
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f rtsp -rtsp_transport tcp rtsp://127.0.0.1/live/test
# rtp over udp push
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtsp -rtsp_transport udp rtsp://127.0.0.1/live/test
```

- 2. Push with rtmp

```bash
# If FFmpeg is not installed, you can also push with obs
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f flv rtmp://127.0.0.1/live/test
# h265 push (enhanced-rtmp), requires FFmpeg 6.1 or later
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f flv rtmp://127.0.0.1/live/test
# av1 push (enhanced-rtmp), requires FFmpeg 6.1 or later with an av1 encoder
ffmpeg -re -i "/path/to/test.mp4" -vcodec libsvtav1 -acodec aac -f flv rtmp://127.0.0.1/live/test
```

To push RTMP-H265 (the Chinese extension) with an old FFmpeg version, compile it as described in this article: https://github.com/ksvc/FFmpeg/wiki/hevcpush . For details, see [RTMP support for H265 and OPUS](/reference/resources/rtmp_support_for_h265_and_opus).

- 3. Push with rtp

```bash
# h264 push
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
# h265 push
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
```

When you push rtp to `rtp_proxy.port` (default 10000), the app name is `rtp` and the stream ID is the rtp ssrc (hexadecimal). To set the stream ID, use the `openRtpServer` endpoint, see [restful api](/guide/media_server/restful_api).

- 4. Push with srt

```bash
# Only ts muxing is supported; the url contains characters such as #, so put it in quotes
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f mpegts "srt://127.0.0.1:9000?streamid=#!::r=live/test,m=publish"
```

In obs, enter `srt://127.0.0.1:9000?streamid=#!::r=live/test,m=publish` as the push URL. See [SRT](/guide/protocol/srt) for details.

- 5. Push with webrtc
  - Open the bundled test page `http://127.0.0.1/webrtc/` in a browser and select push (`push`). Browsers usually allow camera and microphone capture only over https or on a local address.
  - For a publisher that supports WHIP, enter `http://127.0.0.1/index/api/whip?app=live&stream=test` as the server URL.

See [WebRTC](/guide/protocol/webrtc) for details.

For rtsps and rtmps push URLs, change the protocol to `rtsps://` or `rtmps://` and add the port. You need to set `rtsp.sslport` and `rtmp.sslport` first (0 in the default configuration, which means not listening).

## Log Observation

If the push succeeds, a log like this is printed:

```bash
2026-01-01 12:00:00.000 I [MediaServer] [1234-event poller 0] MediaSource.cpp:515 emitEvent | 媒体注册:rtsp://__defaultVhost__/live/test
```

(`媒体注册` means "media registered".)

The related strings in the log mean:

```bash
rtsp://__defaultVhost__/live/test
 ^           ^           ^    ^
schema     vhost        app stream_id
```

Each enabled protocol prints its own line (`rtsp`, `rtmp`, `ts`, `fmp4`, `hls` and so on).

## Playback URL

Follow the [play URL rules](/guide/media_server/play_url_rules) to play the stream you pushed above.
