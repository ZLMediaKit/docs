---
title: Overall architecture
sidebar:
  order: 1
---

This page is for people who want to read the code, debug a problem or build on top of ZLMediaKit. It explains what parts ZLMediaKit consists of, which directory holds the code, and how the parts depend on each other. If you only want to deploy and use it, [Quick Start](/guide/install/start) is enough.

The content matches the master branch of 2026-12-29 (commit `8f3293b`). The text only names directories, files and classes. Search the source for a name to find it.

## Three concepts to learn first

After ZLMediaKit receives a stream, it muxes it into the formats of several protocols and then distributes them to players. The whole process is built around three classes:

|   Concept    |     Class     | Description                                                                                                                                                                                                                            |
| :----------: | :-----------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|    Frame     |    `Frame`    | One frame of audio or video, with a codec type and a timestamp. For H264 and H265, it is usually one NALU                                                                                                                              |
|    Track     |    `Track`    | One audio track or one video track. It keeps the information needed for decoding, such as SPS/PPS, sample rate and channel count                                                                                                       |
| Media source | `MediaSource` | One playable stream, identified by protocol, vhost, app and stream together. A stream converted to several protocols has that many media sources. For example, `rtsp` and `rtmp` each have one, and each player takes the one it needs |

The work of converting one protocol to other protocols is concentrated in one class, `MultiMediaSourceMuxer`: it receives frames, passes them to the muxer of each protocol, and the muxed result is written into the matching media source. So, for both push and pull, to add a new input protocol you only need to turn the received data back into frames and pass them to it. Then the stream can be converted to the other enabled protocols. The [next page](/reference/architecture/frame_path) explains this process step by step. After that, each input method has its own chapter.

## Layers

```mermaid
flowchart TB
    subgraph L1["External interfaces"]
        direction LR
        A1["HTTP API"] ~~~ A2["Web Hook"] ~~~ A3["Python plugin"] ~~~ A4["C API"]
    end
    subgraph L2["Protocol I/O"]
        direction LR
        B1["RTSP, RTMP<br/>HTTP"] ~~~ B2["WebRTC, SRT"] ~~~ B3["GB28181, RTP"] ~~~ B4["Pull, push out"]
    end
    subgraph L3["Media core"]
        direction LR
        C1["Frames and tracks"] ~~~ C2["Protocol<br/>conversion"] ~~~ C3["Media sources"] ~~~ C4["Recording<br/>and VOD"]
    end
    subgraph L4["Base library"]
        direction LR
        D1["Threads and<br/>event loop"] ~~~ D2["Network I/O"] ~~~ D3["Event<br/>broadcast"] ~~~ D4["Ring buffer"]
    end
    L1 --> L2 --> L3 --> L4
```

The arrows mean that an upper layer uses the layer below. The base library at the bottom is ZLToolKit. The layers are divided by responsibility, and the build does not enforce them: the directories under `src/` are compiled into the same static library and can reference each other.

## Build modules

|     Module     | Directory              | Purpose                                                                                                                  | Depends on                                                |
| :------------: | :--------------------- | :----------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------- |
|   ZLToolKit    | `3rdpart/ZLToolKit`    | Threads, networking, timers, logging, event broadcast, ring buffer                                                       | No required dependency; TLS needs OpenSSL                 |
| mov, flv, mpeg | `3rdpart/media-server` | Reading and writing MP4, PS and TS, and parsing some codec configurations                                                | None                                                      |
|  `zlmediakit`  | `src/`                 | Core library: RTSP, RTMP, HTTP and RTP protocols, protocol conversion, recording, pulling and pushing out                | ZLToolKit, jsoncpp, the three libraries in the row above  |
|  `ext-codec`   | `ext-codec/`           | Parsing of the codec formats, and their packing and unpacking in RTP and RTMP. Each codec is a plugin                    | `zlmediakit`                                              |
|     `srt`      | `srt/`                 | SRT protocol                                                                                                             | `zlmediakit`                                              |
|    `webrtc`    | `webrtc/`              | WebRTC protocol, including ICE, datachannel and the WHIP/WHEP client. The WHIP/WHEP server API is in `server/WebApi.cpp` | `zlmediakit`, OpenSSL, libsrtp; datachannel needs usrsctp |
|    `mk_api`    | `api/`                 | C API, called by other languages or programs                                                                             | All of the above                                          |
| `MediaServer`  | `server/`              | Server program you can deploy directly. It includes the HTTP API, Web Hook and Python plugin                             | All except `mk_api`                                       |

For the build switches of each feature, see [Quick Start](/guide/install/start).

## Directories in `src/`

|  Directory   | Responsibility                                                                    | Class to start from                                   |
| :----------: | :-------------------------------------------------------------------------------- | :---------------------------------------------------- |
|   `Common`   | Media source, protocol conversion, timestamp fixing, config and event definitions | `MediaSource`, `MultiMediaSourceMuxer`, `MediaSink`   |
| `Extension`  | Definitions of frames and tracks, registration and lookup of codec plugins        | `Frame`, `Track`, `Factory`                           |
|    `Rtmp`    | RTMP server, push and pull clients, FLV muxing                                    | `RtmpSession`, `RtmpMediaSource`, `FlvMuxer`          |
|    `Rtsp`    | RTSP server, push and pull clients, SDP handling                                  | `RtspSession`, `RtspMediaSource`                      |
|    `Rtp`     | Receives and sends GB28181 RTP streams, parses the PS and TS in them              | `RtpServer`, `RtpProcess`, `RtpSender`                |
|    `Rtcp`    | Parsing and generation of RTCP packets, packet loss statistics                    | `RtcpContext`                                         |
|    `Http`    | HTTP and WebSocket servers, HLS and HTTP-TS pull                                  | `HttpSession`, `HttpFileManager`, `HlsPlayer`         |
| `TS`, `FMP4` | Media sources for TS and fMP4 live streaming                                      | `TSMediaSource`, `FMP4MediaSource`                    |
|   `Record`   | HLS and DASH segments, MP4 recording and video on demand                          | `Recorder`, `HlsMakerImp`, `MP4Recorder`, `MP4Reader` |
|   `Player`   | Unified pull client and pull proxy                                                | `MediaPlayer`, `PlayerProxy`                          |
|   `Pusher`   | Unified push client and push-out proxy                                            | `MediaPusher`, `PusherProxy`                          |
|   `Codec`    | Wrappers for FFmpeg, x264 and faac, not compiled in by default                    | `FFmpegDecoder`, `H264Encoder`, `AACEncoder`          |
|   `Onvif`    | Discovers ONVIF devices on the local network                                      | `OnvifSearcher`                                       |
|   `Shell`    | Debug command line that you log in to with telnet                                 | `ShellSession`                                        |

Each object of a class whose name ends in `Session`, such as `RtspSession`, `RtmpSession` or `HttpSession`, is one client connection. These classes are the entry points for reading the protocol code. WebRTC, SRT and GB28181 are exceptions: their `Session` only receives packets and passes them on. The main logic is in `WebRtcTransportImp`, `SrtTransportImp` and `RtpProcess`.

## How the external interfaces connect

The core code does not know about Web Hook, and it does not know about Python. When something needs a business decision or the business needs to be notified (push authentication, playback authentication, a stream coming online, a recording finishing and so on), the core only broadcasts an event through `NoticeCenter`. Event names and parameters are defined in `src/Common/config.h` and start with `kBroadcast`. Whoever listens handles the business logic:

```mermaid
flowchart TB
    S["RtmpSession etc."] -->|"broadcast event"| N["NoticeCenter"]
    N --> W["server/WebHook.cpp"]
    N --> C["C API<br/>mk_events_listen"]
    W -->|"ask first"| P["Python plugin"]
    W -->|"not handled<br/>by plugin"| H["HTTP request<br/>your business server"]
```

- **Web Hook**: turns events into HTTP requests sent to your business server. For authentication events, it waits for the reply before it continues.
- **Python plugin**: loaded only if `ENABLE_PYTHON` is on at build time and a plugin is set in the config `python.plugin`. Events such as push, play and stream online go to the plugin first. If the plugin handles one, no Web Hook is sent.
- **C API**: the code of the HTTP API and Web Hook is in the `server/` directory, not in `mk_api`. When you embed ZLMediaKit in your own program, you need to handle these events yourself with `mk_events_listen`.

When nobody listens to the authentication events, push and play are allowed by default.

The HTTP API uses the same mechanism: after `HttpSession` receives a request, it broadcasts `kBroadcastHttpRequest`, and `server/WebApi.cpp` handles it. To add an API, register a function with `api_regist` in `installWebApi`.

## Why it is designed this way

### Single process, multiple threads

ZLMediaKit has only one process. It starts several threads according to the number of CPU cores, and each thread runs one event loop. For an RTSP, RTMP or HTTP connection, all sending and receiving happens in the same thread, from connect to disconnect. There is also the same number of background threads, which do slow work such as reading files for MP4 video on demand and taking snapshots.

- A single thread cannot use all of a multi-core CPU.
- In a multi-process model, two connections may be on different processes. Exchanging data then needs inter-process communication, which is expensive and harder to program.
- A connection belongs to only one thread, so its sending and receiving need no locks.

The author has a full comparison in [High Concurrency Implementation Principle](/reference/documents/high_concurrency_implementation_principle).

### The same protocol forwards the original packets directly

When the input is RTMP and playback is RTMP, or the input is RTSP and playback is RTSP, for both push and pull, the received packets are by default forwarded as they are, without "splitting into frames and muxing again". The config options are `rtmp.directProxy` and `rtsp.directProxy`.

The benefit is that no re-muxing is needed, and RTSP can therefore also forward codecs that ZLMediaKit does not know. RTSP direct forwarding also has costs:

- On RTSP push, if no protocol conversion is running, ZLMediaKit does not parse RTP. It does not know which packet is a keyframe, so the picture may be garbled when a player first opens. On pull, parsing always happens, so this problem does not occur. With an unknown codec, keyframes cannot be detected for either push or pull.
- RTP packets sent by the source over TCP may exceed the MTU. Such packets are not suitable for forwarding over UDP, and playback may not work properly.
- When playing with WebRTC, the RTP may not contain SPS/PPS, and the packetization may not be supported by WebRTC. ZLMediaKit takes SPS/PPS from the SDP and sends it once more, but it can do nothing if the SDP does not have it. So the comments in the config file advise: when you push or pull with RTSP and play with WebRTC, turn off `rtsp.directProxy`.

### Always convert by default, or convert only when someone is watching

With the default config, a stream is converted to all protocols as soon as it comes in, whether or not anyone is watching. This way the first viewer also sees the picture at once, at the cost of some more CPU and memory.

For a period in 2020, conversion always happened only when someone was watching. Users reported that the first open of HLS took several seconds ([issue #569](https://github.com/ZLMediaKit/ZLMediaKit/issues/569)). A switch was then added, and the default went back to always converting. If you have many streams but nobody is watching most of the time, you can set `protocol.hls_demand`, `protocol.rtmp_demand` and so on to 1, to convert only when someone is watching. Then the first viewer waits a bit longer, and direct forwarding on RTSP push is also more likely to show the garbled picture described above.

For protocols you never use, you can set the matching `protocol.enable_*` to 0. The protocol the publisher itself uses is an exception: it is provided by direct forwarding and is not controlled by this switch. Pull proxies have no such exception. For example, if you set `protocol.enable_rtmp` to 0 when pulling an RTMP stream, that stream cannot be played with RTMP or HTTP-FLV.

## What it does not do

- **No user or permission management**: there is no user system. Your business server decides who can push and who can play, through `on_publish` and `on_play`. See [Push Authentication](/guide/media_server/push_authentication) and [Playback Authentication](/guide/media_server/playback_authentication).
- **No GB28181 SIP signaling**: it only sends and receives audio and video data. Device registration, requesting a video stream and PTZ control need a separately deployed signaling server.
- **Protocol conversion does not change the codec**: only the container format changes. If H265 is pushed in, H265 is played out. If the player does not support the codec, you need to transcode on the publisher side or with another tool.
- **Tasks created through the API are not saved**: pull proxies, pushers and so on added through the HTTP API exist only in memory and are gone after a restart. For tasks that must persist, your business server adds them again when it receives `on_server_started`. When this notification is sent, the HTTP port may not be listening yet, so retry if the connection fails.

## What happens at startup

`start_main` in `server/main.cpp` runs in this order:

1. Initialize logging and set the number of threads.
2. Load the config file. If `api.secret` is empty or still the default value, generate a random value and write it back to the file.
3. Load the TLS certificate.
4. Call `installWebApi` and `installWebHook`, start listening to events, and send `on_server_started`.
5. Start the server of each protocol. Protocols with port 0 are not started.
6. If Python is enabled, load the plugin last.

When a `SIGHUP` signal is received while running, the config file and certificate are reloaded.

## Where to start if you want to change something

| What you want to do                                      | Where to start                                                                                         |
| :------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| Add or change an HTTP API                                | `installWebApi` in `server/WebApi.cpp`                                                                 |
| Add or change a Web Hook                                 | `installWebHook` in `server/WebHook.cpp`; events are defined in `src/Common/config.h`                  |
| Support a new codec                                      | The existing plugins in `ext-codec/`, and the registration list in `src/Extension/Factory.cpp`         |
| Change push or play of a protocol                        | The matching `Session` class, such as `RtmpSession`; see the exceptions above for WebRTC, SRT, GB28181 |
| Protocol conversion, timestamps, audio/video out of sync | `MultiMediaSourceMuxer`, `MediaSink`, `Stamp`                                                          |
| Recording, segment files                                 | `src/Record`                                                                                           |
