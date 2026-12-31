---
title: 整体架构
sidebar:
  order: 1
---

本页写给准备看代码、排查问题或做二次开发的人，说明 ZLMediaKit 由哪些部分组成、代码在哪个目录、互相怎么依赖。只想部署使用，看[快速开始](/zh/guide/install/start)就够了。

内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)。文中只写目录名、文件名和类名，在源码里搜索名称就能找到。

## 先认识三个概念

ZLMediaKit 收到一路流后，把它换成多种协议的封装格式，再分发给播放器。整个过程围绕三个类展开：

|  概念  |      类       | 说明                                                                                                                                            |
| :----: | :-----------: | :---------------------------------------------------------------------------------------------------------------------------------------------- |
|   帧   |    `Frame`    | 一帧音频或视频，带有编码类型和时间戳。对 H264、H265 来说，通常是一个 NALU                                                                       |
|  轨道  |    `Track`    | 一路音频或一路视频，保存解码需要的信息，例如 SPS/PPS、采样率、声道数                                                                            |
| 媒体源 | `MediaSource` | 一路可以播放的流，由协议、vhost、app、stream 四项共同标识。同一路流转成几种协议，就有几个媒体源，例如 `rtsp` 和 `rtmp` 各有一个，播放器各取所需 |

把一种协议转成其他协议的工作，集中在 `MultiMediaSourceMuxer` 这一个类里：它接收帧，交给各协议的打包器，打包的结果写进对应的媒体源。这样，无论是推流还是拉流，要接入一种新的协议，只要把收到的数据还原成帧交给它，就能转成其他已启用的协议。[下一页](/zh/reference/architecture/frame_path)按顺序讲解这个过程，之后每种接入方式各有一章。

## 分层

```mermaid
flowchart TB
    subgraph L1["对外接口"]
        direction LR
        A1["HTTP API"] ~~~ A2["Web Hook"] ~~~ A3["Python 插件"] ~~~ A4["C API"]
    end
    subgraph L2["协议收发"]
        direction LR
        B1["RTSP、RTMP<br/>HTTP"] ~~~ B2["WebRTC、SRT"] ~~~ B3["GB28181、RTP"] ~~~ B4["拉流、转推"]
    end
    subgraph L3["媒体核心"]
        direction LR
        C1["帧和轨道"] ~~~ C2["转协议"] ~~~ C3["媒体源"] ~~~ C4["录制和点播"]
    end
    subgraph L4["基础库"]
        direction LR
        D1["线程和事件循环"] ~~~ D2["网络收发"] ~~~ D3["事件广播"] ~~~ D4["环形缓存"]
    end
    L1 --> L2 --> L3 --> L4
```

箭头表示上层使用下层，最下面的基础库就是 ZLToolKit。这是按职责划分的，编译时不强制：`src/` 下的目录编译成同一个静态库，互相之间可以引用。

## 编译出来的模块

|      模块      | 目录                   | 作用                                                                                                 | 依赖                                                     |
| :------------: | :--------------------- | :--------------------------------------------------------------------------------------------------- | :------------------------------------------------------- |
|   ZLToolKit    | `3rdpart/ZLToolKit`    | 线程、网络、定时器、日志、事件广播、环形缓存                                                         | 无必需依赖；TLS 需要 OpenSSL                             |
| mov、flv、mpeg | `3rdpart/media-server` | MP4、PS、TS 的读写，以及部分编码配置的解析                                                           | 无                                                       |
|  `zlmediakit`  | `src/`                 | 核心库：RTSP、RTMP、HTTP、RTP 协议，转协议，录制，拉流和转推                                         | ZLToolKit、jsoncpp、上一行的三个库                       |
|  `ext-codec`   | `ext-codec/`           | 各种编码格式的解析，以及它们在 RTP、RTMP 中的打包和解包，每种编码是一个插件                          | `zlmediakit`                                             |
|     `srt`      | `srt/`                 | SRT 协议                                                                                             | `zlmediakit`                                             |
|    `webrtc`    | `webrtc/`              | WebRTC 协议，包括 ICE、datachannel 和 WHIP/WHEP 客户端。WHIP/WHEP 的服务端接口在 `server/WebApi.cpp` | `zlmediakit`、OpenSSL、libsrtp；datachannel 需要 usrsctp |
|    `mk_api`    | `api/`                 | C API，供其他语言或程序调用                                                                          | 以上全部                                                 |
| `MediaServer`  | `server/`              | 可以直接部署的服务器程序，包含 HTTP API、Web Hook 和 Python 插件                                     | 除 `mk_api` 以外的全部                                   |

各功能的编译开关见[快速开始](/zh/guide/install/start)。

## `src/` 里的目录

|     目录     | 负责什么                                        | 从哪个类看起                                          |
| :----------: | :---------------------------------------------- | :---------------------------------------------------- |
|   `Common`   | 媒体源、转协议、时间戳修正、配置项和事件的定义  | `MediaSource`、`MultiMediaSourceMuxer`、`MediaSink`   |
| `Extension`  | 帧和轨道的定义，编码插件的登记和查找            | `Frame`、`Track`、`Factory`                           |
|    `Rtmp`    | RTMP 服务器、推拉流客户端，FLV 打包             | `RtmpSession`、`RtmpMediaSource`、`FlvMuxer`          |
|    `Rtsp`    | RTSP 服务器、推拉流客户端，SDP 处理             | `RtspSession`、`RtspMediaSource`                      |
|    `Rtp`     | 接收和发送 GB28181 的 RTP 流，解析其中的 PS、TS | `RtpServer`、`RtpProcess`、`RtpSender`                |
|    `Rtcp`    | RTCP 包的解析和生成，丢包统计                   | `RtcpContext`                                         |
|    `Http`    | HTTP 和 WebSocket 服务器，HLS、HTTP-TS 拉流     | `HttpSession`、`HttpFileManager`、`HlsPlayer`         |
| `TS`、`FMP4` | TS、fMP4 直播的媒体源                           | `TSMediaSource`、`FMP4MediaSource`                    |
|   `Record`   | HLS、DASH 切片，MP4 录制和点播                  | `Recorder`、`HlsMakerImp`、`MP4Recorder`、`MP4Reader` |
|   `Player`   | 统一的拉流客户端和拉流代理                      | `MediaPlayer`、`PlayerProxy`                          |
|   `Pusher`   | 统一的推流客户端和转推代理                      | `MediaPusher`、`PusherProxy`                          |
|   `Codec`    | 对 FFmpeg、x264、faac 的封装，默认不编译进来    | `FFmpegDecoder`、`H264Encoder`、`AACEncoder`          |
|   `Onvif`    | 搜索局域网内的 ONVIF 设备                       | `OnvifSearcher`                                       |
|   `Shell`    | 用 telnet 登录的调试命令行                      | `ShellSession`                                        |

`RtspSession`、`RtmpSession`、`HttpSession` 这类以 `Session` 结尾的类，每个对象对应一个客户端连接，是看协议代码的入口。WebRTC、SRT、GB28181 例外，它们的 `Session` 只负责收包和转交，主要逻辑分别在 `WebRtcTransportImp`、`SrtTransportImp` 和 `RtpProcess`。

## 对外接口怎么接进来

核心代码不认识 Web Hook，也不认识 Python。遇到需要业务决定或需要通知业务的事情(推流鉴权、播放鉴权、流上线、录制完成等)，它只通过 `NoticeCenter` 广播一个事件，事件的名称和参数定义在 `src/Common/config.h`，以 `kBroadcast` 开头。谁来监听，业务就由谁处理：

```mermaid
flowchart TB
    S["RtmpSession 等"] -->|"广播事件"| N["NoticeCenter"]
    N --> W["server/WebHook.cpp"]
    N --> C["C API<br/>mk_events_listen"]
    W -->|"先问"| P["Python 插件"]
    W -->|"插件没有处理"| H["HTTP 请求<br/>你的业务服务器"]
```

- **Web Hook**：把事件转成 HTTP 请求发给业务服务器。鉴权类事件会等待回复后再继续。
- **Python 插件**：编译时开启 `ENABLE_PYTHON`，并在配置项 `python.plugin` 里指定插件后才会加载。推流、播放、流上线等事件先交给插件，插件处理了就不再发 Web Hook。
- **C API**：HTTP API 和 Web Hook 的代码在 `server/` 目录，不在 `mk_api` 里。把 ZLMediaKit 嵌入自己的程序时，需要用 `mk_events_listen` 自己处理这些事件。

没有人监听鉴权事件时，默认允许推流和播放。

HTTP API 也走同样的机制：`HttpSession` 收到请求后广播 `kBroadcastHttpRequest`，由 `server/WebApi.cpp` 处理。新增接口就是在 `installWebApi` 里用 `api_regist` 登记一个函数。

## 为什么这样设计

### 单进程、多线程

ZLMediaKit 只有一个进程，按 CPU 核心数启动多个线程，每个线程运行一个事件循环。一个 RTSP、RTMP 或 HTTP 连接从建立到断开，收发都在同一个线程里完成。另外还有同样数量的后台线程，负责 MP4 点播读文件、截图这类耗时的工作。

- 单线程用不满多核 CPU。
- 多进程模型里，两个连接可能在不同的进程上，要交换数据就得靠进程间通信，开销大，编程也麻烦。
- 一个连接只属于一个线程，它的收发就不需要加锁。

作者在[高并发实现原理](/zh/reference/documents/high_concurrency_implementation_principle)里有完整的比较。

### 同种协议直接转发原始数据包

从 RTMP 接入、用 RTMP 播放，或者从 RTSP 接入、用 RTSP 播放时，不管是推流还是拉流，默认都把收到的数据包原样转发，不经过"拆成帧再重新打包"。对应的配置项是 `rtmp.directProxy` 和 `rtsp.directProxy`。

好处是省去了重新打包，RTSP 还能因此转发 ZLMediaKit 不认识的编码。RTSP 直接转发也有代价：

- RTSP 推流时，如果没有任何转协议在运行，ZLMediaKit 就不解析 RTP，不知道哪个包是关键帧，播放器刚打开时可能花屏。拉流时一直会解析，没有这个问题。遇到不认识的编码时，推流和拉流都无法判断关键帧。
- 源头用 TCP 发来的 RTP 包可能超过 MTU，这样的包不适合再用 UDP 转发，播放可能不正常。
- 用 WebRTC 播放时，RTP 里可能没有 SPS/PPS，打包方式也可能不被 WebRTC 支持。ZLMediaKit 会从 SDP 里取出 SPS/PPS 补发一次，但 SDP 里没有时就无能为力。所以配置文件的注释建议：用 RTSP 推流或拉流、用 WebRTC 播放时，关闭 `rtsp.directProxy`。

### 默认一直转协议，也可以改成有人看才转

默认配置下，一路流进来就立刻转成各种协议，不管有没有人看。这样第一个观看者也能马上看到画面，代价是多用一些 CPU 和内存。

2020 年有一段时间固定为有人看才转，用户反馈 HLS 首次打开要等几秒([issue #569](https://github.com/ZLMediaKit/ZLMediaKit/issues/569))，之后加上了开关，默认改回一直转。如果流很多，但大部分时间没有人看，可以把 `protocol.hls_demand`、`protocol.rtmp_demand` 等设为 1，改成有人看才转。这样第一个观看者会多等一会儿，RTSP 推流的直接转发也更容易出现上面说的花屏。

完全用不到的协议，可以把对应的 `protocol.enable_*` 设为 0。推流端自己使用的协议除外：它由直接转发提供，不受这个开关控制。拉流代理没有这个例外，例如拉 RTMP 流时把 `protocol.enable_rtmp` 设为 0，这路流就不能用 RTMP 和 HTTP-FLV 播放。

## 哪些事情不做

- **不管理用户和权限**：没有用户系统。谁能推流、谁能播放，由你的业务服务器通过 `on_publish`、`on_play` 决定，见[推流鉴权](/zh/guide/media_server/push_authentication)和[播放鉴权](/zh/guide/media_server/playback_authentication)。
- **不处理 GB28181 的 SIP 信令**：只收发音视频数据。设备注册、点播、云台控制需要另外部署信令服务器。
- **转协议时不改变编码**：只更换封装格式，推进来是 H265，播放出来也是 H265。播放器不支持这种编码时，需要在推流端或用其他工具转码。
- **不保存接口创建的任务**：通过 HTTP API 添加的拉流代理、转推等只存在内存里，重启后消失。需要长期保留的任务，由业务服务器在收到 `on_server_started` 后重新添加。这个通知发出时，HTTP 端口可能还没有开始监听，连接失败要重试。

## 启动时做了什么

`server/main.cpp` 的 `start_main` 按以下顺序执行：

1. 初始化日志，设置线程数。
2. 加载配置文件。`api.secret` 为空或仍是默认值时，生成一个随机值写回文件。
3. 加载 TLS 证书。
4. 调用 `installWebApi` 和 `installWebHook`，开始监听事件，并发出 `on_server_started`。
5. 启动各协议的服务器，端口配置为 0 的不启动。
6. 开启了 Python 时，最后加载插件。

运行中收到 `SIGHUP` 信号，会重新加载配置文件和证书。

## 想改某个功能，从哪里开始

| 想做的事                   | 从这里看起                                                                 |
| :------------------------- | :------------------------------------------------------------------------- |
| 新增或修改 HTTP API        | `server/WebApi.cpp` 的 `installWebApi`                                     |
| 新增或修改 Web Hook        | `server/WebHook.cpp` 的 `installWebHook`，事件定义在 `src/Common/config.h` |
| 支持一种新的编码           | `ext-codec/` 里现有的插件，以及 `src/Extension/Factory.cpp` 的登记列表     |
| 修改某个协议的推流或播放   | 对应的 `Session` 类，例如 `RtmpSession`；WebRTC、SRT、GB28181 见上文的例外 |
| 转协议、时间戳、音画不同步 | `MultiMediaSourceMuxer`、`MediaSink`、`Stamp`                              |
| 录制、切片文件             | `src/Record`                                                               |
