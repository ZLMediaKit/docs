---
title: GB28181推流
---

## 介绍

ZLMediaKit 支持 GB28181 的 ps-rtp 推流，支持的编码格式分别为 `h264/h265/aac/g711/opus`。
在收到 GB28181 推流后，ZLMediaKit 会依次做以下事情：

- rtp 排序去重。
- rtp 解析成 ps 或 ts。
- ps 或 ts 解析成`h264/h265/aac/g711/opus`。
- 输入到复用器，生成 rtsp/rtmp/ts/fmp4 等格式，以便转换成其他协议或容器。

除 ps/ts 外，也支持直接用 RTP 承载音视频裸流，按 pt 识别编码：静态 pt（小于 96，例如 G.711），以及配置文件 `[rtp_proxy]` 中的 `h264_pt`(默认 98)、`h265_pt`(默认 99)、`opus_pt`(默认 100)；其他 pt 按 ps/ts 解析。

RTP 推流功能需开启编译选项 `ENABLE_RTPPROXY`（默认开启）。

## 简单使用

ZLMediaKit 默认开启 10000 端口（配置项 `rtp_proxy.port`，置 0 关闭）用于接收 UDP/TCP 的 GB28181 推流，由于国标推流不好测试，ZLMediaKit 同时也支持 rtp_mpegts 推流，代码会自适应判断是否为 ps 还是 ts。
所以如果大家没有摄像头的情况下，可以用 FFmpeg 简单测试，基本上体验跟国标推流并无二致。

- ffmpeg 推流命令:

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
```

- MediaServer 收到推流后的日志：
  ![图片](/images/gb28181_push_streaming_1.png)

上图中，这个推流的 rtp ssrc 为 BFC2C622(16 进制打印)，这个流的 app 为`rtp`, stream_id 为`BFC2C622`，您可以根据[wiki](/zh/guide/media_server/play_url_rules)来组合成 url 并播放这个流。

需要指出的是，该固定端口上的流 app 固定为 `rtp`，stream_id 为 rtp 流的 ssrc（8 位大写十六进制）。GB28181 中 ssrc 由 SIP 服务器在 SDP 中指定；如果想改用其他 stream_id，可以在 `on_publish` hook 中返回 `stream_replace` 字段，或者使用下文的 openRtpServer 接口。

使用 FFmpeg 测试时可以这样指定 ssrc（十进制 777 对应 stream_id `00000309`）：

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts -rtp_muxer_options ssrc=777 rtp://127.0.0.1:10000
```

另外，同一端口上 ssrc 不能重复：当某个 ssrc 的流还存在时，另一个来源（ip 或端口不同）用相同 ssrc 推流会被拒绝（日志提示 `media source already existed`），这样做的目的是为了防止两个设备使用同一个 ssrc 推流时互相干扰(参见 [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/267))。UDP 推流在超过 `rtp_proxy.timeoutSec`(默认 15 秒)没有数据后，旧的流才会注销。

## 高阶使用

在推流给 10000 端口时，您可能发现有个缺陷，就是 stream_id 是 ssrc，比较抽象，可能还没法控制。

那么我们能否自定义 stream_id? 答案是肯定的，ZLMediaKit 通过[restful api](/zh/guide/media_server/restful_api#_24、-index-api-openrtpserver)可以动态开启国标收流端口(同时支持 udp/tcp 模式)。

在使用 openRtpServer 接口动态开启国标收流端口后，这个端口只能产生一个流，也就是说，一个摄像头需要一个服务器端口用于接收国标推流。流 ID 即调用时传入的 `stream_id`，与 ssrc 无关；`app` 默认为 `rtp`，也可以通过参数指定。

```bash
# port=0 表示随机端口，响应中的 port 字段是实际端口
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=34020000001320000001"
# 响应: {"code": 0, "port": 30000}
# 不再使用时关闭
curl "http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=34020000001320000001"
```

两种收流方式的选择：

|             方式              |       流 ID        |                        适用场景                         |
| :---------------------------: | :----------------: | :-----------------------------------------------------: |
|   固定端口 `rtp_proxy.port`   |   十六进制 ssrc    |      只能开放少量端口，且设备按 SDP 中的 ssrc 推流      |
| `openRtpServer`，每路一个端口 | 指定的 `stream_id` | 希望用设备 ID 等作为流 ID，或设备的 ssrc 不可控（推荐） |

另有 `openRtpServerMultiplex` 接口可以再开一个按 ssrc 区分流的 UDP 端口，详见 [restful api](/zh/guide/media_server/restful_api)。

随机端口从配置项 `rtp_proxy.port_range`(默认 `30000-35000`)中分配。

:::caution
`rtp_proxy.port_range` 范围内至少要有 36 个端口，否则分配随机端口会失败。
:::

`tcp_mode` 的取值：

- `0`：只监听 UDP（默认）。
- `1`：同时监听 UDP 和 TCP，TCP 为被动模式，等待设备连接。
- `2`：TCP 主动模式，由 ZLMediaKit 连接设备。此时创建后还需调用 `connectRtpServer`：

```bash
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=2&stream_id=test"
# 经 SIP 协商拿到设备的 ip 和端口后
curl "http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=15060"
```

- 以下是演示范例(postman 工具调用 openRtpServer 接口创建随机端口)：

<img src="https://user-images.githubusercontent.com/11495632/93871851-e232dc00-fd01-11ea-8802-b8e91e5f6de1.png" alt="图片" width="1631" />

- 然后启动 FFmpeg 推流

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:50077
```

- 以下是推流后注册的服务器日志
  ![图片](/images/gb28181_push_streaming_2.png)

- 需要指出的是，如果 openRtpServer 接口创建的端口超过 `rtp_proxy.timeoutSec`(默认 15 秒)没收到流（或者解析不出流），那么会自动关闭和释放，并触发 `on_rtp_server_timeout` hook；TCP 被动模式下，连接断开时也会释放。回放暂停等场景可以用 `pauseRtpCheck` / `resumeRtpCheck` 暂停和恢复超时检测。

## 调试文件生成

如果你的 MediaServer 能收到国标推流，但是未出现`媒体注册`相关日志，那么有可能是流有些异常，你可以修改配置文件`rtp_proxy.dumpDir`指定调试文件导出目录，
这样 ZLMediaKit 会把国标流导出到该文件夹，就像这样：

<img src="https://user-images.githubusercontent.com/11495632/93872911-6c2f7480-fd03-11ea-85d4-911d6d998c83.png" alt="图片" width="631" />

目录下按流 ID 生成 `.rtp`(收到的 rtp 包)、`.mpeg`(ps/ts 数据)和 `.video`(解析出的视频裸流)文件。你可以直接用 ffplay 播放`mpeg/video后缀的文件`，`rtp`后缀的文件，你可以用测试工具`test_rtp`调试，或者你可以把它分享给其他人帮你分析原因。

## 让 ZLMediaKit 往其他国标服务器推流

你可以使用[restful api](/zh/guide/media_server/restful_api#_27、-index-api-startsendrtp)让 ZLMediaKit 生成国标流并往其他服务器推送，支持其他任何已注册的流转国标流。

- postman 调用 startSendRtp 接口推送国标流：

<img src="https://user-images.githubusercontent.com/11495632/93873636-a0576500-fd04-11ea-8b0f-98fb3f60c778.png" alt="图片" width="1551" />

![图片](/images/gb28181_push_streaming_3.png)

- 上图中是推送国标流给自己，当然你也可以推送给其他服务器，支持 udp/tcp 方式推流。

向上级平台级联时，按 SIP 协商结果选择接口：

- 对方提供收流地址（UDP 或 TCP 被动）：调用 `startSendRtp`，`is_udp` 为 1 或 0。
- 对方要求主动来连（TCP 主动）或先发包打洞（UDP 被动）：调用 `startSendRtpPassive`，把响应中的 `local_port` 告知对方；UDP 时需传 `is_udp=1`。默认只等待 5 秒，可用 `close_delay_ms`(毫秒)调整。

```bash
# 主动推送
curl "http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=1&dst_url=192.168.1.200&dst_port=10000&is_udp=0"
# 被动等待对方 TCP 连接
curl "http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=2"
# 停止（不传 ssrc 则停止该流的全部发送）
curl "http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=1"
```

发送中断后不会自动重连，会触发 `on_send_rtp_stopped` hook。

### 语音对讲

设备不方便另开收流端口时，用 `startSendRtpTalk` 把音频沿设备推流上来的同一链路发回去：

1. 设备按上文方式推流到 ZLMediaKit（例如 `rtp/test`）。
2. 把要发给设备的音频（例如浏览器 WebRTC 推流）发布到**相同的 vhost 和 app** 下（例如 `rtp/talk`），编码需是设备支持的格式，本接口不做转码。
3. 调用接口：

```bash
curl "http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=talk&ssrc=1&recv_stream_id=test&type=0&pt=8&only_audio=1"
```

`type`、`pt` 按 SIP 协商结果填写，上例为 ES 方式发送 G.711A（要求 `talk` 流的音频本身是 G.711A；ES 方式发音频必须传 `only_audio=1`，否则发的是视频）；默认是 PS 打包、pt 96。如果对方单独提供了收音频的地址，则用上面的 `startSendRtp` 即可。

## 性能

GB28181 的推流性能测试，请参考：[#961](https://github.com/ZLMediaKit/ZLMediaKit/issues/961)

## 丢包问题调试

如果在测试 GB28181 UDP 推流时，频繁打印以下日志:

![图片](/images/gb28181_push_streaming_4.png)

请查看此[issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/1221),特别提示,wifi 情况下,由于无线网络干扰严重，丢包问题很可能确实是网络质量差导致的。

## 相关文章推荐阅读

[WVP+ZLMediaKit+MediaServerUI 实现摄像头 GB28181 推流播放录制](https://notemi.cn/wvp---zlmedia-kit---mediaserverui-to-realize-streaming-playback-and-recording-of-camera-gb28181.html)

[使用 GB28181.Solution + ZLMediaKit + MediaServerUI 进行摄像头推流和播放](http://dlgcy.com/gb28181-solution-zlmediakit-mediaserverui/)

[GB28181 语音对讲](https://github.com/ZLMediaKit/ZLMediaKit/issues/2217)
