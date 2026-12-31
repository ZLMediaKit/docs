---
title: GB28181 和 RTP 接入
sidebar:
  order: 8
---

GB28181 用 SIP 协商，用 RTP 传输音视频。ZLMediaKit 只处理 RTP 这一段，SIP 信令由外部的信令服务器完成，再通过接口通知 ZLMediaKit 开端口、关端口。不使用 GB28181 时，也可以用它接收普通的 RTP 推流，例如 FFmpeg 的 `rtp_mpegts`。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    A["发送端"] -->|"UDP，或者 TCP 连进来"| R["RtpServer<br/>监听端口"]
    R -->|"TCP 主动模式<br/>连接发送端"| A
    R --> P["RtpProcess<br/>一路流一个<br/>鉴权、超时"]
    P --> G["GB28181Process<br/>排序，识别负载"]
    G -->|"PS、TS"| D["DecoderImp"]
    G -->|"H264、H265<br/>和音频"| E["各编码的 RTP 解码器"]
    D --> M["MultiMediaSourceMuxer"]
    E --> M
```

这种接入只有两种方向：发送端把数据送过来，或者 ZLMediaKit 用 TCP 主动连接发送端再接收。它没有拉流地址，不经过 `PlayerProxy`，也就没有自动重连。

编译时需要开启 `ENABLE_RTPPROXY`，接收 TS 还需要 `ENABLE_HLS`，两者默认都开启。接口的参数和用法见 [GB28181 推流](/zh/guide/protocol/gb28181/push_streaming)和 [RESTful API](/zh/guide/media_server/restful_api)。

## 怎么接入

### 三种开端口的方式

|               方式               | 一个端口接收几路           | 流名称                                                                |
| :------------------------------: | :------------------------- | :-------------------------------------------------------------------- |
| 固定端口 `rtp_proxy.port`(10000) | 多路                       | SSRC，写成 8 位十六进制大写，app 是 `rtp`                             |
|         `openRtpServer`          | 一路                       | 接口参数 `stream_id`                                                  |
|     `openRtpServerMultiplex`     | UDP 多路，TCP 目前只能一路 | UDP 用 SSRC。TCP 都用接口参数 `stream_id`，后来的连接会因为重名而失败 |

- **固定端口**随服务器启动，同时监听 UDP 和 TCP，设为 0 就不开启。
- **`openRtpServer`** 的端口号填 0 时，从 `rtp_proxy.port_range`(30000-35000)里选一个偶数端口，它的下一个端口用于 RTCP。

能接收多路的端口，每个 UDP 对端地址或每个 TCP 连接对应一个 `RtpSession`，只接收它发来的第一个 SSRC，其他 SSRC 的包会丢弃并打印警告。

`openRtpServer` 的 UDP 端口绑定第一个发来数据的地址，之后只接收这个地址的包。接口参数带了 `ssrc` 时，SSRC 不符的包会丢弃。`updateRtpServerSSRC` 可以修改要核对的 SSRC，UDP 立即生效，TCP 对之后的新连接生效。

### UDP 和 TCP

由接口参数 `tcp_mode` 决定：

| `tcp_mode` | 做法                                                                                                                  |
| :--------: | :-------------------------------------------------------------------------------------------------------------------- |
|     0      | 只监听 UDP                                                                                                            |
|     1      | TCP 被动：同时监听 UDP 和 TCP，等发送端来连接                                                                         |
|     2      | TCP 主动：先创建端口，再调用 `connectRtpServer` 连接发送端，5 秒内没有连上就返回错误。只能用于 `openRtpServer` 的端口 |

TCP 里的 RTP 包由 `RtpSplitter` 切开，支持三种格式：前面带 2 字节长度的、前面带 `$` 和通道号共 4 字节的，以及 ehome 协议的私有头。

如果切出来的长度超过 `rtp.rtpMaxSize`(10 KB)，或者 RTP 头不合法，不会马上断开连接。`RtpSession` 会在后面的数据里查找 SSRC 或 PS 的系统头，找到后从那里继续。

### 鉴权

收到第一个 RTP 包时，才广播 `kBroadcastMediaPublish`(`on_publish`)。开端口时不会触发。

等待答复期间，数据照常拆成帧并缓存，通过后再补发。只缓存第一个包之后 10 秒内的帧，再往后的会丢弃，所以业务服务器应当在 10 秒内答复。

被拒绝后，再收到包时断开连接，`openRtpServer` 的端口随之关闭，不触发 `on_rtp_server_timeout`。TCP 主动模式目前是例外，要等到超时才关闭。

代码里没有单独检查同名的流是否正在推。重名时，`on_publish` 照常触发，新的流要到注册媒体源时才会失败，处理方式见[各种断开的处理](#各种断开的处理)。

## 怎么变成帧

### 排序和丢包

每种负载类型各有一个 `RtpReceiverImp`，先按序号排序，UDP 和 TCP 都是这样。中间缺了包，就等它到来，直到出现以下任意一种情况才跳过：

- 距离上次输出超过 1 秒。
- 缓存超过 1024 个包。
- 序号相差超过 256。

ZLMediaKit 不会要求对方重传。

### 识别负载

`GB28181Process` 先看 RTP 头里的负载类型(pt)：

|                       pt                        | 当作什么处理                     |
| :---------------------------------------------: | :------------------------------- |
|        0、8 等有固定含义的编码，如 G711         | 对应的编码，不经过 PS 或 TS      |
|             `rtp_proxy.h264_pt`(98)             | H264                             |
|             `rtp_proxy.h265_pt`(99)             | H265                             |
|            `rtp_proxy.opus_pt`(100)             | Opus                             |
| 33、`rtp_proxy.ps_pt`(96)，以及其他不认识的类型 | PS 或 TS，不认识的类型会打印警告 |

PS 和 TS 不靠 pt 区分，看内容：第一段数据的长度是 188 的整数倍，并且以 `0x47` 开头，就是 TS，否则当作 PS。识别一次，之后不再改变。

发送端的 pt 和上表不一致时，例如用 96 发送 H264，会被当作 PS，解析不出音视频。这时要修改对应的配置项。

### 拆帧

- **PS、TS**：`CommonRtpDecoder` 把时间戳相同的包拼起来，再由 `DecoderImp` 拆成帧。拼接时发现缺包，这一段会丢弃，直到时间戳变化或者收到带结束标记的包。
- **单独的编码**：由这种编码自己的 RTP 解码器还原成帧，和 RTSP 用的相同。

从 PS、TS 里得到的 H264、H265，默认还要等下一帧到来，才能确定上一帧已经完整，由 `rtp_proxy.merge_frame`(1)控制。

负载是单独的编码时，没有节目表说明有几路。只有一路音频或视频的流，要多等 `general.wait_add_track_ms`(3 秒)才能播放。开端口时用参数 `only_track` 指明只有音频或只有视频，可以省去这段等待。PS、TS 里只有音频时也是这样。

RTP 接入没有直接转发，即使播放端用 RTSP，收到的也是重新打包的 RTP。

### 没有人需要时跳过拆包

所有协议都设为有人看才转，并且没有人看、没有录制，也没有在用 `startSendRtp` 这类功能时，`RtpProcess` 直接丢弃收到的数据，不再拆包。这时仍然算作有数据，不会超时。默认配置下不会出现这种情况。

## 断开以后

### 超时

`RtpProcess` 每 3 秒检查一次，超过 `rtp_proxy.timeoutSec`(15 秒)没有得到新的帧，就算断开。

计时按**帧**算，只收到 RTP 包不算。所以下面几种情况也会超时：

- 端口开了，一直没有数据。`openRtpServer` 从开端口时开始计时。
- 一直有 RTP 包，但解析不出帧，例如 pt 配置不对。
- `on_publish` 迟迟没有答复。

发送端需要暂停时，例如回放暂停，可以调用 `pauseRtpCheck` 暂停检查，默认最长 5 分钟，用 `resumeRtpCheck` 恢复。

### 各种断开的处理

|                                    | 固定端口、`openRtpServerMultiplex` | `openRtpServer`                                                                                                    |
| :--------------------------------: | :--------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
|                超时                | 关闭这一路，端口继续使用           | 关闭端口，并触发 `on_rtp_server_timeout`                                                                           |
|      TCP 被动模式，发送端断开      | 关闭这一路，端口继续使用           | 关闭端口，不触发 `on_rtp_server_timeout`                                                                           |
|      TCP 主动模式，发送端断开      | 不支持主动模式                     | 不会重新连接，等到超时后关闭端口                                                                                   |
|         通过接口关闭这路流         | 关闭这一路，端口继续使用           | 关闭端口，不触发 `on_rtp_server_timeout`                                                                           |
| 重名，或者 10 秒内没有一路轨道就绪 | 关闭这一路，端口继续使用           | UDP、TCP 被动模式：关闭端口，不触发 `on_rtp_server_timeout`。TCP 主动模式：目前不会关闭，需要调用 `closeRtpServer` |

UDP 没有断开的通知，发送端停止后，要等到超时才会发现。

断开后立即销毁媒体源，播放器随之断开。`protocol.continue_push_ms`(15 秒)的断线保留对 RTP 不起作用。`openRtpServer` 的端口关闭后，需要重新开端口，发送端才能再推。

## RTCP

`openRtpServer` 的端口用 UDP 收流时，会发送 RTCP 接收报告(RR)，最多每 5 秒一次。收到过对方的 RTCP 就发到那个地址，没有收到过就发到对方 RTP 端口的下一个端口。固定端口和 `openRtpServerMultiplex` 不发送 RTCP。

## 向外发送

ZLMediaKit 也能把已有的任何一路流用 RTP 发送出去，例如级联到上级平台。这部分由 `RtpSender` 完成，数据取自 `MultiMediaSourceMuxer` 里的帧缓存，和这路流从哪里来无关。

- `startSendRtp`：主动发给对方，支持 UDP 和 TCP。
- `startSendRtpPassive`：等待对方先来连接，UDP 时等待对方先发一个包。
- `startSendRtpTalk`：语音对讲，借用对方推流的连接把音频发回去。

负载默认是 PS，也可以选择 TS 或单独的编码。用法见 [RESTful API](/zh/guide/media_server/restful_api)。

## 调试

把 `rtp_proxy.dumpDir`(默认为空，不保存)设为一个目录，会保存收到的 RTP 包、拼接后的 PS/TS 数据和拆出来的视频，用来判断是哪一步出了问题，见[调试文件生成](/zh/guide/protocol/gb28181/push_streaming#调试文件生成)。

## 相关的类

都在 `src/Rtp`，除非另外注明。

|                   类                   | 作用                                                  |
| :------------------------------------: | :---------------------------------------------------- |
|              `RtpServer`               | 一个收流端口，包括 UDP、TCP 和 TCP 主动连接           |
|              `RtpSession`              | 多路端口上的每一路，以及所有的 TCP 连接               |
|             `RtpSplitter`              | 从 TCP 数据里切出 RTP 包                              |
|              `RtpProcess`              | 一路流的入口：鉴权、缓存、超时                        |
|            `GB28181Process`            | 按 pt 选择解码器，区分 PS 和 TS                       |
|     `RtpTrackImp`、`PacketSortor`      | 按序号排序，在 `src/Rtsp/RtpReceiver.h`，和 RTSP 共用 |
|           `CommonRtpDecoder`           | 把同一时间戳的包拼接起来，在 `src/Extension`          |
| `DecoderImp`、`PSDecoder`、`TSDecoder` | 把 PS、TS 拆成帧                                      |
|              `RtpSender`               | 向外发送 RTP                                          |

各编码的 RTP 解码器在 `ext-codec/`，例如 `H264Rtp.cpp`。
