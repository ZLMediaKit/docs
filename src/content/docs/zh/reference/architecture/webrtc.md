---
title: WebRTC 接入
sidebar:
  order: 6
---

用浏览器推流时，使用的协议是 WebRTC。ZLMediaKit 接收浏览器或支持 WHIP 的软件推流，由 `WebRtcPusher` 处理；也可以作为客户端，从另一台 ZLMediaKit 拉流，由 `WebRtcProxyPlayerImp` 处理。WebRTC 传输的音视频也是 RTP，所以拆成帧的部分和 RTSP 用同一套代码。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。编译和使用方法见[编译和使用](/zh/guide/protocol/webrtc/webrtc_compilation_and_use)。

```mermaid
flowchart TB
    B["浏览器<br/>WHIP 推流软件"] -->|"HTTP 信令<br/>交换 SDP"| A["server/WebApi.cpp"]
    B -->|"音视频<br/>UDP 或 TCP"| N["WebRtcSession"]
    A -->|"创建"| P["WebRtcPusher"]
    N --> P
    X["WebRtcProxyPlayerImp"] -->|"HTTP 信令<br/>交换 SDP"| O["另一台 ZLMediaKit"]
    X -->|"创建"| C["WebRtcPlayerClient"]
    O -->|"音视频<br/>UDP"| C
    P --> D["RtspDemuxer<br/>拆成帧"]
    C --> D
    D --> M["MultiMediaSourceMuxer"]
    P -.->|"直接转发"| R["RtspMediaSource"]
    C -.->|"直接转发"| R
```

一次 WebRTC 连接分成两部分：先通过信令交换 SDP，再建立加密的传输通道来收发音视频。两部分使用不同的端口。

## 推流怎么接入

### 信令

推流端把自己的 SDP(offer)发给 ZLMediaKit，得到 ZLMediaKit 的 SDP(answer)。入口有三种，之后的处理基本相同：

|              入口               | 代码在哪里            | 说明                                                                            |
| :-----------------------------: | :-------------------- | :------------------------------------------------------------------------------ |
|        `/index/api/whip`        | `server/WebApi.cpp`   | WHIP 标准接口。成功返回 201，`Location` 是结束推流用的地址                      |
|  `/index/api/webrtc?type=push`  | `server/WebApi.cpp`   | ZLMediaKit 自己的格式，返回 JSON                                                |
| WebSocket 信令，也就是 P2P 模式 | `WebRtcSignalingPeer` | 先用 `addWebrtcRoomKeeper` 接口把 ZLMediaKit 注册到信令服务器，对方按房间号呼叫 |

请求和回复的格式见[信令交互格式](/zh/guide/protocol/webrtc/webrtc_signaling_interaction_format)。收到 offer 后：

1. **鉴权**：`WebRtcPluginManager::negotiateSdp` 找到推流的处理函数，广播 `kBroadcastMediaPublish`(`on_publish`)，等业务服务器答复。
2. **检查重复**：同名的流已经存在(包括拉流代理拉来的)，就返回失败。
3. **创建对象**：创建 `RtspMediaSourceImp` 和 `WebRtcPusher`，`WebRtcPusher` 通常就在处理信令的线程，之后这路流的收发都在这个线程。
4. **生成 answer**：由 `Sdp.cpp` 里的 `RtcConfigure` 完成，然后返回给推流端。

生成 answer 时要决定两件事：

- **用哪种编码**：每一路只选一种。按 `rtc.preferredCodecV`(H264,H265,AV1,VP9,VP8)和 `rtc.preferredCodecA`(PCMA,PCMU,opus,mpeg4-generic)的顺序，选 offer 里也有的第一个。所以默认配置下，浏览器推流的音频通常是 PCMA；想用 opus，要把它放到最前面。一种都不支持时，停用这一路。
- **告诉对方连接哪里**：地址用 `rtc.externIP`，没有配置时，用请求的 `Host` 里的 IP，仍然没有就用网卡 IP。端口是 `rtc.port`(UDP 8000)和 `rtc.tcpPort`(TCP 8000)，默认 UDP 优先，`rtc.preferred_tcp`(0)可以改成 TCP 优先。

### 建立传输通道

推流端拿到 answer 后，按下面的顺序建立连接，每一步都要等上一步完成：

| 顺序 | 协议 | 处理的类        | 做什么                                                                                             |
| :--: | :--: | :-------------- | :------------------------------------------------------------------------------------------------- |
|  1   | ICE  | `IceAgent`      | 确认双方能互相收发，选定一个地址。WHIP 推流时 ZLMediaKit 使用 ICE Lite，只回复对方的检查，不主动发 |
|  2   | DTLS | `DtlsTransport` | 握手，用 SDP 里的证书指纹核对对方身份，得到密钥                                                    |
|  3   | SRTP | `SrtpSession`   | 用上一步的密钥解密收到的 RTP 和 RTCP，加密发出的 RTP 和 RTCP                                       |

第 2 步完成时调用 `onStartWebRTC`：按 SDP 记下 SSRC、payload type 和轨道的对应关系，并把 SDP 交给媒体源。在这之前收到的 RTP 会丢弃。

这几种协议的包都从同一个端口进来，由 `WebRtcTransport::inputSockData` 按内容区分。

## 拉流怎么接入

`PlayerProxy` 遇到 `webrtc://` 和 `webrtcs://` 开头的地址，使用 `WebRtcProxyPlayerImp`。信令方式由地址里的 `signaling_protocols` 参数决定：

|            | WHEP(默认，值为 0)                                                                   | P2P(值为 1)                                                           |
| :--------: | :----------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| 信令怎么走 | 向源站的 `/index/api/whep` 发送 HTTP 请求。这个路径是固定的，所以源站要是 ZLMediaKit | 连接信令服务器的 WebSocket，用 `peer_room_id` 参数指定对方的房间号    |
| 对方的地址 | 在 answer 里                                                                         | 双方各自收集地址，通过信令服务器交换。地址来自网卡和 STUN/TURN 服务器 |

`webrtc://` 用 HTTP 或 WS，`webrtcs://` 用 HTTPS 或 WSS，没写端口时分别是 80 和 443。

SDP 交换完成后，同样依次建立 ICE、DTLS 和 SRTP。和推流不同的地方是：

- ZLMediaKit 是主动的一方，由它发起 ICE 检查和 DTLS 握手。
- 每个网卡都使用随机的 UDP 端口，不使用 `rtc.port`。源站提供的 TCP 地址会跳过，所以只能用 UDP 拉流。

**DTLS 握手完成，就算拉流成功**，这时可能还没有收到 RTP。失败有两种情况：

- 信令超时。WHEP 默认是 10 秒，可以用接口参数 `timeout_sec` 修改，但不会超过下一条的时间。P2P 不能修改：连接信令服务器最多 3 秒，注册和呼叫各最多 10 秒。
- 信令完成了，但 ICE 或 DTLS 没有连通，例如 UDP 端口被防火墙拦住。这时要等到 `rtc.timeoutSec`(15 秒)超时才会失败，和 `timeout_sec` 无关。它从开始拉流算起，每 7.5 秒检查一次，所以实际是 15 到 22.5 秒。

## 怎么变成帧

收到的 RTP 解密后交给 `WebRtcTransportImp::onRtp`。它先看 RTP 扩展头里的 mid，没有就看 SSRC，再没有就看 payload type，由此确定是哪个轨道。然后按包的种类处理：

|      种类       | 处理的类          | 做什么                                        |
| :-------------: | :---------------- | :-------------------------------------------- |
|    普通 RTP     | `WrappedRtpTrack` | 直接送去排序                                  |
|   重传包(RTX)   | `WrappedRtxTrack` | 还原成原来的序号、payload type 和 SSRC 再排序 |
| 音频冗余包(RED) | `WrappedRedTrack` | 拆成多个普通 RTP 再排序                       |

排好序以后就和 RTSP 一样了：推流交给 `RtspMediaSourceImp`，拉流交给 `RtspDemuxer`，还原成帧。SDP 决定有哪些轨道，规则见 [RTSP 接入](/zh/reference/architecture/rtsp)。

### 直接转发

排好序的 RTP 包原样写进 `RtspMediaSource`，供 WebRTC 和 RTSP 播放器使用。开关也是 `rtsp.directProxy`(1)，没有单独的配置项。拉流时还要求 `protocol.enable_rtsp` 是 1。

### 同时推多种清晰度(simulcast)

浏览器可以同时推多路清晰度不同的视频。`WebRtcPusher` 把每一路变成一个独立的流，名称是"流名称_编号"。编号是 SDP 里的 rid，没有 rid 时依次用 `r0`、`r1`。收到 RTP 后，由 `RtpExtContext` 判断它属于哪个 rid。音频会复制到每一路。

例如推流到 `live/test`，rid 是 `h` 和 `l`，得到的是 `live/test_h` 和 `live/test_l`，一般没有 `live/test`。

拉流不支持 simulcast。

## 丢包和码率

|     机制     | 处理的类                            | 做什么                                                                                                   |
| :----------: | :---------------------------------- | :------------------------------------------------------------------------------------------------------- |
|   **排序**   | `RtpChannel`(`WebRtcTransport.cpp`) | 序号连续的包立刻输出。缺包时先等待，超过限度就跳过                                                       |
|   **NACK**   | `NackContext`                       | 发现缺包后请求对方重传，每个包最多请求 `rtc.nackMaxCount`(15)次，间隔约等于往返时间(按 10～200 毫秒计算) |
|   **TWCC**   | `TwccContext`                       | 每收到 20 个包或每隔 256 毫秒，把每个包的到达时间反馈给对方，由对方调整码率。双方的 SDP 都支持才会使用   |
|   **REMB**   | `WebRtcTransportImp`                | 把 `rtc.rembBitRate`(0)设为非 0 时，关闭 TWCC，改为告诉对方一个固定的码率上限                            |
|   **PLI**    | `WebRtcTransportImp`                | 收视频时每 2 秒请求一次关键帧。源码注释说明，这是为了方便其他协议播放                                    |
| **接收报告** | `RtcpContextForRecv`                | 每 5 秒发送一次 RTCP RR                                                                                  |

发现缺包后，视频要再收到约 8 个包，音频约 4 个包，才发出第一次 NACK，由 `rtc.nackRtpSize` 和 `rtc.nackAudioRtpSize` 控制。

排序最多等多久，视频和音频不同。满足任何一个条件就跳过缺少的包，条件在收到下一个包时检查：

|      | 缓存的包数                    | 序号相差                    | 距离上一次输出                   |
| :--: | :---------------------------- | :-------------------------- | :------------------------------- |
| 视频 | `rtc.nackMaxSize`(2048)       | `rtc.nackMaxSize` 的一半    | `rtc.nackMaxMS`(3 秒)            |
| 音频 | `rtc.jitterAudioMaxCache`(10) | `rtc.jitterAudioMaxJump`(5) | `rtc.jitterAudioMaxMS`(300 毫秒) |

所以网络良好时排序不增加延迟，但如果有一个视频包始终没有重传成功，排序最多会等 3 秒左右。之后，转成其他协议的画面通常还要等到下一个关键帧才恢复。

## 断开以后

### 推流

| 断开的原因                                                       | 处理                                                    |
| :--------------------------------------------------------------- | :------------------------------------------------------ |
| 推流端关闭连接(DTLS 关闭通知)，或者向 `Location` 地址发送 DELETE | 立即销毁媒体源                                          |
| 被接口关闭                                                       | 立即销毁媒体源                                          |
| 超过 `rtc.timeoutSec`(15 秒)没有收到 RTP 或 RTCP 报告，例如断网  | 销毁媒体源。每 7.5 秒检查一次，所以实际是 15 到 22.5 秒 |

- 无论哪种原因，**WebRTC 推流断开后都不保留媒体源**，`protocol.continue_push_ms` 不起作用。
- 只收到 ICE 检查包(STUN)时，仍然算没有数据。
- 计时从创建 `WebRtcPusher` 开始，所以交换 SDP 后一直没有连通，也会按上表的时间销毁。
- 推流端切换网络(例如从 Wi-Fi 换到 4G)后，只要用新的地址继续这次连接，推流就不会断。一个 `WebRtcSession` 断开，只是去掉其中一个地址。

### 拉流

`rtc.timeoutSec`(15 秒)内没有收到 RTP 或 RTCP 报告，就算断开，同样每 7.5 秒检查一次。其他协议使用的接口参数 `media_timeout_ms` 在这里不起作用。

断开后由 `PlayerProxy` 自动重连，从交换 SDP 重新开始，规则见[拉流代理](/zh/reference/architecture/proxy)。`general.resetWhenRePlay` 的影响和 [RTSP 拉流](/zh/reference/architecture/rtsp)相同。

目前的版本有两点要留意：

- 源站主动关闭连接时，不会马上重连，仍然要等到上面的超时。
- 删除拉流代理后，直接转发的 `RtspMediaSource` 不会马上注销，也要等到超时。

## 端口和线程

|     配置项(默认值)     | 协议      | 用途                           |
| :--------------------: | :-------- | :----------------------------- |
|    `rtc.port`(8000)    | UDP       | 所有推流和播放的音视频         |
|  `rtc.tcpPort`(8000)   | TCP       | 同上，用于 UDP 不通的网络      |
| `rtc.signalingPort`(0) | WebSocket | P2P 信令服务器，0 表示不开启   |
|    `rtc.icePort`(0)    | UDP       | STUN/TURN 服务器，0 表示不开启 |

P2P 模式还会在每个网卡上另外使用随机的 UDP 端口。

所有客户端共用 `rtc.port` 一个端口，靠 ICE 用户名(ufrag)来区分。ufrag 就是这次连接的标识，`WebRtcTransportManager` 用它找到对应的 `WebRtcTransportImp`。

`WebRtcTransportImp` 在创建时就选定了线程，但数据可能先到达别的线程，所以要转过去：

- **UDP**：每个线程都监听 `rtc.port`。某个地址第一次发来 STUN 包时，从里面取出 ufrag，查到所属的线程，在那个线程上为这个地址单独创建一个 socket，后续的包一般直接由它接收。第一个包不是 STUN，或者查不到对应的连接，就丢弃。
- **TCP**：每个包前面有 2 字节的长度。如果接收连接的线程不对，就把这个 socket 转移到正确的线程，再重新创建 `WebRtcSession`。

拉流不经过这一步，它的 socket 都建立在 `PlayerProxy` 所在的线程。

## 相关的类

都在 `webrtc/`。

|                       类                        | 作用                                                                 |
| :---------------------------------------------: | :------------------------------------------------------------------- |
|              `WebRtcPluginManager`              | 按 `push`、`play`、`talk` 找到处理函数，负责鉴权和创建对象           |
|                `WebRtcTransport`                | 传输通道：SDP、ICE、DTLS、SRTP，以及 datachannel(需要 `ENABLE_SCTP`) |
|              `WebRtcTransportImp`               | 继承上一个类，处理 RTP 和 RTCP：区分轨道、重传、码率反馈、超时       |
|                 `WebRtcPusher`                  | 接收推流                                                             |
|  `WebRtcProxyPlayerImp`、`WebRtcPlayerClient`   | 拉流。前者负责信令和播放结果，后者负责收音视频                       |
|          `WebRtcPlayer`、`WebRtcTalk`           | 给播放器发送音视频；对讲                                             |
|                 `WebRtcSession`                 | 一个 UDP 地址或一条 TCP 连接，收包后转交给 `WebRtcTransportImp`      |
|           `IceTransport`、`IceAgent`            | 收发 STUN 包的基类；一次连接的 ICE 过程                              |
|            `IceServer`、`IceSession`            | 内置的 STUN/TURN 服务器                                              |
| `WebRtcSignalingPeer`、`WebRtcSignalingSession` | P2P 信令的客户端和服务器                                             |
|          `RtcSession`、`RtcConfigure`           | 解析和生成 SDP，在 `Sdp.cpp`                                         |
|    `NackContext`、`NackList`、`TwccContext`     | 接收时请求重传；发送时保存已发的包，供对方请求重传；TWCC 反馈        |
