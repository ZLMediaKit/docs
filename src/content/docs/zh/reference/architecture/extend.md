---
title: 新增协议和编码
sidebar:
  order: 13
---

本章写给要给 ZLMediaKit 加功能的人，列出每种改动要写哪些类、改哪些文件，并各用一个现有的实现作例子。动手之前，建议先看[整体架构](/zh/reference/architecture/overview)和[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。

内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

`src/` 下的源文件由 CMake 自动收集，只收集一层子目录，`ext-codec/` 也是自动收集。新增文件后要重新执行一次 `cmake`。像 `srt/` 这样独立的模块，要有自己的 `CMakeLists.txt`，并在根目录的 `CMakeLists.txt` 里加编译开关和 `add_subdirectory`。

## 新的推流协议

核心工作只有一件：把收到的数据还原成 `Track` 和 `Frame`，交给 `MultiMediaSourceMuxer`。转协议、录制、播放、无人观看都由它负责。

以 SRT 为例。SRT 协议本身很复杂，但它接入媒体核心的代码集中在 `srt/SrtTransportImp.cpp` 一个文件里，适合参考。

```mermaid
flowchart TB
    A["SrtSession<br/>收到 UDP 包"] --> B["SrtTransportImp<br/>解析出 app 和流名称"]
    B -->|"kBroadcastMediaPublish"| C["鉴权"]
    C -->|"通过"| D["创建 MultiMediaSourceMuxer<br/>设置监听者"]
    B -->|"收到的数据"| E["DecoderImp<br/>还原成帧"]
    E -->|"addTrack、inputFrame"| D
```

1. **接收数据**。写一个继承 `Session` 的类，实现 `onRecv`、`onError`、`onManager`。每个连接对应一个对象，回调都在同一个线程里。
2. **得到流的名称**。填好 `MediaInfo` 里的 `schema`、`vhost`、`app`、`stream`、`params`，见 `parseStreamid`。
3. **鉴权**。用 `NOTICE_EMIT` 广播 `kBroadcastMediaPublish`。它返回监听者的数量，是 0 就说明没有人处理，应直接放行。答复可能来自别的线程，要先切回自己的线程再继续，见 `emitOnPublish`。
4. **检查同名的流**。RTMP 在鉴权通过后先查找有没有同名的媒体源，有就拒绝；如果它是断线后保留下来的，就接着使用，见 `RtmpSession` 的 `onCmd_publish`。SRT 没有这一步。不检查的话，要到媒体源登记时才会由 `MediaSource::regist` 抛出异常。
5. **创建 `MultiMediaSourceMuxer`**。传入 `MediaInfo` 和鉴权答复里的 `ProtocolOption`，再调用 `setMediaListener` 把自己设为监听者。
6. **送入数据**。先对每一路调用 `addTrack`，全部加完后调用 `addTrackCompleted`，然后持续调用 `inputFrame`。

第 6 步的注意事项：

- 数据是 TS 或 PS 时，直接用 `DecoderImp`，它会创建轨道和帧。其他格式要自己拆，轨道用 `Factory::getTrackByCodecId` 创建，帧用 `Factory::getFrameFromPtr` 创建。
- `Track` 和 `Frame` 靠 `getIndex` 对应。没有设置时，音频和视频各用一个默认编号；同类型的轨道有多路时，要用 `setIndex` 给同一路的两者设置相同的编号。总轨道数默认最多 2 路，需要更多时，调大 `ProtocolOption` 的 `max_track`。
- 不调用 `addTrackCompleted` 也能工作，但只有一路时，要多等 3 秒确认没有另一路。
- 创建 `MultiMediaSourceMuxer` 和送入帧，要在同一个线程里。
- 鉴权期间收到的数据要自己决定怎么处理。SRT 是先缓存，通过后再补发。

作为监听者，要继承 `MediaSourceEvent` 并重写以下函数：

|              函数               | 作用                                                                 |
| :-----------------------------: | :------------------------------------------------------------------- |
|             `close`             | 被接口关闭、没有人看时调用，要断开连接并释放 `MultiMediaSourceMuxer` |
|         `getOriginType`         | 返回接入方式，显示在 `getMediaList` 等接口里                         |
| `getOriginUrl`、`getOriginSock` | 来源地址，以及对方的 IP 和端口                                       |

对象销毁时，还应广播 `kBroadcastFlowReport`，否则没有 `on_flow_report` 通知。现有的协议只在流量达到 `general.flowThreshold`(1024 KB)时才广播。

除了协议代码，还要改这些地方：

|                     文件                      | 改什么                                                                               |
| :-------------------------------------------: | :----------------------------------------------------------------------------------- |
| `src/Common/MediaSource.h`、`MediaSource.cpp` | `MediaOriginType` 加一个值，`getOriginTypeString` 加对应的名称                       |
|               `server/main.cpp`               | 读取端口，创建 `TcpServer` 或 `UdpServer`，在 `start_main` 里启动。端口为 0 时不启动 |
|               `conf/config.ini`               | 端口等配置项。默认值写在协议自己的代码里，用 `onceToken` 在启动时填入                |
|       `api/source/mk_common.cpp`(可选)        | 让 C API 也能启动这个服务器，例如 `mk_srt_server_start`                              |

UDP 协议的多个连接共用一个端口，收到的包可能落在别的线程。SRT 和 WebRTC 用 `setOnCreateSocket`，根据包的内容找到连接所在的线程，见 `SrtSession::queryPoller`。

想让同协议的播放器直接收到原始数据包，要自己写媒体源，参考 `RtmpMediaSourceImp`。没有直接转发也能正常工作。

## 新的拉流协议

重连、创建 `MultiMediaSourceMuxer`、关闭都由 `PlayerProxy` 负责，新的协议只需要提供一个客户端。最简单的例子是 HTTP-TS，在 `src/Http` 的 `TsPlayer` 和 `TsPlayerImp`。

1. **写协议客户端**，继承 `PlayerBase`，例如 `TsPlayer`。实现 `play`、`teardown`，可选实现 `getRecvSpeed`、`getRecvTotalBytes`。接口传来的参数可以直接用 `(*this)[Client::kTimeoutMS]` 这样的写法读取。
2. **写实现类**，继承 `PlayerImp<TsPlayer, PlayerBase>`，例如 `TsPlayerImp`。它负责拆帧，并通过 `getTracks` 提供轨道。
3. **报告结果**。`onPlayResult` 报告每次连接的结果，`onShutdown` 报告成功之后的断开。`PlayerProxy` 只依靠这两个函数判断要不要重连，漏掉 `onShutdown` 就不会重连。
4. **登记**。在 `PlayerBase::createPlayer` 里按地址的前缀或后缀加一个分支。

报告成功时，`getTracks` 必须已经能返回轨道，因为 `PlayerProxy` 这时就会读取它们。`TsPlayerImp` 收到 HTTP 数据时还不报告，等 `HlsDemuxer` 通知轨道就绪后才报告。

`onShutdown` 应该带上错误，否则仍会重连，但不会广播 `kBroadcastPlayerProxyFailed`。对方正常关闭连接时，`TsPlayerImp` 用 `translateShutdownException` 把"成功"改成错误再上报。

还有几处按需要修改，都是按协议判断的：

- `PlayerProxy::setDirectProxy`：支持直接转发时，创建对应的媒体源。
- `PlayerProxy::onPlaySuccess`：支持直接转发时，关掉 `MultiMediaSourceMuxer` 里相同协议的输出，否则会重复注册而抛出异常。
- `src/Player/PlayerProxy.cpp` 的 `getMaxTrackSize`：允许多路音频时，加入新协议，否则最多 2 路。
- `src/Pusher/PusherBase.cpp`：要支持用这种协议转推时，写一个继承 `PusherBase` 的客户端，在 `createPusher` 和 `checkMediaSourceAndUrlMatch` 里登记。

## 新的播放协议

先看能不能用现有的封装。现有的媒体源里装的数据是：

|      媒体源       | 数据      | 已经在用它的播放协议   |
| :---------------: | :-------- | :--------------------- |
| `RtmpMediaSource` | RTMP 包   | RTMP、HTTP-FLV、WS-FLV |
| `RtspMediaSource` | RTP 包    | RTSP、WebRTC           |
|  `TSMediaSource`  | TS 数据   | HTTP-TS、WS-TS、SRT    |
| `FMP4MediaSource` | fMP4 分片 | HTTP-fMP4、WS-fMP4     |

### 用现有的封装

只需要写会话，不用动媒体核心。以 SRT 播放为例(`SrtTransportImp` 的 `emitOnPlay` 和 `doPlay`)：

1. 广播 `kBroadcastMediaPlayed` 做播放鉴权，返回 0 时直接放行。
2. 把 `MediaInfo` 的 `schema` 改成要读取的媒体源，SRT 用的是 `TS_SCHEMA`。
3. 调用 `MediaSource::findAsync`。流不存在时，它会触发 `on_stream_not_found` 并等待。等不到时，回调会收到空指针，这时要由会话返回错误或断开。
4. 调用媒体源的 `getRing()->attach()`，得到一个读取器。用 `setReadCB` 接收数据，用 `setDetachCB` 处理媒体源销毁。
5. 用 `setGetInfoCB` 返回会话对象，`getMediaPlayerList` 接口才能列出这个播放器。

读取器存在期间就算一个观看者，销毁它就算离开。`attach` 要传入会话所在的线程，回调会在这个线程里执行。

### 用新的封装

要新增一个媒体源，改动的地方比较多。下面的清单，是按照 TS 和 fMP4 在代码里出现的全部位置整理的：

|                        文件                         | 改什么                                                                                                                                                                     |
| :-------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                `src/Common/macros.h`                | 协议名称，例如 `TS_SCHEMA`                                                                                                                                                 |
|         `src/Common/config.h`、`config.cpp`         | 配置项 `protocol.enable_xxx` 和 `protocol.xxx_demand` 及默认值                                                                                                             |
|             `src/Common/MediaSource.h`              | `ProtocolOption` 加两个字段，并写进 `OPT_VALUE` 列表。写进列表后，`addStreamProxy` 等接口和 `on_publish` 的答复就自动支持它们                                              |
|                   新建媒体源的类                    | 参考 `TSMediaSource`：继承 `MediaSource`、`RingDelegate`、`PacketCache`，收到第一份数据时调用 `regist`                                                                     |
|                   新建打包器的类                    | 参考 `TSMediaSourceMuxer`：实现 `addTrack`、`inputFrame`、`resetTracks`、`addTrackCompleted`；`isEnabled` 和 `onReaderChanged` 实现"有人看才转"                            |
|       `src/Record/Recorder.h`、`Recorder.cpp`       | `Recorder::type` 加一个值，在 `createRecorder` 里创建打包器                                                                                                                |
|    `src/Common/MultiMediaSourceMuxer.h`、`.cpp`     | 加一个成员变量，见下文                                                                                                                                                     |
|            `src/Common/MediaSource.cpp`             | 不指定协议的 `MediaSource::find`，按顺序逐个协议查找，要加上新协议                                                                                                         |
|          `src/Http/HttpSession.h`、`.cpp`           | 用 HTTP 和 WebSocket 播放时：参考 `checkLiveStreamTS`，在 `onHttpRequest_GET` 和 `checkWebSocket` 里各加一处调用。`Content-Type` 按后缀从 `HttpConst.cpp` 查，没有的要加上 |
|                `server/WebHook.cpp`                 | `hook.stream_changed_schemas` 的默认值。漏掉它，新协议的媒体源上线时不会发出 `on_stream_changed`                                                                           |
|                  `conf/config.ini`                  | 上面提到的全部配置项                                                                                                                                                       |
| `server/pyinvoker.cpp`、`api/include/mk_recorder.h` | Python 插件里 `Recorder::type` 的导出，C API 里类型编号的注释                                                                                                              |
|             `src/Pusher/PusherBase.cpp`             | 需要转推这种媒体源时，加对应的推流客户端                                                                                                                                   |
|                     `postman/`                      | 接口集合里的 `enable_xxx`、`xxx_demand` 参数                                                                                                                               |

`MultiMediaSourceMuxer.cpp` 里，每种协议都逐个写出，没有统一的列表。要加的函数有：构造函数、`setMediaListener`、`totalReaderCount`、`setupRecord`、`isRecording`、`close`、`onTrackReady`、`onAllTrackReady`、`resetTracks`、`onTrackFrame_l`、`isEnabled`。最稳妥的做法是搜索 `_ts`，每一处都对照着加。

其中有些漏掉后不会报错，只在特定情况下出问题：

- 漏掉 `totalReaderCount`，用新协议观看的人不计入人数，流可能被当作没有人看而关闭。
- 漏掉 `resetTracks`，`general.resetWhenRePlay` 设为 0 时，拉流重连后编码参数变了，仍按旧的轨道打包。
- 漏掉 `isEnabled`，推流端可能认为不需要转协议，从而跳过拆包。

## 新的编码

每种编码是 `ext-codec/` 里的一个插件。最简单的例子是 `L16.h` 和 `L16.cpp`，一共一百多行，只支持 RTP，不支持 RTMP。

1. **登记编码**。在 `src/Extension/Frame.h` 的 `CODEC_MAP` 里加一行，包含编号、音频还是视频、SDP 里的名称，以及它在 TS/PS、MP4 里的编号。没有对应编号时，填 `PSI_STREAM_RESERVED`、`MOV_OBJECT_NONE`，这种封装里就没有这一路。
2. **写轨道类**。音频继承 `AudioTrackImp`，视频继承 `VideoTrackImp`，重写 `clone`。SDP 需要额外的参数时，重写 `getSdp`。视频还要重写 `inputFrame`，从数据里解析出宽和高，否则轨道一直不就绪，10 秒后会被丢弃。需要解码配置的编码，重写 `getExtraData`、`setExtraData`，必要时重写 `ready`。
3. **写插件**。定义一个 `CodecPlugin`，填好下表的 8 个函数。
4. **登记插件**。在 `src/Extension/Factory.cpp` 里加一行 `REGISTER_CODEC(xxx_plugin)`。不能省略：`ext-codec` 是静态库，没有这处引用，链接器不会把插件编进程序。

|                        函数                        | 作用                                | L16 的做法                                    |
| :------------------------------------------------: | :---------------------------------- | :-------------------------------------------- |
|                     `getCodec`                     | 返回编码的编号                      | `CodecL16`                                    |
|                `getTrackByCodecId`                 | 按编码创建轨道，TS、RTMP 等接入时用 | 创建 `L16Track`                               |
|                  `getTrackBySdp`                   | 按 SDP 创建轨道，RTSP 接入时用      | 从 SDP 取采样率和声道数                       |
| `getRtpEncoderByCodecId`、`getRtpDecoderByCodecId` | RTP 打包和拆包                      | 通用的 `CommonRtpEncoder`、`CommonRtpDecoder` |
|  `getRtmpEncoderByTrack`、`getRtmpDecoderByTrack`  | RTMP 打包和拆包                     | 不支持，返回空                                |
|                 `getFrameFromPtr`                  | 把一段数据包装成帧                  | 创建 `FrameFromPtr`                           |

没有插件的编码也不会完全不能用。`Factory` 会使用通用的轨道，以及通用的 RTP、RTMP 打包方式，并输出 `Unsupported codec` 日志。

更复杂的例子：`MP3` 有自己的 RTP 打包格式，RTMP 用通用的 `CommonRtmpEncoder`。`VP8` 是视频，要判断关键帧，还要处理解码配置。

除了插件，下面这些表格和分支也按编码判断，需要哪种协议就改哪一处：

|           协议           | 位置                                                                                                                                                                                     |
| :----------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|        RTMP、FLV         | `src/Rtmp/Rtmp.h` 的编码列表，`Rtmp.cpp` 的 `parseVideoRtmpPacket` 和 `getAudioRtmpFlags`，`Factory.cpp` 里 AMF 和编码互相转换的函数，`RtmpPlayer.cpp`、`RtmpPusher.cpp` 的 `fourCcList` |
|   RTSP，固定的负载类型   | `src/Rtsp/Rtsp.h` 的 `RTP_PT_MAP`                                                                                                                                                        |
|          WebRTC          | `webrtc/Sdp.cpp` 的 `createMediaOfferEach`，协商时的判断，以及 `rtc.preferredCodecA`、`rtc.preferredCodecV` 的默认值。不在这两个列表里的编码，WebRTC 推流时不会被选中                    |
| RTP 推流，不经过 PS、TS  | `src/Rtp/GB28181Process.cpp` 里按负载类型的分支                                                                                                                                          |
|     需要解码或转码时     | `src/Codec/Transcode.cpp`                                                                                                                                                                |
|           DASH           | `src/Record/DashCodec.h` 的 `codecs` 字符串                                                                                                                                              |
| 一帧包含多个 NALU 的视频 | `src/Extension/Frame.cpp`、`src/Record/MPEG.cpp`、`MP4Muxer.cpp`、`MP4Demuxer.cpp` 里 H264、H265 的分支                                                                                  |
|          C API           | `api/include/mk_frame.h` 的编码常量                                                                                                                                                      |

## 接口、Web Hook 和事件

### 新增 HTTP 接口

在 `server/WebApi.cpp` 的 `installWebApi` 里调用 `api_regist`，传入路径和处理函数。处理函数的参数决定它的形式：

|      参数宏       | 收到的参数                                                   |
| :---------------: | :----------------------------------------------------------- |
|  `API_ARGS_MAP`   | URL 参数、表单、JSON 的第一层都合并成键值对，最常用          |
|  `API_ARGS_JSON`  | 完整的 JSON，请求的 `Content-Type` 必须是 `application/json` |
| `API_ARGS_STRING` | 原始的请求内容                                               |

- 开头写 `CHECK_SECRET()` 检查密钥，写 `CHECK_ARGS(...)` 检查必填参数。
- 结果写进 `val`，`code` 默认是 0。函数返回后自动回复。
- 需要等待结果时，用带 `_ASYNC` 的参数宏，完成后自己调用 `invoker`。每条路径都要调用，否则请求没有回复，直到 HTTP 连接超时断开。
- 出错时抛出 `ApiRetException`，可以指定 `code`。其他异常统一返回 -400。
- 处理函数在 HTTP 连接所在的线程执行，不能做耗时的操作。要操作某路流，先切换到它的线程，参考 `startRecord`。
- 要长期保存的对象，参考 `s_player_proxy`，用 `ServiceController` 保存，并在 `unInstallWebApi` 里清空。

### 新增事件和 Web Hook

核心代码只广播事件，由 `server/WebHook.cpp` 转成 HTTP 请求：

1. 在 `src/Common/config.h` 里声明事件名称和参数宏 `BroadcastXxxArgs`，在 `config.cpp` 里定义名称。
2. 在事情发生的地方用 `NOTICE_EMIT` 广播。返回 0 表示没有人监听，需要答复的事件要在这时执行默认动作。
3. 在 `server/WebHook.cpp` 里加配置项 `hook.on_xxx`，默认值留空，同时写进 `conf/config.ini`。
4. 在 `installWebHook` 里监听事件。`hook.enable` 没有开启，或者地址为空时，直接返回；需要答复的事件，返回前要先调用 `invoker`。
5. 用 `do_http_hook` 发送请求。它会自动加上 `mediaServerId` 和 `hook_index`。

`do_http_hook` 在网络错误、状态码不是 200、回复不是合法 JSON，或者里面没有整数类型的 `code` 时会重试，重试次数是 `hook.retry`(1)，间隔是 `hook.retry_delay`(3 秒)。回复里 `code` 不是 0 时视为拒绝，不重试。

需要提供给 Python 插件时，在 `server/pyinvoker.cpp` 里加对应的函数，并在 `WebHook.cpp` 的监听函数里先调用它。需要提供给 C API 时，修改 `api/include/mk_events.h` 的 `mk_events` 和 `api/source/mk_events.cpp`。

## 自测

`tests/` 目录里每个 `.cpp` 编译成一个程序，默认会编译(`ENABLE_TESTS`)。它们分两类。

**自动测试**，由 `ctest` 运行。名单是 `tests/CMakeLists.txt` 里的 `GATING_TESTS`，现在有 40 个。能加入名单的程序，必须不需要网络、命令行参数和外部文件，运行完自己退出，并用退出码表示结果。每个最多运行 120 秒。新增功能时，建议按这个要求写一个测试。在编译目录里运行：

```bash
ctest --output-on-failure
```

**手动工具**，运行时要给参数，或者不会自己退出：

|                   程序                   | 用途                                                              |
| :--------------------------------------: | :---------------------------------------------------------------- |
|   `test_bench_pull`、`test_bench_push`   | 同时建立很多路拉流或推流，用来压测                                |
| `test_bench_proxy`、`test_bench_forward` | 压测拉流代理，以及拉流后再转推                                    |
|             `test_pusherMp4`             | 把一个 MP4 文件推到指定地址                                       |
|          `test_flv`、`test_ps`           | 把一个 FLV 或 PS 文件当作直播流输入，程序自带服务器，可以直接播放 |
|           `tests/integration/`           | Python 脚本，大多会启动真正的 `MediaServer` 再检查结果            |

提交代码后，GitHub Actions 会执行：

- `linux`、`macos`、`windows`：编译，并运行 `ctest`。
- `linux_arm64`、`android`、`linux_py`、`macos_py`、`windows_py`：只编译。
- `memory_check`：用 AddressSanitizer 编译并运行 `ctest`，有越界、释放后使用或内存泄漏就不通过。
- `codeql`：静态代码分析。
- `docker`、`docker_py`：构建镜像，只在推送到 `master` 等分支时执行。
- `style`：只检查 PR。改动过的 `.c`、`.cc`、`.cpp`、`.h` 文件必须是带 BOM 的 UTF-8，否则不通过。

CI 不运行 `tests/integration/` 里的脚本，要自己在本机运行。
