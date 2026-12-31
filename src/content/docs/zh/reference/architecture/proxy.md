---
title: 拉流代理、转推和集群
sidebar:
  order: 12
---

ZLMediaKit 主动建立的媒体连接有两种：拉流代理从别的服务器取流，转推把本机的流推给别的服务器。集群建立在拉流代理之上：本机没有这路流时，自动去源站拉。

本章讲这三件事的管理规则：怎么创建、失败后怎么重试、什么时候结束。每种协议怎么连接、怎么算断开，见各接入章节，目录在[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

## 拉流代理

每一路拉流对应一个 `PlayerProxy`。它继承 `MediaPlayer`，后者通过 `PlayerBase::createPlayer` 按地址创建对应协议的客户端。

```mermaid
flowchart TB
    A["addStreamProxy"] --> B["第一次连接"]
    B -->|"成功"| C["创建 MultiMediaSourceMuxer<br/>开始转协议"]
    B -->|"失败，没有带 force=1"| X["删除代理，接口返回错误"]
    B -->|"失败，带了 force=1"| W["等待一段时间"]
    C -->|"断开"| W
    W --> R["重新连接"]
    R -->|"成功"| C
    R -->|"失败"| W
    R -->|"失败，重试次数用完"| Y["关闭并删除代理"]
    C -->|"被接口关闭<br/>或者没有人看时自动关闭"| Y
```

### 创建

`addStreamProxy` 接口用 `vhost/app/stream` 作为代理的 key，存放在 `server/WebApi.cpp` 的 `s_player_proxy` 里，只在内存中，重启后消失。同一个 key 的代理已经存在时，返回错误 `This stream already exists`。

接口要等第一次连接有了结果才返回，所以源站很慢时，这个请求也会等很久。连接和握手最多等 `timeout_sec`，默认 10 秒。从 HLS、HTTP-TS、SRT 拉流时，连上之后还要等轨道就绪，可能更久。

参数分两类，去向不同：

|                       参数                       | 去向                                                                                                                      |
| :----------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------ |
| `enable_*`、`*_demand`、`mp4_*`、`auto_close` 等 | 组成 `ProtocolOption`，决定转成哪些协议、是否录制。没有带的用 `[protocol]` 里的值                                         |
|   `rtp_type`、`schema`、`media_timeout_ms` 等    | 原样交给 `MediaPlayer`，用来选择协议客户端，或者由客户端自己读取。参数名定义在 `src/Common/config.h` 的 `Client` 命名空间 |

全部参数见 [addStreamProxy](/zh/guide/media_server/restful_api)。

下面三个参数由代理自己使用：

- **`force`**：第一次连接失败时怎么办。不带时，删除代理并返回错误；设为 1 时，接口返回成功，代理保留，按 `retry_count` 继续重试。
- **`retry_count`**：最多连续重试多少次，默认 -1，不限次数。成功一次就重新计数。设为 0 时，断开后不重连。
- **`timeout_sec`**：每次连接和握手最多等多久，重连时同样有效。

轨道数量也在这里限制。HLS、HTTP-TS、SRT 拉流最多保留 16 路，其他协议最多 2 路。视频只取第一路；没有视频时，音频也只取一路。

### 重试

连接失败和成功后断开，走的是同一套重试规则。第一次等 2 秒，之后依次是 3、6、9、12 秒，每次多 3 秒，最长 60 秒。连接成功后，下一次断开又从 2 秒开始。

每次失败或断开，都会广播 `kBroadcastPlayerProxyFailed`。这个事件目前只交给 Python 插件的 `on_player_proxy_failed`，没有对应的 Web Hook。

SRT 是例外：拉流开始后再断开，目前不会自动重连，代理会一直留在列表里。要先用 `delStreamProxy` 删除，再重新添加。

### 重连后怎么接上

断开时，直接转发用的媒体源总是会销毁。`MultiMediaSourceMuxer` 是否保留，由 `general.resetWhenRePlay`(1) 决定：

- **1**：立即销毁，播放器断开。重连成功后重新创建。
- **0**：保留，不主动断开正在看的播放器，只是暂时没有新数据。放弃重连时才销毁。用 HTTP-FLV、HTTP-TS、HTTP-fMP4 播放的，太久没有数据仍会断开，见[拉流断开](/zh/reference/architecture/frame_path#拉流断开)。

设为 0 时，重连成功后要确认新的流能不能接着原来的用。`PlayerProxy` 先比较轨道的数量和编号，再逐路比较：

- 比较的内容有编码类型、解码配置(例如 SPS/PPS)、视频的宽高、音频的采样率、声道数和位深。帧率不比较。
- 全部相同，就把新客户端的数据接到原来的 `MultiMediaSourceMuxer` 上，录制和切片也接着写。
- 有任何一项不同，就调用 `resetTracks`，让各个打包器清掉旧的轨道，再加入新的轨道，正在录制的 MP4 会另起一个文件。媒体源对象仍然保留，RTMP、RTSP、HTTP-FLV、HTTP-TS 播放器不会被服务器断开，能不能适应编码参数的变化，取决于播放器自己。HTTP-fMP4 播放器会被断开。WebRTC 播放器的连接还在，但收不到新的音视频，需要重新播放。

目前有一种情况，每次重连都会按"不同"处理：源流只有视频，由 ZLMediaKit 补了静音音频；或者源流有音频，但设置了 `enable_audio=0`。从 HLS、HTTP-TS、SRT 拉取只有视频的流时没有这个问题。

两种情况下，默认的时间戳修正都会让时间戳接着断开前继续增加。

### 结束

以下几种情况会结束代理：

|                      原因                       | 说明                                                                                                        |
| :---------------------------------------------: | :---------------------------------------------------------------------------------------------------------- |
|              调用 `delStreamProxy`              | 按 key 删除，正在等待重连的也会取消                                                                         |
|              调用 `close_streams`               | 按流关闭，效果相同，有人在看时要带 `force=1`。重连期间媒体源已经销毁时，找不到这路流，要用 `delStreamProxy` |
| 没有人看，并且 `on_stream_none_reader` 答复关闭 | 和 `close_streams` 走同一个函数 `PlayerProxy::close`，不会再重连                                            |
|       没有人看，并且设置了 `auto_close=1`       | 同上，不需要业务服务器答复                                                                                  |
|         连续重试 `retry_count` 次都失败         | 自动删除                                                                                                    |

### 查看状态

`listStreamProxy` 列出全部代理，`getProxyInfo` 查询其中一个。排查问题时注意两个字段：

- `status` 只表示有没有成功过，断开以后也不会变回去。看当前状态要用 `status_str`，失败时里面有原因。
- `rePullCount` 是断开后重新拉流的次数，不包含连接失败后的重试。

### 更换地址

HTTP API 目前没有修改地址的接口，要先删除再添加。Python 插件可以调用 `mk_loader.update_stream_proxy`，新的地址和参数在下一次重连时生效，当前的连接不受影响。没有重新传入的客户端参数，例如 `timeout_sec`、`rtp_type`，会恢复成默认值；转协议的选项不能这样修改。用法见 [Python 插件](/zh/guide/sdk/python_plugin)。

## 转推

转推由 `PusherProxy` 负责，用 `addStreamPusherProxy` 创建。它像播放器一样读取某个媒体源的环形缓存，再用推流客户端发出去，不重新打包。所以目标地址的协议，必须和 `schema` 对应。填错时目前不会返回明确的错误，要自己检查：

|         目标地址          | `schema` 填 | 读取的媒体源      |
| :-----------------------: | :---------: | :---------------- |
|   `rtmp://`、`rtmps://`   |   `rtmp`    | `RtmpMediaSource` |
|   `rtsp://`、`rtsps://`   |   `rtsp`    | `RtspMediaSource` |
| `webrtc://`、`webrtcs://` |   `rtsp`    | `RtspMediaSource` |
|         `srt://`          |    `ts`     | `TSMediaSource`   |

源流是用什么协议接入的没有关系，只要转出了对应的媒体源就可以。例如 OBS 用 RTMP 推上来的流，可以用 `schema=ts` 转推到 SRT 服务器。

和拉流代理相比，有这几点不同：

- **源流必须已经存在**。找不到就立即返回错误，不会等待，也不会触发 `on_stream_not_found`。
- **没有 `force`**。第一次推流失败，就删除并返回错误。成功过以后，才会按 `retry_count` 重试，等待的时间和拉流代理相同。
- **重复添加返回成功**。key 由源流和目标地址的 MD5 组成，同一路流可以转推到多个地址。
- **SRT 转推**开始后再断开，目前不会自动重连，也会一直留在列表里。要先用 `delStreamPusherProxy` 删除，再重新添加。

转推也计入观看人数，所以正在转推的流不会触发"没有人看"。

### 源流消失

源流的媒体源销毁后，转推随之结束，并从列表中删除。源流恢复后**不会自动重新转推**，要由业务服务器重新添加。可以在 `on_stream_changed` 通知流上线时调用 `addStreamPusherProxy`。

源流短暂中断时会不会这样，取决于媒体源有没有保留：

|               源流               | 短暂中断后，转推是否继续                                                            |
| :------------------------------: | :---------------------------------------------------------------------------------- |
|         RTMP、RTSP 推流          | 在 `protocol.continue_push_ms`(15 秒)内恢复就继续，条件是开启了对应的 `directProxy` |
|           其他推流方式           | 结束                                                                                |
| 拉流代理，`resetWhenRePlay` 为 1 | 结束                                                                                |
| 拉流代理，`resetWhenRePlay` 为 0 | 读取的是重新打包的媒体源就继续；读取的是直接转发的媒体源就结束                      |

RTSP 源流转推到 WebRTC 时，目前是例外：重新推流后，如果 RTP 的 SSRC 和原来不同，转推还在列表里，但不再发出数据，需要删除后重新添加。

## 集群

配置了 `cluster.origin_url`(默认为空)的服务器是边缘节点。有人播放一路本机没有的流时，它自动从源站拉取。源站不需要配置集群选项。

```mermaid
flowchart TB
    P["播放器"] -->|"播放 live/test"| E["边缘节点"]
    E -->|"on_play 通过后，本机没有这路流"| N["kBroadcastNotFoundStream"]
    N --> F["pullStreamFromOrigin<br/>按模板拼出地址"]
    F -->|"地址带上 edge=1"| O["源站"]
    O -->|"有这路流"| K["边缘节点创建拉流代理<br/>等待中的播放器开始播放"]
    O -->|"没有这路流"| Z["立即返回失败<br/>边缘节点换下一个源站"]
```

代码都在 `server/WebHook.cpp`。所以把 `mk_api` 嵌入自己的程序时，没有这项功能。

### 拼出源站地址

`origin_url` 是一个模板，第一个 `%s` 换成 app，第二个换成流名称，例如 `rtmp://192.168.1.10/%s/%s`。配置文件的注释列出了 RTMP、RTSP、HLS、HTTP-TS 四种写法。

地址后面会加上 `edge=1`、vhost，以及播放器自己带的参数。所以播放器地址里的鉴权参数，会一起传到源站，源站的 `on_play` 可以用它来鉴权。

拉流的选项使用 `[protocol]` 里的值，有两处例外：不录制 MP4；播放器请求的是 HLS 时，即使关闭了 `protocol.enable_hls` 也会打开。

### 多个源站

用分号隔开可以配置多个源站，每次触发溯源时，从下一个开始尝试：

1. 每个源站只试一次，等待时间是 `cluster.timeout_sec`(15 秒)除以源站的数量。
2. 失败就换下一个。全部失败后，立即通知播放器流不存在。
3. 拉流成功后再断开，只重试当前这个源站，最多连续重试 `cluster.retry_count`(3)次，都失败就删除代理。之后再有人播放，会重新触发溯源。

播放器最多等待 `general.maxStreamWaitMS`(15 秒)，和溯源是分开计时的。溯源用的时间超过它，播放器就会先失败。

拉流代理已经存在，但播放器要的媒体源还没有登记时，新的播放请求目前会立即失败，需要播放器重试。例如第一个观看者触发的溯源还在连接，这时第二个人来播放同一路流。

### 怎么避免一直等待和循环

源站收到播放请求，发现流不存在时，如果参数以 `edge=1` 开头，就立即回复失败，不等 15 秒，也不触发 `on_stream_not_found`。边缘节点因此可以很快换到下一个源站。如果 `origin_url` 模板里自己带了 `?` 参数，`edge=1` 就不在开头，这条规则不会生效。

源站自己也配置了 `cluster.origin_url` 时，不走这条规则，会继续向它的上一级拉取。因此可以组成多级。两台服务器可以互相设为源站：流在对方那里时，能正常拉到；两边都没有时，请求会绕回来，因为同名的拉流代理已经存在而立即失败，不会无限循环。

### 没有人看

配置了 `cluster.origin_url` 后，所有拉流代理只要连续 `general.streamNoneReaderDelayMS`(20 秒)没有人看，就自动关闭，包括用接口添加的，并且不再触发 `on_stream_none_reader`。其他来源的流(例如推流)不受影响，仍然会触发。

### 和 `on_stream_not_found` 的关系

两者只会用到一个。配置了 `cluster.origin_url`，就不再调用 `on_stream_not_found`，Python 插件的同名函数也不会调用。

## 按需拉流和按需推流

不使用集群，也可以做到有人看才拉流或推流，由业务服务器控制。两种做法都依靠播放器的等待时间：

- **按需拉流**：在 `on_stream_not_found` 里调用 `addStreamProxy`。拉流成功后，等待中的播放器会自动开始播放。见[实现按需拉流](/zh/guide/media_server/on-demand_streaming)。
- **按需推流**：在 `on_stream_not_found` 里通知推流端开始推流。见[实现按需推流](/zh/guide/media_server/on-demand_push_streaming)。

没有人看时，在 `on_stream_none_reader` 里答复关闭。地址有固定规律时，用集群更简单；每一路的地址、参数都不同时，用按需拉流。

## 相关的类

|                 类或函数                 | 位置                 | 作用                               |
| :--------------------------------------: | :------------------- | :--------------------------------- |
|              `PlayerProxy`               | `src/Player`         | 拉流代理：重试、重连后接续、关闭   |
|       `MediaPlayer`、`PlayerBase`        | `src/Player`         | 统一的拉流客户端，按地址选择协议   |
|              `PusherProxy`               | `src/Pusher`         | 转推代理                           |
|       `MediaPusher`、`PusherBase`        | `src/Pusher`         | 统一的推流客户端，检查协议是否匹配 |
|           `ServiceController`            | `server/WebApi.h`    | 按 key 保存代理、转推等对象        |
| `addStreamProxy`、`addStreamPusherProxy` | `server/WebApi.cpp`  | 创建代理和转推                     |
|          `pullStreamFromOrigin`          | `server/WebHook.cpp` | 集群溯源                           |
