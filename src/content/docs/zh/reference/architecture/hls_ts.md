---
title: HLS 和 HTTP-TS 拉流
sidebar:
  order: 5
---

从别的服务器或 CDN 取流时，最常见的是 HLS 和 HTTP-TS。两者传输的都是 TS 数据，区别只在下载方式，所以放在同一章。ZLMediaKit 只能主动去拉这两种流，不能接收它们的推流。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    A["源站的 m3u8 和切片"] -->|"反复下载"| H["HlsPlayer"]
    B["源站的 HTTP-TS"] -->|"一个长连接"| T["TsPlayer"]
    H --> D["DecoderImp<br/>把 TS 拆成帧"]
    T --> D
    D --> C["HlsDemuxer<br/>等轨道就绪<br/>按时间戳放出"]
    C --> M["MultiMediaSourceMuxer"]
```

两种方式都由 `PlayerProxy` 管理，创建方法、重试和关闭见[拉流代理](/zh/reference/architecture/proxy)。

## 怎么选择客户端

|               地址                | 客户端      |
| :-------------------------------: | :---------- |
| `http(s)://`，路径以 `.m3u8` 结尾 | `HlsPlayer` |
|  `http(s)://`，路径以 `.ts` 结尾  | `TsPlayer`  |

很多地址从结尾看不出协议，这时用接口参数 `schema` 指定，HLS 填 `hls`，HTTP-TS 填 `ts`。

## 下载

### HLS

`HlsPlayer` 做两件事，同时进行：

- **刷新 m3u8**：列表有变化，就等一个目标时长(`#EXT-X-TARGETDURATION`)再刷新；没有变化，等一半的时间。已知的切片都下载完时，立即刷新。
- **下载切片**：按列表的顺序，一次下载一个，速度略快于播放。每个切片要在它时长的 2～5 倍时间内下载完，否则算失败，跳过它继续下载下一个。

第一次拿到 m3u8 时，从列表里**最早**的切片开始下载，而不是最新的。所以一开始就比源站落后大约整个列表的时长。列表超过 30 秒时，会因为下面的缓存规则少落后一些。

m3u8 里列出多个码率时，选带宽最高的一个，之后不会切换。

目前只支持普通的 TS 切片，不支持 fMP4 切片(`#EXT-X-MAP`)和加密的切片(`#EXT-X-KEY`)。

### HTTP-TS

`TsPlayer` 发出一个 HTTP 请求，在同一个连接上持续接收数据。HTTP 状态码必须是 200 或 206。

## 怎么变成帧

1. `DecoderImp` 把 TS 拆成 `Frame`。编译时需要开启 `ENABLE_HLS`(默认开启)。
2. 音视频轨道就绪之前，`HlsDemuxer` 把帧直接交给内部的 `MediaSink`，等待的规则和[第 3 步](/zh/reference/architecture/frame_path#第-3-步-等音频和视频都就绪)基本相同。就绪后才算拉流成功，`PlayerProxy` 这时创建 `MultiMediaSourceMuxer`。
3. 就绪之后，`HlsDemuxer` 把帧放进缓存，每 50 毫秒检查一次，按时间戳把到时间的帧交给 `MultiMediaSourceMuxer`。

HLS 的数据是一个切片一个切片到的，经过第 3 步才变得均匀。缓存的规则是：

- 缓存不足 3 秒时，放出的速度会变慢，避免一下子用完。
- 缓存超过 30 秒时，立即放出一部分，降到 15 秒。

TS 里可以有多路音视频：有视频时，只取第一路视频，音频全部保留；没有视频时，只取第一路音频。RTMP 和 RTSP 只支持一路音频，用这两种协议以及 HTTP-FLV、WebRTC 播放时，只有第一路。

流里没有音频时，`HlsDemuxer` 自己会补一路静音的 AAC。所以在这种拉流里，把 `protocol.add_mute_audio` 设为 0 目前不起作用；要去掉静音，把 `protocol.enable_audio` 设为 0。

## 没有直接转发

播放器收到的都是重新打包的数据，即使同样用 HTTP-TS 或 HLS 播放。ZLMediaKit 会重新切片，切片的边界和源站不同。

如果只是想让很多人观看，用不到别的协议，可以把用不到的 `protocol.enable_*` 设为 0，减少打包的开销。

## 断开以后

|             | 什么时候算断开                                                                                                                                                   |
| :---------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **HTTP-TS** | 连接断开，或者超过 5 秒没有收到音视频数据                                                                                                                        |
|   **HLS**   | 偶尔一次下载失败不算断开。m3u8 连续取不到或长时间不更新，或者切片连续下载失败，重试多次仍然不行，才算断开。m3u8 里有 `#EXT-X-ENDLIST` 时，切片全部下载完也算断开 |

断开后，先把缓存里的帧放完，再由 `PlayerProxy` 重连。重连时会新建一个客户端，HLS 又从 m3u8 里最早的切片开始，可能重复一小段已经播过的内容。

这两种拉流没有直接转发，所以 `general.resetWhenRePlay` 设为 0 时，重连期间所有媒体源都会保留，规则见[拉流断开](/zh/reference/architecture/frame_path#拉流断开)。默认值是 1，播放器会断开。

### 拉取已经结束的 HLS

m3u8 里有 `#EXT-X-ENDLIST`，说明内容已经结束，例如点播文件。放完之后 `PlayerProxy` 会按断开处理并重连。只要地址仍然可以访问，就会从头再放一遍，一直循环。

每次重连成功，失败次数都会清零，所以把 `retry_count` 设为 1 或更大也不会停。只想放一遍，把 `retry_count` 设为 0。

### 一路音视频都解析不出来

等待 10 秒(`general.wait_track_ready_ms`)后仍然没有可用的轨道时：

- HTTP-TS 会断开，按拉流失败处理：第一次添加并且没有带 `force=1` 时，删除这个代理；其他情况会重连。
- HLS 目前不一定断开，可能一直停在连接中，需要用 `delStreamProxy` 删除后重新添加。

## 延迟

HLS 拉流的延迟主要来自两处：一开始就落后整个列表的时长，加上源站自己切片的时间。HTTP-TS 没有这两项。两种方式都要经过 `HlsDemuxer` 的缓存，网络平稳时大约多出 3 秒。源站一次送来很多数据时，例如刚连上时的 GOP 缓存、卡顿后的补发，多出来的部分会留在缓存里，不会自动追上，直到超过 30 秒才降到 15 秒。

其他环节的延迟见[延迟来自哪些环节](/zh/reference/architecture/frame_path#延迟来自哪些环节)。

## 相关的类

|             类              | 位置       | 作用                                                   |
| :-------------------------: | :--------- | :----------------------------------------------------- |
| `HlsPlayer`、`HlsPlayerImp` | `src/Http` | 刷新 m3u8，下载切片，判断断开                          |
|         `HlsParser`         | `src/Http` | 解析 m3u8                                              |
|  `TsPlayer`、`TsPlayerImp`  | `src/Http` | HTTP-TS 客户端                                         |
|       `HttpTSPlayer`        | `src/Http` | 下载一段 TS，HLS 用它下载切片                          |
|        `HlsDemuxer`         | `src/Http` | 等轨道就绪，缓存帧并按时间戳放出，定义在 `HlsPlayer.h` |
|  `DecoderImp`、`TSDecoder`  | `src/Rtp`  | 把 TS 拆成帧，和 SRT、RTP 接入共用                     |
