---
title: RTSP 接入
sidebar:
  order: 4
---

RTSP 用一条 TCP 连接传信令，音视频用 RTP 传输，RTP 可以走同一条 TCP 连接，也可以走 UDP。ZLMediaKit 可以接收 FFmpeg 等软件的 RTSP 推流，由 `RtspSession` 处理；也可以从另一台流媒体服务器拉取 RTSP 流，由 `RtspPlayerImp` 处理。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    P["FFmpeg 等推流软件"] -->|"RTSP 推流"| S["RtspSession"]
    O["另一台流媒体服务器"] -->|"RTSP 拉流"| R["RtspPlayerImp"]
    S --> Q["RtpReceiver<br/>检查和排序 RTP"]
    R --> Q
    Q --> D["RtspDemuxer<br/>拆成帧"]
    D --> M["MultiMediaSourceMuxer"]
    Q -.->|"直接转发"| RS["RtspMediaSource"]
```

## 推流怎么接入

服务器监听 `rtsp.port`(554)。RTSPS 使用 `rtsp.sslport`，配置文件里默认是 0，也就是不开启。每条 TCP 连接对应一个 `RtspSession`，只能用来推流或者播放，不能两样都做。

1. **`ANNOUNCE`**：带有推流地址和 SDP。地址里至少要有 app 和流名称两级，末尾的 `.sdp` 会去掉。
2. **鉴权**：广播 `kBroadcastMediaPublish`(`on_publish`)，等业务服务器答复。没有通过就回复 401 并断开。
3. **检查重复**：同名的流已经存在(包括拉流代理拉来的)，就回复 406 并断开。
4. **创建媒体源**：解析 SDP，创建 `RtspMediaSourceImp`，里面包含拆包的 `RtspDemuxer` 和转协议的 `MultiMediaSourceMuxer`。SDP 里没有音频也没有视频时，回复 403 并断开。
5. **`SETUP`**：每个轨道一次，确定用 TCP 还是 UDP 传输。传输方式以第一次 `SETUP` 为准。
6. **`RECORD`**：所有轨道都要先完成 `SETUP`，否则断开。

建立连接后 `rtsp.handshakeSecond`(15 秒)内没有完成第 4 步，连接会断开。业务服务器答复 `on_publish` 太慢，也会触发这个限制。

## 拉流怎么接入

`PlayerProxy` 遇到 `rtsp://` 和 `rtsps://` 开头的地址，都使用 `RtspPlayerImp`，它的父类 `RtspPlayer` 负责协议交互：

1. 连接源站，依次发送 `OPTIONS`、`DESCRIBE`，从 `DESCRIBE` 的回复里得到 SDP。
2. 给每个轨道发送一次 `SETUP`。
3. 发送 `PLAY`。

前两个命令收到 401 时，用地址里的用户名和密码再试一次，支持 Digest 和 Basic 两种方式。收到 301 或 302 时，跳转到新地址重新开始；新地址属于另一台服务器时，不会带上原来的用户名和密码。

**收到 `PLAY` 的 200 回复，就算拉流成功**，这时可能还没有收到 RTP。从连接到收到这个回复，超过 10 秒算失败，可以用接口参数 `timeout_sec` 修改。成功以后一直没有 RTP，会按下文的超时规则断开重连。

只想要其中一个轨道时，用接口参数 `play_track` 指定，1 是视频，2 是音频。源站没有这个轨道时，拉流失败。

## 传输方式

各种传输方式在不同的场景里支持情况不同：

|   传输方式    | 推流到 ZLMediaKit | ZLMediaKit 拉流  | 从 ZLMediaKit 播放                           | ZLMediaKit 转推 |
| :-----------: | :---------------- | :--------------- | :------------------------------------------- | :-------------- |
|    **TCP**    | 支持              | 支持，默认用这种 | 支持                                         | 支持            |
|    **UDP**    | 支持              | 支持             | 支持                                         | 支持            |
|   **组播**    | 不支持，回复 461  | 支持，只限 IPv4  | 目前不可用：`SETUP` 成功，但 `PLAY` 没有回复 | 不支持          |
| **HTTP 隧道** | 目前不可用        | 不支持           | 支持                                         | 不支持          |

- **推流和播放**：由客户端在 `SETUP` 里选择。设置 `rtsp.rtpTransportType`(-1，不限制)后，方式不符的客户端会收到 461。有些客户端收到 461 后会换一种方式重试，配置文件的注释里提到 FFmpeg 和 VLC 支持。
- **拉流**：用接口参数 `rtp_type` 选择，0 是 TCP，1 是 UDP，2 是组播。最终以源站回复的 `Transport` 为准，例如请求 UDP，但源站回复 TCP，就使用 TCP。
- **UDP 端口**：用 UDP 传输时，无论推流、拉流、播放还是转推，每个轨道都占用一对端口(RTP 和 RTCP)，从 `rtp_proxy.port_range`(30000-35000)里分配。这个范围和 GB28181 收流共用，防火墙要放行。
- **UDP 的来源**：只接受和 RTSP 连接同一个 IP 发来的 UDP 包，其他来源的包会丢弃，并打印警告日志。
- **UDP 拉流**：开始时向源站的 RTP 端口发一个 4 字节的包，用来打通 NAT。
- **HTTP 隧道**：客户端把 RTSP 包在 HTTP 请求里，使用同一个 RTSP 端口。

## SDP 决定有哪些轨道

SDP 由 `SdpParser` 解析：

- 音频和视频各只支持一路。推流时，如果 SDP 里有多路同类的轨道，推流端对多出来的轨道发送 `SETUP`，连接会断开。拉流时，只对第一路音频和第一路视频发送 `SETUP`。
- `m=` 行里有多个 payload type 时，只用第一个。
- 轨道数量以 SDP 为准，不需要像 RTMP 那样多等 3 秒确认有没有另一路。

SDP 里的编码由 `Factory` 查找对应的插件。找不到时，这一路不能转成其他协议，但直接转发仍然有效，RTSP 播放器可以收到。

收到 RTP 后，按包头里的 payload type 判断它属于哪个轨道(UDP 按端口判断)。TCP 传输时，如果 payload type 在 SDP 里不存在：

- **推流**：只有一个轨道时，算作这个轨道的包；有两个轨道时，断开连接。
- **拉流**：丢弃这个包，不断开。

## 怎么变成帧

RTP 包先经过 `RtpTrack` 检查，下面这些包会丢弃：

- 超过 `rtp.rtpMaxSize`(10 KB)。
- payload type 不对。推流以这个轨道的第一个包为准，拉流以 SDP 为准。
- SSRC 和之前不同，并且 3 秒内还收到过原来的 SSRC。原来的 SSRC 停止 3 秒以后，才切换到新的。

通过检查的包，由 `PacketSortor` 按序号排序，再交给 `RtspDemuxer`，由各编码的 RTP 解码器还原成帧。

### 丢包和乱序

序号连续的包立刻输出，排序不增加延迟。发现中间缺包时，先把后面的包存起来等待，满足下面任何一个条件就放弃等待，跳过缺少的包：

- 存了超过 1024 个包。
- 最新的序号和等待的序号相差超过 256。
- 距离上一次输出超过 1 秒。

这些条件在收到下一个包时检查。放弃时会打印 `packet dropped` 日志，里面有缺少的序号范围。

RTSP 接入不会请求对方重传。用 UDP 传输丢了包，就只能跳过。转成其他协议的画面通常会停住，直到下一个关键帧；直接转发的播放器可能花屏。网络不好时可以改用 TCP。

序号突然变小时，例如源头重启了编码器，一般要存够 256 个这样的包，或者距离上一次输出超过 1 秒，才会按新的序号继续输出。

## 直接转发

推流和拉流都会把排好序的 RTP 包原样写进 `RtspMediaSource`，供 RTSP 和 WebRTC 播放器使用。这个媒体源收到第一个 RTP 包就注册，不等轨道就绪。拉流时把 `protocol.enable_rtsp` 设为 0，会连直接转发一起关闭。

直接转发有一些代价，例如 RTP 包过大时不适合用 UDP 播放、WebRTC 播放时可能缺少 SPS/PPS，见[同种协议直接转发原始数据包](/zh/reference/architecture/overview#同种协议直接转发原始数据包)。遇到这些问题时，把 `rtsp.directProxy` 设为 0，由 `MultiMediaSourceMuxer` 重新打包。

## RTCP 和保活

**推流**：每个轨道每 5 秒回复一次 RTCP 接收报告(RR)，由收到的 RTP 包触发。推流端发来的发送报告(SR)用来把 RTP 时间戳换算成 NTP 时间。推流端可以不发心跳，只要有数据，连接就不会超时。

**拉流**：有些源站长时间收不到心跳会断开连接，所以 `RtspPlayer` 每 5 秒发送一次，同样由收到的 RTP 包触发。有的源站要求 RTCP，有的要求信令，默认两种轮流发送，见 [issue #642](https://github.com/ZLMediaKit/ZLMediaKit/issues/642)。可以用接口参数调整：

|        参数        | 默认值 | 作用                                |
| :----------------: | :----- | :---------------------------------- |
|  `rtsp_beat_type`  | 0      | 0 轮流发送，1 只发 RTCP，2 只发信令 |
| `beat_interval_ms` | 5000   | 发送间隔，单位毫秒                  |

信令心跳使用 `GET_PARAMETER`。源站在 `OPTIONS` 的回复里没有列出这个命令时，改用 `OPTIONS`。

## 断开以后

### 推流

| 断开的原因                                                                   | 处理                                                                 |
| :--------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| 推流端发送 `TEARDOWN` 正常停止，或者被接口关闭                               | 立即销毁媒体源，播放器随之断开                                       |
| 收到不符合协议的内容，例如上面说的 payload type 不存在                       | 断开连接，立即销毁媒体源                                             |
| 连接断开但没有发送 `TEARDOWN`，例如推流软件崩溃                              | 保留媒体源 `protocol.continue_push_ms`(15 秒)                        |
| 超过 `rtsp.keepAliveSecond`(15 秒)没有收到任何数据，包括信令和 RTP，例如断网 | 断开连接，再保留 15 秒。断开之前重新推流，会被当作重复推流，回复 406 |

保留期间用同样的地址重新推流，会接着使用原来的媒体源，播放器不会断开。重新推流时仍会鉴权，但 SDP 和转协议的选项都沿用原来的，这次答复里只有 `continue_push_ms` 会生效。

WebRTC 播放器目前是例外：重新推流后，如果 RTP 的 SSRC 和原来不同，它的连接还在，但收不到新的音视频，需要重新播放。

保留只在开启 `rtsp.directProxy` 时有效。关闭后，这 15 秒内重新推流会被当作重复推流，回复 406。

### 拉流

下面几种情况算断开：

- RTSP 的 TCP 连接断开。用 UDP 传输 RTP 时也一样。
- 等待 10 秒(`general.wait_track_ready_ms`)后，音视频轨道一路都没有就绪。用 UDP 传输时例外：目前不会断开，只剩直接转发的 `RtspMediaSource`，其他协议一直不出现。
- 超过 5 秒没有收到 RTP。每 2.5 秒检查一次，可以用接口参数 `media_timeout_ms` 修改。
- 收到长度不正确的 RTP 包。用 TCP 传输时，成功以后收到无法解析的信令只会丢弃，不断开。

断开后由 `PlayerProxy` 自动重连，从 `OPTIONS` 重新开始，规则见[拉流代理](/zh/reference/architecture/proxy)。

`general.resetWhenRePlay` 设为 0 时，重连期间会保留重新打包的媒体源，但直接转发的 `RtspMediaSource` 仍会销毁。所以 RTSP 和 WebRTC 播放器还是会断开。其他播放器不会被主动断开，例外见[拉流断开](/zh/reference/architecture/frame_path#拉流断开)。

## 相关的类

除了标明目录的，都在 `src/Rtsp`。

|               类               | 作用                                                   |
| :----------------------------: | :----------------------------------------------------- |
|         `RtspSession`          | 服务端连接，处理推流和播放命令                         |
| `RtspPlayer`、`RtspPlayerImp`  | 拉流客户端。前者负责协议交互，后者负责拆包和直接转发   |
|         `RtspSplitter`         | 从 TCP 数据里分出信令和 RTP 包，服务端和客户端共用     |
|          `SdpParser`           | 解析 SDP                                               |
|   `RtpTrack`、`PacketSortor`   | 检查 RTP 包、按序号排序                                |
|         `RtspDemuxer`          | 根据 SDP 创建轨道，把 RTP 交给各编码的解码器，还原成帧 |
|       `RtspMediaSource`        | 保存 SDP 和环形缓存，供播放器读取                      |
|      `RtspMediaSourceImp`      | 推流用的媒体源，负责直接转发、拆包和转协议             |
|          `RtspMuxer`           | 把帧打包成 RTP，用于其他协议转 RTSP                    |
| `RtpMultiCaster`、`UDPServer`  | 组播播放时发送 RTP，以及共用的 RTCP 端口               |
| `RtcpContext`(目录 `src/Rtcp`) | 统计收发的 RTP，生成 RTCP 报告                         |

各编码在 RTP 里的打包和拆包在 `ext-codec/`，例如 `H264Rtp.cpp`。
