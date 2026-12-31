---
title: Guide
---

## A high-performance, carrier-grade streaming media server framework based on C++11

[![badge](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/LICENSE)
[![badge](https://img.shields.io/badge/language-c++-red.svg)](https://en.cppreference.com/)
[![badge](https://img.shields.io/badge/platform-linux%20|%20macos%20|%20windows-blue.svg)](https://github.com/ZLMediaKit/ZLMediaKit)
[![badge](https://img.shields.io/badge/PRs-welcome-yellow.svg)](https://github.com/ZLMediaKit/ZLMediaKit/pulls)

[![badge](https://github.com/ZLMediaKit/ZLMediaKit/actions/workflows/android.yml/badge.svg)](https://github.com/ZLMediaKit/ZLMediaKit)
[![badge](https://github.com/ZLMediaKit/ZLMediaKit/actions/workflows/linux.yml/badge.svg)](https://github.com/ZLMediaKit/ZLMediaKit)
[![badge](https://github.com/ZLMediaKit/ZLMediaKit/actions/workflows/macos.yml/badge.svg)](https://github.com/ZLMediaKit/ZLMediaKit)
[![badge](https://github.com/ZLMediaKit/ZLMediaKit/actions/workflows/windows.yml/badge.svg)](https://github.com/ZLMediaKit/ZLMediaKit)

[![badge](https://github.com/ZLMediaKit/ZLMediaKit/actions/workflows/docker.yml/badge.svg)](https://hub.docker.com/r/zlmediakit/zlmediakit/tags)
[![badge](https://img.shields.io/docker/pulls/zlmediakit/zlmediakit)](https://hub.docker.com/r/zlmediakit/zlmediakit/tags)

## Project Positioning

ZLMediaKit is a general-purpose streaming media server and development framework. It can be used for live streaming, video on demand, real-time audio and video, streaming media distribution and relay, IoT, video surveillance and other scenarios. It is not limited to any industry.

- Cross-platform streaming media solution for mobile and embedded systems.
- Commercial-grade streaming media server.
- SDK for secondary development in network programming.

## Project Features

- Long established as a mature, commercial-grade server: the project has been in continuous development since 2017, with more than 4,700 commits and more than 170 contributors so far. The code has passed long and extensive stability and performance tests. Several of the world's large technology companies use it in internal systems and external services, and it has been proven in commercial production for years.
- Developed with C++11 and avoids raw pointers. The code is stable and reliable, with high performance.
- Supports multiple protocols (RTSP/RTMP/HLS/HTTP-FLV/WebSocket-FLV/GB28181/HTTP-TS/WebSocket-TS/HTTP-fMP4/WebSocket-fMP4/MP4/WebRTC/SRT/DASH) and conversion between them.
- Developed with multiplexing, multithreading and asynchronous network IO. It has high concurrency performance and supports a massive number of client connections.
- Supports all platforms: linux, macos, ios, android and windows.
- Supports instruction set platforms such as x86, arm, risc-v, mips, Loongson and Sunway.
- Supports instant playback start and very low latency ([within 500 ms, as low as 100 ms](/reference/test/delay_test)).
- Provides a complete standard [C API](https://github.com/ZLMediaKit/ZLMediaKit/tree/master/api/include) that you can use as an SDK or call from other languages.
- Provides a complete [MediaServer](https://github.com/ZLMediaKit/ZLMediaKit/tree/master/server) server that you can deploy directly as a commercial server without any development.
- Provides a complete [restful api](/guide/media_server/restful_api) and [web hook](/guide/media_server/web_hook_api) that support rich business logic.
- Connects the protocol stacks of live streaming, real-time audio and video, and GB28181, with complete support for RTSP/RTMP.
- Fully supports H265/H264/AAC/G711/OPUS, and supports codecs such as MP3/VP8/VP9/AV1. JPEG/H266/ADPCM/SVAC/G722/G723/G729/MP2 are partly supported.
- Complete functions, including clustering, on demand protocol conversion, on demand push and pull, playing before pushing, and continue pushing after a disconnect.
- Extreme performance: 100,000-level players and 100 Gb/s-level IO bandwidth on a single machine.
- Excellent experience: [exclusive features](/reference/documents/exclusive_features)
- [Who is using zlmediakit?](https://github.com/ZLMediaKit/ZLMediaKit/issues/511)
- Fully supports ipv6 networks

## Feature List

### Overview of Features

```mermaid
---
title: Features
---
flowchart TD
    A[RTMP] -->|PUSH OR PULL| B(Incoming streaming protocol)
    AA[RTSP] -->|PUSH OR PULL| B
    AAA[HTTP-TS/HTTP-FLV/HLS] -->|PULL| B
    AAAA[MP4 file] -->|LOAD| B
    GB28181[GB28181] -->|PUSH| B
    WEBRTC[WEBRTC] -->|PUSH OR PULL| B
    SRT[SRT] -->|PUSH OR PULL| B
    EHOME[EHOME] -->|PUSH| B
    INPUT_OTHER[Other protocol] -->|PULL VIA FFMPEG| B
    B --> C{ZLMediaKit}
    C -->D[Output streaming protocol]
    D --> PUSHSTREAM[Push streaming]
    D-->MP4RECORD(MP4 recording)
    D-->WEBRTCPLAY(WEBRTC)
    D -->LIVESTREAM[Live stream]
    D-->SRTPLAY(SRT play)
    D-->VOD(VOD)
    LIVESTREAM-->RTSP(RTSP Live)
    LIVESTREAM-->FLV_LIVE(FLV Live)
    LIVESTREAM-->HLS_LIVE(HLS-TS/HLS-FMP4 Live)
    LIVESTREAM-->TS_LIVE(TS Live)
    LIVESTREAM-->FMP4_LIVE(FMP4 Live)
    LIVESTREAM-->DASH_LIVE(DASH Live)
    PUSHSTREAM-->RTSP_PUSH(RTSP)
    PUSHSTREAM-->RTMP_PUSH(RTMP)
    PUSHSTREAM-->GB28181_PUSH(GB28181)
    PUSHSTREAM-->SRT_PUSH(SRT)
    PUSHSTREAM-->WEBRTC_PUSH(WEBRTC)
    FLV_LIVE-->RTMP_P(RTMP)
    FLV_LIVE-->HTTP_FLV_P(HTTP-FLV)
    FLV_LIVE-->WEBSOCKET_FLV_P(WEBSOCKET-FLV)
    TS_LIVE-->HTTP_TS_P(HTTP-TS)
    TS_LIVE-->WEBSOCKET_TS_P(WEBSOCKET-TS)
    FMP4_LIVE-->HTTP_FMP4_P(HTTP-FMP4)
    FMP4_LIVE-->WEBSOCKET_FMP4_P(WEBSOCKET-FMP4)
```

- RTSP\[S]

  - RTSP\[S] server, supports RTMP/MP4/HLS to RTSP\[S] conversion, supports devices such as Amazon echo show
  - RTSP\[S] player, supports RTSP proxy, supports generating silent audio
  - RTSP\[S] push client and server
  - Supports the four RTP transport modes `rtp over udp` `rtp over tcp` `rtp over http` `rtp multicast`
  - Server and client fully support Basic/Digest login authentication, with a fully asynchronous and configurable authentication interface
  - Supports H265
  - The server supports RTSP push (including `rtp over udp` and `rtp over tcp`)
  - Supports the H264/H265/AAC/G711/OPUS/MJPEG/MP3/VP8/VP9/AV1/MP2 codecs. Other codecs can be forwarded but cannot go through protocol conversion

- RTMP\[S]

  - RTMP\[S] playback server, supports RTSP/MP4/HLS to RTMP conversion
  - RTMP\[S] publishing server, supports recording of published streams
  - RTMP\[S] player, supports RTMP proxy, supports generating silent audio
  - RTMP\[S] push client
  - Supports http\[S] -flv live server
  - Supports http\[S] -flv live player
  - Supports websocket-flv live streaming
  - Supports the H264/H265/AAC/G711/OPUS/MP3/VP8/VP9/AV1 codecs. Other codecs can be forwarded but cannot go through protocol conversion
  - Supports [RTMP-H265](https://github.com/ksvc/FFmpeg/wiki)
  - Supports [RTMP-OPUS](/reference/resources/rtmp_support_for_h265_and_opus)
  - Supports [enhanced-rtmp(H265/VP8/VP9/AV1/OPUS)](https://github.com/veovera/enhanced-rtmp)

- HLS
  - Supports generating HLS files (mpegts/fmp4), with a built-in HTTP file server
  - With cookie tracking, HLS playback can be treated like a long connection, which makes on demand HLS pull, playback statistics and similar functions possible
  - Supports an HLS player, supports pulling HLS and converting it to rtsp/rtmp/mp4
  - Supports DASH live output based on fmp4 segments (`dash.mpd`, requires `enable_hls_fmp4`)
  - Supports the H264/H265/AAC/G711/OPUS/MP3/VP8/VP9/AV1/MP2 codecs
  - Supports multi-track mode (see "Others" below)
- TS
  - Supports http\[S] -ts live streaming
  - Supports ws\[S] -ts live streaming
  - Supports the H264/H265/AAC/G711/OPUS/MP3/VP8/VP9/AV1/MP2 codecs
  - Supports multi-track mode (see "Others" below)
- fMP4

  - Supports http\[S] -fmp4 live streaming
  - Supports ws\[S] -fmp4 live streaming
  - Supports the H264/H265/AAC/G711/OPUS/MJPEG/MP3/VP8/VP9/AV1/MP2 codecs
  - Supports multi-track mode (see "Others" below)

- HTTP\[S] and WebSocket

  - The server supports `directory index generation`, `file download`, `form submission requests`
  - The client provides a `file downloader (with resume support)`, an `API requester` and a `file uploader`
  - Complete HTTP API server, which you can use as a web backend development framework
  - Supports cross-origin access
  - Supports http client and server cookies
  - Supports WebSocket server and client
  - Supports authentication for http file access

- GB28181 and RTP push

  - Supports a UDP/TCP RTP (PS/TS/ES) push server, which can convert to protocols such as RTSP/RTMP/HLS
  - Supports an rtp push client that converts from protocols such as RTSP/RTMP/HLS, supports TCP/UDP mode, provides the corresponding restful api, and supports active and passive modes
  - Supports the H264/H265/AAC/G711/OPUS/MP3/VP8/VP9/AV1 codecs
  - Supports es/ps/ts/ehome rtp push
  - Supports es/ps/ts rtp relay push
  - Supports GB28181 active pull mode
  - Supports two-way voice talk
  - Supports multi-track mode (see "Others" below)

- MP4 VOD playback and recording
  - Supports recording to FLV/HLS/MP4
  - RTSP/RTMP/HTTP-FLV/WS-FLV support VOD playback of MP4 files, with seek
  - HTTP-TS/HTTP-fMP4/WebRTC can also play MP4 files on demand
  - Supports the H264/H265/AAC/G711/OPUS/MP3/VP8/VP9/AV1 codecs
  - Supports multi-track mode (see "Others" below)
- WebRTC
  - Supports WebRTC push and conversion to other protocols
  - Supports WebRTC playback and conversion from other protocols to WebRTC
  - Supports two-way echo test
  - Supports simulcast push
  - Supports uplink and downlink rtx/nack packet loss retransmission
  - **Supports single port, multithreading and client network connection migration (the only one in open source)**.
  - Supports TWCC rtcp dynamic bitrate adjustment
  - Supports remb/pli/sr/rr rtcp
  - Supports rtp extension parsing
  - Supports GOP buffering, so webrtc playback starts instantly
  - Supports datachannel
  - Supports webrtc over tcp mode
  - Very good nack and jitter buffer algorithms with excellent resistance to packet loss
  - Supports the whip/whep protocols
  - Codec negotiation priority is set with `rtc.preferredCodecA` and `rtc.preferredCodecV` (default PCMA/PCMU/OPUS/AAC and H264/H265/AV1/VP9/VP8)
  - [Supports ice-full, pulling and pushing as a webrtc client, and p2p mode](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/webrtc/USAGE.md)
- [SRT support](/guide/protocol/srt)

  - Supports an SRT push and playback server (ts container)
  - Supports pulling and pushing as an SRT client

- Others
  - Supports rich restful api and web hook events
  - Multiple tracks: each stream has at most 2 tracks by default (`max_track`, can be adjusted in the `on_publish` hook); at most 16 for mp4 VOD playback and for pulled HLS/TS streams
  - Supports simple telnet debugging (off by default, enable it with `shell.port`)
  - Supports hot reloading of the configuration file and ssl certificates (send the `SIGHUP` signal on non-Windows platforms)
  - Supports events such as traffic statistics and push/pull authentication
  - Supports virtual hosts, which can isolate different domain names
  - Supports on demand pull, and stops pulling automatically when nobody is watching
  - Supports playing before pushing, which increases the success rate of opening the picture when a push has just started
  - Provides a complete and powerful c api sdk
  - Supports an FFmpeg pull proxy for streams of any format
  - Supports an http api that generates and returns real-time snapshots
  - Supports demuxing and protocol conversion on demand: protocol conversion starts only when someone is watching, which lowers CPU usage
  - Supports cluster deployment in origin pull mode. Origin pull supports rtsp/rtmp/hls/http-ts/http-flv, edge servers support hls, and there can be several origin servers (pulled in round robin)
  - After an rtsp/rtmp/webrtc push is disconnected abnormally, it can reconnect and continue pushing within the timeout, and players do not notice

## How to build

**Before you build, be sure to read the wiki carefully and follow [Quick Start](/tutorial)!!!**

## How to use

You can use ZLMediaKit in three ways:

- 1. Use the c api as an SDK, see [here](https://github.com/ZLMediaKit/ZLMediaKit/tree/master/api/include).
- 2. Use it as a standalone streaming media server. If you do not want to do c/c++ development, see [restful api](/guide/media_server/restful_api) and [web hook](/guide/media_server/web_hook_api).
- 3. If you want to do c/c++ development and add business logic and functions, see the [test programs](https://github.com/ZLMediaKit/ZLMediaKit/tree/master/tests) here.

## Docker image

You can download a prebuilt image from Docker Hub and start it:

```bash
#This image is built and pushed automatically by github continuous integration and stays up to date with the code (master branch)
docker run -id -p 1935:1935 -p 8080:80 -p 8443:443 -p 8554:554 -p 10000:10000 -p 10000:10000/udp -p 8000:8000 -p 8000:8000/udp -p 9000:9000/udp zlmediakit/zlmediakit:master
```

You can also build the image from the Dockerfile:

```bash
bash build_docker_images.sh -t build -m Release
```
