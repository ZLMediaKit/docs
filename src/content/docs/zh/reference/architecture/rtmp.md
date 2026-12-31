---
title: RTMP 和 HTTP-FLV 接入
sidebar:
  order: 3
---

RTMP 是 OBS 等推流软件最常用的协议。ZLMediaKit 可以接收 RTMP 推流，也可以从另一台服务器拉取 RTMP 或 HTTP-FLV 流。FLV 里装的数据和 RTMP 相同，所以放在同一章。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    P["OBS 等推流软件"] -->|"RTMP 推流"| S["RtmpSession"]
    O["另一台服务器"] -->|"RTMP 拉流"| R["RtmpPlayer"]
    O -->|"HTTP-FLV 拉流"| F["FlvPlayer"]
    S --> D["RtmpDemuxer<br/>拆成帧"]
    R --> D
    F --> D
    D --> M["MultiMediaSourceMuxer"]
    S -.->|"直接转发"| RS["RtmpMediaSource"]
    R -.->|"直接转发"| RS
```

HTTP-FLV 只能用来拉流和播放，不能推流。

## 推流怎么接入

服务器监听 `rtmp.port`(1935)。RTMPS 使用 `rtmp.sslport`，自带的配置文件里是 0，也就是不开启。每个连接对应一个 `RtmpSession`，协议的握手和分块由它的父类 `RtmpProtocol` 处理。

1. **握手**：支持简单握手和复杂握手。编译时没有开启 OpenSSL，就只有简单握手。
2. **`connect`、`createStream`、`publish`**：从中得到 vhost、app 和流名称。
3. **鉴权**：收到 `publish` 后广播 `kBroadcastMediaPublish`(`on_publish`)，等业务服务器答复。
4. **检查重复**：同名的流已经存在(包括拉流代理拉来的)，就回复 `NetStream.Publish.BadName` 并断开。
5. **创建媒体源**：创建 `RtmpMediaSourceImp`，里面包含拆包的 `RtmpDemuxer` 和转协议的 `MultiMediaSourceMuxer`。

等待鉴权时，如果推流端已经开始发送数据，只保留解码配置包，其他音视频包会丢弃。

从建立连接到完成第 5 步，不能超过 `rtmp.handshakeSecond`(15 秒)，否则断开。业务服务器答复 `on_publish` 太慢，也会触发这个限制。

## 拉流怎么接入

`PlayerProxy` 根据地址选择客户端：

|               地址               | 客户端       | 说明                                                                                                   |
| :------------------------------: | :----------- | :----------------------------------------------------------------------------------------------------- |
|      `rtmp://`、`rtmps://`       | `RtmpPlayer` | 没写端口时，`rtmp` 用 1935，`rtmps` 用 443                                                             |
| `http(s)://`，路径以 `.flv` 结尾 | `FlvPlayer`  | 路径不是这个结尾时，用接口参数 `schema=flv` 指定。响应的 `Content-Type` 必须是 `video/x-flv`，否则失败 |

什么时候算拉流成功，取决于源站发来的 metadata：

- metadata 里写明了音视频编码：收到第一个音视频数据包就算成功。
- 没有写明：等音视频轨道就绪后才算成功，等待的规则见[第 3 步](/zh/reference/architecture/frame_path#第-3-步-等音频和视频都就绪)。

超时的算法也不同：RTMP 从开始连接到收到第一个音视频包，不能超过 10 秒；HTTP-FLV 的 10 秒只算到收到响应头，之后超过 5 秒没有数据也算失败。其中的 10 秒可以用接口参数 `timeout_sec` 修改。

## 怎么变成帧

`RtmpDemuxer` 先看 metadata 里的 `videocodecid` 和 `audiocodecid`，由此知道有几路轨道、是什么编码。metadata 里没有这些信息时，从收到的音视频包里识别，如果只出现一路，要多等 3 秒确认没有另一路。推流时，`RtmpMediaSourceImp` 还会在轨道就绪后补全 metadata。

拉流时如果 metadata 里没有这些信息，`RtmpDemuxer` 发现流里没有音频，会自己补一路静音的 AAC，这时把 `protocol.add_mute_audio` 设为 0 目前不起作用。

H265、AV1、VP8、VP9 在 RTMP 里有两种写法：Enhanced RTMP 标准，和国内常用的扩展。推流和拉流时两种都能识别。`rtmp.enhanced`(1)只决定 ZLMediaKit 自己打包时用哪一种，1 表示 Enhanced RTMP。

## 直接转发

RTMP 推流和 RTMP 拉流都会把收到的包原样写进 `RtmpMediaSource`，供 RTMP、HTTP-FLV、WS-FLV 播放器使用。所以播放器收到的编码写法和源头相同，不受 `rtmp.enhanced` 影响。播放器只支持另一种写法时，可以把 `rtmp.directProxy` 设为 0，改为重新打包。

HTTP-FLV 拉流没有直接转发，`RtmpMediaSource` 里是重新打包的数据。

## 断开以后

### 推流

| 断开的原因                                                         | 处理                                                             |
| :----------------------------------------------------------------- | :--------------------------------------------------------------- |
| 推流端发送 `deleteStream` 正常停止，或者被接口关闭                 | 立即销毁媒体源，播放器随之断开                                   |
| 连接断开但没有发送 `deleteStream`，例如推流软件崩溃                | 保留媒体源 `protocol.continue_push_ms`(15 秒)                    |
| 超过 `rtmp.keepAliveSecond`(15 秒)没有收到任何数据，例如推流端断网 | 断开连接，再保留 15 秒。断开之前重新推流，会被当作重复推流而拒绝 |
| 数据格式错误，或者等待 10 秒后仍然没有一路可用的音频或视频         | 断开连接，立即销毁媒体源                                         |

保留期间用同样的地址重新推流，会接着使用原来的媒体源，播放器不会断开。重新推流时仍会鉴权，但转协议的选项沿用原来的，这次答复里只有 `continue_push_ms` 会生效。

保留只在开启 `rtmp.directProxy` 时有效。关闭后，这 15 秒内重新推流会被当作重复推流而拒绝。

### 拉流

连接断开，或者超过 5 秒没有收到数据，就算断开，由 `PlayerProxy` 自动重连，规则见[拉流代理](/zh/reference/architecture/proxy)。

`general.resetWhenRePlay` 设为 0 时，重连期间会保留重新打包的媒体源，但直接转发的 `RtmpMediaSource` 仍会销毁。所以拉 RTMP 流时，RTMP 和 FLV 播放器还是会断开；拉 HTTP-FLV 流时没有直接转发，所有媒体源都会保留。保留的媒体源也有断开播放器的情况，见[拉流断开](/zh/reference/architecture/frame_path#拉流断开)。

## 相关的类

都在 `src/Rtmp`。

|             类             | 作用                                                  |
| :------------------------: | :---------------------------------------------------- |
|       `RtmpProtocol`       | 握手、分块、控制消息，服务端和客户端共用              |
|       `RtmpSession`        | 服务端连接，处理推流和播放命令                        |
|        `RtmpPlayer`        | RTMP 拉流客户端                                       |
| `FlvPlayer`、`FlvSplitter` | HTTP-FLV 拉流客户端，把 FLV 拆成和 RTMP 一样的包      |
|       `RtmpDemuxer`        | 解析 metadata，把包交给各编码的解码器，还原成帧       |
|     `RtmpMediaSource`      | 保存 metadata、解码配置和环形缓存，供播放器读取       |
|    `RtmpMediaSourceImp`    | 推流用的媒体源，负责直接转发、拆包和转协议            |
|        `RtmpMuxer`         | 把帧打包成 RTMP，用于其他协议转 RTMP                  |
|         `FlvMuxer`         | 播放 HTTP-FLV、WS-FLV 时，给 RTMP 包加上 FLV 的头和尾 |

各编码在 RTMP 里的打包和拆包在 `ext-codec/`，例如 `H264Rtmp.cpp`。
