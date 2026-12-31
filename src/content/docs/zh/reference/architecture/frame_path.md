---
title: 一帧数据从接入到播放
sidebar:
  order: 2
---

一路流有两种接入方式：别人推给 ZLMediaKit，或者 ZLMediaKit 主动去拉。无论哪种方式、哪种协议，数据拆成帧以后走的都是同一套代码。

本页讲所有接入方式共用的规则和步骤。每种接入方式特有的部分，各有一章：

|                          章节                           |  推流  |  拉流  | 直接转发               |
| :-----------------------------------------------------: | :----: | :----: | :--------------------- |
|   [RTMP 和 HTTP-FLV](/zh/reference/architecture/rtmp)   |   有   |   有   | RTMP 有，HTTP-FLV 没有 |
|         [RTSP](/zh/reference/architecture/rtsp)         |   有   |   有   | 有                     |
|   [HLS 和 HTTP-TS](/zh/reference/architecture/hls_ts)   |   无   |   有   | 没有                   |
|       [WebRTC](/zh/reference/architecture/webrtc)       |   有   |   有   | 有                     |
|          [SRT](/zh/reference/architecture/srt)          |   有   |   有   | 没有                   |
|    [GB28181 和 RTP](/zh/reference/architecture/rtp)     |   有   |   无   | 没有                   |
| [FFmpeg 和程序接入](/zh/reference/architecture/program) | 见该章 | 见该章 | 见该章                 |

MP4 文件点播见[录制、HLS 和点播](/zh/reference/architecture/record)。

内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。`Frame`、`Track`、`MediaSource` 等名词的含义见[整体架构](/zh/reference/architecture/overview)。

## 全程概览

```mermaid
flowchart TB
    P["推流"] -->|"先鉴权"| S["各协议的接收端"]
    C["拉流"] -->|"主动去连"| X["PlayerProxy"]
    S -->|"拆成帧"| M["MultiMediaSourceMuxer<br/>转成其他协议"]
    X -->|"拆成帧"| M
    S -.->|"直接转发"| D["同协议的媒体源"]
    X -.->|"直接转发"| D
    M --> R1["RtmpMediaSource"]
    M --> R2["RtspMediaSource"]
    M --> R3["TSMediaSource"]
    M --> R4["FMP4MediaSource"]
    M --> R5["HLS 切片文件<br/>HlsMediaSource"]
    R1 --> V1["RTMP<br/>HTTP-FLV<br/>WS-FLV"]
    R2 --> V2["RTSP<br/>WebRTC"]
    R3 --> V3["HTTP-TS<br/>WS-TS<br/>SRT"]
    R4 --> V4["HTTP-fMP4<br/>WS-fMP4"]
    R5 --> V5["HLS"]
```

箭头表示数据的方向，虚线是不经过转换的原始数据包，只有 RTMP、RTSP、WebRTC 接入时有。"同协议的媒体源"是指 `RtmpMediaSource` 或 `RtspMediaSource`。同一种协议不会产生两份：已经直接转发的，`MultiMediaSourceMuxer` 就不再生成。

## 第 1 步：接入

### 推流：等对方送过来，先鉴权

收到推流请求后，先广播 `kBroadcastMediaPublish` 事件，等业务服务器通过 `on_publish` 答复。没有开启 Web Hook 时直接放行。

答复里可以带上这一路流要转成哪些协议、是否录制等选项(`ProtocolOption`)，没带的用配置文件 `[protocol]` 里的值。所以每路流可以有不同的设置。

如果同名的流已经存在(包括拉流代理拉来的)，新的推流会被拒绝。SRT、RTP 推流没有单独做这项检查，要到第 5 步注册媒体源时才会失败。

### 拉流：主动去连，不需要推流鉴权

拉流代理由 `PlayerProxy` 负责，每路一个，有三种方式创建：

- 业务服务器调用 `addStreamProxy` 接口。
- 有人播放一路不存在的流时，业务服务器收到 `on_stream_not_found` 后再调用这个接口，见[实现按需拉流](/zh/guide/media_server/on-demand_streaming)。
- 配置了 `cluster.origin_url` 时，遇到不存在的流会自动去源站拉取，不再触发 `on_stream_not_found`。

`PlayerProxy` 根据地址选择对应协议的客户端。拉流成功后，它创建一个 `MultiMediaSourceMuxer`，之后的过程就和推流一样了。

拉流不会触发 `on_publish`。转成哪些协议、是否录制，由调用接口时的参数决定，没带的同样用 `[protocol]` 里的值。

第一次连接就失败时，接口返回错误，并删除这个代理。如果希望它继续重试，调用时要带上 `force=1`。更多细节见[拉流代理、转推和集群](/zh/reference/architecture/proxy)。

## 第 2 步：拆成帧，能直接转发的同时直接转发

收到的数据都要拆成 `Frame`，交给 `MultiMediaSourceMuxer` 转成其他协议。各协议用的拆包类不同：

|              接入方式              | 拆包的类      | 直接转发写到哪里                                |
| :--------------------------------: | :------------ | :---------------------------------------------- |
|                RTMP                | `RtmpDemuxer` | `RtmpMediaSource`，供 RTMP 和 FLV 播放器使用    |
|              HTTP-FLV              | `RtmpDemuxer` | 没有                                            |
|            RTSP、WebRTC            | `RtspDemuxer` | `RtspMediaSource`，供 RTSP 和 WebRTC 播放器使用 |
| HLS、HTTP-TS、SRT、GB28181(PS、TS) | `DecoderImp`  | 没有                                            |

直接转发是把收到的包原样写进同协议的媒体源，所以包里的时间戳和源头相同，第 4 步的时间戳修正对它不起作用。把 `rtmp.directProxy` 或 `rtsp.directProxy` 设为 0，可以关闭对应协议的直接转发，改由 `MultiMediaSourceMuxer` 重新打包。

推流和拉流的直接转发有两点不同：

|                                                  |                推流                 |                      拉流                       |
| :----------------------------------------------- | :---------------------------------: | :---------------------------------------------: |
| 没有任何协议需要转换时                           | 第 3 步完成后跳过拆包，只做直接转发 |                    仍然拆包                     |
| `protocol.enable_rtmp` 和 `protocol.enable_rtsp` |           不影响直接转发            | 设为 0 后，对应的协议既不直接转发，也不重新打包 |

"没有任何协议需要转换"是指：其他协议都已关闭，或者设为有人看才转，并且没有人看这些协议、没有录制，也没有在用 `startSendRtp` 这类功能。默认配置下不会出现这种情况。

## 第 3 步：等音频和视频都就绪

各协议打包前，必须先知道 SPS/PPS、采样率这类解码信息，它们要从最初的几帧里得到。这项工作由 `MultiMediaSourceMuxer` 的父类 `MediaSink` 完成：轨道没有就绪时，先把帧缓存起来，就绪后再补发。每路最多缓存 `general.unready_frame_cache`(100)帧，超出就清空重来。

从 HLS、HTTP-TS、SRT 拉流时，`HlsDemuxer` 会先按基本相同的规则等一遍，就绪之后才创建 `MultiMediaSourceMuxer`。

|               情况               | 处理                                                                                                          |
| :------------------------------: | :------------------------------------------------------------------------------------------------------------ |
|     所有轨道都拿到了解码信息     | 立即开始转协议。RTMP 的 metadata、RTSP 的 SDP、TS 的节目表会事先说明有几路，以它们为准                        |
| 事先不知道有几路，目前只出现一路 | 再等 `general.wait_add_track_ms`(3 秒)，没有等到另一路就开始。TS 里只有一路音频时也是这样                     |
|     说好有音频，却一直没数据     | 超过 `general.wait_audio_track_data_ms`(1 秒)后，忽略音频                                                     |
|     有轨道一直拿不到解码信息     | 最多等 `general.wait_track_ready_ms`(10 秒)，只保留已就绪的轨道。一路都没有时，多数接入方式会断开，例外见各章 |

流里没有音频时，默认会补一路静音的 AAC(`protocol.add_mute_audio`)。直接转发的协议不经过这一步，所以仍然没有声音。从 HLS、HTTP-TS、SRT 拉流时，把它设为 0 目前不起作用；拉取 RTMP、HTTP-FLV 时，如果 metadata 里没有写明编码，也是这样。这时要去掉静音，把 `protocol.enable_audio` 设为 0。

## 第 4 步：转成其他协议

就绪以后，每一帧先经过时间戳修正，再依次交给每个打包器。修正方式由 `protocol.modify_stamp` 决定，默认取相对时间戳，并处理跳跃和回退。

|    打包结果    | 写到哪里                    | 开关(默认值)                  | 谁来播放               |
| :------------: | :-------------------------- | :---------------------------- | :--------------------- |
|      RTMP      | `RtmpMediaSource`           | `protocol.enable_rtmp`(1)     | RTMP、HTTP-FLV、WS-FLV |
|      RTP       | `RtspMediaSource`           | `protocol.enable_rtsp`(1)     | RTSP、WebRTC           |
|       TS       | `TSMediaSource`             | `protocol.enable_ts`(1)       | HTTP-TS、WS-TS、SRT    |
|      fMP4      | `FMP4MediaSource`           | `protocol.enable_fmp4`(1)     | HTTP-fMP4、WS-fMP4     |
|  HLS，TS 切片  | 切片文件和 `HlsMediaSource` | `protocol.enable_hls`(1)      | HLS                    |
| HLS，fMP4 切片 | 切片文件和 `HlsMediaSource` | `protocol.enable_hls_fmp4`(0) | HLS(fMP4)、DASH        |
|    MP4 文件    | 录像文件                    | `protocol.enable_mp4`(0)      | 录制完成后点播         |

已经直接转发的协议不在这里打包：从 RTMP 接入时没有第一行，从 RTSP、WebRTC 接入时没有第二行。

打包时只换封装，不重新编码。如果某种协议不支持这种编码，对应的媒体源里就没有这一路音频或视频。

帧还会写进 `MultiMediaSourceMuxer` 自己的一份缓存，供 `startSendRtp`(GB28181 级联)和 `startRecordTask`(事件录像)使用。

## 第 5 步：媒体源注册，可以被播放器找到

媒体源收到第一份数据时，把自己登记到一张全局表里，表的键是协议、vhost、app、stream。同一路流的各种协议**分别登记，时间也不同**：

1. 直接转发的协议，收到第一个音视频数据包就登记，不等第 3 步。RTMP 的解码配置包不算数据包。
2. 重新打包的 RTMP、RTSP、TS、fMP4，在第 3 步完成之后登记。
3. HLS 要等第一个切片写完。切片只在关键帧处切开，时长不少于 `hls.segDur`(2 秒)，所以它最晚出现。设置 `hls.fastRegister=1` 可以提前。

每登记一种协议，就广播一次 `kBroadcastMediaChanged`，对应 Web Hook 的 `on_stream_changed`。一路流会收到多次通知，原因就在这里。

## 第 6 步：写入环形缓存

除 HLS 以外，每个媒体源都用一个 `RingBuffer` 保存数据，默认留住最近的一个 GOP(从一个关键帧到下一个关键帧之间的数据)，并把新数据分发给所有播放器。

缓存最多保存 512 项，超出就清空，等下一个关键帧再重新开始。以 RTMP 接入为例，25 帧的视频加 AAC 音频，关键帧间隔超过 7 秒左右就会超出，新播放器要多等一会儿才有画面。

```mermaid
flowchart LR
    W["这路流的归属线程<br/>写入一次"] -->|"一个任务"| T1["线程 1"]
    W -->|"一个任务"| T2["线程 2"]
    T1 --> A["播放器 A"]
    T1 --> B["播放器 B"]
    T2 --> C["播放器 C"]
    T2 --> D["播放器 D"]
```

- 每路流有一个归属线程，拆包、转协议都在这个线程里进行，见[线程和异步](/zh/reference/architecture/threads#一路流属于哪个线程)。
- 写入时，给每个**有播放器的线程**投递一个任务，再由那个线程逐个发给自己的播放器。线程切换的次数取决于线程数，和播放器数量无关。
- 各线程、各播放器共用同一份数据，只增加引用计数，不复制内容。

写入之前，`PacketCache` 可能把几个包合成一批，以减少写入次数：

- RTP 包默认按时间戳合并，等下一个时间戳的包到来才写入，最多增加一帧的延迟。设置 `rtsp.lowLatency=1` 可以关闭合并。
- 其他协议默认不合并。
- 设置 `general.mergeWriteMS` 后，所有协议都会攒够指定的时长再写入，性能更好，延迟更高。只有开启了 `rtsp.lowLatency` 的 RTP 不受影响。

## 第 7 步：播放器取走数据

播放器连接后，先广播 `kBroadcastMediaPlayed` 做播放鉴权(`on_play`)，通过后再去全局表里找流。

如果没有找到，不会马上失败，而是广播 `kBroadcastNotFoundStream`(`on_stream_not_found`)，然后最多等待 `general.maxStreamWaitMS`(15 秒)。等待期间流出现了，就接着播放。"先播放后推流"和"按需拉流"都依靠这个机制。RTMP、RTSP 播放器还受各自的 `handshakeSecond`(15 秒)限制，想等得更久要一起调大。

找到流以后，各种播放器的做法如下：

- **RTMP**：先发送 metadata 和解码配置，再从环形缓存读取。新播放器会立刻收到缓存的 GOP，所以能很快出画面，之后跟随实时数据。
- **HTTP-FLV、WS-FLV**：读取同一个 `RtmpMediaSource`，由 `FlvMuxer` 给每个包加上 FLV 的头和尾。
- **WebRTC**：读取 `RtspMediaSource`，因为两者传输的都是 RTP。所以关闭 `protocol.enable_rtsp` 后，除了从 RTSP、WebRTC 推上来的流，其他流都不能用 WebRTC 播放。
- **HLS**：没有长连接。m3u8 从内存返回，切片从磁盘读取。为了统计观看人数，`HttpFileManager` 用 cookie 识别每个播放器。

发送是异步的，网速慢的播放器不会卡住别人。如果它的数据积压超过 `keepAliveSecond` 仍发不出去，连接会被断开。`[rtmp]`、`[rtsp]`、`[http]` 各有自己的 `keepAliveSecond`。

## 断开，或者没有人看

### 推流断开

推流端正常停止，或者被接口关闭时，立即销毁媒体源，播放器随之断开。

没有正常停止就断开，例如推流程序崩溃，处理方式取决于协议：

- **RTMP、RTSP**：保留 `protocol.continue_push_ms`(15 秒)。这段时间内用同样的地址重新推流，会接着使用原来的媒体源，播放器不会断开。条件是开启了对应的 `directProxy`。RTSP 推流时，WebRTC 播放器目前是例外，见 [RTSP 接入](/zh/reference/architecture/rtsp#断开以后)。
- **其他推流方式**：不保留，立即销毁。

如果是断网，服务器收不到通知，要等超时才判定断开(RTMP、RTSP 是各自的 `keepAliveSecond`，15 秒)。在这之前重新推流，会被当作重复推流而拒绝。

### 拉流断开

`PlayerProxy` 会自动重连，间隔逐次变长，最长 60 秒。最多连续重试多少次，由调用接口时的 `retry_count` 决定，默认不限次数；自动从源站拉流时由 `cluster.retry_count`(3)决定。目前的版本有一个例外：SRT 拉流开始后再断开，不会自动重连。

怎样才算断开，各种协议不同，见各章。

重连期间，播放器会不会断开，由 `general.resetWhenRePlay` 决定：

- **1(默认)**：先销毁所有媒体源，播放器随之断开，重连成功后重新创建。
- **0**：在放弃重连之前，保留 `MultiMediaSourceMuxer` 产生的媒体源，不主动断开它们的播放器。直接转发的媒体源仍会销毁，使用它的播放器还是会断开。

设为 0 时，用 HTTP-FLV、HTTP-TS、HTTP-fMP4 播放的，超过 `http.keepAliveSecond`(自带的配置文件里是 30 秒)没有数据仍会断开。重连后如果编码参数变了，HTTP-fMP4 播放器也会断开，WebRTC 播放器要重新播放才有画面。

`continue_push_ms` 只用于推流，对拉流不起作用。

### 没有人看

推流和拉流的处理相同：经过 `general.streamNoneReaderDelayMS`(20 秒)广播 `kBroadcastStreamNoneReader`(`on_stream_none_reader`)，由业务服务器决定是否关闭。设置了 `protocol.auto_close=1` 时，同样等 20 秒，然后自动关闭，不需要业务服务器答复。

拉流代理这样关闭后，不会再重连。配置了 `cluster.origin_url` 时，所有拉流代理在没有人看时都会自动关闭，包括通过接口添加的，并且不再触发 `on_stream_none_reader`。

## 延迟来自哪些环节

|    环节    | 影响和相关配置                                                                                                                                                               |
| :--------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  拉流起点  | 只影响从 HLS 拉流。`HlsPlayer` 从 m3u8 里最早的切片开始下载，所以一开始就比源站落后大约整个列表的时长                                                                        |
|  拉流缓存  | 影响从 HLS、HTTP-TS、SRT 拉流。网络平稳时大约 3 秒，源站一次送来很多数据时会更多，见 [HLS 和 HTTP-TS 拉流](/zh/reference/architecture/hls_ts#延迟)                           |
| 等轨道就绪 | 只在流刚接入时，推迟可以播放的时间，由第 3 步的三个等待时间控制。直接转发的协议不受影响                                                                                      |
|  等下一帧  | H264、H265 转成其他协议时，要等下一帧到来，才能确定上一帧已经完整，大约一帧。直接转发没有这段延迟。RTP 可以用 `rtp.lowLatency=1` 去掉，但一帧分成多个 slice 的 H264 可能花屏 |
| RTP 包合并 | 在"等下一帧"之外，最多再加一帧，用 `rtsp.lowLatency=1` 去掉                                                                                                                  |
|  GOP 缓存  | 新播放器从最近的关键帧开始收。播放器如果不追赶，就会一直落后这么多。缩短编码器的关键帧间隔可以减轻                                                                           |
|   合并写   | 和设置的时长差不多，由 `general.mergeWriteMS` 控制，默认关闭                                                                                                                 |
|  平滑发送  | 把突然涌来的帧均匀发出，由 `protocol.paced_sender_ms` 控制，默认关闭                                                                                                         |
|  HLS 切片  | 播放器通常先缓冲几个切片，延迟以秒计，取决于 `hls.segDur` 和关键帧间隔                                                                                                       |

播放器自身的缓冲也占很大一部分，见[直播延时的本质](/zh/reference/documents/the_nature_of_live_broadcast_delay)。
