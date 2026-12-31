---
title: FFmpeg 和程序接入
sidebar:
  order: 9
---

除了用协议推流和拉流，还有三种方式可以产生一路流：让 FFmpeg 读取来源再推给 ZLMediaKit、用 C API 送入音视频帧、在 C++ 代码里直接创建。

本章讲到数据变成帧为止，之后的步骤见[一帧数据从接入到播放](/zh/reference/architecture/frame_path)。内容对应 2026-12-29 的 master 分支(提交 `8f3293b`)，配置项都按默认值说明。

```mermaid
flowchart TB
    A["addFFmpegSource 接口"] --> F["FFmpegSource<br/>启动和检查 FFmpeg"]
    F --> X["FFmpeg 进程"]
    X -->|"RTMP 或 RTSP 推流"| S["RtmpSession<br/>RtspSession"]
    C["C API<br/>mk_media_*"] --> D["DevChannel"]
    P["C++ 代码"] --> D
    P -->|"也可以直接使用"| M["MultiMediaSourceMuxer"]
    S --> M
    D --> M
```

|                   | FFmpeg                                                         | C API、`DevChannel`      |
| :---------------: | :------------------------------------------------------------- | :----------------------- |
| 触发 `on_publish` | 会，因为 FFmpeg 是用推流协议接入                               | 不会                     |
|     直接转发      | 和所用的推流协议相同                                           | 没有，直接送入的就是帧   |
|    怎么算断开     | 推给本机时看流是否在线，推给别的服务器时看 FFmpeg 进程是否退出 | 没有断开检测，由程序释放 |
|     断开以后      | 自动重启 FFmpeg                                                | 由程序决定               |

读取 MP4 文件生成直播流或点播，见[录制、HLS 和点播](/zh/reference/architecture/record)。

## 用 FFmpeg 接入

来源的协议 ZLMediaKit 不支持，或者需要重新编码时，可以用 `addFFmpegSource` 接口。它启动一个独立的 FFmpeg 进程，从 `src_url` 读取，推到 `dst_url`。`dst_url` 一般是 ZLMediaKit 自己，也可以是别的服务器。

这里用的是系统里安装的 FFmpeg 程序，路径由 `ffmpeg.bin`(自带的配置文件里是 `/usr/bin/ffmpeg`)指定，和编译选项 `ENABLE_FFMPEG` 无关。

### 启动

命令由模板 `ffmpeg.cmd` 生成，里面的三个 `%s` 依次是 FFmpeg 路径、`src_url`、`dst_url`。默认的模板会把视频编码成 H264，音频编码成 AAC，再用 FLV 格式推出，占用 CPU 较多。只需要转发时，可以在配置文件里另写一个不重新编码的模板，用接口参数 `ffmpeg_cmd_key` 指定它的名字。

FFmpeg 的输出写进 `ffmpeg.log`(./ffmpeg/ffmpeg.log)，文件名末尾加上进程号(Windows 上是启动时间)，每个进程一份。启动失败时先看这个文件。

### 怎么算成功

| `dst_url` 指向 | 判断方法                                                                          |
| :------------: | :-------------------------------------------------------------------------------- |
|      本机      | 在 `timeout_ms` 内，对应的媒体源注册了，就算成功                                  |
|   别的服务器   | 等待 `timeout_ms` 后，FFmpeg 进程还在运行，就算成功。对方是否真的收到流，无法确认 |

`dst_url` 的主机是 `127.0.0.1`、`localhost` 或者本机网卡的 IP，就当作本机。推给本机时请用 `rtmp`。要用 `rtsp`，需要另写一个带 `-f rtsp` 的模板，用 `ffmpeg_cmd_key` 指定，因为默认的模板固定输出 FLV。`srt` 地址虽然能通过检查，但目前找不到对应的媒体源，总是返回失败。

推给本机时，如果同名的流原本就在线，也会返回成功，但 FFmpeg 的推流其实会被拒绝，所以添加之前要确认没有重名。

第一次没有成功，接口返回错误，关闭 FFmpeg，不再重试。同一个 `dst_url` 重复添加时，直接返回成功，不会再启动一个进程。

### 和普通推流的关系

对 ZLMediaKit 来说，FFmpeg 推上来的就是一路普通的 RTMP 或 RTSP 推流，鉴权、拆包、直接转发都和对应的章节相同。

区别是流注册以后，`FFmpegSource` 会把自己接到 `MultiMediaSourceMuxer` 的事件上，带来两个变化：

- 查询到的来源类型是 `ffmpeg_pull`，来源地址是 `src_url`。
- 用接口关闭这路流，或者没有人看时自动关闭，`FFmpegSource` 会一起删除，FFmpeg 进程也随之停止，不会再重启。

推给别的服务器时没有这层联系，只能用 `delFFmpegSource` 停止。

### 断开和重启

成功以后，每秒检查一次：

- **推给本机**：流不在线，并且距离上次重启超过 20 秒，就重新启动 FFmpeg。源码注释说明，这个时间原来是 10 秒，后来发现不够，才改成 20 秒。
- **推给别的服务器**：FFmpeg 进程退出就立即重启。如果重启后仍然失败，大约每 10 秒再试一次。

重启的次数没有限制，要停止只能删除。

FFmpeg 异常退出时，本机的媒体源会先按推流协议的规则保留 `protocol.continue_push_ms`(15 秒)，这段时间内流仍然算在线，所以过后才会重启。

`ffmpeg.restart_sec`(0，不开启)可以让 FFmpeg 定时重启，用来避免长时间运行后音视频不同步。推给本机时，每次定时重启会中断约 20 秒，并且这个值要大于 20，否则 FFmpeg 被关闭后目前不会再启动。推给别的服务器没有这个限制。

## 用 C API 接入

自己的程序已经有音视频数据，例如采集或编码的结果，可以链接 `mk_api` 库，直接把帧交给 ZLMediaKit。完整的例子见[创建一路直播流](/zh/guide/sdk/how_to_create_a_live_steam)，编译和释放的规则见 [C API](/zh/guide/sdk/c_api)。

1. **创建**：`mk_media_create` 或 `mk_media_create2` 指定 vhost、app、流名称。后者可以传入 `[protocol]` 里的所有选项，前者只能指定是否生成 HLS 和 MP4，其他的用配置文件里的值。
2. **添加轨道**：`mk_media_init_video`、`mk_media_init_audio` 或 `mk_media_init_track`。
3. **声明轨道已经加完**：`mk_media_init_complete`。只有一路音频或视频时，不调用它要多等 `general.wait_add_track_ms`(3 秒)。
4. **送入数据**：`mk_media_input_*` 系列函数。
5. **释放**：`mk_media_release`，媒体源随之销毁。

每个 `mk_media` 内部是一个 `MediaHelper`，它持有一个 `DevChannel`，并接收关闭、跳转、注册等事件。

### 可以送入什么

|                     函数                     | 数据                                                          |
| :------------------------------------------: | :------------------------------------------------------------ |
| `mk_media_input_h264`、`mk_media_input_h265` | 一帧编码后的视频，带 `00 00 01` 或 `00 00 00 01` 起始码       |
|             `mk_media_input_aac`             | 一帧 AAC，ADTS 头可以单独传入                                 |
|            `mk_media_input_audio`            | 一帧 Opus 或 G711                                             |
|            `mk_media_input_frame`            | 用 `mk_frame` 创建的帧，其他编码用这个函数                    |
|             `mk_media_input_yuv`             | 未编码的 YUV420P，内部编码成 H264，编译时要开启 `ENABLE_X264` |
|             `mk_media_input_pcm`             | 未编码的 PCM，内部编码成 AAC，编译时要开启 `ENABLE_FAAC`      |

`ENABLE_X264` 和 `ENABLE_FAAC` 默认都关闭，这时后两个函数只打印警告，不起作用。

`mk_media_input_audio`、`mk_media_input_pcm` 必须先调用 `mk_media_init_audio`，`mk_media_input_yuv` 必须先调用 `mk_media_init_video`，不能只用 `mk_media_init_track`，否则程序会崩溃。

时间戳的单位是毫秒。`mk_media_input_h264` 这几个函数的 `dts` 传 0 时，由内部按经过的时间生成。

### 线程

送入数据的函数可以在任何线程调用。`DevChannel` 把数据复制一份，再交给这路流的归属线程处理，所以函数返回后就可以释放自己的内存。用 `mk_frame_create` 创建、并且传了释放回调的帧是例外：不会复制，要等回调被调用后才能释放。返回成功只表示已经交出去，不表示处理成功。

添加轨道的函数会等归属线程执行完才返回。YUV、PCM 的编码在调用者的线程里进行，同一路流不要在多个线程里同时送入。

### 关闭

ZLMediaKit 不会判断程序是否还在送数据。停止送入后，媒体源仍然存在，播放器只是收不到新数据，要由程序调用 `mk_media_release` 释放。

被接口关闭，或者没有人看时自动关闭，会调用 `mk_media_set_on_close` 设置的回调，程序收到后应当停止送入数据并释放 `mk_media`。没有设置回调时，媒体源同样会销毁，但程序得不到通知，之后送入的数据没有作用。

## 在 C++ 代码里接入

修改或扩展 ZLMediaKit 时，可以直接使用下面两个类：

|              |                 `DevChannel`                  |             `MultiMediaSourceMuxer`              |
| :----------- | :-------------------------------------------: | :----------------------------------------------: |
| 送入帧的线程 |                     任意                      |              只能在这路流的归属线程              |
| 数据         | 可以传裸指针，会自动补时间戳，也支持 YUV、PCM |                  只接收 `Frame`                  |
| 适合的场景   |             从其他线程送入的数据              | 收数据的代码本来就在事件线程，例如各协议的接收端 |

`DevChannel` 是 `MultiMediaSourceMuxer` 的子类，重写了添加轨道和送入帧的函数，把它们转到所属的线程执行。两者的用法相同：

1. 创建对象，传入 vhost、app、流名称和 `ProtocolOption`。
2. 调用 `setMediaListener`，设置一个 `MediaSourceEvent` 对象，用来接收关闭等通知，并提供来源类型和来源地址。没有这一步，接口仍然能关闭这路流，但创建它的代码得不到通知。
3. 用 `addTrack` 添加轨道，加完后调用 `addTrackCompleted`。
4. 持续调用 `inputFrame`。
5. 释放对象，媒体源随之销毁。

这种方式不会触发 `on_publish`。同名的流已经存在时，注册媒体源会抛出异常：用 `MultiMediaSourceMuxer` 时从 `inputFrame` 抛出，用 `DevChannel` 和 C API 时只写进日志，调用者得不到通知。

源码里的例子：`server/VideoStack.cpp` 用 `DevChannel` 输出拼接后的画面。`PlayerProxy`、`RtpProcess`、`SrtTransportImp`、`MP4Reader` 直接使用 `MultiMediaSourceMuxer`。

## 相关的类

|             类              | 位置                      | 作用                                     |
| :-------------------------: | :------------------------ | :--------------------------------------- |
|       `FFmpegSource`        | `server/`                 | 启动 FFmpeg，判断成功，定时检查和重启    |
|          `Process`          | `server/`                 | 创建子进程，查询是否退出，关闭           |
|        `MediaHelper`        | `api/source/mk_media.cpp` | C API 里 `mk_media` 对应的对象           |
|        `DevChannel`         | `src/Common/Device.h`     | 可以跨线程使用的 `MultiMediaSourceMuxer` |
|   `MultiMediaSourceMuxer`   | `src/Common`              | 接收帧，转成其他协议                     |
| `H264Encoder`、`AACEncoder` | `src/Codec`               | 编码 YUV 和 PCM                          |
