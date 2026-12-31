---
title: SRT 接入
sidebar:
  order: 7
---

SRT 基于 UDP，自带丢包重传和加密，常用来在公网上传输直播流。OBS、FFmpeg 都可以用它推流。ZLMediaKit 可以接收 SRT 推流，也可以从另一台 SRT 服务器拉流。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    P["OBS、FFmpeg"] -->|"SRT 推流"| S["SrtSession<br/>收 UDP 包"]
    S --> T["SrtTransportImp<br/>握手、重传、鉴权"]
    O["另一台 SRT 服务器"] -->|"SRT 拉流"| C["SrtPlayerImp<br/>握手、重传"]
    T --> D1["DecoderImp<br/>把 TS 拆成帧"]
    C --> D2["DecoderImp<br/>把 TS 拆成帧"]
    D2 --> H["HlsDemuxer<br/>等轨道就绪<br/>按时间戳放出"]
    D1 --> M["MultiMediaSourceMuxer"]
    H --> M
```

SRT 只负责传输，里面装的必须是 TS。编译时需要开启 `ENABLE_SRT` 和 `ENABLE_HLS`(TS 拆包用到)，两者默认都开启。地址格式、参数和 OBS、FFmpeg 的用法见 [SRT 使用文档](/zh/guide/protocol/srt)。

## 推流怎么接入

服务器监听 UDP 端口 `srt.port`(9000)，设为 0 就不开启。推流和播放共用这个端口。

每个对端地址对应一个 `SrtSession`，它只负责收包。协议的处理在 `SrtTransportImp` 和它的父类 `SrtTransport` 里。

1. **第一次握手**(INDUCTION)：创建 `SrtTransportImp`，回复一个 cookie。
2. **第二次握手**(CONCLUSION)：对方带着 cookie、`streamid`、延迟和加密信息再次请求。服务器核对加密，确定延迟，回复后握手完成。
3. **解析 `streamid`**：得到 vhost、app、流名称，以及是推流还是播放。
4. **鉴权**：广播 `kBroadcastMediaPublish`(`on_publish`)，等业务服务器答复。
5. **创建 `MultiMediaSourceMuxer`**：转协议的选项取自答复。

鉴权在握手完成之后。所以推流被拒绝时，推流端会先看到连接成功，随后被断开。

等待鉴权时，收到的数据照常拆成帧，先缓存起来，通过后再补发。最多缓存 200 项，超出的帧会丢弃，连接不会断开。

代码里没有单独检查同名的流是否正在推。重名时，`on_publish` 照常触发，新的流要到注册媒体源时才会失败，随后断开。

### `streamid` 的规则

`streamid` 必须以 `#!::` 开头，后面是用逗号分隔的 `键=值`，例如 `#!::r=live/test,m=publish`。

|  键  | 含义                                                                        |
| :--: | :-------------------------------------------------------------------------- |
| `r`  | `app/流名称`，必填。只取前两段，多出来的部分会忽略                          |
| `m`  | 等于 `publish` 是推流，其他值或者没有写都是播放                             |
| `h`  | vhost，没有写就用默认的。只有开启了 `general.enableVhost`(默认关闭)才起作用 |
| 其他 | 和 `m` 一起放进 URL 参数，业务服务器可以在 `on_publish`、`on_play` 里读到   |

格式不对，或者缺少 `r`，握手后立即断开。

## 拉流怎么接入

地址以 `srt://` 开头时，`PlayerProxy` 使用 `SrtPlayerImp`。握手、重传等协议处理在它的父类 `SrtCaller` 里。

ZLMediaKit 只能作为 caller 主动连接对方。对方的域名只解析成 IPv4。`streamid` 写在地址里，原样发给对方。目前不以 `#!::` 开头的 `streamid` 会被忽略，发出去的是空值。

下面几个值由 `addStreamProxy` 的参数指定，写在地址里不起作用：

|     参数      | 作用                                                                |
| :-----------: | :------------------------------------------------------------------ |
|   `latency`   | 延迟，单位毫秒。没有填时按往返时间计算，见[延迟](#延迟)             |
| `passPhrase`  | 密码，和配置项 `srt.passPhrase` 无关，后者只用于接收端              |
| `timeout_sec` | 超时时间，默认 10 秒。握手和拉流过程都用它，见[断开以后](#断开以后) |

握手成功还不算拉流成功，要等 TS 里的音视频轨道就绪，这时 `PlayerProxy` 才创建 `MultiMediaSourceMuxer`。所以对方没有这路流时，握手仍可能成功，随后被对方断开或者超时，这都算拉流失败。

如果等待 10 秒(`general.wait_track_ready_ms`)后没有一路轨道可用，但对方一直在发送数据，目前不会断开，代理一直停在连接中，需要用 `delStreamProxy` 删除后重新添加。这期间 `addStreamProxy` 接口也不会返回。

## 怎么变成帧

推流和拉流都由 `DecoderImp` 把 TS 拆成 `Frame`，和 HLS、HTTP-TS 用的是同一个类。拆包时发现数据不完整的帧会丢弃。

H264、H265 默认要等下一帧到来，才能确定上一帧已经完整。`rtp_proxy.merge_frame`(1)控制这一步，它的名字属于 RTP，但对 SRT 同样有效。如果关键帧之后先到的是音频，就立即输出这个关键帧。

拆成帧以后，推流和拉流的走法不同：

- **推流**：直接交给 `MultiMediaSourceMuxer`。
- **拉流**：先经过 `HlsDemuxer`，每 50 毫秒检查一次，把到时间的帧放出，规则和 [HLS、HTTP-TS 拉流](/zh/reference/architecture/hls_ts#怎么变成帧)相同。网络平稳时大约多出 3 秒的延迟，对方一次送来很多数据时会更多，见[延迟](/zh/reference/architecture/hls_ts#延迟)。

SRT 没有直接转发。即使播放端也用 SRT，收到的也是重新打包的 TS。

## 断开以后

### 推流

以下情况算断开：

- 推流端发送 SHUTDOWN，或者被接口关闭。
- 超过 `srt.timeoutSec`(5 秒)没有收到任何包。心跳包也算，所以推流端没有画面但还在发心跳时，不会断开。
- 和已有的流重名，或者等待 10 秒(`general.wait_track_ready_ms`)后，已发现的音视频轨道一路都没有就绪。
- 推流端的 IP 或端口变了。目前不支持连接迁移，新地址发来的包不会处理，旧连接等到超时后断开。

断开后立即销毁媒体源，播放器随之断开。`protocol.continue_push_ms`(15 秒)的断线保留对 SRT 不起作用。

### 拉流

以下情况算断开：

- 对方发送 SHUTDOWN。
- 超过 `timeout_sec`(10 秒)没有收到任何包。
- 握手完成后，超过 `timeout_sec` 没有收到媒体数据。只有心跳也算断开，这一点和推流不同。

目前的版本里，拉流成功之后再断开，`PlayerProxy` 收不到通知，所以不会重连。代理的状态仍然是播放中，媒体源还在，但没有新数据。需要用 `delStreamProxy` 删除后重新添加。

拉流成功之前的失败不受影响，仍然按[拉流代理](/zh/reference/architecture/proxy)的规则重试或者删除代理。

## 丢包重传

`SrtTransport`(服务端)和 `SrtCaller`(客户端)各有一套收发逻辑，做法相同，共用同一组队列类。

**接收时**，包先进入 `PacketRecvQueue`：

- 顺序正确的包立即取出，不等待。
- 中间缺了包，后面的先留在队列里，同时向对方发送 NAK，列出缺少的序号。NAK 的间隔由往返时间决定，最短 20 毫秒。
- 等待超过延迟时间仍没有收到，就跳过缺少的包，继续往下取。

**发送时**，发出的包保留在 `PacketSendQueue`，直到对方确认收到，或者超过延迟时间。收到 NAK 就从这里重发，包已经不在队列里时，发送 DROPREQ 告诉对方不用再等。

两个队列各自最多存放 `srt.pktBufSize`(8192)个包，放不下的会丢弃。码率很高、延迟又设得很大时，需要一起调大。

## 延迟

SRT 的延迟是指"缺包时最多等多久"，由双方在握手时商定。没有丢包时，ZLMediaKit 收到包就往下处理，不会固定推迟这么久。

|      | 取值                                                                                                                                    |
| :--: | :-------------------------------------------------------------------------------------------------------------------------------------- |
| 推流 | 取三者中最大的：对方要求的值、握手时测得的往返时间 × `srt.latencyMul`(4)、120 毫秒                                                      |
| 拉流 | 填了 `latency` 就用它，没有填就取往返时间 × `srt.latencyMul`，不小于 120 毫秒。对方回复的值更大时用对方的。实际最多等待这个值的 1.25 倍 |

花屏或者丢帧较多时，可以调大推流端的延迟或 `srt.latencyMul`，留出更多重传的时间。

## 加密

服务端的密码是 `srt.passPhrase`，默认为空，表示不加密。这是全局设置，推流和播放共用。

- 只有一方设置了密码，或者两边密码不同，握手会被拒绝。
- 加密方式是 AES-CTR，密钥长度跟随连接的发起方。ZLMediaKit 自己拉流时用 AES-128。
- 编译时需要 OpenSSL。

## 相关的类

|                  类                  | 位置       | 作用                                                              |
| :----------------------------------: | :--------- | :---------------------------------------------------------------- |
|             `SrtSession`             | `srt/`     | 服务端收包，根据握手信息或 socket id 找到对应的 `SrtTransportImp` |
|            `SrtTransport`            | `srt/`     | 服务端协议：握手、加密、重传、超时                                |
|          `SrtTransportImp`           | `srt/`     | 解析 `streamid`，鉴权，推流时拆 TS，播放时读取 `TSMediaSource`    |
|             `SrtCaller`              | `srt/`     | 客户端协议，拉流和转推共用                                        |
|     `SrtPlayer`、`SrtPlayerImp`      | `srt/`     | 拉流客户端                                                        |
| `PacketRecvQueue`、`PacketSendQueue` | `srt/`     | 接收和发送队列，排序、保留待重传的包                              |
|               `Crypto`               | `srt/`     | 加密和解密                                                        |
|      `DecoderImp`、`TSDecoder`       | `src/Rtp`  | 把 TS 拆成帧                                                      |
|             `HlsDemuxer`             | `src/Http` | 拉流时等轨道就绪、按时间戳放出，定义在 `HlsPlayer.h`              |
