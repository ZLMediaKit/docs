---
title: RESTful 接口
sidebar:
  order: 3
---

## 下载 postman 配置文件(可以在线测试 restful api)

[postman 配置文件](https://github.com/xia-chu/ZLMediaKit/tree/master/postman)

由于接口更新频繁，在观看本文档的同时，请大家再使用 postman 核对测试接口，同时本文档可能有些接口有遗漏，你也可以参考[代码](https://github.com/xia-chu/ZLMediaKit/blob/master/server/WebApi.cpp)

## API 预览

MediaServer 是 ZLMediaKit 的主进程，提供以下 http api，地址均以 `/index/api/` 开头，除个别接口(见各接口说明)外都支持 GET 和 POST 方式。部分接口需要开启对应的编译选项，实际可用的接口以 `getApiList` 返回的列表为准。

**服务器与登录**

| 接口                                                       | 说明                        |
| :--------------------------------------------------------- | :-------------------------- |
| [`getApiList`](#_0、-index-api-getapilist)                 | 获取接口列表                |
| [`version`](#_32、-index-api-version-获取版本信息)         | 获取版本信息                |
| [`getServerConfig`](#_3、-index-api-getserverconfig)       | 获取服务器配置              |
| [`setServerConfig`](#_4、-index-api-setserverconfig)       | 修改服务器配置              |
| [`restartServer`](#_5、-index-api-restartserver)           | 重启服务器                  |
| [`getThreadsLoad`](#_1、-index-api-getthreadsload)         | 获取事件线程负载            |
| [`getWorkThreadsLoad`](#_2、-index-api-getworkthreadsload) | 获取后台线程负载            |
| [`getStatistic`](#_29、-index-api-getstatistic)            | 获取主要对象个数            |
| [`login`](#_69、-index-api-login)                          | 登录，之后凭 cookie 访问    |
| [`logout`](#_70、-index-api-logout)                        | 退出登录                    |
| [`downloadFile`](#_49、-index-api-downloadfile)            | 下载服务器上的文件          |
| [`downloadBin`](#_50、-index-api-downloadbin)              | 下载 MediaServer 可执行文件 |

**流与会话**

| 接口                                                                                | 说明                     |
| :---------------------------------------------------------------------------------- | :----------------------- |
| [`getMediaList`](#_6、-index-api-getmedialist)                                      | 获取流列表               |
| [`getMediaInfo`](#_17、-index-api-getmediainfo-已过期-请使用getmedialist接口替代)   | 获取单个流的信息(已过期) |
| [`isMediaOnline`](#_16、-index-api-ismediaonline-已过期-请使用getmedialist接口替代) | 判断流是否在线(已过期)   |
| [`getMediaPlayerList`](#_33、-index-api-getmediaplayerlist)                         | 获取流的播放器列表       |
| [`close_streams`](#_8、-index-api-close-streams)                                    | 关闭流                   |
| [`close_stream`](#_7、-index-api-close-stream-已过期-请使用-close-streams-接口替换) | 关闭单个流(已过期)       |
| [`addProbe`](#_74、-index-api-addprobe)                                             | 探测流的音视频帧         |
| [`broadcastMessage`](#_39、-index-api-broadcastmessage)                             | 向 WebRTC 播放器广播消息 |
| [`getAllSession`](#_9、-index-api-getallsession)                                    | 获取所有连接             |
| [`kick_session`](#_10、-index-api-kick-session)                                     | 断开单个连接             |
| [`kick_sessions`](#_11、-index-api-kick-sessions)                                   | 批量断开连接             |

**拉流代理与推流代理**

| 接口                                                                                                                | 说明                   |
| :------------------------------------------------------------------------------------------------------------------ | :--------------------- |
| [`addStreamProxy`](#_12、-index-api-addstreamproxy)                                                                 | 添加拉流代理           |
| [`delStreamProxy`](#_13、-index-api-delstreamproxy-流注册成功后-也可以使用close-streams接口替代)                    | 删除拉流代理           |
| [`listStreamProxy`](#_34、-index-api-liststreamproxy)                                                               | 获取拉流代理列表       |
| [`getProxyInfo`](#_35、-index-api-getproxyinfo)                                                                     | 获取单个拉流代理的信息 |
| [`setStreamSpeed`](#_40、-index-api-setstreamspeed)                                                                 | 设置拉流代理的上游倍速 |
| [`pauseStream`](#_41、-index-api-pausestream)                                                                       | 暂停或恢复拉流代理     |
| [`seekStream`](#_42、-index-api-seekstream)                                                                         | 跳转拉流代理的播放位置 |
| [`addStreamPusherProxy`](#_30、-index-api-addstreampusherproxy)                                                     | 添加推流代理           |
| [`delStreamPusherProxy`](#_31、-index-api-delstreampusherproxy-可以使用close-streams接口关闭源直播流也可以停止推流) | 删除推流代理           |
| [`listStreamPusherProxy`](#_36、-index-api-liststreampusherproxy)                                                   | 获取推流代理列表       |
| [`getProxyPusherInfo`](#_37、-index-api-getproxypusherinfo)                                                         | 获取单个推流代理的信息 |
| [`addFFmpegSource`](#_14、-index-api-addffmpegsource)                                                               | 通过 FFmpeg 拉流       |
| [`delFFmpegSource`](#_15、-index-api-delffmpegsource-流注册成功后-也可以使用close-streams接口替代)                  | 关闭 FFmpeg 拉流       |
| [`listFFmpegSource`](#_38、-index-api-listffmpegsource)                                                             | 获取 FFmpeg 拉流列表   |

**录制、点播与截图**

| 接口                                                              | 说明                    |
| :---------------------------------------------------------------- | :---------------------- |
| [`startRecord`](#_20、-index-api-startrecord)                     | 开始录制                |
| [`stopRecord`](#_21、-index-api-stoprecord)                       | 停止录制                |
| [`isRecording`](#_22、-index-api-isrecording)                     | 获取录制状态            |
| [`startRecordTask`](#_44、-index-api-startrecordtask)             | 事件录像(可回溯)        |
| [`getMp4RecordFile`](#_19、-index-api-getmp4recordfile)           | 查询录像文件列表        |
| [`deleteRecordDirectory`](#_47、-index-api-deleterecorddirectory) | 删除录像文件或目录      |
| [`loadMP4File`](#_43、-index-api-loadmp4file)                     | 把 MP4 文件加载为点播流 |
| [`setRecordSpeed`](#_45、-index-api-setrecordspeed)               | 设置点播倍速            |
| [`seekRecordStamp`](#_46、-index-api-seekrecordstamp)             | 跳转点播位置            |
| [`getSnap`](#_23、-index-api-getsnap)                             | 获取截图                |
| [`deleteSnapDirectory`](#_48、-index-api-deletesnapdirectory)     | 删除截图目录            |

**RTP 与 GB28181**

| 接口                                                                | 说明                        |
| :------------------------------------------------------------------ | :-------------------------- |
| [`openRtpServer`](#_24、-index-api-openrtpserver)                   | 创建 RTP 接收端口           |
| [`openRtpServerMultiplex`](#_51、-index-api-openrtpservermultiplex) | 创建多路复用的 RTP 接收端口 |
| [`connectRtpServer`](#_52、-index-api-connectrtpserver)             | TCP 主动模式连接对方        |
| [`closeRtpServer`](#_25、-index-api-closertpserver)                 | 关闭 RTP 接收端口           |
| [`listRtpServer`](#_26、-index-api-listrtpserver)                   | 获取 RTP 接收端口列表       |
| [`updateRtpServerSSRC`](#_53、-index-api-updatertpserverssrc)       | 修改接收端口过滤的 ssrc     |
| [`getRtpInfo`](#_18、-index-api-getrtpinfo)                         | 获取 RTP 推流信息           |
| [`pauseRtpCheck`](#_56、-index-api-pausertpcheck)                   | 暂停 RTP 超时检测           |
| [`resumeRtpCheck`](#_57、-index-api-resumertpcheck)                 | 恢复 RTP 超时检测           |
| [`startSendRtp`](#_27、-index-api-startsendrtp)                     | 开始发送 RTP                |
| [`startSendRtpPassive`](#_27-1-、-index-api-startsendrtppassive)    | 开始发送 RTP(被动模式)      |
| [`startSendRtpTalk`](#_54、-index-api-startsendrtptalk)             | 双向语音对讲                |
| [`listRtpSender`](#_55、-index-api-listrtpsender)                   | 获取流的 RTP 发送列表       |
| [`stopSendRtp`](#_28、-index-api-stopsendrtp)                       | 停止发送 RTP                |

**WebRTC**

| 接口                                                                    | 说明                           |
| :---------------------------------------------------------------------- | :----------------------------- |
| [`webrtc`](#_58、-index-api-webrtc)                                     | WebRTC 推流、播放、对讲        |
| [`whip`](#_59、-index-api-whip)                                         | WHIP 推流                      |
| [`whep`](#_60、-index-api-whep)                                         | WHEP 播放                      |
| [`delete_webrtc`](#_61、-index-api-delete-webrtc)                       | 断开 WHIP/WHEP 连接            |
| [`getWebrtcProxyPlayerInfo`](#_62、-index-api-getwebrtcproxyplayerinfo) | 获取 WebRTC 拉流代理的连接信息 |
| [`addWebrtcRoomKeeper`](#_63、-index-api-addwebrtcroomkeeper)           | 注册到 P2P 信令服务器          |
| [`delWebrtcRoomKeeper`](#_64、-index-api-delwebrtcroomkeeper)           | 从 P2P 信令服务器注销          |
| [`listWebrtcRoomKeepers`](#_65、-index-api-listwebrtcroomkeepers)       | 获取本机的注册记录             |
| [`listWebrtcRooms`](#_66、-index-api-listwebrtcrooms)                   | 获取已注册的房间               |

**ONVIF 与多屏拼接**

| 接口                                                      | 说明                      |
| :-------------------------------------------------------- | :------------------------ |
| [`searchOnvifDevice`](#_67、-index-api-searchonvifdevice) | 搜索 ONVIF 设备           |
| [`getStreamUrl`](#_68、-index-api-getstreamurl)           | 获取 ONVIF 设备的播放地址 |
| [`stack/start`](#_71、-index-api-stack-start)             | 创建多屏拼接              |
| [`stack/reset`](#_72、-index-api-stack-reset)             | 修改多屏拼接              |
| [`stack/stop`](#_73、-index-api-stack-stop)               | 关闭多屏拼接              |

其中 POST 方式，参数既可以使用 urlencoded 方式也可以使用 json 方式。少数接口(例如 `setStreamSpeed`、`stack/start`)只接受 `Content-Type: application/json` 的请求，见各接口说明。接口名匹配不区分大小写。

操作这些 api 需要鉴权(`webrtc`、`whip`、`whep` 等个别接口除外)，有两种方式：

- 提供 `secret` 参数，值为配置项 `api.secret`。
- cookie 登录：未登录时接口返回 `code` -100 并带有 `cookie` 字段，以 `digest=MD5("zlmediakit:" + secret + ":" + cookie)` 调用 `/index/api/login`(需携带该 cookie)，登录成功后 24 小时内携带 cookie 访问可以省略 `secret`，调用 `/index/api/logout` 注销。

本机(127.0.0.1)访问同样需要鉴权。此外，客户端 ip 必须在配置项 `http.allow_ip_range` 范围内(该配置置空时不限制)。

## API 返回结果约定

- HTTP 层面统一返回 200 状态码，body 统一为 json(返回图片、文件或 SDP 的接口除外；接口不存在时返回 404)。
- body 一般为以下样式：

```json
{
  "code": -1,
  "msg": "失败提示"
}
```

- code 值代表执行结果，目前包含以下类型：

```cpp
typedef enum {
    NotFound = -500,//未找到
    Exception = -400,//代码抛异常
    InvalidArgs = -300,//参数不合法
    SqlFailed = -200,//sql执行失败
    AuthFailed = -100,//鉴权失败
    OtherFailed = -1,//业务代码执行失败，
    Success = 0//执行成功
} ApiErr;
```

- 如果执行成功，那么`code == 0`,并且一般无`msg`字段。

- `code == -1`时代表业务代码执行不成功，部分接口通过`result`字段给出更细的原因，例如以下：

```json
{
    "code" : -1, # 代表业务代码执行失败
    "msg" : "close failed", # 失败提示
    "result" : -1 # 业务代码执行失败具体原因
}
```

- 开发者一般只要关注`code`字段和`msg`字段，如果`code != 0`时，打印显示`msg`字段即可。

- `code == 0`时代表完全成功，如果有数据返回，一般提供`data`字段返回数据。

## API 详解

### 0、`/index/api/getApiList`

- 功能：获取 API 列表(访问 `/index/` 效果相同)

- 范例：[http://127.0.0.1/index/api/getApiList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getApiList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      "/index/",
      "/index/api/addFFmpegSource",
      "/index/api/addStreamProxy",
      "/index/api/addStreamPusherProxy",
      "/index/api/close_stream",
      "/index/api/close_streams",
      "/index/api/getMediaList"
      # ... 其余接口省略，实际列表与编译选项有关
    ]
  }
  ```

### 1、`/index/api/getThreadsLoad`

- 功能：获取各 epoll(或 select)线程负载以及延时

- 范例：[http://127.0.0.1/index/api/getThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应:

  ```json
  {
    "code": 0,
    "data": [
      {
        "delay": 0, # 该线程延时，单位毫秒
        "fd_count": 14, # 该线程监听的 fd 个数
        "load": 1, # 该线程负载，0 ~ 100
        "name": "event poller 0" # 线程名
      },
      {
        "delay": 0,
        "fd_count": 14,
        "load": 9,
        "name": "event poller 1"
      }
    ]
  }
  ```

### 2、`/index/api/getWorkThreadsLoad`

- 功能：获取各后台 epoll(或 select)线程负载以及延时

- 范例：[http://127.0.0.1/index/api/getWorkThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getWorkThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "delay": 0, # 该线程延时，单位毫秒
        "fd_count": 1, # 该线程监听的 fd 个数
        "load": 0, # 该线程负载，0 ~ 100
        "name": "work poller 0" # 线程名
      },
      {
        "delay": 0,
        "fd_count": 1,
        "load": 0,
        "name": "work poller 1"
      }
    ]
  }
  ```

### 3、`/index/api/getServerConfig`

- 功能：获取服务器配置(返回内容不包含 `api.secret`)

- 范例：[http://127.0.0.1/index/api/getServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "api.apiDebug": "1",
        "api.snapRoot": "./www/snap/",
        "ffmpeg.bin": "/usr/bin/ffmpeg",
        "general.enableVhost": "0",
        "general.mediaServerId": "your_server_id",
        "hls.segDur": "2",
        "hook.enable": "0",
        "http.allow_ip_range": "::1,127.0.0.1,172.16.0.0-172.31.255.255,192.168.0.0-192.168.255.255,10.0.0.0-10.255.255.255",
        "http.port": "80",
        "protocol.enable_hls": "1",
        "protocol.modify_stamp": "2",
        "rtp_proxy.port_range": "30000-35000",
        "rtsp.port": "554"
        # ... 其余配置项省略，键名为 `配置段.配置名`
      }
    ]
  }
  ```

### 4、`/index/api/setServerConfig`

- 功能：设置服务器配置。参数名为 `配置段.配置名`，可一次设置多个；有变更时会写回配置文件

- 范例：[http://127.0.0.1/index/api/setServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&api.apiDebug=0](http://127.0.0.1/index/api/setServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&api.apiDebug=0)

- 参数：

  |     参数      | 是否必选 |                                释意                                 |
  | :-----------: | :------: | :-----------------------------------------------------------------: |
  |    secret     |    Y     |                     api 操作密钥(配置文件配置)                      |
  | 配置段.配置名 |    N     | 要修改的配置项与新值，例如 `api.apiDebug=0`。不存在的配置项会被忽略 |

- 响应：

  ```json
  {
    "changed": 1, # 配置项变更个数
    "code": 0     # 0代表成功
  }
  ```

  `ffmpeg.bin`、`ffmpeg.snap`、`api.downloadRoot` 不允许通过该接口修改(忽略)。

### 5、`/index/api/restartServer`

- 功能：重启服务器,只有 Daemon 方式才能重启，否则是直接关闭！

- 范例：[http://127.0.0.1/index/api/restartServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/restartServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "MediaServer will reboot in on 1 second" # Windows 下为中文提示
  }
  ```

### 6、`/index/api/getMediaList`

- 功能：获取流列表，可选筛选参数。同一路流的每种协议各占一项

- 范例：[http://127.0.0.1/index/api/getMediaList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getMediaList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |                 释意                 |
  | :----: | :------: | :----------------------------------: |
  | secret |    Y     |      api 操作密钥(配置文件配置)      |
  | schema |    N     |     筛选协议，例如 rtsp 或 rtmp      |
  | vhost  |    N     | 筛选虚拟主机，例如`__defaultVhost__` |
  |  app   |    N     |        筛选应用名，例如 live         |
  | stream |    N     |         筛选流 id，例如 test         |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "aliveSecond": 8, # 存活时间，单位秒
        "app": "live", # 应用名
        "bytesSpeed": 13193, # 数据产生速度，单位byte/s
        "createStamp": 1798137097, # GMT unix系统时间戳，单位秒
        "isRecordingHLS": true, # 是否正在录制 hls
        "isRecordingMP4": false, # 是否正在录制 mp4
        "originSock": { # 产生源的网络信息，可能为 null
          "identifier": "2-26",
          "local_ip": "127.0.0.1",
          "local_port": 1935,
          "peer_ip": "127.0.0.1",
          "peer_port": 59720
        },
        "originType": 1, # 产生源类型，unknown = 0,rtmp_push=1,rtsp_push=2,rtp_push=3,pull=4,ffmpeg_pull=5,mp4_vod=6,device_chn=7,rtc_push=8,srt_push=9
        "originTypeStr": "rtmp_push",
        "originUrl": "rtmp://__defaultVhost__/live/test", # 产生源的url
        "params": "", # 产生源url中的参数
        "readerCount": 0, # 本协议观看人数
        "schema": "rtsp", # 协议
        "stream": "test", # 流id
        "totalBytes": 109175, # 累计数据量，单位byte
        "totalReaderCount": 0, # 观看总人数，包括hls/rtsp/rtmp/http-flv/ws-flv
        "tracks": [ # 音视频轨道
          {
            "channels": 1, # 音频通道数
            "codec_id": 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4, Opus = 5 等
            "codec_id_name": "mpeg4-generic", # 编码类型名称
            "codec_type": 1, # Video = 0, Audio = 1
            "duration": 8127, # 累计时长，单位毫秒
            "frames": 352, # 累计接收帧数
            "loss": -1.0, # 丢包率，没有丢包统计时为 -1
            "ready": true, # 轨道是否准备就绪
            "sample_bit": 16, # 音频采样位数
            "sample_rate": 44100 # 音频采样率
          },
          {
            "codec_id": 0,
            "codec_id_name": "H264",
            "codec_type": 0,
            "duration": 8121,
            "fps": 25.0, # 视频fps
            "frames": 207,
            "gop_interval_ms": 2001, # gop间隔时间，单位毫秒
            "gop_size": 50, # gop大小，单位帧数
            "height": 240, # 视频高
            "key_frames": 6, # 累计接收关键帧数
            "loss": -1.0,
            "ready": true,
            "width": 320 # 视频宽
          }
        ],
        "vhost": "__defaultVhost__" # 虚拟主机名
      }
    ]
  }
  ```

  没有匹配的流时，响应中没有 `data` 字段。匹配到多个流时，部分项的 `tracks` 中没有 `loss` 字段；需要丢包率时请筛选到单个流。

### 7、`/index/api/close_stream`(已过期，请使用 close_streams 接口替换)

- 功能：关闭流(目前所有类型的流都支持关闭)

- 范例：[http://127.0.0.1/index/api/close_stream?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=0&force=1](http://127.0.0.1/index/api/close_stream?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=0&force=1)

- 参数：

  |  参数  | 是否必选 |                释意                |
  | :----: | :------: | :--------------------------------: |
  | secret |    Y     |     api 操作密钥(配置文件配置)     |
  | schema |    Y     |      协议，例如 rtsp 或 rtmp       |
  | vhost  |    Y     |  虚拟主机，例如`__defaultVhost__`  |
  |  app   |    Y     |         应用名，例如 live          |
  | stream |    Y     |          流 id，例如 test          |
  | force  |    N     | 是否强制关闭(有人在观看是否还关闭) |

- 响应：

  ```json
  {
    "code": 0, # 关闭失败时为 -1
    "result": 0, # 0:成功，-1:关闭失败
    "msg": "success" # 关闭失败时为 close failed
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 8、`/index/api/close_streams`

- 功能：关闭流(目前所有类型的流都支持关闭)

- 范例：[http://127.0.0.1/index/api/close_streams?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=0&force=1](http://127.0.0.1/index/api/close_streams?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=0&force=1)

- 参数：

  |  参数  | 是否必选 |                释意                |
  | :----: | :------: | :--------------------------------: |
  | secret |    Y     |     api 操作密钥(配置文件配置)     |
  | schema |    N     |      协议，例如 rtsp 或 rtmp       |
  | vhost  |    N     |  虚拟主机，例如`__defaultVhost__`  |
  |  app   |    N     |         应用名，例如 live          |
  | stream |    N     |          流 id，例如 test          |
  | force  |    N     | 是否强制关闭(有人在观看是否还关闭) |

- 响应：

  ```json
  {
    "code": 0,
    "count_hit": 1,  # 筛选命中的流个数
    "count_closed": 1 # 已发起关闭的流个数
  }
  ```

  关闭是异步执行的，`count_closed` 与 `count_hit` 相同；`force=0` 时有人观看的流实际不会被关闭。筛选参数全部省略时作用于所有流。

### 9、`/index/api/getAllSession`

- 功能：获取所有 Session 列表(获取所有客户端连接相关信息，包括 TCP 和 UDP)

- 范例：[http://127.0.0.1/index/api/getAllSession?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getAllSession?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |    参数    | 是否必选 |                 释意                  |
  | :--------: | :------: | :-----------------------------------: |
  |   secret   |    Y     |      api 操作密钥(配置文件配置)       |
  | local_port |    N     | 筛选本机端口，例如筛选 rtsp 链接：554 |
  |  peer_ip   |    N     |             筛选客户端 ip             |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "id": "2-26",  # 该链接唯一id
        "identifier": "2-26",
        "local_ip": "127.0.0.1",  # 本机网卡ip
        "local_port": 1935, # 本机端口号(这是个rtmp播放器或推流器)
        "peer_ip": "127.0.0.1",   # 客户端ip
        "peer_port": 59720, # 客户端端口号
        "type": "tcp", # tcp 或 udp
        "typeid": "mediakit::RtmpSession"  # 客户端 Session 类型
      }
    ]
  }
  ```

### 10、`/index/api/kick_session`

- 功能：断开连接，比如说可以断开 rtsp、rtmp 播放器等

- 范例：[http://127.0.0.1/index/api/kick_session?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=2-26](http://127.0.0.1/index/api/kick_session?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=2-26)

- 参数：

  |  参数  | 是否必选 |                      释意                      |
  | :----: | :------: | :--------------------------------------------: |
  | secret |    Y     |           api 操作密钥(配置文件配置)           |
  |   id   |    Y     | 客户端唯一 id，可以通过 getAllSession 接口获取 |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  目标不存在时返回 `{"code": -1, "msg": "can not find the target"}`。

### 11、`/index/api/kick_sessions`

- 功能：批量断开连接，比如说可以断开 rtsp、rtmp 播放器等

- 范例：[http://127.0.0.1/index/api/kick_sessions?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&local_port=554](http://127.0.0.1/index/api/kick_sessions?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&local_port=554)

- 参数：

  |    参数    | 是否必选 |                 释意                  |
  | :--------: | :------: | :-----------------------------------: |
  |   secret   |    Y     |      api 操作密钥(配置文件配置)       |
  | local_port |    N     | 筛选本机端口，例如筛选 rtsp 链接：554 |
  |  peer_ip   |    N     |             筛选客户端 ip             |

- 响应：

  ```json
  {
    "code": 0,
    "count_hit": 1 # 筛选命中客户端个数
  }
  ```

  两个筛选参数都省略时，断开除本次 http 请求外的所有连接。

### 12、`/index/api/addStreamProxy`

- 功能：动态添加拉流代理，支持 rtsp/rtmp/hls/http-ts/http-flv，以及 srt(需开启 `ENABLE_SRT`)、webrtc(需开启 `ENABLE_WEBRTC`)

- 范例：[http://127.0.0.1/index/api/addStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=proxy&stream=0&url=rtmp://127.0.0.1/live/test](http://127.0.0.1/index/api/addStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=proxy&stream=0&url=rtmp://127.0.0.1/live/test)

- 参数：

  |        参数        | 参数类型 |                                     释意                                      | 是否必选 |
  | :----------------: | :------: | :---------------------------------------------------------------------------: | :------: |
  |       secret       | `string` |                          api 操作密钥(配置文件配置)                           |    Y     |
  |       vhost        | `string` |                  添加的流的虚拟主机，例如`__defaultVhost__`                   |    Y     |
  |        app         | `string` |                          添加的流的应用名，例如 live                          |    Y     |
  |       stream       | `string` |                          添加的流的 id 名，例如 test                          |    Y     |
  |        url         | `string` |                  拉流地址，例如 `rtmp://127.0.0.1/live/test`                  |    Y     |
  |    retry_count     |  `int`   |                        拉流重试次数，默认为-1 无限重试                        |    N     |
  |       force        |  `bool`  |   置 1 时，首次拉流失败也保留该代理并返回成功，之后按 retry_count 继续重试    |    N     |
  |      rtp_type      |  `int`   |             rtsp 拉流时，拉流方式，0：tcp(默认)，1：udp，2：组播              |    N     |
  |    timeout_sec     | `float`  |                       拉流握手超时时间，单位秒，默认 10                       |    N     |
  |    `enable_hls`    |  `bool`  |                          是否转换成 hls-mpegts 协议                           |    N     |
  | `enable_hls_fmp4`  |  `bool`  |                           是否转换成 hls-fmp4 协议                            |    N     |
  |    `enable_mp4`    |  `bool`  |                               是否允许 mp4 录制                               |    N     |
  |   `enable_rtsp`    |  `bool`  |                            是否转 rtsp/webrtc 协议                            |    N     |
  |   `enable_rtmp`    |  `bool`  |                             是否转 rtmp/flv 协议                              |    N     |
  |    `enable_ts`     |  `bool`  |                           是否转 http-ts/ws-ts 协议                           |    N     |
  |   `enable_fmp4`    |  `bool`  |                         是否转 http-fmp4/ws-fmp4 协议                         |    N     |
  |    `hls_demand`    |  `bool`  |                            hls 是否有人观看才生成                             |    N     |
  |   `rtsp_demand`    |  `bool`  |                            rtsp 是否有人观看才生成                            |    N     |
  |   `rtmp_demand`    |  `bool`  |                            rtmp 是否有人观看才生成                            |    N     |
  |    `ts_demand`     |  `bool`  |                             ts 是否有人观看才生成                             |    N     |
  |   `fmp4_demand`    |  `bool`  |                            fmp4 是否有人观看才生成                            |    N     |
  |   `enable_audio`   |  `bool`  |                             转协议时是否开启音频                              |    N     |
  |  `add_mute_audio`  |  `bool`  |                     转协议时，无音频是否添加静音 aac 音频                     |    N     |
  |  `mp4_save_path`   | `string` |                     mp4 录制文件保存根目录，置空使用默认                      |    N     |
  |  `mp4_max_second`  |  `int`   |                           mp4 录制切片大小，单位秒                            |    N     |
  |  `mp4_as_player`   |  `bool`  |                    MP4 录制是否当作观看者参与播放人数计数                     |    N     |
  |  `hls_save_path`   | `string` |                       hls 文件保存根目录，置空使用默认                        |    N     |
  |   `modify_stamp`   |  `int`   |              时间戳类型(0:绝对时间戳/1:系统时间戳/2:相对时间戳)               |    N     |
  |    `auto_close`    |  `bool`  |                  无人观看是否自动关闭流(不触发无人观看 hook)                  |    N     |
  | `continue_push_ms` |  `int`   |                            断连续推延时，单位毫秒                             |    N     |
  | `paced_sender_ms`  |  `int`   |                    平滑发送定时器间隔，单位毫秒，置 0 关闭                    |    N     |
  |  `stream_replace`  | `string` |                        用该值替换生成的流的 stream id                         |    N     |
  |       schema       | `string` | http(s) 拉流时指定协议：`hls`、`ts` 或 `flv`，用于 url 后缀无法判断协议的情况 |    N     |
  |     rtsp_user      | `string` |                    rtsp 认证用户名(url 中携带的用户名优先)                    |    N     |
  |      rtsp_pwd      | `string` |                                 rtsp 认证密码                                 |    N     |
  |    rtsp_pwd_md5    |  `bool`  |                rtsp_pwd 是否为 `md5(username:realm:password)`                 |    N     |
  |   rtsp_beat_type   |  `int`   |             rtsp 心跳方式，0：同时发送，1：rtcp 心跳，2：信令心跳             |    N     |
  |     rtsp_speed     | `float`  |                                 rtsp 倍速拉流                                 |    N     |
  |     play_track     |  `int`   |                rtsp 拉流指定轨道，0：不指定，1：视频，2：音频                 |    N     |
  |  beat_interval_ms  |  `int`   |                    rtsp/rtmp 心跳间隔，单位毫秒，默认 5000                    |    N     |
  |  media_timeout_ms  |  `int`   |                   媒体数据接收超时时间，单位毫秒，默认 5000                   |    N     |
  |    net_adapter     | `string` |                             拉流使用的本机网卡 ip                             |    N     |
  |     proxy_url      | `string` |                 http 代理地址，用于 hls/http-ts/http-flv 拉流                 |    N     |
  |   custom_header    | `string` |    自定义 rtsp/http 请求头，格式 `k1=v1&k2=v2`(放在 url 里时需要 url 编码)    |    N     |
  |      latency       |  `int`   |                            srt 拉流延时，单位毫秒                             |    N     |
  |     passPhrase     | `string` |                        srt 拉流密码(参数名区分大小写)                         |    N     |
  |  wait_track_ready  |  `bool`  |                  是否等待所有轨道就绪才认为拉流成功，默认 0                   |    N     |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "key": "__defaultVhost__/proxy/0"  # 流的唯一标识
    }
  }
  ```

  转协议相关参数(`modify_stamp`、`enable_*`、`*_demand`、`mp4_*`、`hls_save_path`、`auto_close` 等)省略时采用配置文件 `[protocol]` 段的值。

  流已存在时返回 `{"code": -1, "msg": "This stream already exists"}`；拉流失败时返回 `code` 为 -1，`msg` 为失败原因。

### 13、`/index/api/delStreamProxy(流注册成功后，也可以使用close_streams接口替代)`

- 功能：关闭拉流代理

- 范例：[http://127.0.0.1/index/api/delStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/proxy/0](http://127.0.0.1/index/api/delStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/proxy/0)

- 参数：

  |  参数  | 是否必选 |             释意              |
  | :----: | :------: | :---------------------------: |
  | secret |    Y     |  api 操作密钥(配置文件配置)   |
  |  key   |    Y     | addStreamProxy 接口返回的 key |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # 成功与否
    }
  }
  ```

### 14、`/index/api/addFFmpegSource`

- 功能：通过 fork FFmpeg 进程的方式拉流代理，支持任意协议

- 范例：[http://127.0.0.1/index/api/addFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&src_url=rtmp://127.0.0.1/live/test&dst_url=rtmp://127.0.0.1/live/ff&timeout_ms=10000&ffmpeg_cmd_key=ffmpeg.cmd](http://127.0.0.1/index/api/addFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&src_url=rtmp://127.0.0.1/live/test&dst_url=rtmp://127.0.0.1/live/ff&timeout_ms=10000&ffmpeg_cmd_key=ffmpeg.cmd)

- 参数：

  |      参数      | 是否必选 |                                                        释意                                                        |
  | :------------: | :------: | :----------------------------------------------------------------------------------------------------------------: |
  |     secret     |    Y     |                                             api 操作密钥(配置文件配置)                                             |
  |    src_url     |    Y     |                              FFmpeg 拉流地址,支持任意协议或格式(只要 FFmpeg 支持即可)                              |
  |    dst_url     |    Y     | FFmpeg 推流地址，一般都是推给自己，例如 `rtmp://127.0.0.1/live/stream_from_ffmpeg`。推给本机时只支持 rtmp/rtsp/srt |
  |   timeout_ms   |    Y     |                                         FFmpeg 推流成功超时时间，单位毫秒                                          |
  |   enable_hls   |    N     |                                             是否开启 hls 录制，默认 0                                              |
  |   enable_mp4   |    N     |                                             是否开启 mp4 录制，默认 0                                              |
  | ffmpeg_cmd_key |    N     |                    配置文件中 FFmpeg 命令参数模板 key(非内容)，置空则采用默认模板:`ffmpeg.cmd`                     |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "key": "e687150402f46ef0d2b1b015e674279d"  # 唯一key(dst_url 的 md5)
    }
  }
  ```

  同一个 `dst_url` 重复添加时直接返回已有的 key。

### 15、`/index/api/delFFmpegSource(流注册成功后，也可以使用close_streams接口替代)`

- 功能：关闭 ffmpeg 拉流代理

- 范例：[http://127.0.0.1/index/api/delFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=e687150402f46ef0d2b1b015e674279d](http://127.0.0.1/index/api/delFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=e687150402f46ef0d2b1b015e674279d)

- 参数：

  |  参数  | 是否必选 |              释意              |
  | :----: | :------: | :----------------------------: |
  | secret |    Y     |   api 操作密钥(配置文件配置)   |
  |  key   |    Y     | addFFmpegSource 接口返回的 key |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # 成功与否
    }
  }
  ```

### 16、`/index/api/isMediaOnline(已过期，请使用getMediaList接口替代)`

- 功能：判断直播流是否在线

- 范例：[http://127.0.0.1/index/api/isMediaOnline?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/isMediaOnline?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |               释意               |
  | :----: | :------: | :------------------------------: |
  | secret |    Y     |    api 操作密钥(配置文件配置)    |
  | schema |    Y     |     协议，例如 rtsp 或 rtmp      |
  | vhost  |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |  app   |    Y     |        应用名，例如 live         |
  | stream |    Y     |         流 id，例如 test         |

- 响应：

  ```json
  {
    "code": 0,
    "online": true # 是否在线
  }
  ```

### 17、`/index/api/getMediaInfo(已过期，请使用getMediaList接口替代)`

- 功能：获取流相关信息。字段与 getMediaList 列表中的单项相同

- 范例：[http://127.0.0.1/index/api/getMediaInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/getMediaInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |               释意               |
  | :----: | :------: | :------------------------------: |
  | secret |    Y     |    api 操作密钥(配置文件配置)    |
  | schema |    Y     |     协议，例如 rtsp 或 rtmp      |
  | vhost  |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |  app   |    Y     |        应用名，例如 live         |
  | stream |    Y     |         流 id，例如 test         |

- 响应：

  ```json
  {
    "aliveSecond": 8, # 存活时间，单位秒
    "app": "live", # 应用名
    "bytesSpeed": 13193, # 数据产生速度，单位byte/s
    "code": 0,
    "createStamp": 1798137097, # GMT unix系统时间戳，单位秒
    "isRecordingHLS": true, # 是否正在录制 hls
    "isRecordingMP4": false, # 是否正在录制 mp4
    "originSock": { # 产生源的网络信息，可能为 null
      "identifier": "2-26",
      "local_ip": "127.0.0.1",
      "local_port": 1935,
      "peer_ip": "127.0.0.1",
      "peer_port": 59720
    },
    "originType": 1, # 产生源类型，unknown = 0,rtmp_push=1,rtsp_push=2,rtp_push=3,pull=4,ffmpeg_pull=5,mp4_vod=6,device_chn=7,rtc_push=8,srt_push=9
    "originTypeStr": "rtmp_push",
    "originUrl": "rtmp://__defaultVhost__/live/test", # 产生源的url
    "params": "", # 产生源url中的参数
    "readerCount": 0, # 本协议观看人数
    "schema": "rtsp", # 协议
    "stream": "test", # 流id
    "totalBytes": 109175, # 累计数据量，单位byte
    "totalReaderCount": 0, # 观看总人数，包括hls/rtsp/rtmp/http-flv/ws-flv
    "tracks": [ # 音视频轨道
      {
        "channels": 1, # 音频通道数
        "codec_id": 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4, Opus = 5 等
        "codec_id_name": "mpeg4-generic", # 编码类型名称
        "codec_type": 1, # Video = 0, Audio = 1
        "duration": 8127, # 累计时长，单位毫秒
        "frames": 352, # 累计接收帧数
        "loss": -1.0, # 丢包率，没有丢包统计时为 -1
        "ready": true, # 轨道是否准备就绪
        "sample_bit": 16, # 音频采样位数
        "sample_rate": 44100 # 音频采样率
      },
      {
        "codec_id": 0,
        "codec_id_name": "H264",
        "codec_type": 0,
        "duration": 8121,
        "fps": 25.0, # 视频fps
        "frames": 207,
        "gop_interval_ms": 2001, # gop间隔时间，单位毫秒
        "gop_size": 50, # gop大小，单位帧数
        "height": 240, # 视频高
        "key_frames": 6, # 累计接收关键帧数
        "loss": -1.0,
        "ready": true,
        "width": 320 # 视频宽
      }
    ],
    "vhost": "__defaultVhost__" # 虚拟主机名
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 18、`/index/api/getRtpInfo`

- 功能：获取 rtp 代理时某路流的 rtp 推流客户端信息。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。

- 范例：[http://127.0.0.1/index/api/getRtpInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=1A2B3C4D](http://127.0.0.1/index/api/getRtpInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=1A2B3C4D)

- 参数：

  |   参数    | 是否必选 |                              释意                               |
  | :-------: | :------: | :-------------------------------------------------------------: |
  |  secret   |    Y     |                   api 操作密钥(配置文件配置)                    |
  | stream_id |    Y     | RTP 的 ssrc，16 进制字符串或者是流的 id(openRtpServer 接口指定) |
  |   vhost   |    N     |                虚拟主机，默认`__defaultVhost__`                 |
  |    app    |    N     |                        应用名，默认 rtp                         |

- 响应：

  ```json
  {
    "code": 0,
    "exist": true, # 是否存在；为 false 时没有以下字段
    "identifier": "1A2B3C4D", # 链接唯一标识
    "local_ip": "127.0.0.1", # 本地监听的网卡ip
    "local_port": 10000,
    "peer_ip": "127.0.0.1", # 推流客户端ip
    "peer_port": 54000 # 客户端端口号
  }
  ```

### 19、`/index/api/getMp4RecordFile`

- 功能：搜索文件系统，获取流对应的录像文件列表或日期文件夹列表。接口实际注册名为 `getMP4RecordFile`(接口名匹配不区分大小写)

- 范例：[http://127.0.0.1/index/api/getMp4RecordFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=ss&period=2020-01](http://127.0.0.1/index/api/getMp4RecordFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=ss&period=2020-01)

- 参数：

  |      参数       | 是否必选 |                                                                    释意                                                                    |
  | :-------------: | :------: | :----------------------------------------------------------------------------------------------------------------------------------------: |
  |     secret      |    Y     |                                                         api 操作密钥(配置文件配置)                                                         |
  |      vhost      |    Y     |                                                               流的虚拟主机名                                                               |
  |       app       |    Y     |                                                                 流的应用名                                                                 |
  |     stream      |    Y     |                                                                  流的 ID                                                                   |
  |     period      |    N     | 流的录像日期，格式为 2020-02-01,如果不是完整的日期，那么是按前缀搜索录像文件夹列表，否则搜索对应日期下的文件列表；省略时返回所有日期文件夹 |
  | customized_path |    N     |                   自定义搜索根目录，与 startRecord 方法中的 customized_path 一样，默认为配置项 `protocol.mp4_save_path`                    |

- 响应：

  ```json
  # 搜索文件夹列表(按照前缀匹配规则)：period = 2020-01
  {
    "code": 0,
    "data": {
      "paths": [ "2020-01-25", "2020-01-24" ],
      "rootPath": "/path/to/mp4_root/record/live/ss/"
    }
  }

  # 搜索mp4文件列表：period = 2020-01-24
  {
    "code": 0,
    "data": {
      "paths": [
        "2020-01-24-22-20-30-0.mp4",
        "2020-01-24-22-13-12-0.mp4"
      ],
      "rootPath": "/path/to/mp4_root/record/live/ss/2020-01-24/"
    }
  }
  ```

  开启虚拟主机(`general.enableVhost=1`)时，`rootPath` 中还包含 vhost 目录。

### 20、`/index/api/startRecord`

- 功能：开始录制 hls 或 MP4(`type` 为 3、4 时是开启 http-fmp4、http-ts 直播封装，不产生录像文件)

- 范例：[http://127.0.0.1/index/api/startRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/startRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |      参数       | 是否必选 |                         释意                          |  类型  |
  | :-------------: | :------: | :---------------------------------------------------: | :----: |
  |     secret      |    Y     |              api 操作密钥(配置文件配置)               | string |
  |      type       |    Y     | 0 为 hls，1 为 mp4，2 为 hls-fmp4，3 为 fmp4，4 为 ts |  int   |
  |      vhost      |    Y     |           虚拟主机，例如`__defaultVhost__`            | string |
  |       app       |    Y     |                   应用名，例如 live                   | string |
  |     stream      |    Y     |                   流 id，例如 test                    | string |
  | customized_path |    N     |           录像保存根目录，置空采用默认目录            | string |
  |   max_second    |    N     |    mp4 录像切片时间大小,单位秒，置 0 则采用配置项     |  int   |

- 响应：

  ```json
  {
    "code": 0, # 失败时为 -1
    "msg": "success", # 失败时为 start record failed
    "result": true # 成功与否
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 21、`/index/api/stopRecord`

- 功能：停止录制流

- 范例：[http://127.0.0.1/index/api/stopRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/stopRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |                         释意                          |
  | :----: | :------: | :---------------------------------------------------: |
  | secret |    Y     |              api 操作密钥(配置文件配置)               |
  |  type  |    Y     | 0 为 hls，1 为 mp4，2 为 hls-fmp4，3 为 fmp4，4 为 ts |
  | vhost  |    Y     |           虚拟主机，例如`__defaultVhost__`            |
  |  app   |    Y     |                   应用名，例如 live                   |
  | stream |    Y     |                   流 id，例如 test                    |

- 响应：

  ```json
  {
    "code": 0, # 失败时为 -1
    "msg": "success", # 失败时为 stop record failed
    "result": true # 成功与否
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 22、`/index/api/isRecording`

- 功能：获取流录制状态

- 范例：[http://127.0.0.1/index/api/isRecording?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/isRecording?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |                         释意                          |
  | :----: | :------: | :---------------------------------------------------: |
  | secret |    Y     |              api 操作密钥(配置文件配置)               |
  |  type  |    Y     | 0 为 hls，1 为 mp4，2 为 hls-fmp4，3 为 fmp4，4 为 ts |
  | vhost  |    Y     |           虚拟主机，例如`__defaultVhost__`            |
  |  app   |    Y     |                   应用名，例如 live                   |
  | stream |    Y     |                   流 id，例如 test                    |

- 响应：

  ```json
  {
    "code": 0,
    "status": true # false:未录制,true:正在录制
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 23、`/index/api/getSnap`

- 功能：获取截图或生成实时截图并返回

- 范例：[http://127.0.0.1/index/api/getSnap?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&url=rtmp://127.0.0.1/live/test&timeout_sec=10&expire_sec=30](http://127.0.0.1/index/api/getSnap?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&url=rtmp://127.0.0.1/live/test&timeout_sec=10&expire_sec=30)

- 参数：

  |    参数     | 是否必选 |                                                                                         释意                                                                                          |
  | :---------: | :------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                                                              api 操作密钥(配置文件配置)                                                                               |
  |     url     |    Y     |                                                                   需要截图的 url，可以是本机的，也可以是远程主机的                                                                    |
  | timeout_sec |    Y     |                                                                  截图失败超时时间，单位秒，防止 FFmpeg 一直等待截图                                                                   |
  | expire_sec  |    Y     |                                                              截图的过期时间，单位秒，该时间内产生的截图都会作为缓存返回                                                               |
  |    async    |    N     | 缺省0不启用，1启用。用 zlm 内置解码器异步截图(需开启 `ENABLE_FFMPEG`)，仅对本机的流生效(url 主机为 `127.0.0.1`、`localhost` 或 url 参数带 `self=1`)，不满足条件时仍用 FFmpeg 进程截图 |
  |    force    |    N     |                                     缺省0不启用，1启用。跳过缓存，重新截取一张最新的图片返回，也不更新缓存；`expire_sec` 此时不起作用，但仍需填写                                     |

- 响应：

  ```json
  jpeg格式的图片，可以在浏览器直接打开
  ```

  未使用 `force=1` 时，截图失败会返回过期的旧截图或配置项 `api.defaultSnap` 指定的默认图片；服务启动后还没有成功截图过(或未配置默认图片)时，返回 FFmpeg 的文本错误信息。

  使用 `force=1` 时，截图失败会返回 json 格式的错误信息，不返回旧截图和默认图片：

  ```json
  {
    "code": -1,
    "msg": "make snap failed"
  }
  ```

### 24、`/index/api/openRtpServer`

- 功能：创建 GB28181 RTP 接收端口，如果该端口接收数据超时，则会自动被回收(不用调用 closeRtpServer 接口)。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。

- 范例：[http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=test](http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=test)

- 参数：

  |    参数     | 是否必选 |                                                  释意                                                  |
  | :---------: | :------: | :----------------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                       api 操作密钥(配置文件配置)                                       |
  |    port     |    Y     |             接收端口，0 则为随机端口(取自 `rtp_proxy.port_range`，范围至少需要 36 个端口)              |
  |  stream_id  |    Y     |                  该端口绑定的流 ID，该端口只能创建这一个流(而不是根据 ssrc 创建多个)                   |
  |  tcp_mode   |    N     | 0 udp 模式(默认)，1 tcp 被动模式, 2 tcp 主动模式(需再调用 connectRtpServer)。 (兼容 enable_tcp 为 0/1) |
  |    vhost    |    N     |                                    虚拟主机，默认`__defaultVhost__`                                    |
  |     app     |    N     |                                            应用名，默认 rtp                                            |
  | only_track  |    N     |                       0 不限制(默认)，1 只有音频，2 只有视频(兼容 only_audio=1)                        |
  |  local_ip   |    N     |                            监听的本机 ip，默认为配置项 `general.listen_ip`                             |
  | re_use_port |    N     |                                          是否端口复用，默认 0                                          |
  |    ssrc     |    N     |                                十进制数字，非 0 时只接收该 ssrc 的 rtp                                 |

- 响应：

  ```json
  {
    "code": 0,
    "port": 30000 # 接收端口，方便获取随机端口号
  }
  ```

  相同 vhost/app/stream_id 已创建过时返回 `{"code": -300, "msg": "This stream already exists"}`。

### 25、`/index/api/closeRtpServer`

- 功能：关闭 GB28181 RTP 接收端口。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。

- 范例：[http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test](http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test)

- 参数：

  |   参数    | 是否必选 |                 释意                 |
  | :-------: | :------: | :----------------------------------: |
  |  secret   |    Y     |      api 操作密钥(配置文件配置)      |
  | stream_id |    Y     | 调用 openRtpServer 接口时提供的流 ID |
  |   vhost   |    N     |   虚拟主机，默认`__defaultVhost__`   |
  |    app    |    N     |           应用名，默认 rtp           |

- 响应：

  ```json
  {
    "code": 0,
    "hit": 1 # 是否找到记录并关闭
  }
  ```

### 26、`/index/api/listRtpServer`

- 功能：获取 openRtpServer 接口创建的所有 RTP 服务器。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。

- 范例：[http://127.0.0.1/index/api/listRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "app": "rtp",
        "only_track": 0, # 0 不限制，1 只有音频，2 只有视频
        "port": 10000, # 绑定的端口号
        "ssrc": 0, # 过滤的 ssrc，0 为不过滤
        "stream_id": "test", # 绑定的流ID
        "tcp_mode": 1, # 0 udp，1 tcp 被动，2 tcp 主动
        "vhost": "__defaultVhost__"
      }
    ]
  }
  ```

  没有 RTP 服务器时，响应中没有 `data` 字段。

### 27、`/index/api/startSendRtp`

- 功能：作为 GB28181 客户端，启动 rtp 推流(默认 ps 负载)，支持 udp/tcp 方式；该接口支持 rtsp/rtmp 等协议转 ps-rtp 推流。推流失败会返回错误；推流中途断开后不会自动重推(会触发 `on_send_rtp_stopped` hook)。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。
- 范例：[http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&ssrc=1&dst_url=127.0.0.1&dst_port=10000&is_udp=0](http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&ssrc=1&dst_url=127.0.0.1&dst_port=10000&is_udp=0)

- 参数：

  |           参数           | 是否必选 |                                                 释意                                                 |
  | :----------------------: | :------: | :--------------------------------------------------------------------------------------------------: |
  |          secret          |    Y     |                                      api 操作密钥(配置文件配置)                                      |
  |          vhost           |    Y     |                                   虚拟主机，例如`__defaultVhost__`                                   |
  |           app            |    Y     |                                          应用名，例如 live                                           |
  |          stream          |    Y     |                                           流 id，例如 test                                           |
  |           ssrc           |    Y     |               推流的 rtp 的 ssrc(十进制数字)，指定不同的 ssrc 可以同时推流到多个服务器               |
  |         dst_url          |    Y     |                                            目标 ip 或域名                                            |
  |         dst_port         |    Y     |                                               目标端口                                               |
  |          is_udp          |    Y     |                                     1 为 udp 模式,0 为 tcp 模式                                      |
  |         src_port         |    N     |                             使用的本机端口，为 0 或不传时默认为随机端口                              |
  |            pt            |    N     |                             发送时，rtp 的 pt（uint8_t）,不传时默认为 96                             |
  |           type           |    N     |                           rtp 的负载类型，0 为 es，1 为 ps(默认)，2 为 ts                            |
  |          use_ps          |    N     |                              旧参数，传入时覆盖 type：1 为 ps，0 为 es                               |
  |        only_audio        |    N     |              为 1 时只发送音频；为 0 时(默认)，es 负载只发送视频，ps/ts 负载发送音视频               |
  |         from_mp4         |    N     |                                置 1 时查找流时允许从 mp4 录像点播加载                                |
  |     ssrc_multi_send      |    N     |                            是否允许同一 ssrc 同时推流到多个服务器，默认 0                            |
  |      recv_stream_id      |    N     | 非空时在发送的同时接收对方的 rtp(双向对讲)，接收到的流用该值作为流 id，vhost 和 app 与本接口参数相同 |
  | enable_origin_recv_limit |    N     |                                tcp 发送拥塞时是否暂停源的接收，默认 0                                |
  |     udp_rtcp_timeout     |    N     |                 udp 模式下置 1 时，超过 30 秒收不到对方的 RTCP RR 则停止推流，默认 0                 |
  |      close_delay_ms      |    N     |                                tcp 连接超时时间，单位毫秒，默认 5000                                 |

- 响应：

  ```json
  {
    "code": 0, # 成功
    "local_port": 57152 # 使用的本地端口号
  }
  ```

  失败时 `code` 为 -1、`local_port` 为 0；源流不存在时返回 `code` -500。

#### 27.1 、`/index/api/startSendRtpPassive`

- 功能：作为 GB28181 Passive TCP 服务器；该接口支持 rtsp/rtmp 等协议转 ps-rtp 被动推流。调用该接口，zlm 会启动 tcp 服务器等待连接请求，超时(默认 5 秒)无人连接则关闭；连接建立后向客户端推流，连接断开后不会重新监听。`is_udp=1` 时为 udp 被动模式，等待对方先发数据包后向其来源地址推流。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。
- 范例：[http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&ssrc=1](http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&ssrc=1)

- 参数：

  |           参数           | 是否必选 |                                                 释意                                                 |
  | :----------------------: | :------: | :--------------------------------------------------------------------------------------------------: |
  |          secret          |    Y     |                                      api 操作密钥(配置文件配置)                                      |
  |          vhost           |    Y     |                                   虚拟主机，例如`__defaultVhost__`                                   |
  |           app            |    Y     |                                          应用名，例如 live                                           |
  |          stream          |    Y     |                                           流 id，例如 test                                           |
  |           ssrc           |    Y     |               推流的 rtp 的 ssrc(十进制数字)，指定不同的 ssrc 可以同时推流到多个服务器               |
  |          is_udp          |    N     |                              0 为 tcp 被动模式(默认)，1 为 udp 被动模式                              |
  |         src_port         |    N     |                             使用的本机端口，为 0 或不传时默认为随机端口                              |
  |            pt            |    N     |                             发送时，rtp 的 pt（uint8_t）,不传时默认为 96                             |
  |           type           |    N     |                           rtp 的负载类型，0 为 es，1 为 ps(默认)，2 为 ts                            |
  |          use_ps          |    N     |                              旧参数，传入时覆盖 type：1 为 ps，0 为 es                               |
  |        only_audio        |    N     |              为 1 时只发送音频；为 0 时(默认)，es 负载只发送视频，ps/ts 负载发送音视频               |
  |         from_mp4         |    N     |                                置 1 时查找流时允许从 mp4 录像点播加载                                |
  |     ssrc_multi_send      |    N     |                            是否允许同一 ssrc 同时推流到多个服务器，默认 0                            |
  |      recv_stream_id      |    N     | 非空时在发送的同时接收对方的 rtp(双向对讲)，接收到的流用该值作为流 id，vhost 和 app 与本接口参数相同 |
  | enable_origin_recv_limit |    N     |                                tcp 发送拥塞时是否暂停源的接收，默认 0                                |
  |      close_delay_ms      |    N     |                        等待对方连接(或数据包)的超时时间，单位毫秒，默认 5000                         |
  |     udp_rtcp_timeout     |    N     |                 udp 模式下置 1 时，超过 30 秒收不到对方的 RTCP RR 则停止推流，默认 0                 |

- 响应：

  ```json
  {
    "code": 0, # 成功
    "local_port": 57152 # 使用的本地端口号
  }
  ```

### 28、`/index/api/stopSendRtp`

- 功能：停止 GB28181 ps-rtp 推流。需开启 cmake 选项 `ENABLE_RTPPROXY`(默认开启)。
- 范例：[http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |                     释意                      |
  | :----: | :------: | :-------------------------------------------: |
  | secret |    Y     |          api 操作密钥(配置文件配置)           |
  | vhost  |    Y     |       虚拟主机，例如`__defaultVhost__`        |
  |  app   |    Y     |               应用名，例如 live               |
  | stream |    Y     |               流 id，例如 test                |
  |  ssrc  |    N     | 根据 ssrc 关停某路 rtp 推流，置空时关闭所有流 |

- 响应：

  ```json
  {
    "code": 0 # 成功
  }
  ```

  没有可停止的推流时返回 `{"code": -1, "msg": "stopSendRtp failed"}`。

### 29、`/index/api/getStatistic`

- 功能：获取主要对象个数统计，主要用于分析内存性能
- 范例：[http://127.0.0.1/index/api/getStatistic?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getStatistic?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "Buffer": 262,
      "BufferLikeString": 37,
      "BufferList": 0,
      "BufferRaw": 148,
      "Frame": 34,
      "FrameImp": 16,
      "MediaSource": 7,
      "MultiMediaSourceMuxer": 1,
      "RtmpPacket": 19,
      "RtpPacket": 16,
      "Socket": 26,
      "TcpClient": 0,
      "TcpServer": 21,
      "TcpSession": 2,
      "UdpServer": 7,
      "UdpSession": 0
    }
  }
  ```

### 30、`/index/api/addStreamPusherProxy`

- 功能：添加主动推流(把本服务器的直播流推送到其他服务器去)，支持 rtsp/rtmp，以及 srt(需开启 `ENABLE_SRT`)、webrtc(需开启 `ENABLE_WEBRTC`)

- 范例：[http://127.0.0.1/index/api/addStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=test&dst_url=rtmp://127.0.0.1/live/test2](http://127.0.0.1/index/api/addStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=test&dst_url=rtmp://127.0.0.1/live/test2)

- 参数：

  |    参数     | 是否必选 |                                             释意                                             |
  | :---------: | :------: | :------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                  api 操作密钥(配置文件配置)                                  |
  |   schema    |    Y     | 本地源流的协议，需与 dst_url 匹配：rtsp、webrtc 推流填 rtsp，rtmp 推流填 rtmp，srt 推流填 ts |
  |    vhost    |    Y     |                            源流的虚拟主机，例如`__defaultVhost__`                            |
  |     app     |    Y     |                                   源流的应用名，例如 live                                    |
  |   stream    |    Y     |                                       需要转推的流 id                                        |
  |   dst_url   |    Y     |                            目标转推 url，带参数需要自行 url 转义                             |
  | retry_count |    N     |                                转推失败重试次数，默认无限重试                                |
  |  rtp_type   |    N     |                         rtsp 推流时，推流方式，0：tcp(默认)，1：udp                          |
  | timeout_sec |    N     |                             推流握手超时时间，单位秒，float 类型                             |
  |  rtsp_user  |    N     |                                       rtsp 认证用户名                                        |
  |  rtsp_pwd   |    N     |                                        rtsp 认证密码                                         |
  | net_adapter |    N     |                               rtsp/rtmp 推流使用的本机网卡 ip                                |
  |   latency   |    N     |                                    srt 推流延时，单位毫秒                                    |
  | passPhrase  |    N     |                                srt 推流密码(参数名区分大小写)                                |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "key": "rtmp/__defaultVhost__/live/test/b2a58860a8637611d82288ad402b0995"  # 流的唯一标识
    }
  }
  ```

  源流不存在或推流失败时返回 `code` 为 -1；相同的源流和 `dst_url` 重复添加时直接返回已有的 key。

### 31、`/index/api/delStreamPusherProxy(可以使用close_streams接口关闭源直播流也可以停止推流)`

- 功能：关闭推流

- 范例：[http://127.0.0.1/index/api/delStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/`__defaultVhost__`/live/test/b2a58860a8637611d82288ad402b0995](http://127.0.0.1/index/api/delStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/__defaultVhost__/live/test/b2a58860a8637611d82288ad402b0995)

- 参数：

  |  参数  | 是否必选 |                释意                 |
  | :----: | :------: | :---------------------------------: |
  | secret |    Y     |     api 操作密钥(配置文件配置)      |
  |  key   |    Y     | addStreamPusherProxy 接口返回的 key |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # 成功与否
    }
  }
  ```

### 32、`/index/api/version(获取版本信息)`

- 功能：获取版本信息，如分支，commit id, 编译时间

- 范例：[http://127.0.0.1/index/api/version?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/version?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 是否必选 |            释意            |
  | :----: | :------: | :------------------------: |
  | secret |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "branchName": "master",
      "buildTime": "2026-12-24T10:25:28",
      "commitHash": "0629d2a"
    }
  }
  ```

### 33、`/index/api/getMediaPlayerList`

- 功能：获取某个流观看者列表

- 范例：[http://127.0.0.1/index/api/getMediaPlayerList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/getMediaPlayerList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 是否必选 |               释意               |
  | :----: | :------: | :------------------------------: |
  | secret |    Y     |    api 操作密钥(配置文件配置)    |
  | schema |    Y     |     协议，例如 rtsp 或 rtmp      |
  | vhost  |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |  app   |    Y     |        应用名，例如 live         |
  | stream |    Y     |         流 id，例如 test         |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "identifier": "20-34",
        "local_ip": "127.0.0.1",
        "local_port": 554,
        "peer_ip": "127.0.0.1",
        "peer_port": 40428,
        "typeid": "mediakit::RtspSession"
      }
    ]
  }
  ```

  流不存在时返回 `{"code": -500, "msg": "can not find the stream"}`。

### 34、`/index/api/listStreamProxy`

- 功能：获取拉流代理(`addStreamProxy` 添加的)列表

- 范例：[http://127.0.0.1/index/api/listStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                                           释意                                           |
  | :----: | :------: | :------: | :--------------------------------------------------------------------------------------: |
  | secret | `string` |    Y     |                                api 操作密钥(配置文件配置)                                |
  |  key   | `string` |    N     | 只返回指定 key 的代理，key 为 `addStreamProxy` 的返回值，例如 `__defaultVhost__/proxy/0` |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "__defaultVhost__/proxy/0", # 代理的 key
        "url": "rtmp://127.0.0.1/vod/test", # 拉流地址
        "status": 0, # 0：已拉流成功过；1：尚未成功过
        "status_str": "playing", # 当前状态描述
        "liveSecs": 12, # 累计时长，单位秒
        "rePullCount": 0, # 重新拉流次数
        "totalReaderCount": 0, # 观看人数
        "bytesSpeed": 12571, # 接收速率，单位字节/秒
        "totalBytes": 75670, # 接收字节数
        "src": {
          "vhost": "__defaultVhost__",
          "app": "proxy",
          "stream": "0",
          "params": ""
        },
        "tracks": [
          {
            "codec_id": 0,
            "codec_id_name": "H264",
            "codec_type": 0, # 0：视频，1：音频
            "ready": true,
            "frames": 301,
            "duration": 11960,
            "width": 320,
            "height": 240,
            "fps": 25.0,
            "key_frames": 7,
            "gop_size": 50,
            "gop_interval_ms": 2004
          }
        ]
      }
    ]
  }
  ```

  - `bytesSpeed`、`totalBytes` 在首次查询后才开始统计(首次查询返回 0)，重新拉流后清零。
  - `status` 在首次拉流成功后一直为 `0`，断线重连期间也不会变回 `1`，判断当前状态请看 `status_str`(例如 `connecting`、`playing`、`play failed: ...`、`play shutdown: ...`)。
  - 没有任何代理时响应中没有 `data` 字段；指定的 `key` 不存在时返回 `code` 为 `-400`。

### 35、`/index/api/getProxyInfo`

- 功能：获取单个拉流代理的信息

- 范例：[http://127.0.0.1/index/api/getProxyInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/proxy/0](http://127.0.0.1/index/api/getProxyInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/proxy/0)

- 参数：

  |  参数  | 参数类型 | 是否必选 |             释意              |
  | :----: | :------: | :------: | :---------------------------: |
  | secret | `string` |    Y     |  api 操作密钥(配置文件配置)   |
  |  key   | `string` |    Y     | `addStreamProxy` 返回的 `key` |

- 响应：

  `data` 为单个对象，字段含义同 `listStreamProxy`，但不含 `key` 字段。

  ```json
  {
    "code": 0,
    "data": {
      "url": "rtmp://127.0.0.1/vod/test",
      "status": 0,
      "status_str": "playing",
      "liveSecs": 12,
      "rePullCount": 0,
      "totalReaderCount": 0,
      "bytesSpeed": 12571,
      "totalBytes": 75670,
      "src": {
        "vhost": "__defaultVhost__",
        "app": "proxy",
        "stream": "0",
        "params": ""
      },
      "tracks": [] # 同 listStreamProxy，此处省略
    }
  }
  ```

  代理不存在时返回 `code` 为 `-500`。

### 36、`/index/api/listStreamPusherProxy`

- 功能：获取推流代理(`addStreamPusherProxy` 添加的)列表

- 范例：[http://127.0.0.1/index/api/listStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                             释意                              |
  | :----: | :------: | :------: | :-----------------------------------------------------------: |
  | secret | `string` |    Y     |                  api 操作密钥(配置文件配置)                   |
  |  key   | `string` |    N     | 只返回指定 key 的代理，key 为 `addStreamPusherProxy` 的返回值 |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "rtmp/__defaultVhost__/proxy/test/24876da722a580aa7cf7c9b58ddcf63a",
        "url": "rtmp://127.0.0.1/push/test", # 推流目标地址
        "status": 0, # 0：已推流成功过；1：尚未推流成功，或重推失败后正在重试
        "liveSecs": 3, # 累计时长，单位秒
        "rePublishCount": 0, # 重新推流次数
        "bytesSpeed": 14065, # 发送速率，单位字节/秒
        "totalBytes": 25951, # 发送字节数
        "src": {
          "vhost": "__defaultVhost__",
          "app": "proxy",
          "stream": "test",
          "params": ""
        }
      }
    ]
  }
  ```

  `bytesSpeed`、`totalBytes` 在首次查询后才开始统计(首次查询返回 0)，重新推流后清零。

  没有任何代理时响应中没有 `data` 字段；指定的 `key` 不存在时返回 `code` 为 `-400`。

### 37、`/index/api/getProxyPusherInfo`

- 功能：获取单个推流代理的信息

- 范例：[http://127.0.0.1/index/api/getProxyPusherInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/`__defaultVhost__`/proxy/test/24876da722a580aa7cf7c9b58ddcf63a](http://127.0.0.1/index/api/getProxyPusherInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/__defaultVhost__/proxy/test/24876da722a580aa7cf7c9b58ddcf63a)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                释意                 |
  | :----: | :------: | :------: | :---------------------------------: |
  | secret | `string` |    Y     |     api 操作密钥(配置文件配置)      |
  |  key   | `string` |    Y     | `addStreamPusherProxy` 返回的 `key` |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "url": "rtmp://127.0.0.1/push/test",
      "status": 0,
      "liveSecs": 3,
      "rePublishCount": 0,
      "bytesSpeed": 14065,
      "totalBytes": 25951,
      "src": {
        "vhost": "__defaultVhost__",
        "app": "proxy",
        "stream": "test",
        "params": ""
      }
    }
  }
  ```

  代理不存在时返回 `code` 为 `-500`。

### 38、`/index/api/listFFmpegSource`

- 功能：获取 FFmpeg 拉流代理(`addFFmpegSource` 添加的)列表

- 范例：[http://127.0.0.1/index/api/listFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |            释意            |
  | :----: | :------: | :------: | :------------------------: |
  | secret | `string` |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "138ab9b640250174d7efb21bdad4339b", # 可用于 delFFmpegSource
        "src_url": "rtmp://127.0.0.1/vod/test",
        "dst_url": "rtmp://127.0.0.1/ff/test",
        "ffmpeg_cmd_key": "", # 空表示使用默认模板 ffmpeg.cmd
        "cmd": "/usr/bin/ffmpeg -re -i rtmp://127.0.0.1/vod/test -c:a aac -strict -2 -ar 44100 -ab 48k -c:v libx264 -f flv rtmp://127.0.0.1/ff/test" # 实际执行的命令
      }
    ]
  }
  ```

  没有任何代理时响应中没有 `data` 字段。

### 39、`/index/api/broadcastMessage`

- 功能：向正在观看指定流的 WebRTC 播放器广播一条文本消息(通过 DataChannel 下发)。需要开启 cmake 选项 `ENABLE_WEBRTC` 和 `ENABLE_SCTP`

- 范例：[http://127.0.0.1/index/api/broadcastMessage?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test&msg=hello](http://127.0.0.1/index/api/broadcastMessage?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test&msg=hello)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                          释意                          |
  | :----: | :------: | :------: | :----------------------------------------------------: |
  | secret | `string` |    Y     |               api 操作密钥(配置文件配置)               |
  | schema | `string` |    Y     | 固定填 `rtsp`(WebRTC 播放取自 rtsp 源)，其他协议无效果 |
  | vhost  | `string` |    Y     |            虚拟主机，例如`__defaultVhost__`            |
  |  app   | `string` |    Y     |                  应用名，例如 `live`                   |
  | stream | `string` |    Y     |                   流 id，例如 `test`                   |
  |  msg   | `string` |    Y     |                        消息内容                        |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  流不存在时返回 `code` 为 `-500`。返回成功不代表有播放器收到消息；播放器需要建立 DataChannel 才能收到。

### 40、`/index/api/setStreamSpeed`

- 功能：设置拉流代理的上游播放倍速。只对 `addStreamProxy` 添加的 **rtsp** 拉流代理有效(向源端发送带 `Scale` 头的 `PLAY` 请求)。MP4 点播的倍速请使用 `setRecordSpeed`

- 范例：请求头必须为 `Content-Type: application/json`，参数放在 json body 中(放在 url 中也可以)

  ```bash
  curl -X POST http://127.0.0.1/index/api/setStreamSpeed \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","speed":2.0}'
  ```

- 参数：

  |  参数  | 参数类型 | 是否必选 |               释意               |
  | :----: | :------: | :------: | :------------------------------: |
  | secret | `string` |    Y     |    api 操作密钥(配置文件配置)    |
  | vhost  | `string` |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |  app   | `string` |    Y     |          代理流的应用名          |
  | stream | `string` |    Y     |           代理流的 id            |
  | speed  | `float`  |    Y     |          倍速，例如 2.0          |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  找不到拉流代理时返回 `code` 为 `-500`；不是 json 请求时返回 `-300`。`success` 只表示请求已交给代理处理，不代表源端执行成功；rtmp 代理调用本接口同样返回成功，但不会生效。

### 41、`/index/api/pauseStream`

- 功能：暂停或恢复拉流代理的上游播放。只对 `addStreamProxy` 添加的 **rtsp、rtmp** 拉流代理有效

- 范例：请求头必须为 `Content-Type: application/json`

  ```bash
  curl -X POST http://127.0.0.1/index/api/pauseStream \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","pause":true}'
  ```

- 参数：

  |  参数  | 参数类型 | 是否必选 |                释意                 |
  | :----: | :------: | :------: | :---------------------------------: |
  | secret | `string` |    Y     |     api 操作密钥(配置文件配置)      |
  | vhost  | `string` |    Y     |  虚拟主机，例如`__defaultVhost__`   |
  |  app   | `string` |    Y     |           代理流的应用名            |
  | stream | `string` |    Y     |             代理流的 id             |
  | pause  |  `bool`  |    N     | `true` 暂停(默认)，`false` 恢复播放 |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  找不到拉流代理时返回 `code` 为 `-500`。`success` 只表示请求已交给代理处理，不代表源端执行成功。

### 42、`/index/api/seekStream`

- 功能：跳转拉流代理的上游播放位置。只对 `addStreamProxy` 添加的 **rtsp、rtmp** 拉流代理有效，且源应为点播流

- 范例：请求头必须为 `Content-Type: application/json`

  ```bash
  curl -X POST http://127.0.0.1/index/api/seekStream \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","position":10}'
  ```

- 参数：

  |   参数   | 参数类型 | 是否必选 |                   释意                   |
  | :------: | :------: | :------: | :--------------------------------------: |
  |  secret  | `string` |    Y     |        api 操作密钥(配置文件配置)        |
  |  vhost   | `string` |    Y     |     虚拟主机，例如`__defaultVhost__`     |
  |   app    | `string` |    Y     |              代理流的应用名              |
  |  stream  | `string` |    Y     |               代理流的 id                |
  | position |  `int`   |    N     | 目标位置，单位**秒**，默认 0(即跳到开头) |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  找不到拉流代理时返回 `code` 为 `-500`。`success` 只表示请求已交给代理处理，不代表源端执行成功。超过总时长的位置会被限制为总时长；rtmp 源没有时长信息时总是跳到 0。

### 43、`/index/api/loadMP4File`

- 功能：把服务器上的 MP4 文件加载为一路点播流。需要开启 cmake 选项 `ENABLE_MP4`。该流无人观看超过 `general.streamNoneReaderDelayMS` 后自动关闭(不触发 `on_stream_none_reader`)，未循环播放时读到结尾后注销

- 范例：[http://127.0.0.1/index/api/loadMP4File?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=vod&stream=test&file_path=/path/to/test.mp4](http://127.0.0.1/index/api/loadMP4File?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=vod&stream=test&file_path=/path/to/test.mp4)

- 参数：

  |    参数     | 参数类型 | 是否必选 |                                           释意                                           |
  | :---------: | :------: | :------: | :--------------------------------------------------------------------------------------: |
  |   secret    | `string` |    Y     |                                api 操作密钥(配置文件配置)                                |
  |    vhost    | `string` |    Y     |                         生成流的虚拟主机，例如`__defaultVhost__`                         |
  |     app     | `string` |    Y     |                                      生成流的应用名                                      |
  |   stream    | `string` |    Y     |                                       生成流的 id                                        |
  |  file_path  | `string` |    Y     | MP4 文件绝对路径；也可以是目录(按文件名顺序播放其中的 mp4 文件)，或用 `;` 分隔的多个文件 |
  | file_repeat |  `bool`  |    N     |           是否循环播放(0/1)，默认 0；配置项 `record.fileRepeat` 开启时总是循环           |
  |   seek_ms   |  `int`   |    N     |                                  起始播放位置，单位毫秒                                  |
  |    speed    | `float`  |    N     |                               播放倍速，有效范围 0.1 ~ 20                                |

  还支持转协议相关参数(`modify_stamp`、`enable_*`、`*_demand`、`mp4_*`、`hls_save_path` 等，含义同 `addStreamProxy`)，省略时采用配置文件 `[protocol]` 段的值。区别是 `enable_mp4` 默认为 0，`max_track` 默认为 16，`auto_close` 固定为开启。

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "duration_ms": 20000 # 总时长，单位毫秒
    }
  }
  ```

  文件打开失败或同名流已存在时返回 `code` 为 `-400`。

### 44、`/index/api/startRecordTask`

- 功能：事件录像，从内存中的 GOP 缓存回溯一段并继续录制一段，生成单个 MP4 文件。需要开启 cmake 选项 `ENABLE_MP4`

- 范例：[http://127.0.0.1/index/api/startRecordTask?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&path=event.mp4&back_ms=5000&forward_ms=3000](http://127.0.0.1/index/api/startRecordTask?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&path=event.mp4&back_ms=5000&forward_ms=3000)

- 参数：

  |    参数    | 参数类型 | 是否必选 |                                        释意                                        |
  | :--------: | :------: | :------: | :--------------------------------------------------------------------------------: |
  |   secret   | `string` |    Y     |                             api 操作密钥(配置文件配置)                             |
  |   vhost    | `string` |    Y     |                          虚拟主机，例如`__defaultVhost__`                          |
  |    app     | `string` |    Y     |                                       应用名                                       |
  |   stream   | `string` |    Y     |                                       流 id                                        |
  |    path    | `string` |    Y     | 保存路径(含文件名)。相对路径位于该流的 MP4 录像目录下；以 `/` 开头时按绝对路径使用 |
  |  back_ms   |  `int`   |    Y     |                                   见下，单位毫秒                                   |
  | forward_ms |  `int`   |    Y     |                                   见下，单位毫秒                                   |

  `back_ms`：

  - 大于 0：从缓存中回溯约 `back_ms` 毫秒，起点对齐到关键帧，缓存不够时取全部缓存。
  - 等于 0：从缓存中最近的关键帧开始录制。
  - 小于 0：延迟 `-back_ms` 毫秒后开始录制，起点为届时缓存中最近的关键帧。

  `forward_ms`：

  - 大于 0：开始后继续录制 `forward_ms` 毫秒。`back_ms` 小于等于 0 时，从缓存的关键帧起计时。
  - 等于 0：只保存回溯部分。
  - 小于 0：`back_ms` 大于 0 时，从回溯部分的末尾裁掉 `-forward_ms` 毫秒(超出缓存范围时不裁剪)。
  - `back_ms` 和 `forward_ms` 都小于等于 0 时，只会生成一个空文件。

  能回溯的时长受 GOP 缓存限制：默认只缓存 1 个 GOP(配置项 `rtp_proxy.gop_cache`)，且最多缓存 1024 帧。需要更长的回溯时间请调大 `gop_cache`。

  :::caution
  `path` 为绝对路径时不限制目录，请不要把不可信的输入直接作为 `path`。
  :::

- 响应：

  接口立即返回，文件在录制时长达到后才写完。该录像不触发 `on_record_mp4`。

  ```json
  {
    "code": 0,
    "msg": "",
    "data": {
      "path": "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/event.mp4"
    }
  }
  ```

  流不存在时返回 `code` 为 `-500`；文件无法创建时返回 `-1`。

### 45、`/index/api/setRecordSpeed`

- 功能：设置 MP4 点播流的播放倍速。适用于 `loadMP4File` 加载的流和录像点播流(应用名为 `record.appName`，默认 `record`)，不适用于直播流和拉流代理。暂停中的点播会同时恢复播放

- 范例：[http://127.0.0.1/index/api/setRecordSpeed?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=vod&stream=test&speed=2](http://127.0.0.1/index/api/setRecordSpeed?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=vod&stream=test&speed=2)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                   释意                    |
  | :----: | :------: | :------: | :---------------------------------------: |
  | secret | `string` |    Y     |        api 操作密钥(配置文件配置)         |
  | schema | `string` |    Y     | 该流已注册的任一协议，例如 `rtsp`、`rtmp` |
  | vhost  | `string` |    Y     |     虚拟主机，例如`__defaultVhost__`      |
  |  app   | `string` |    Y     |                  应用名                   |
  | stream | `string` |    Y     |                   流 id                   |
  | speed  | `float`  |    Y     |            倍速，范围 0.1 ~ 20            |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  流不存在时返回 `code` 为 `-500`；倍速超出范围或该流不支持时返回 `code` 为 `-1`(`msg` 为 `set failed`)。

### 46、`/index/api/seekRecordStamp`

- 功能：跳转 MP4 点播流的播放位置。适用范围同 `setRecordSpeed`。暂停中的点播会同时恢复播放

- 范例：[http://127.0.0.1/index/api/seekRecordStamp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=vod&stream=test&stamp=5000](http://127.0.0.1/index/api/seekRecordStamp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=vod&stream=test&stamp=5000)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                   释意                    |
  | :----: | :------: | :------: | :---------------------------------------: |
  | secret | `string` |    Y     |        api 操作密钥(配置文件配置)         |
  | schema | `string` |    Y     | 该流已注册的任一协议，例如 `rtsp`、`rtmp` |
  | vhost  | `string` |    Y     |     虚拟主机，例如`__defaultVhost__`      |
  |  app   | `string` |    Y     |                  应用名                   |
  | stream | `string` |    Y     |                   流 id                   |
  | stamp  |  `int`   |    Y     |  目标位置，相对开头的时间，单位**毫秒**   |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  流不存在时返回 `code` 为 `-500`；超过总时长或该流不支持时返回 `code` 为 `-1`(`msg` 为 `seek failed`)。

### 47、`/index/api/deleteRecordDirectory`

- 功能：删除指定流的 MP4 录像文件或目录

- 范例：[http://127.0.0.1/index/api/deleteRecordDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&period=2020-01-01](http://127.0.0.1/index/api/deleteRecordDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&period=2020-01-01)

- 参数：

  |      参数       | 参数类型 | 是否必选 |                                      释意                                      |
  | :-------------: | :------: | :------: | :----------------------------------------------------------------------------: |
  |     secret      | `string` |    Y     |                           api 操作密钥(配置文件配置)                           |
  |      vhost      | `string` |    Y     |                        虚拟主机，例如`__defaultVhost__`                        |
  |       app       | `string` |    Y     |                                     应用名                                     |
  |     stream      | `string` |    Y     |                                     流 id                                      |
  |     period      | `string` |    N     |                         日期目录名，例如 `2020-01-01`                          |
  |      name       | `string` |    N     | 只删除指定文件，路径相对于 `period` 目录(未传 `period` 时相对于该流的录像目录) |
  | customized_path | `string` |    N     |                        录像保存根目录，置空使用默认目录                        |

  :::caution
  `period` 和 `name` 都不传时会删除该流的整个录像目录。删除后无法恢复，请先校验参数，不要把终端用户的输入直接传给本接口。
  :::

- 响应：

  ```json
  {
    "code": 0,
    "path": "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/2020-01-01/" # 被删除的路径
  }
  ```

  删除失败(例如路径不存在)时 `code` 为 `-1`。未传 `name` 且该流正在录制 MP4 时，只删除已录制完成的文件，保留目录和正在写入的临时文件。

### 48、`/index/api/deleteSnapDirectory`

- 功能：删除截图根目录(`api.snapRoot`)下 `vhost/app/stream/` 目录或其中的文件。注意 `getSnap` 生成的截图保存在以 url 的 MD5 命名的目录中，不在这个目录结构下

- 范例：[http://127.0.0.1/index/api/deleteSnapDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/deleteSnapDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                释意                |
  | :----: | :------: | :------: | :--------------------------------: |
  | secret | `string` |    Y     |     api 操作密钥(配置文件配置)     |
  | vhost  | `string` |    Y     |  虚拟主机，例如`__defaultVhost__`  |
  |  app   | `string` |    Y     |               应用名               |
  | stream | `string` |    Y     |               流 id                |
  |  file  | `string` |    N     | 文件名；不传则删除整个 stream 目录 |

  :::caution
  删除后无法恢复，请先校验参数，不要把终端用户的输入直接传给本接口。
  :::

- 响应：

  ```json
  {
    "code": 0 # 目标不存在时同样返回 0
  }
  ```

### 49、`/index/api/downloadFile`

- 功能：下载服务器上的文件。只允许下载 `api.downloadRoot`(默认 `./www`，相对于可执行文件所在目录，多个目录用 `;` 分隔)下的文件，支持 `Range` 请求。该配置不能通过 `setServerConfig` 修改

- 范例：[http://127.0.0.1/index/api/downloadFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&file_path=/path/to/ZLMediaKit/release/linux/Debug/www/test.mp4&save_name=test.mp4](http://127.0.0.1/index/api/downloadFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&file_path=/path/to/ZLMediaKit/release/linux/Debug/www/test.mp4&save_name=test.mp4)

- 参数：

  |   参数    | 参数类型 | 是否必选 |                               释意                                |
  | :-------: | :------: | :------: | :---------------------------------------------------------------: |
  |  secret   | `string` |    N     |         api 操作密钥；正确时直接下载，否则按下述规则鉴权          |
  | file_path | `string` |    Y     | 文件绝对路径，必须以 `downloadRoot` 中某个目录开头，不能包含 `..` |
  | save_name | `string` |    N     |                       浏览器保存时的文件名                        |

  未提供正确的 `secret` 时，交给 `on_http_access` hook 鉴权。

  :::caution
  如果没有开启 hook(或 `hook.on_http_access` 为空)，不带 `secret` 的请求也能下载，只受 `http.allow_ip_range` 限制。请不要在 `downloadRoot` 下放置敏感文件，对外提供服务时请配置 `on_http_access` 鉴权。
  :::

- 响应：

  成功时返回文件内容；传了 `save_name` 时带 `Content-Disposition` 头。路径不合法或鉴权失败时返回 HTTP `401`，文件不存在时返回 `404`，响应体不是 json。缺少 `file_path` 时返回 `code` 为 `-300` 的 json。

### 50、`/index/api/downloadBin`

- 功能：下载正在运行的 MediaServer 可执行文件

- 范例：[http://127.0.0.1/index/api/downloadBin?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/downloadBin?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |            释意            |
  | :----: | :------: | :------: | :------------------------: |
  | secret | `string` |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  成功时返回可执行文件的二进制内容。`secret` 错误时返回 json：

  ```json
  {
    "code": -100,
    "msg": "Please login first",
    "cookie": "5b1a6429c50170596300154f90e0ef5b"
  }
  ```

### 51、`/index/api/openRtpServerMultiplex`

- 功能：创建多路复用的 RTP 接收端口，一个端口可以接收多路 RTP 流（编译时需开启 `ENABLE_RTPPROXY`，默认开启）。与 `openRtpServer` 的区别如下：
  - UDP 方式按 ssrc 区分流，流 ID 为 ssrc 的 8 位大写十六进制（例如 ssrc 为 `111` 时流 ID 为 `0000006F`）；`stream_id` 只用于管理该端口（`closeRtpServer` 等接口）。
  - TCP 方式的流 ID 为 `stream_id`，同一时间只能有一路 TCP 流，后来的连接会因流已存在而被断开。因此多路复用只对 UDP 有意义。
  - 端口不会因超时被自动回收，不再使用时必须调用 `closeRtpServer`。
  - 不支持 `re_use_port`、`ssrc` 参数，不支持 TCP 主动模式。

- 范例：[http://127.0.0.1/index/api/openRtpServerMultiplex?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=0&stream_id=mux](http://127.0.0.1/index/api/openRtpServerMultiplex?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=0&stream_id=mux)

- 参数：

  |    参数    | 参数类型 | 是否必选 |                                              释意                                               |
  | :--------: | :------: | :------: | :---------------------------------------------------------------------------------------------: |
  |   secret   | `string` |    Y     |                                   api 操作密钥(配置文件配置)                                    |
  |    port    |  `int`   |    Y     |                                    接收端口，0 则为随机端口                                     |
  | stream_id  | `string` |    Y     |                                     该端口的标识，不能重复                                      |
  |  tcp_mode  |  `int`   |    N     | 0：只监听 udp（默认）；1：同时监听 tcp（tcp 被动模式）；本接口不支持 2。兼容旧参数 `enable_tcp` |
  |   vhost    | `string` |    N     |                                  虚拟主机，默认为默认虚拟主机                                   |
  |    app     | `string` |    N     |                                       应用名，默认 `rtp`                                        |
  | only_track |  `int`   |    N     |              0：音视频（默认）；1：只要音频；2：只要视频。兼容旧参数 `only_audio`               |
  |  local_ip  | `string` |    N     |                                    监听的本机 ip，默认 `::`                                     |

- 响应：

  ```json
  {
    "code": 0,
    "port": 30000 # 接收端口
  }
  ```

  `stream_id` 已存在时返回 `code` 为 `-300`，`msg` 为 `This stream already exists`。

### 52、`/index/api/connectRtpServer`

- 功能：TCP 主动模式下，让 ZLMediaKit 主动连接对方的 TCP 服务器收取 RTP 流。需先用 `openRtpServer` 以 `tcp_mode=2` 创建接收端（编译时需开启 `ENABLE_RTPPROXY`）。连接超时时间为 5 秒。

- 范例：[http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=30000](http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=30000)

- 参数：

  |   参数    | 参数类型 | 是否必选 |                释意                 |
  | :-------: | :------: | :------: | :---------------------------------: |
  |  secret   | `string` |    Y     |     api 操作密钥(配置文件配置)      |
  | stream_id | `string` |    Y     | `openRtpServer` 时指定的 stream_id  |
  |  dst_url  | `string` |    Y     |          对方的 ip 或域名           |
  | dst_port  |  `int`   |    Y     |              对方端口               |
  |   vhost   | `string` |    N     | 虚拟主机，需与 `openRtpServer` 一致 |
  |    app    | `string` |    N     |      应用名，默认 `rtp`，同上       |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  接收端不存在或连接失败时返回 `code` 为 `-1`，`msg` 为原因，例如 `can not find the stream`、`connection refused`。

### 53、`/index/api/updateRtpServerSSRC`

- 功能：修改 RTP 接收端过滤的 ssrc，修改后其他 ssrc 的 RTP 包会被丢弃（编译时需开启 `ENABLE_RTPPROXY`）。用于 `openRtpServer` 创建的单流端口；TCP 方式只对之后建立的连接生效。

- 范例：[http://127.0.0.1/index/api/updateRtpServerSSRC?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&ssrc=123456](http://127.0.0.1/index/api/updateRtpServerSSRC?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&ssrc=123456)

- 参数：

  |   参数    |  参数类型  | 是否必选 |                释意                |
  | :-------: | :--------: | :------: | :--------------------------------: |
  |  secret   |  `string`  |    Y     |     api 操作密钥(配置文件配置)     |
  | stream_id |  `string`  |    Y     | `openRtpServer` 时指定的 stream_id |
  |   ssrc    | `uint32_t` |    Y     |    十进制 ssrc，0 表示不做过滤     |
  |   vhost   |  `string`  |    N     |    虚拟主机，默认为默认虚拟主机    |
  |    app    |  `string`  |    N     |         应用名，默认 `rtp`         |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  接收端不存在时返回 `code` 为 `-500`，`msg` 为 `RtpServer not found by stream_id`。

### 54、`/index/api/startSendRtpTalk`

- 功能：双向语音对讲。把一路已注册的流打包成 RTP，沿着对方推流上来的那条链路（同一个端口或 TCP 连接）发回给对方（编译时需开启 `ENABLE_RTPPROXY`）。接收流必须是 RTP 推流产生的流，且与发送的源流 `vhost`、`app` 相同。本接口不做转码。停止发送使用 `stopSendRtp`。

- 范例：[http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=rtp&stream=talk&ssrc=1&recv_stream_id=test](http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=talk&ssrc=1&recv_stream_id=test)

- 参数：

  |           参数           | 参数类型 | 是否必选 |                               释意                                |
  | :----------------------: | :------: | :------: | :---------------------------------------------------------------: |
  |          secret          | `string` |    Y     |                    api 操作密钥(配置文件配置)                     |
  |          vhost           | `string` |    Y     |                 虚拟主机，例如`__defaultVhost__`                  |
  |           app            | `string` |    Y     |                     应用名，源流与接收流共用                      |
  |          stream          | `string` |    Y     |             发给对方的源流 ID，例如 WebRTC 推上来的流             |
  |           ssrc           | `string` |    Y     |                  发送 RTP 的 ssrc（十进制数字）                   |
  |      recv_stream_id      | `string` |    Y     |                        对方推流上来的流 ID                        |
  |           type           |  `int`   |    N     |                    0：ES；1：PS（默认）；2：TS                    |
  |            pt            |  `int`   |    N     |                          rtp pt，默认 96                          |
  |        only_audio        |  `bool`  |    N     | 是否只发送音频，默认 0；`type=0` 时只发送一路：1 发音频，0 发视频 |
  |         from_mp4         |  `int`   |    N     |          源流不存在时是否尝试从本地 MP4 录像加载，默认 0          |
  | enable_origin_recv_limit |  `bool`  |    N     |         TCP 方式下发送拥塞时是否限制源端收流速度，默认 0          |

- 响应：

  ```json
  {
    "code": 0,
    "local_port": 30000 # 使用的本地端口
  }
  ```

  源流不存在时返回 `code` 为 `-500`；接收流不存在时返回 `code` 为 `-1`，`msg` 为 `can not find the target stream`。

### 55、`/index/api/listRtpSender`

- 功能：获取某路流正在进行的 RTP 发送（`startSendRtp`、`startSendRtpPassive`、`startSendRtpTalk`）的 ssrc 列表（编译时需开启 `ENABLE_RTPPROXY`）。

- 范例：[http://127.0.0.1/index/api/listRtpSender?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/listRtpSender?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- 参数：

  |  参数  | 参数类型 | 是否必选 |               释意               |
  | :----: | :------: | :------: | :------------------------------: |
  | secret | `string` |    Y     |    api 操作密钥(配置文件配置)    |
  | vhost  | `string` |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |  app   | `string` |    Y     |        应用名，例如 live         |
  | stream | `string` |    Y     |         流 id，例如 test         |

- 响应：

  ```json
  {
    "code": 0,
    "data": ["1"], # 正在发送的 ssrc；没有发送时无此字段
    "bytesSpeed": 14717, # 发送速度，单位字节/秒
    "totalBytes": 73836 # 累计发送字节数
  }
  ```

  `bytesSpeed` 与 `totalBytes` 只反映列表中某一路发送，不是总和。流不存在时返回 `code` 为 `-500`。

### 56、`/index/api/pauseRtpCheck`

- 功能：暂停某路 RTP 接收流的超时检测，对方暂停发送时（例如回放暂停）流不会被关闭（编译时需开启 `ENABLE_RTPPROXY`）。超时时间为配置项 `rtp_proxy.timeoutSec`；暂停时间到后自动恢复检测。

- 范例：[http://127.0.0.1/index/api/pauseRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&pause_seconds=300](http://127.0.0.1/index/api/pauseRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&pause_seconds=300)

- 参数：

  |     参数      | 参数类型 | 是否必选 |                              释意                              |
  | :-----------: | :------: | :------: | :------------------------------------------------------------: |
  |    secret     | `string` |    Y     |                   api 操作密钥(配置文件配置)                   |
  |   stream_id   | `string` |    Y     | 已注册的 RTP 流的流 ID（多路复用端口的 UDP 流为十六进制 ssrc） |
  |     vhost     | `string` |    N     |                  虚拟主机，默认为默认虚拟主机                  |
  |      app      | `string` |    N     |                       应用名，默认 `rtp`                       |
  | pause_seconds |  `int`   |    N     |           最长暂停时间，单位秒，不传或为 0 时为 300            |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  流尚未注册（还没收到数据）或不是 RTP 流时返回 `code` 为 `-500`。

### 57、`/index/api/resumeRtpCheck`

- 功能：恢复 RTP 接收流的超时检测，超时从调用时刻重新计时（编译时需开启 `ENABLE_RTPPROXY`）。

- 范例：[http://127.0.0.1/index/api/resumeRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test](http://127.0.0.1/index/api/resumeRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test)

- 参数：

  |   参数    | 参数类型 | 是否必选 |             释意             |
  | :-------: | :------: | :------: | :--------------------------: |
  |  secret   | `string` |    Y     |  api 操作密钥(配置文件配置)  |
  | stream_id | `string` |    Y     |    已注册的 RTP 流的流 ID    |
  |   vhost   | `string` |    N     | 虚拟主机，默认为默认虚拟主机 |
  |    app    | `string` |    N     |      应用名，默认 `rtp`      |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  流不存在时返回 `code` 为 `-500`。

### 58、`/index/api/webrtc`

- 功能：WebRTC SDP 交换(ZLMediaKit 私有信令格式)，用于推流、播放、对讲。需要编译时开启`ENABLE_WEBRTC`。本接口不校验 secret；播放和对讲由`on_play` hook 鉴权，推流由`on_publish` hook 鉴权，未开启对应 hook 时不鉴权。请求与响应的完整格式见[webrtc 信令交互格式](/zh/guide/protocol/webrtc/webrtc_signaling_interaction_format)。

- 范例：

  ```http
  POST /index/api/webrtc?app=live&stream=test&type=play HTTP/1.1
  Host: 127.0.0.1
  Content-Type: text/plain;charset=utf-8

  v=0
  o=- ...(webrtc offer sdp)
  ```

- 参数(url 参数；请求 body 为 offer sdp)：

  |     参数      | 参数类型 | 是否必选 |                                              释意                                              |
  | :-----------: | :------: | :------: | :--------------------------------------------------------------------------------------------: |
  |     type      | `string` |    Y     |          `play`播放，`push`推流，`talk`语音对讲；`echo`回显测试仅 Debug 编译版本支持           |
  |      app      | `string` |    Y     |                                  应用名(`type=echo`时可不填)                                   |
  |    stream     | `string` |    Y     |                                   流 id(`type=echo`时可不填)                                   |
  |     vhost     | `string` |    N     | 虚拟主机，仅`general.enableVhost=1`时生效，默认取请求的 Host(ip 或`localhost`时为默认虚拟主机) |
  | preferred_tcp |  `bool`  |    N     |                   为`1`时优先使用 tcp 传输，默认取配置项`rtc.preferred_tcp`                    |
  |   cand_udp    | `string` |    N     |                        指定返回给客户端的 udp candidate，格式`ip:port`                         |
  |   cand_tcp    | `string` |    N     |                        指定返回给客户端的 tcp candidate，格式`ip:port`                         |
  | remb_bitrate  |  `int`   |    N     |                            覆盖配置项`rtc.rembBitRate`，单位 bit/s                             |
  |   data_type   |  `int`   |    N     |                    仅`talk`：回传 rtp 的封装，`0`(默认) ES，`1` PS，`2` TS                     |
  |      pt       |  `int`   |    N     |                           仅`talk`：回传 rtp 的 payload type，默认 0                           |
  |     ssrc      | `string` |    N     |                       仅`talk`时使用且此时必填：回传 rtp 的 ssrc(十进制)                       |

  `talk`只支持通过 RTP 推流接收的流(如 GB28181)，客户端发送的音频沿该推流链路回传。

  url 中的其它参数会传给`on_play`/`on_publish` hook，可用于鉴权。

- 响应：

  ```json
  {
    "code": 0,
    "id": "rBIAAU+4T7g/3", # 本次连接的唯一标识
    "sdp": "v=0\r\no=...", # answer sdp
    "type": "answer"
  }
  ```

  失败时 HTTP 状态码仍为 200，`code`非 0，例如`stream not found`、`already publishing`、`the type can not supported`(`code`为-400)，缺少参数时为-300。播放的流不存在时，会最多等待`general.maxStreamWaitMS`毫秒。

### 59、`/index/api/whip`

- 功能：WHIP 推流。需要编译时开启`ENABLE_WEBRTC`。本接口不校验 secret，推流由`on_publish` hook 鉴权，未开启该 hook 时不鉴权。

- 范例：

  ```http
  POST /index/api/whip?app=live&stream=test HTTP/1.1
  Host: 127.0.0.1
  Content-Type: application/sdp

  v=0
  o=- ...(webrtc offer sdp)
  ```

- 参数(url 参数；请求 body 为 offer sdp)：

  |     参数      | 参数类型 | 是否必选 |                                              释意                                              |
  | :-----------: | :------: | :------: | :--------------------------------------------------------------------------------------------: |
  |      app      | `string` |    Y     |                                             应用名                                             |
  |    stream     | `string` |    Y     |                                             流 id                                              |
  |     vhost     | `string` |    N     | 虚拟主机，仅`general.enableVhost=1`时生效，默认取请求的 Host(ip 或`localhost`时为默认虚拟主机) |
  | preferred_tcp |  `bool`  |    N     |                   为`1`时优先使用 tcp 传输，默认取配置项`rtc.preferred_tcp`                    |
  |   cand_udp    | `string` |    N     |                        指定返回给客户端的 udp candidate，格式`ip:port`                         |
  |   cand_tcp    | `string` |    N     |                        指定返回给客户端的 tcp candidate，格式`ip:port`                         |
  | remb_bitrate  |  `int`   |    N     |                            覆盖配置项`rtc.rembBitRate`，单位 bit/s                             |

  鉴权参数直接放在 url 上，会传给`on_publish` hook。接口不解析`Authorization`请求头。

- 响应：

  成功时 HTTP 状态码为 201，body 为 answer sdp，`Location`头为删除该连接的地址(见`/index/api/delete_webrtc`)。

  ```http
  HTTP/1.1 201 Created
  Content-Type: application/sdp
  Location: http://127.0.0.1/index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F6&token=TAcSyt7DBOKiPy4XML0Y791GovT4TByn

  v=0
  o=- ...(webrtc answer sdp)
  ```

  协商失败(例如流已在推送中)时返回 406，body 为纯文本错误信息，例如`already publishing`。请求缺少 body 或参数时返回 200 和 json 错误信息(`code`非 0)。

### 60、`/index/api/whep`

- 功能：WHEP 播放。需要编译时开启`ENABLE_WEBRTC`。本接口不校验 secret，播放由`on_play` hook 鉴权，未开启该 hook 时不鉴权。

- 范例：

  ```http
  POST /index/api/whep?app=live&stream=test HTTP/1.1
  Host: 127.0.0.1
  Content-Type: application/sdp

  v=0
  o=- ...(webrtc offer sdp)
  ```

- 参数：与`/index/api/whip`相同。

- 响应：

  ```http
  HTTP/1.1 201 Created
  Content-Type: application/sdp
  Location: http://127.0.0.1/index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F1&token=mA0r1UFFunAW1A1mVc9jKBf7DHHyZ928

  v=0
  o=- ...(webrtc answer sdp)
  ```

  流不存在时会最多等待`general.maxStreamWaitMS`毫秒，之后返回 406，body 为`stream not found`。

### 61、`/index/api/delete_webrtc`

- 功能：删除 WHIP/WHEP 建立的 WebRTC 连接。需要编译时开启`ENABLE_WEBRTC`。必须使用 HTTP `DELETE`方法；本接口不校验 secret，凭`token`校验权限。

- 范例(直接使用 whip/whep 响应中`Location`头的完整地址)：

  ```http
  DELETE /index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F1&token=mA0r1UFFunAW1A1mVc9jKBf7DHHyZ928 HTTP/1.1
  Host: 127.0.0.1
  ```

- 参数：

  | 参数  | 参数类型 | 是否必选 |             释意              |
  | :---: | :------: | :------: | :---------------------------: |
  |  id   | `string` |    Y     | 连接唯一标识(需要做 url 编码) |
  | token | `string` |    Y     |         删除操作令牌          |

- 响应：

  | HTTP 状态码 |       body        |    含义    |
  | :---------: | :---------------: | :--------: |
  |     200     |        空         |  删除成功  |
  |     401     | `token incorrect` | token 错误 |
  |     404     |  `id not found`   | 连接不存在 |

  非`DELETE`方法或缺少参数时返回 200 和 json 错误信息(`code`非 0)。

### 62、`/index/api/getWebrtcProxyPlayerInfo`

- 功能：查询 WebRTC 拉流代理(`addStreamProxy`的 url 为`webrtc://`或`webrtcs://`)的连接信息。需要编译时开启`ENABLE_WEBRTC`。

- 范例：[http://127.0.0.1/index/api/getWebrtcProxyPlayerInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/live/test](http://127.0.0.1/index/api/getWebrtcProxyPlayerInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/live/test)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                释意                 |
  | :----: | :------: | :------: | :---------------------------------: |
  | secret | `string` |    Y     |     api 操作密钥(配置文件配置)      |
  |  key   | `string` |    Y     | `addStreamProxy`接口返回的`key`字段 |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success",
    "data": {
      "stream_key": "__defaultVhost__/live/test",
      "transport_id": "rBIAAVOgU6A/1",
      "role": "client",
      "signaling_protocol": "whep_whip", # whep_whip 或 websocket
      "has_offer_sdp": true,
      "has_answer_sdp": true,
      "dtls_state": "connected", # DTLS 对象存在时即为 connected
      "srtp_send_ready": true,
      "srtp_recv_ready": true,
      "ice_checklists": {
        "ice_state": "Completed",
        "local_candidates": [
          {
            "type": "host",
            "host": "192.168.1.10",
            "port": 44966,
            "priority": 2113955071,
            "base_host": "192.168.1.10",
            "base_port": 44966
          }
        ],
        "local_candidates_count": 1,
        "remote_candidates": [
          {
            "type": "host",
            "host": "192.168.1.20",
            "port": 8000,
            "priority": 110,
            "base_host": "192.168.1.20",
            "base_port": 8000
          }
        ],
        "remote_candidates_count": 1,
        "checklists": [
          {
            "candidate_pair": "host 192.168.1.10:44966 <-> host 192.168.1.20:8000",
            "state": "succeeded",
            "priority": 476674312703,
            "nominated": true
          }
        ],
        "checklists_count": 1,
        "selected_pair": {
          # 未选中时为 null
          "local_addr": "192.168.1.10:44966",
          "remote_addr": "192.168.1.20:8000",
          "candidate_pair": "host 192.168.1.10:44966 <-> host 192.168.1.20:8000"
        }
      }
    }
  }
  ```

  代理不存在时`code`为-500(`Stream proxy not found`)；代理不是 WebRTC 类型时`code`为-1。

### 63、`/index/api/addWebrtcRoomKeeper`

- 功能：以指定房间号注册到 WebRTC 信令服务器(P2P 模式)，注册后其它客户端可以通过该房间号呼叫本服务器。需要编译时开启`ENABLE_WEBRTC`。参见[webrtc 编译与使用](/zh/guide/protocol/webrtc/webrtc_compilation_and_use)。

- 范例：[http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&server_host=127.0.0.1&server_port=3000&room_id=peer_a&ssl=0](http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&server_host=127.0.0.1&server_port=3000&room_id=peer_a&ssl=0)

- 参数：

  |    参数     | 参数类型 | 是否必选 |                                     释意                                     |
  | :---------: | :------: | :------: | :--------------------------------------------------------------------------: |
  |   secret    | `string` |    Y     |                          api 操作密钥(配置文件配置)                          |
  | server_host | `string` |    Y     |                                信令服务器地址                                |
  | server_port |  `int`   |    Y     | 信令服务器端口(对端的`rtc.signalingPort`，`ssl=1`时为`rtc.signalingSslPort`) |
  |   room_id   | `string` |    Y     |                    本端注册的房间号，在信令服务器上需唯一                    |
  |     ssl     |  `bool`  |    Y     |                           `1`使用 wss，`0`使用 ws                            |

- 响应：

  ```json
  {
    "code": 0,
    "data": {
      "room_key": "127.0.0.1:3000" # 信令服务器地址:端口
    },
    "msg": "success"
  }
  ```

  - 每个`server_host:server_port`只能注册一次，重复调用直接返回已有的`room_key`，新的`room_id`被忽略。
  - 房间号已被占用时`code`为-1，`msg`为`register refuses by server, reason: room id conflict`。
  - 信令服务器连接不上时，接口不返回任何内容(连接最终超时关闭)，且该记录仍会出现在`listWebrtcRoomKeepers`中，需先用`delWebrtcRoomKeeper`删除后才能重新注册。

### 64、`/index/api/delWebrtcRoomKeeper`

- 功能：从信令服务器注销。需要编译时开启`ENABLE_WEBRTC`。

- 范例：[http://127.0.0.1/index/api/delWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&room_key=127.0.0.1:3000](http://127.0.0.1/index/api/delWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&room_key=127.0.0.1:3000)

- 参数：

  |   参数   | 参数类型 | 是否必选 |                 释意                  |
  | :------: | :------: | :------: | :-----------------------------------: |
  |  secret  | `string` |    Y     |      api 操作密钥(配置文件配置)       |
  | room_key | `string` |    Y     | `addWebrtcRoomKeeper`返回的`room_key` |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  `room_key`不存在时`code`为-1，`msg`为`room_key not exist`。删除一个从未连接成功的记录时，记录会被移除，但接口不返回内容。

### 65、`/index/api/listWebrtcRoomKeepers`

- 功能：列出本服务器注册到各信令服务器的记录。需要编译时开启`ENABLE_WEBRTC`。

- 范例：[http://127.0.0.1/index/api/listWebrtcRoomKeepers?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listWebrtcRoomKeepers?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |            释意            |
  | :----: | :------: | :------: | :------------------------: |
  | secret | `string` |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "room_id": "peer_a",
        "room_key": "127.0.0.1:3000",
        "guests": [
          # 呼叫本端的客户端
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3",
            "transport_identifier": "rBIAAU+4T7g/1"
          }
        ],
        "tours": [] # 本端呼叫的房间，元素字段为 room_id、guest_id、transport_identifier
      }
    ]
  }
  ```

  没有记录时响应中没有`data`字段。

### 66、`/index/api/listWebrtcRooms`

- 功能：本服务器作为信令服务器时，列出已注册的房间。需要编译时开启`ENABLE_WEBRTC`。

- 范例：[http://127.0.0.1/index/api/listWebrtcRooms?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listWebrtcRooms?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- 参数：

  |  参数  | 参数类型 | 是否必选 |            释意            |
  | :----: | :------: | :------: | :------------------------: |
  | secret | `string` |    Y     | api 操作密钥(配置文件配置) |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "room_id": "ringing_yarBGMfSXuXnwvU8", # 主叫方临时注册的房间
        "guests": [],
        "tours": [
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3",
            "room_id": "peer_a"
          }
        ]
      },
      {
        "room_id": "peer_a",
        "guests": [
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3"
          }
        ],
        "tours": []
      }
    ]
  }
  ```

  没有房间时响应中没有`data`字段。

### 67、`/index/api/searchOnvifDevice`

- 功能：搜索局域网内的 ONVIF 设备。向组播地址 `239.255.255.250:3702` 发送探测包，等待 `timeout_ms` 后一次性返回收到回应的设备。本机端口由配置项 `onvif.port` 指定。

- 范例：[http://127.0.0.1/index/api/searchOnvifDevice?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&timeout_ms=5000&subnet_prefix=192.168.1](http://127.0.0.1/index/api/searchOnvifDevice?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&timeout_ms=5000&subnet_prefix=192.168.1)

- 参数：

  |     参数      | 参数类型 | 是否必选 |                                       释意                                       |
  | :-----------: | :------: | :------: | :------------------------------------------------------------------------------: |
  |    secret     | `string` |    Y     |                            api 操作密钥(配置文件配置)                            |
  |  timeout_ms   |  `int`   |    Y     |                                搜索时长，单位毫秒                                |
  | subnet_prefix | `string` |    N     | 网段前缀，例如 `192.168.1`；传入后另外向该网段 `.1` 到 `.254` 逐个发送单播探测包 |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "onvif_url": "http://192.168.1.64/onvif/device_service", # 设备服务地址，用于 getStreamUrl
        "name": "IPC", # name、location、hardware 取自设备回应，设备未提供时无此字段
        "location": "city",
        "hardware": "model"
      }
    ]
  }
  ```

  没有搜索到设备时只返回 `{"code": 0}`。

### 68、`/index/api/getStreamUrl`

- 功能：获取 ONVIF 设备的播放地址（取第一个媒体配置 profile）。传入了 `user_name` 时，先不带账号请求，失败后再用账号密码重试。

- 范例：[http://127.0.0.1/index/api/getStreamUrl?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&onvif_url=http://192.168.1.64/onvif/device_service&user_name=admin&passwd=123456](http://127.0.0.1/index/api/getStreamUrl?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&onvif_url=http://192.168.1.64/onvif/device_service&user_name=admin&passwd=123456)

- 参数：

  |   参数    | 参数类型 | 是否必选 |                  释意                  |
  | :-------: | :------: | :------: | :------------------------------------: |
  |  secret   | `string` |    Y     |       api 操作密钥(配置文件配置)       |
  | onvif_url | `string` |    Y     | `searchOnvifDevice` 返回的 `onvif_url` |
  | user_name | `string` |    N     |               设备用户名               |
  |  passwd   | `string` |    N     |                设备密码                |

- 响应：

  ```json
  {
    "code": 0,
    "url": "rtsp://admin:123456@192.168.1.64:554/stream1" # 使用账号密码重试成功时，地址中带有账号密码
  }
  ```

  失败时返回 `code` 为 `-1`，`http_code` 为设备返回的 HTTP 状态码（网络错误时为 0），`msg` 为原因。

### 69、`/index/api/login`

- 功能：用 cookie 方式登录。登录后，携带登录 cookie 的请求调用需要 `secret` 的接口时可以不传 `secret`（`http.allow_ip_range` 的 ip 限制仍然生效）。流程如下：
  1. 不带 `secret` 调用任一需要鉴权的接口（或调用 `logout`），响应中的 `cookie` 字段是一个随机串，同时通过 `Set-Cookie` 下发 `ZLM_UNLOGIN` cookie，有效期 60 秒。
  2. 计算 `digest = MD5("zlmediakit:" + secret + ":" + cookie)`，结果为 32 位小写十六进制。
  3. 携带 `ZLM_UNLOGIN` cookie 调用本接口。成功后下发 `ZLM_LOGINED` cookie，有效期 24 小时，期间不会自动续期。

  校验失败时，如果请求带有已登录的 cookie，该登录状态会被注销。

- 范例：[http://127.0.0.1/index/api/login?digest=d41d8cd98f00b204e9800998ecf8427e](http://127.0.0.1/index/api/login?digest=d41d8cd98f00b204e9800998ecf8427e)

  ```bash
  cookie=$(curl -s -c jar -b jar http://127.0.0.1/index/api/getApiList | grep '"cookie"' | cut -d'"' -f4)
  digest=$(printf 'zlmediakit:035c73f7-bb6b-4889-a715-d9eb2d1925cc:%s' "$cookie" | md5sum | cut -d' ' -f1)
  curl -s -c jar -b jar "http://127.0.0.1/index/api/login?digest=$digest"
  # 之后带上 cookie 即可调用接口
  curl -s -b jar http://127.0.0.1/index/api/getMediaList
  ```

- 参数：

  |  参数  | 参数类型 | 是否必选 |       释意       |
  | :----: | :------: | :------: | :--------------: |
  | digest | `string` |    Y     | 按上述方法计算值 |

- 响应：

  ```json
  {
    "code": 0
  }
  ```

  校验失败时返回 `code` 为 `-100`，并在 `cookie` 字段给出用于重新计算 `digest` 的串：

  ```json
  {
    "code": -100,
    "cookie": "d05e316a39cc604cffe1b2e441c39833",
    "msg": "Digest does not match, incorrect secret?"
  }
  ```

### 70、`/index/api/logout`

- 功能：注销 `login` 建立的登录状态。不需要 `secret`。

- 范例：[http://127.0.0.1/index/api/logout](http://127.0.0.1/index/api/logout)

- 参数：无

- 响应：

  ```json
  {
    "code": 0,
    "cookie": "4e6ea28c16d87cb3c8452a10f4857365" # 可用于下一次 login
  }
  ```

  未登录时同样返回 `code` 为 0，另带 `"msg": "You are not logined"`。

### 71、`/index/api/stack/start`

- 功能：创建多屏拼接（画面墙）。拉取多路流按网格拼成一路画面，输出流为 `__defaultVhost__/live/<id>`，H264 视频、25 帧、无音频；该流无人观看时拼接会自动停止。编译时需同时开启 `ENABLE_VIDEOSTACK`、`ENABLE_X264`、`ENABLE_FFMPEG`（默认均关闭）。请求方式为 POST，body 为 JSON（`Content-Type` 必须是 `application/json`）。

- 范例：`POST http://127.0.0.1/index/api/stack/start?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc`

  ```json
  {
    "id": "stack_test",
    "width": 1920,
    "height": 1080,
    "row": 4,
    "col": 4,
    "gapv": 0.002,
    "gaph": 0.001,
    "url": [
      [
        "rtsp://127.0.0.1/live/c1",
        "rtsp://127.0.0.1/live/c2",
        "rtsp://127.0.0.1/live/c3",
        "rtsp://127.0.0.1/live/c4"
      ],
      [
        "rtsp://127.0.0.1/live/c5",
        "rtsp://127.0.0.1/live/c6",
        "rtsp://127.0.0.1/live/c7",
        "rtsp://127.0.0.1/live/c8"
      ],
      [
        "rtsp://127.0.0.1/live/c9",
        "rtsp://127.0.0.1/live/c10",
        "rtsp://127.0.0.1/live/c11",
        "rtsp://127.0.0.1/live/c12"
      ],
      [
        "rtsp://127.0.0.1/live/c13",
        "rtsp://127.0.0.1/live/c14",
        "rtsp://127.0.0.1/live/c15",
        "rtsp://127.0.0.1/live/c16"
      ]
    ],
    "span": [
      [
        [0, 0],
        [1, 1]
      ],
      [
        [3, 2],
        [3, 3]
      ]
    ]
  }
  ```

  该示例的拼接效果如下图的下半部分；不传 `span` 时各格子均分，如上半部分：

  ![多屏拼接示意图](/images/videostack.webp)

- 参数：

  |  参数  | 参数类型 | 是否必选 |                                               释意                                               |
  | :----: | :------: | :------: | :----------------------------------------------------------------------------------------------: |
  | secret | `string` |    Y     |                                    api 操作密钥(配置文件配置)                                    |
  |   id   | `string` |    Y     |   拼接 ID，同时是输出流 ID，例如 `stack_test` 的播放地址为 `rtsp://127.0.0.1/live/stack_test`    |
  | width  |  `int`   |    Y     |                                           输出画面宽度                                           |
  | height |  `int`   |    Y     |                                           输出画面高度                                           |
  |  row   |  `int`   |    Y     |                                             网格行数                                             |
  |  col   |  `int`   |    Y     |                                             网格列数                                             |
  |  url   | `array`  |    Y     |                `row` 行 `col` 列的拉流地址二维数组；某个格子不需要流时填空字符串                 |
  |  gaph  | `float`  |    N     |                              格子水平间距，占画面宽度的比例，默认 0                              |
  |  gapv  | `float`  |    N     |                              格子垂直间距，占画面高度的比例，默认 0                              |
  |  span  | `array`  |    N     | 合并格子（焦点屏）。每项为 `[[起始行, 起始列], [结束行, 结束列]]`，下标从 0 开始，各区域不能重叠 |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  缺少 `id`、`width`、`height`、`row`、`col` 或 `span` 不合法时返回 `code` 为 `-1`，`msg` 为原因。

  :::note

  - 使用该功能时请关闭 CPU 亲和性，即启动参数加上 `--affinity 0`。
  - 格子没有流或断流时显示默认图片，它是 MediaServer 启动时从工作目录读取的 `novideo.yuv`(编译时自动拷贝到可执行文件所在目录)。

  :::

### 72、`/index/api/stack/reset`

- 功能：修改已创建的多屏拼接的画面布局和各格子的流，输出流不会中断，可以实现切屏的效果。编译要求同 `stack/start`。请求方式为 POST，body 为 JSON（`Content-Type` 必须是 `application/json`）。

- 范例：`POST http://127.0.0.1/index/api/stack/reset?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc`

  ```json
  {
    "id": "stack_test",
    "width": 1920,
    "height": 1080,
    "row": 1,
    "col": 2,
    "url": [["rtsp://127.0.0.1/live/c1", "rtsp://127.0.0.1/live/c2"]]
  }
  ```

- 参数：同 `stack/start`，需要传完整的布局。输出画面尺寸沿用创建时的值，`width`、`height` 应与创建时一致。

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  `id` 不存在时返回 `code` 为 `-2`；参数错误时返回 `-1`。

### 73、`/index/api/stack/stop`

- 功能：关闭多屏拼接。编译要求同 `stack/start`。

- 范例：[http://127.0.0.1/index/api/stack/stop?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=stack_test](http://127.0.0.1/index/api/stack/stop?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=stack_test)

- 参数：

  |  参数  | 参数类型 | 是否必选 |            释意            |
  | :----: | :------: | :------: | :------------------------: |
  | secret | `string` |    Y     | api 操作密钥(配置文件配置) |
  |   id   | `string` |    Y     |          拼接 ID           |

- 响应：

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  `id` 不存在时返回 `code` 为 `-1`，`msg` 为 `failed`。

### 74、`/index/api/addProbe`

- 功能：对指定流做一次探测，收集一段时间内的音视频帧信息，用于检查流是否健康。探测结束后才会返回结果。

- 范例：[http://127.0.0.1/index/api/addProbe?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&probe_ms=2000](http://127.0.0.1/index/api/addProbe?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&probe_ms=2000)

- 参数：

  |   参数   | 参数类型 | 是否必选 |               释意               |
  | :------: | :------: | :------: | :------------------------------: |
  |  secret  | `string` |    Y     |    api 操作密钥(配置文件配置)    |
  |  vhost   | `string` |    Y     | 虚拟主机，例如`__defaultVhost__` |
  |   app    | `string` |    Y     |       应用名，例如 `live`        |
  |  stream  | `string` |    Y     |        流 id，例如 `test`        |
  | probe_ms |  `int`   |    Y     |        探测时长，单位毫秒        |

- 响应：

  ```json
  {
    "code": 0,
    "data": [
      {
        "codec": "H264", # 编码格式
        "track_type": "video", # video 或 audio
        "index": 0, # track 序号
        "dts": 5080, # 解码时间戳，单位毫秒
        "pts": 5080, # 显示时间戳，单位毫秒
        "recv_stamp": 420, # 收到该帧的时间，相对探测开始，单位毫秒
        "frame_size": 49, # 帧大小，单位字节
        "key_frame": false, # 是否关键帧
        "config_frame": false # 是否配置帧(sps/pps 等)
      }
    ]
  }
  ```

  流不存在时返回 `code` 为 `-500`。探测期间没有收到帧时响应中没有 `data` 字段。同一个流同时只能进行一个探测，并发调用会导致结果不完整。
