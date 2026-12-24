---
title: 播放url规则
sidebar:
  order: 5
---

## 1、url 的组成部分

以`rtsp://somedomain.com:554/live/0?token=abcdefg&field=value`为例,该 url 分为以下几个部分：

- `协议(schema)` : rtsp 协议,默认端口 554
- `虚拟主机(vhost)` : somedomain.com,该字段既可以是域名也可以是 ip，如果是 ip 则对应的虚拟主机为`__defaultVhost__`
- `服务端口号(port)` : 554,如果不指定端口号，则使用协议默认端口号
- `应用名(app)` : live
- `流ID(streamid)` : 0
- `参数(args)` : token=abcdefg&field=value

## 2、ZLMediaKit 中的流媒体源

在 ZLMediaKit 中，流媒体源是一种可以被用于直播转发、推流转发等功能的数据对象，在本项目中被称作为`MediaSource`，目前支持 5 种类型的流媒体源，分别是`RtspMediaSource`、`RtmpMediaSource`、`HlsMediaSource`、`TSMediaSource`、`FMP4MediaSource`。其中`HlsMediaSource`又分为`hls`(mpegts 切片)和`hls.fmp4`(fmp4 切片)两种 schema。

定位一个流媒体源，主要通过 4 个元素(我们后续称其为 4 元组)，分别是:

- `协议(schema)`
- `虚拟主机(vhost)`
- `应用名(app)`
- `流ID(streamid) `

`RtspMediaSource`支持 rtsp 播放、rtsp 推流、webrtc 播放、webrtc 推流。

`RtmpMediaSource`支持 rtmp 推流/播放、http-flv 播放、ws-flv 播放。

`HlsMediaSource`支持 hls 播放，其中`hls.fmp4`还支持 DASH 播放。

`TSMediaSource` 支持 http-ts 播放、ws-ts 播放、srt 播放。

`FMP4MediaSource` 支持 http-fmp4 播放、ws-fmp4 播放。

每种播放方式由对应的转协议开关控制(配置文件`[protocol]`段，也可以在`on_publish` hook、`addStreamProxy`等处对单个流设置)：

| 播放方式                      | schema     | 开关              | 默认值 |
| ----------------------------- | ---------- | ----------------- | :----: |
| rtsp、rtsps、webrtc           | `rtsp`     | `enable_rtsp`     |   1    |
| rtmp、rtmps、http-flv、ws-flv | `rtmp`     | `enable_rtmp`     |   1    |
| HLS(mpegts)                   | `hls`      | `enable_hls`      |   1    |
| HLS(fmp4)、DASH               | `hls.fmp4` | `enable_hls_fmp4` |   0    |
| http-ts、ws-ts、srt           | `ts`       | `enable_ts`       |   1    |
| http-fmp4、ws-fmp4            | `fmp4`     | `enable_fmp4`     |   1    |

:::note
rtsp、rtmp 推流默认采用直接代理模式(`rtsp.directProxy`、`rtmp.directProxy`)，此时与推流协议相同的流媒体源不受`enable_rtsp`/`enable_rtmp`控制。
:::

## 3、流媒体源对应的播放 url

假定有一个`RtspMediaSource`，它的 4 元组分别为 `rtsp(RtspMediaSource固定为rtsp)`、`somedomain.com`、`live`、`0`
那么播放这个流媒体源的 url 对应为:

- `rtsp://somedomain.com/live/0`
- `rtsps://somedomain.com/live/0`
- `rtsp://127.0.0.1/live/0?vhost=somedomain.com`
- `rtsps://127.0.0.1/live/0?vhost=somedomain.com`

:::note

- 虚拟主机默认关闭(`general.enableVhost=0`)，此时所有流都属于`__defaultVhost__`，url 中的域名和`vhost`参数不影响查找流。本文中带`somedomain.com`的写法需要设置`general.enableVhost=1`。
- 默认配置文件中`rtsp.sslport`和`rtmp.sslport`为 0(不监听)，使用 rtsps、rtmps 前需要设置端口(惯用值分别为 322、19350)。https、wss 使用`http.sslport`(默认 443)。

:::

如果有一个`RtmpMediaSource`，它的 4 元组分别为 `rtmp(RtmpMediaSource固定为rtmp)`、`somedomain.com`、`live`、`0`
那么播放这个流媒体源的 url 对应为:

- `rtmp://somedomain.com/live/0`
- `rtmps://somedomain.com/live/0`
- `rtmp://127.0.0.1/live/0?vhost=somedomain.com`
- `rtmps://127.0.0.1/live/0?vhost=somedomain.com`

rtmp 类型的流媒体源也支持`http-flv`、`websocket`直播，对应的 url 如下：

:::caution[老代码 flv 直播后缀为.flv，新代码才改成了.live.flv]

:::

- `http://somedomain.com/live/0.live.flv`
- `https://somedomain.com/live/0.live.flv`
- `http://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `https://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `ws://somedomain.com/live/0.live.flv`
- `wss://somedomain.com/live/0.live.flv`
- `ws://127.0.0.1/live/0.live.flv?vhost=somedomain.com`
- `wss://127.0.0.1/live/0.live.flv?vhost=somedomain.com`

当然，ZLMediaKit 一般会把 rtsp、rtmp 流媒体源互相转换，也会转换成 hls/http-ts/ws-ts/http-fmp4/ws-fmp4，播放的 url 如下：

- HLS(mpegts)

  - `http://somedomain.com/live/0/hls.m3u8`
  - `https://somedomain.com/live/0/hls.m3u8`
  - `http://127.0.0.1/live/0/hls.m3u8?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/hls.m3u8?vhost=somedomain.com`

- HLS(fmp4)(需要`enable_hls_fmp4=1`)

  - `http://somedomain.com/live/0/hls.fmp4.m3u8`
  - `https://somedomain.com/live/0/hls.fmp4.m3u8`
  - `http://127.0.0.1/live/0/hls.fmp4.m3u8?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/hls.fmp4.m3u8?vhost=somedomain.com`

- DASH(需要`enable_hls_fmp4=1`，与 HLS(fmp4) 共用切片文件)

  - `http://somedomain.com/live/0/dash.mpd`
  - `https://somedomain.com/live/0/dash.mpd`
  - `http://127.0.0.1/live/0/dash.mpd?vhost=somedomain.com`
  - `https://127.0.0.1/live/0/dash.mpd?vhost=somedomain.com`

- SRT(需要`enable_ts=1`，编译时开启`ENABLE_SRT`，默认端口`srt.port=9000`(udp))

  - `srt://somedomain.com:9000?streamid=#!::h=somedomain.com,r=live/0`
  - `srt://127.0.0.1:9000?streamid=#!::h=somedomain.com,r=live/0`

  SRT 通过`streamid`指定流：`r`为`应用名/流ID`，`h`为虚拟主机，`m=publish`表示推流，不带`m`表示播放，其他键值会作为鉴权参数。url 中含有`#`等字符，在命令行中使用时请加引号。

- HTTP-TS/WS-TS(后缀为.live.ts,目的是为了解决与 hls 的冲突)

  - `http://somedomain.com/live/0.live.ts`
  - `https://somedomain.com/live/0.live.ts`
  - `http://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `https://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `ws://somedomain.com/live/0.live.ts`
  - `wss://somedomain.com/live/0.live.ts`
  - `ws://127.0.0.1/live/0.live.ts?vhost=somedomain.com`
  - `wss://127.0.0.1/live/0.live.ts?vhost=somedomain.com`

- HTTP-fMP4/WS-fMP4(后缀为.live.mp4,目的是为了解决与 mp4 点播的冲突)
  - `http://somedomain.com/live/0.live.mp4`
  - `https://somedomain.com/live/0.live.mp4`
  - `http://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `https://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `ws://somedomain.com/live/0.live.mp4`
  - `wss://somedomain.com/live/0.live.mp4`
  - `ws://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`
  - `wss://127.0.0.1/live/0.live.mp4?vhost=somedomain.com`

一般而言，上述 url 在 ZLMediaKit 都有效，因为 ZLMediaKit 默认转换流媒体源。HLS(fmp4) 和 DASH 默认关闭、rtsps/rtmps 默认不监听端口，请按上文开启。

http(s)、ws(s) 直播 url 也可以不带`.live.flv`等后缀，改用`schema`参数指定流媒体源类型，例如`http://somedomain.com/live/0?schema=rtmp`(http-flv)、`?schema=ts`、`?schema=fmp4`。

## 4、点播 url

ZLMediaKit 的点播一般通过 mp4 文件来实现，推荐大家使用 http mp4 点播，这样是最简单，服务器也无需解复用 mp4 文件，当然 ZLMediaKit 目前也支持 rtsp、rtmp、http-flv、websocket-flv、http-ts、http-fmp4、webrtc、srt 的 mp4 点播(编译时需开启`ENABLE_MP4`)，
对应的 url 跟直播 url 类似，不在赘述，这里只介绍区别。

- ZLMediaKit 对点播限制应用名，默认为`record`(配置项`record.appName`)
- 需要服务器解复用的点播(rtsp、rtmp、`.live.flv`等)从录像根目录`protocol.mp4_save_path`(默认`./mp4_root`)读取文件；http 文件下载则从 http 根目录`http.rootPath`(默认`./www`)读取。两个目录默认不同，相对路径以 MediaServer 可执行文件所在目录为基准。
- 假如`mp4_save_path`和`http.rootPath`指向同一目录(下面以`www`为例)，一个 mp4 文件的路径为`www/record/0.mp4`,那么点播 url 则为:
  - `rtsp://somedomain.com/record/0.mp4`
  - `rtmp://somedomain.com/record/0.mp4`
  - `http://somedomain.com/record/0.mp4`(这里是通用的 http 文件点播，服务器不用解复用文件)
  - `http://somedomain.com/record/0.mp4.live.flv`（这里是 http-flv 直播，不是 http 点播，服务器需要解复用文件）
  - `ws://somedomain.com/record/0.mp4.live.flv`
  - `http://somedomain.com/record/0.mp4.live.ts`（这里是 http-ts 直播，不是 http 点播，服务器需要解复用文件）
  - `ws://somedomain.com/record/0.mp4.live.ts`
  - `http://somedomain.com/record/0.mp4.live.mp4`（这里是 http-fmp4 直播，不是 http 点播，服务器需要解复用文件）
  - `ws://somedomain.com/record/0.mp4.live.mp4`
  - `srt://somedomain.com:9000?streamid=#!::h=somedomain.com,r=record/0.mp4`
- 如果开启了虚拟主机，那么点播文件需要放置在 `www/somedomain.com/record/0.mp4`。
- ZLMediaKit 录制的 mp4 文件位于`mp4_save_path/record/应用名/流ID/日期/文件名.mp4`，点播 url 形如`rtmp://somedomain.com/record/live/0/2026-01-01/2026-01-01-10-00-00-0.mp4`。
- 支持文件夹点播：点播路径是文件夹时，会加载该文件夹(包括子文件夹)下所有 mp4 文件，按路径的字典顺序依次播放，体验跟单个 mp4 文件一致，支持全局 seek。假如录像在`mp4_save_path/record/live/test/2026-01-01/`文件夹下，那么点播 url 为：
  - `rtsp://somedomain.com/record/live/test/2026-01-01`
  - `rtmp://somedomain.com/record/live/test/2026-01-01`
  - `http://somedomain.com/record/live/test/2026-01-01.live.flv`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.flv`
  - `http://somedomain.com/record/live/test/2026-01-01.live.ts`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.ts`
  - `http://somedomain.com/record/live/test/2026-01-01.live.mp4`
  - `ws://somedomain.com/record/live/test/2026-01-01.live.mp4`
- mp4 点播不会生成 HLS 和 DASH。
- 同一个点播 url 的多个播放器共享同一个流媒体源，暂停、拖动会影响所有人；无人观看时点播源自动关闭。文件读完后流即结束，`record.fileRepeat=1`时循环播放。

拖动和倍速：

| 方式     | 用法                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| rtsp     | `PLAY`请求的`Range: npt=秒-`拖动，`Scale`倍速                                                                     |
| rtmp     | seek 命令(单位毫秒)、pause 命令                                                                                   |
| http-flv | url 参数`starPts`(单位毫秒，注意拼写)：丢弃时间戳小于该值的数据；它不是跳转，点播仍按正常速度读到该位置才开始输出 |
| HTTP API | `seekRecordStamp`、`setRecordSpeed`，见 [restful api](/zh/guide/media_server/restful_api)                         |
| http mp4 | 标准 http `Range` 请求                                                                                            |

需要点播任意路径的 mp4 文件，可以使用`loadMP4File`接口。

## 5、webrtc 推流/播放

`webrtc`播放跟上述方式不太一样，webrtc 协议本身不定义信令交互协议，用户自己去实现`sdp+icecandidate`交换逻辑，所以`webrtc`并没有一个标准的播放器，需要自己使用 js 或 native sdk 去实现播放。(WHIP/WHEP 是通用的信令协议，支持它们的播放器、推流器可以直接使用。)

`zlmediakit`实现的`webrtc sdp+icecandidate`交换方式是`http post`方式，接口名为`/index/api/webrtc`, 该接口使用 post content 传递 `offer sdp`, 同时 url query 参数传递媒体源 4 元组中的`app` `stream`，由于 http 协议本身支持`vhost`，所以不需要另外指定`vhost`。 `webrtc`在`zlmediakit`中可以认为是 rtsp 协议的另外表现形式，他们推流、播放使用的数据源都相同，都是`RtspMediaSource`。

在 webrtc 推流时，交互`webrtc sdp+icecandidate`的 http post 接口类似为：`http://127.0.0.1/index/api/webrtc?app=live&stream=test&type=push`

在 webrtc 播放时，交互`webrtc sdp+icecandidate`的 http post 接口类似为：`http://127.0.0.1/index/api/webrtc?app=live&stream=test&type=play`。

`ZLMediaKit`也支持标准的 WHIP(推流)和 WHEP(播放)协议，请求体为 offer sdp，成功时返回 201 和 answer sdp：

- WHIP 推流：`http://127.0.0.1/index/api/whip?app=live&stream=test`
- WHEP 播放：`http://127.0.0.1/index/api/whep?app=live&stream=test`

zlmediakit 工程自带 webrtc 测试播放/推流器，用户启动 zlmediakit 后，浏览器访问`http://127.0.0.1/webrtc/`就可以访问之。

另外，zlmediakit 也支持使用 webrtc 播放 mp4 文件，http post 接口类似为：`http://127.0.0.1/index/api/webrtc?app=record&stream=test.mp4&type=play`。

webrtc 媒体传输默认使用`rtc.port`(udp)和`rtc.tcpPort`(tcp)，均为 8000；服务器在 NAT 之后时需要设置`rtc.externIP`。详见 [WebRTC](/zh/guide/protocol/webrtc)。

## 6、url 参数

ZLMediaKit 会识别 url 中问号后面的字符串为 url 参数，其格式跟 http 一致，其中参数`vhost`是 ZLMediaKit 内置支持的参数，支持指定 vhost。
url 参数主要用于播放、推流鉴权，在触发 hook api 时，会把这些参数提交给第三方业务服务器。

此外，http(s)、ws(s) 直播识别`schema`参数(见第 3 节)，http-flv 识别`starPts`参数(见第 4 节)。
