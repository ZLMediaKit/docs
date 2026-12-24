---
title: Web Hook 接口
sidebar:
  order: 4
---

## HOOK 预览

MediaServer 可以把内部的一些事件通过 http post 第三方 http 服务器的方式通知出去，以下是相关的配置项(配置文件默认 `enable=0`，所有 hook 地址为空)：

```ini
[hook]
enable=1
timeoutSec=10
retry=1
retry_delay=3.0
alive_interval=10.0
stream_changed_schemas=rtsp/rtmp/fmp4/ts/hls/hls.fmp4

on_flow_report=https://127.0.0.1/index/hook/on_flow_report
on_http_access=https://127.0.0.1/index/hook/on_http_access
on_play=https://127.0.0.1/index/hook/on_play
on_publish=https://127.0.0.1/index/hook/on_publish
on_record_mp4=https://127.0.0.1/index/hook/on_record_mp4
on_record_ts=https://127.0.0.1/index/hook/on_record_ts
on_rtsp_auth=https://127.0.0.1/index/hook/on_rtsp_auth
on_rtsp_realm=https://127.0.0.1/index/hook/on_rtsp_realm
on_shell_login=https://127.0.0.1/index/hook/on_shell_login
on_stream_changed=https://127.0.0.1/index/hook/on_stream_changed
on_stream_none_reader=https://127.0.0.1/index/hook/on_stream_none_reader
on_stream_not_found=https://127.0.0.1/index/hook/on_stream_not_found
on_server_started=https://127.0.0.1/index/hook/on_server_started
on_server_exited=https://127.0.0.1/index/hook/on_server_exited
on_server_keepalive=https://127.0.0.1/index/hook/on_server_keepalive
on_send_rtp_stopped=https://127.0.0.1/index/hook/on_send_rtp_stopped
on_rtp_server_timeout=https://127.0.0.1/index/hook/on_rtp_server_timeout
```

鉴权事件没有本机豁免：来自 `127.0.0.1` 的推流和播放同样会触发鉴权 hook，需要放行时请在 hook 服务器中判断。

大家也可以参考此[issue](https://github.com/zlmediakit/ZLMediaKit/issues/71)

## 通用规则

- 请求：`POST`，`Content-Type: application/json`。包体总是带有 `mediaServerId` 和 `hook_index`；包体含 `vhost` 时还会添加请求头 `X-VHOST`。
- `schema` 是流的协议：`rtsp`、`rtmp`、`ts`、`fmp4`、`hls`、`hls.fmp4` 等。`protocol` 是实际使用的传输协议，例如 `rtmp`、`rtmps`、`rtsp`、`rtsps`、`http`、`https`、`ws`、`wss`；没有单独记录时与 `schema` 相同(例如 `hls`)。
- 回复：必须是 HTTP 状态码 200 的 json，且包含整数字段 `code`。`code` 为 0 表示成功，非 0 表示拒绝，`msg` 为失败提示。通知类事件忽略回复内容，但回复不合格时同样会重试，所以也应回复 `{"code":0}`。
- 超时与重试：每次请求的超时时间为 `hook.timeoutSec` 秒(实际超时时刻可能有几秒误差)。网络错误(含超时、连接失败)、状态码不是 200、包体不是 json、`code` 缺失或不是整数时，等待 `hook.retry_delay` 秒后重试，最多重试 `hook.retry` 次；重试请求的 `hook_index` 是新值。`code` 为非 0 整数时不重试。按默认值，鉴权类事件在 hook 服务器无响应时，客户端约需等待 23 秒以上才得到结果。

不开启(`hook.enable=0` 或对应地址为空)与请求最终失败(重试后仍失败，或 `code` 非 0)时的处理：

|          事件           |                        未开启                        |          请求失败          |
| :---------------------: | :--------------------------------------------------: | :------------------------: |
| `on_publish`、`on_play` |                         允许                         |            拒绝            |
|     `on_rtsp_realm`     |         不做 rtsp 专有鉴权，继续走 `on_play`         | 要求 rtsp 鉴权，且一定失败 |
|     `on_rtsp_auth`      | 鉴权失败(仅在 `on_rtsp_realm` 返回了 realm 时会走到) |          鉴权失败          |
|    `on_shell_login`     |                任意用户名密码都可登录                |          拒绝登录          |
|    `on_http_access`     |           按 `http.allow_ip_range` 限制 ip           |  拒绝本次访问，结果不缓存  |
| `on_stream_none_reader` |                       不关闭流                       |          不关闭流          |
|  `on_stream_not_found`  |         播放器等待 `general.maxStreamWaitMS`         |            同左            |
|        其他事件         |                        不通知                        |            忽略            |

通过 [setServerConfig](/zh/guide/media_server/restful_api) 修改 hook 地址后立即生效；`on_server_started` 只在启动时触发。

## 详解

### 1、enable :

- 解释:

  是否开启 http hook，默认关闭。关闭时 ZLMediaKit 采取默认动作(见[通用规则](#通用规则))。

### 2、timeoutSec：

- 解释:

  事件触发 http post 超时时间，单位秒，默认 10。

### 3、admin_params：

- 解释:

  该配置项已不存在，写在配置文件中不起作用。需要给开发者调试开放免鉴权时，请在 hook 服务器中根据 `params` 或 `ip` 判断并回复 `code` 为 0。

### 4、on_flow_report：

- 解释:

  流量统计事件，播放器或推流器断开时并且耗用流量达到阈值时会触发此事件，阈值通过配置文件 `general.flowThreshold` 配置(单位 KB，默认 1024)；此事件对回复不敏感。hls 播放器在其会话超时后上报。

- 触发请求：

  ```http
  POST /index/hook/on_flow_report HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 27,
     "app" : "live",
     "duration" : 3,
     "params" : "",
     "player" : true,
     "protocol" : "http",
     "schema" : "ts",
     "stream" : "test",
     "totalBytes" : 93624,
     "vhost" : "__defaultVhost__",
     "ip" : "127.0.0.1",
     "port" : 49186,
     "id" : "8-26"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |           参数解释            |
  | :-------------: | :--------------: | :---------------------------: |
  |      `app`      |     `string`     |           流应用名            |
  |   `duration`    |     `uint64`     |     连接维持时间，单位秒      |
  |    `params`     |     `string`     |      推流或播放 url 参数      |
  |    `player`     |      `bool`      | true 为播放器，false 为推流器 |
  |   `protocol`    |     `string`     |      实际使用的传输协议       |
  |    `schema`     |     `string`     |      播放或推流的流协议       |
  |    `stream`     |     `string`     |             流 ID             |
  |  `totalBytes`   |     `uint64`     | 耗费上下行流量总和，单位字节  |
  |     `vhost`     |     `string`     |          流虚拟主机           |
  |      `ip`       |     `string`     |           客户端 ip           |
  |     `port`      | `unsigned short` |         客户端端口号          |
  |      `id`       |     `string`     |          连接唯一 ID          |
  | `mediaServerId` |     `string`     |  服务器 id，通过配置文件设置  |
  |  `hook_index`   |     `uint64`     | 本进程内 hook 请求的递增序号  |

- 默认回复：

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 5、on_http_access：

- 解释:

  访问 http 文件服务器上的文件或目录时触发；直播流和 hls 的 m3u8 不触发(它们走 `on_play`)。调用 [downloadFile](/zh/guide/media_server/restful_api) 接口但未提供正确的 secret 时也会触发。鉴权结果按 cookie 缓存。

- 触发请求：

  ```http
  POST /index/hook/on_http_access HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 246,
     "file_path" : "/path/to/ZLMediaKit/release/linux/Debug/www/a.txt",
     "header.Accept" : "*/*",
     "header.Host" : "127.0.0.1",
     "header.User-Agent" : "curl/7.68.0",
     "id" : "60-26",
     "ip" : "127.0.0.1",
     "is_dir" : false,
     "params" : "k=1",
     "path" : "/a.txt",
     "port" : 47426
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |           参数解释           |
  | :-------------: | :--------------: | :--------------------------: |
  |   `header.*`    |     `string`     | http 客户端请求的每个 header |
  |      `id`       |     `string`     |         连接唯一 ID          |
  |      `ip`       |     `string`     |        http 客户端 ip        |
  |    `is_dir`     |      `bool`      |      访问路径是否为目录      |
  |    `params`     |     `string`     |        http url 参数         |
  |     `path`      |     `string`     |     请求访问的文件或目录     |
  |   `file_path`   |     `string`     |   对应的本地文件或目录路径   |
  |     `port`      | `unsigned short` |      http 客户端端口号       |
  | `mediaServerId` |     `string`     | 服务器 id，通过配置文件设置  |
  |  `hook_index`   |     `uint64`     | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "err" : "",
     "path" : "",
     "second" : 600
  }
  ```

- 回复参数详解：

  |  参数名  | 参数类型 |                                 参数解释                                 |
  | :------: | :------: | :----------------------------------------------------------------------: |
  |  `code`  |  `int`   |                               请固定返回 0                               |
  |  `err`   | `string` | 不允许访问的错误提示(客户端收到 401，提示作为包体)；允许访问请置空或省略 |
  |  `path`  | `string` |               本次结果适用的顶端目录；空字符串表示当前目录               |
  | `second` |  `int`   |             本次授权结果的有效期，单位秒；0 或省略表示不缓存             |

  结果缓存期间，同一客户端再访问该目录不会触发本事件；被拒绝的客户端改变 url 参数后会重新鉴权。

### 6、on_play：

- 解释:

  播放器鉴权事件，rtsp/rtmp/http-flv/ws-flv/http-ts/http-fmp4/hls/WebRTC/SRT 的播放都将触发此鉴权事件；
  鉴权通过后才查找流，所以如果流不存在，先触发 `on_play` 事件然后触发 `on_stream_not_found` 事件。
  播放 rtsp 流时，如果该流启动了 rtsp 专属鉴权(`on_rtsp_realm`)那么将不再触发 `on_play` 事件。
  hls 播放的鉴权结果保存在 cookie 中(有效期 60 秒，播放期间续期)，不会每个切片都触发。

- 触发请求：

  ```http
  POST /index/hook/on_play HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 7,
     "app" : "live",
     "id" : "2-26",
     "ip" : "127.0.0.1",
     "params" : "token=p1",
     "port" : 37372,
     "protocol" : "rtmp",
     "schema" : "rtmp",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |                  参数解释                   |
  | :-------------: | :--------------: | :-----------------------------------------: |
  |      `app`      |     `string`     |                  流应用名                   |
  |      `id`       |     `string`     |                 连接唯一 ID                 |
  |      `ip`       |     `string`     |                  播放器 ip                  |
  |    `params`     |     `string`     |               播放器 url 参数               |
  |     `port`      | `unsigned short` |                播放器端口号                 |
  |   `protocol`    |     `string`     | 实际使用的传输协议，见[通用规则](#通用规则) |
  |    `schema`     |     `string`     |                   流协议                    |
  |    `stream`     |     `string`     |                    流 ID                    |
  |     `vhost`     |     `string`     |                 流虚拟主机                  |
  | `mediaServerId` |     `string`     |         服务器 id，通过配置文件设置         |
  |  `hook_index`   |     `uint64`     |        本进程内 hook 请求的递增序号         |

  http-flv 与 ws-flv 的 `schema` 为 `rtmp`。

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- 回复参数详解：

  | 参数名 | 参数类型 |         参数解释         |
  | :----: | :------: | :----------------------: |
  | `code` |  `int`   | 错误代码，0 代表允许播放 |
  | `msg`  | `string` |  不允许播放时的错误提示  |

  拒绝时：rtmp 播放器收到 `NetStream.Play.BadAuth`，rtsp 和 http 类播放器收到 401。

### 7、on_publish：

- 解释:

  推流鉴权事件，rtsp/rtmp/rtp/WebRTC/SRT 推流都会触发。回复中还可以指定本次推流的转协议参数。

- 触发请求：

  ```http
  POST /index/hook/on_publish HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 2,
     "app" : "live",
     "id" : "1-10",
     "ip" : "127.0.0.1",
     "originType" : 1,
     "originTypeStr" : "rtmp_push",
     "params" : "token=abc",
     "port" : 37362,
     "protocol" : "rtmp",
     "schema" : "rtmp",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |                                      参数解释                                      |
  | :-------------: | :--------------: | :--------------------------------------------------------------------------------: |
  |      `app`      |     `string`     |                                      流应用名                                      |
  |      `id`       |     `string`     |                                    连接唯一 ID                                     |
  |      `ip`       |     `string`     |                                     推流器 ip                                      |
  |    `params`     |     `string`     |                                  推流器 url 参数                                   |
  |     `port`      | `unsigned short` |                                    推流器端口号                                    |
  |   `protocol`    |     `string`     |                    实际使用的传输协议，见[通用规则](#通用规则)                     |
  |    `schema`     |     `string`     |                                       流协议                                       |
  |    `stream`     |     `string`     |                                       流 ID                                        |
  |     `vhost`     |     `string`     |                                     流虚拟主机                                     |
  |  `originType`   |      `int`       | 产生源类型：`rtmp_push`=1，`rtsp_push`=2，`rtp_push`=3，`rtc_push`=8，`srt_push`=9 |
  | `originTypeStr` |     `string`     |                                   产生源类型名称                                   |
  | `mediaServerId` |     `string`     |                            服务器 id，通过配置文件设置                             |
  |  `hook_index`   |     `uint64`     |                            本进程内 hook 请求的递增序号                            |

  rtp 推流时 `schema` 为 `rtp`，`id` 为流 ID。

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "add_mute_audio" : true,
     "continue_push_ms" : 10000,
     "enable_audio" : true,
     "enable_fmp4" : true,
     "enable_hls" : true,
     "enable_hls_fmp4" : false,
     "enable_mp4" : false,
     "enable_rtmp" : true,
     "enable_rtsp" : true,
     "enable_ts" : true,
     "hls_save_path" : "/hls_save_path/",
     "modify_stamp" : 2,
     "mp4_as_player" : false,
     "mp4_max_second" : 3600,
     "mp4_save_path" : "/mp4_save_path/",
     "auto_close" : false,
     "stream_replace" : ""
  }
  ```

- 回复参数详解：

  除 `code` 外都可省略，省略或为 `null` 时使用配置文件 `[protocol]` 段的值(下表为 `config.ini` 中的默认值)。布尔值可用 `true`/`false` 或 `1`/`0`。

  |       参数名       | 参数类型 |                               参数解释                               | 必须参数 |   默认值   |
  | :----------------: | :------: | :------------------------------------------------------------------: | :------: | :--------: |
  |       `code`       |  `int`   |                       错误代码，0 代表允许推流                       |    Y     |     -      |
  |       `msg`        | `string` |                        不允许推流时的错误提示                        |    N     |     -      |
  |    `enable_hls`    |  `bool`  |                      是否转换成 hls-mpegts 协议                      |    N     |     1      |
  | `enable_hls_fmp4`  |  `bool`  |                       是否转换成 hls-fmp4 协议                       |    N     |     0      |
  |    `enable_mp4`    |  `bool`  |                             是否录制 mp4                             |    N     |     0      |
  |   `enable_rtsp`    |  `bool`  |                       是否转 rtsp/webrtc 协议                        |    N     |     1      |
  |   `enable_rtmp`    |  `bool`  |                         是否转 rtmp/flv 协议                         |    N     |     1      |
  |    `enable_ts`     |  `bool`  |                      是否转 http-ts/ws-ts 协议                       |    N     |     1      |
  |   `enable_fmp4`    |  `bool`  |                    是否转 http-fmp4/ws-fmp4 协议                     |    N     |     1      |
  |    `hls_demand`    |  `bool`  |                        hls 是否有人观看才生成                        |    N     |     0      |
  |   `rtsp_demand`    |  `bool`  |                       rtsp 是否有人观看才生成                        |    N     |     0      |
  |   `rtmp_demand`    |  `bool`  |                       rtmp 是否有人观看才生成                        |    N     |     0      |
  |    `ts_demand`     |  `bool`  |                      http-ts 是否有人观看才生成                      |    N     |     0      |
  |   `fmp4_demand`    |  `bool`  |                     http-fmp4 是否有人观看才生成                     |    N     |     0      |
  |   `enable_audio`   |  `bool`  |                         转协议时是否开启音频                         |    N     |     1      |
  |  `add_mute_audio`  |  `bool`  |                    无音频时是否添加静音 aac 音频                     |    N     |     1      |
  |  `mp4_save_path`   | `string` |                        mp4 录制文件保存根目录                        |    N     | ./mp4_root |
  |  `mp4_max_second`  |  `int`   |                       mp4 录制切片大小，单位秒                       |    N     |    3600    |
  |  `mp4_as_player`   |  `bool`  |                MP4 录制是否当作观看者参与播放人数计数                |    N     |     0      |
  |  `hls_save_path`   | `string` |                          hls 文件保存根目录                          |    N     | ./hls_root |
  |   `modify_stamp`   |  `int`   |        时间戳覆盖方式(0:绝对时间戳/1:系统时间戳/2:相对时间戳)        |    N     |     2      |
  | `continue_push_ms` | `uint32` |                        断连续推延时，单位毫秒                        |    N     |   15000    |
  | `paced_sender_ms`  | `uint32` |                平滑发送定时器间隔，单位毫秒，0 为关闭                |    N     |     0      |
  |    `auto_close`    |  `bool`  | 无人观看时直接关闭流(仍会发送 `on_stream_none_reader`，但忽略其回复) |    N     |     0      |
  |  `stream_replace`  | `string` |                       替换流 id(譬如替换 ssrc)                       |    N     |     空     |
  |    `max_track`     |  `int`   |                            最大 track 数                             |    N     |     2      |

  rtsp/rtmp 推流在直接代理模式(`rtsp.directProxy`、`rtmp.directProxy`，默认开启)下，`stream_replace` 不改变与推流协议相同的那个源的流 id，只改变转协议生成的源。

  拒绝时：rtmp 推流器收到错误信息，rtsp 推流器收到 401。

### 8、on_record_mp4:

- 解释:

  录制 mp4 切片完成后通知事件；此事件对回复不敏感。需要开启 `ENABLE_MP4` 编译选项。录像默认保存在 `protocol.mp4_save_path`(`./mp4_root`)下。

- 触发请求：

  ```http
  POST /index/hook/on_record_mp4 HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 32,
     "app" : "live",
     "file_name" : "2026-12-24-10-35-01-0.mp4",
     "file_path" : "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/2026-12-24/2026-12-24-10-35-01-0.mp4",
     "file_size" : 27381,
     "folder" : "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/",
     "params" : "token=abc",
     "start_time" : 1798137301,
     "stream" : "test",
     "time_len" : 1.9739999771118164,
     "url" : "record/live/test/2026-12-24/2026-12-24-10-35-01-0.mp4",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |           参数解释           |
  | :-------------: | :------: | :--------------------------: |
  |      `app`      | `string` |        录制的流应用名        |
  |   `file_name`   | `string` |            文件名            |
  |   `file_path`   | `string` |         文件绝对路径         |
  |   `file_size`   | `uint64` |      文件大小，单位字节      |
  |    `folder`     | `string` |       文件所在目录路径       |
  |  `start_time`   | `uint64` |   开始录制时间戳(unix 秒)    |
  |    `stream`     | `string` |         录制的流 ID          |
  |   `time_len`    | `float`  |       录制时长，单位秒       |
  |      `url`      | `string` |        相对 url 路径         |
  |    `params`     | `string` |        推流 url 参数         |
  |     `vhost`     | `string` |          流虚拟主机          |
  | `mediaServerId` | `string` | 服务器 id，通过配置文件设置  |
  |  `hook_index`   | `uint64` | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 9、on_rtsp_realm：

- 解释:

  该 rtsp 流是否开启 rtsp 专用方式的鉴权事件，开启后才会触发 `on_rtsp_auth` 事件。

  rtsp 播放有两种鉴权方式，只会使用其中一种：回复的 `realm` 不为空时使用 rtsp 专用方式(用户名、密码)，触发 `on_rtsp_auth`，不再触发 `on_play`；`realm` 为空时使用 url 参数鉴权，触发 `on_play`。

- 触发请求：

  ```http
  POST /index/hook/on_rtsp_realm HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 11,
     "app" : "live",
     "id" : "3-27",
     "ip" : "127.0.0.1",
     "params" : "token=p2",
     "port" : 50024,
     "protocol" : "rtsp",
     "schema" : "rtsp",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |                  参数解释                   |
  | :-------------: | :--------------: | :-----------------------------------------: |
  |      `app`      |     `string`     |                  流应用名                   |
  |      `id`       |     `string`     |                 连接唯一 ID                 |
  |      `ip`       |     `string`     |               rtsp 播放器 ip                |
  |    `params`     |     `string`     |            rtsp 播放器 url 参数             |
  |     `port`      | `unsigned short` |              rtsp 播放器端口号              |
  |   `protocol`    |     `string`     | 实际使用的传输协议，见[通用规则](#通用规则) |
  |    `schema`     |     `string`     |                   流协议                    |
  |    `stream`     |     `string`     |                    流 ID                    |
  |     `vhost`     |     `string`     |                 流虚拟主机                  |
  | `mediaServerId` |     `string`     |         服务器 id，通过配置文件设置         |
  |  `hook_index`   |     `uint64`     |        本进程内 hook 请求的递增序号         |

  rtsps 播放时 `schema` 为 `rtsp`，`protocol` 为 `rtsps`。

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "realm" : "zlmediakit_realm"
  }
  ```

- 回复参数详解：

  | 参数名  | 参数类型 |                                   参数解释                                   |
  | :-----: | :------: | :--------------------------------------------------------------------------: |
  | `code`  |  `int`   |                                 请固定返回 0                                 |
  | `realm` | `string` | 该 rtsp 流是否需要 rtsp 专有鉴权，空字符串代表不需要鉴权(继续触发 `on_play`) |

### 10、on_rtsp_auth：

- 解释:

  rtsp 专用的鉴权事件，先触发 `on_rtsp_realm` 事件，客户端带上 `Authorization` 头后才会触发 `on_rtsp_auth` 事件。默认使用 Digest 鉴权，配置 `rtsp.authBasic=1` 时使用 Basic 鉴权。

- 触发请求：

  ```http
  POST /index/hook/on_rtsp_auth HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 67,
     "app" : "live",
     "id" : "15-26",
     "ip" : "127.0.0.1",
     "must_no_encrypt" : false,
     "params" : "",
     "port" : 42774,
     "protocol" : "rtsp",
     "realm" : "zlmediakit_realm",
     "schema" : "rtsp",
     "stream" : "test",
     "user_name" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |      参数名       |     参数类型     |                  参数解释                   |
  | :---------------: | :--------------: | :-----------------------------------------: |
  |       `app`       |     `string`     |                  流应用名                   |
  |       `id`        |     `string`     |                 连接唯一 ID                 |
  |       `ip`        |     `string`     |               rtsp 播放器 ip                |
  |     `params`      |     `string`     |            rtsp 播放器 url 参数             |
  |      `port`       | `unsigned short` |              rtsp 播放器端口号              |
  |    `protocol`     |     `string`     | 实际使用的传输协议，见[通用规则](#通用规则) |
  |     `schema`      |     `string`     |                   流协议                    |
  |     `stream`      |     `string`     |                    流 ID                    |
  |      `vhost`      |     `string`     |                 流虚拟主机                  |
  | `must_no_encrypt` |      `bool`      |  是否必须回复明文密码(Basic 鉴权时为 true)  |
  |      `realm`      |     `string`     |           rtsp 播放鉴权加密 realm           |
  |    `user_name`    |     `string`     |                 播放用户名                  |
  |  `mediaServerId`  |     `string`     |         服务器 id，通过配置文件设置         |
  |   `hook_index`    |     `uint64`     |        本进程内 hook 请求的递增序号         |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "encrypted" : false,
     "passwd" : "test"
  }
  ```

- 回复参数详解：

  |   参数名    | 参数类型 |                       参数解释                        |
  | :---------: | :------: | :---------------------------------------------------: |
  |   `code`    |  `int`   |             请固定返回 0；非 0 时鉴权失败             |
  |    `msg`    | `string` |             失败时的提示(仅记录在日志中)              |
  | `encrypted` |  `bool`  | `passwd` 是否为摘要；`must_no_encrypt` 为 true 时忽略 |
  |  `passwd`   | `string` |   用户密码明文或摘要(md5(username:realm:password))    |

  这里回复的是该用户的正确密码，由 ZLMediaKit 与客户端提交的内容比对。

### 11、on_shell_login：

- 解释:

  shell 登录鉴权，ZLMediaKit 提供简单的 telnet 调试方式。shell 端口由 `shell.port` 配置，`config.ini` 中默认为 0(不监听)。

  例如设置 `shell.port=9000` 后，使用 `telnet 127.0.0.1 9000` 能进入 MediaServer 进程的 shell 界面。

- 触发请求：

  ```http
  POST /index/hook/on_shell_login HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 58,
     "id" : "13-10",
     "ip" : "127.0.0.1",
     "passwd" : "111111",
     "port" : 44320,
     "user_name" : "alice"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |           参数解释           |
  | :-------------: | :--------------: | :--------------------------: |
  |      `id`       |     `string`     |         连接唯一 ID          |
  |      `ip`       |     `string`     |        telnet 终端 ip        |
  |    `passwd`     |     `string`     |   telnet 终端登录用户密码    |
  |     `port`      | `unsigned short` |      telnet 终端端口号       |
  |   `user_name`   |     `string`     |    telnet 终端登录用户名     |
  | `mediaServerId` |     `string`     | 服务器 id，通过配置文件设置  |
  |  `hook_index`   |     `uint64`     | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- 回复参数详解：

  | 参数名 | 参数类型 |            参数解释             |
  | :----: | :------: | :-----------------------------: |
  | `code` |  `int`   | 错误代码，0 代表允许登录 telnet |
  | `msg`  | `string` | 不允许登录 telnet 时的错误提示  |

### 12、on_stream_changed:

- 解释:

  流注册或注销时触发此事件；此事件对回复不敏感。每种协议的源各触发一次，可用 [`stream_changed_schemas`](#_21、stream-changed-schemas) 过滤。

- 触发请求：

  - 注销时:

  ```http
  POST /index/hook/on_stream_changed HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 50,
     "app" : "live",
     "params" : "token=abc",
     "regist" : false,
     "schema" : "rtsp",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

  - 注册时：

  ```http
  POST /index/hook/on_stream_changed HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 6,
     "regist" : true,
     "schema" : "ts", # 协议
     "vhost" : "__defaultVhost__",
     "app" : "live", # 应用名
     "stream" : "test", # 流id
     "params" : "token=abc", # 推流url参数
     "createStamp" : 1798137280, # unix 时间戳，单位秒
     "aliveSecond" : 0, # 存活时间，单位秒
     "bytesSpeed" : 0, # 数据产生速度，单位 byte/s
     "totalBytes" : 752, # 累计字节数
     "readerCount" : 0, # 本协议观看人数
     "totalReaderCount" : 0, # 观看总人数
     "originType" : 1, # 产生源类型
     "originTypeStr" : "rtmp_push",
     "originUrl" : "rtmp://__defaultVhost__/live/test?token=abc", # 产生源的url
     "isRecordingHLS" : true,
     "isRecordingMP4" : false,
     "originSock" : { # 没有对应连接时为 null
        "identifier" : "1-10",
        "local_ip" : "127.0.0.1", # 本机ip
        "local_port" : 1935, # 本机端口
        "peer_ip" : "127.0.0.1", # 对端ip
        "peer_port" : 37362 # 对端port
     },
     "tracks" : [
        {
           "codec_id" : 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4
           "codec_id_name" : "mpeg4-generic", # 编码类型名称
           "codec_type" : 1, # Video = 0, Audio = 1
           "ready" : true, # 轨道是否准备就绪
           "frames" : 2,
           "duration" : 0, # 单位毫秒
           "loss" : -1.0, # 丢包率，-1 表示无法获取
           "channels" : 1, # 音频通道数
           "sample_bit" : 16, # 音频采样位数
           "sample_rate" : 44100 # 音频采样率
        },
        {
           "codec_id" : 0,
           "codec_id_name" : "H264",
           "codec_type" : 0,
           "ready" : true,
           "frames" : 2,
           "duration" : 0,
           "loss" : -1.0,
           "width" : 320,
           "height" : 240,
           "fps" : 25.0,
           "key_frames" : 1,
           "gop_size" : 1,
           "gop_interval_ms" : 0
        }
     ]
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |           参数解释           |
  | :-------------: | :------: | :--------------------------: |
  |      `app`      | `string` |           流应用名           |
  |    `regist`     |  `bool`  |         流注册或注销         |
  |    `schema`     | `string` |            流协议            |
  |    `stream`     | `string` |            流 ID             |
  |     `vhost`     | `string` |          流虚拟主机          |
  |    `params`     | `string` |           url 参数           |
  | `mediaServerId` | `string` | 服务器 id，通过配置文件设置  |
  |  `hook_index`   | `uint64` | 本进程内 hook 请求的递增序号 |

  注册事件的其余字段见上方注释。`originType`：`unknown`=0，`rtmp_push`=1，`rtsp_push`=2，`rtp_push`=3，`pull`=4，`ffmpeg_pull`=5，`mp4_vod`=6，`device_chn`=7，`rtc_push`=8，`srt_push`=9。

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 13、on_stream_none_reader：

- 解释:

  流无人观看时事件，用户可以通过此事件选择是否关闭无人看的流。
  无人观看持续 `general.streamNoneReaderDelayMS`(默认 20000 毫秒)后触发。
  一个直播流注册上线了，如果一直没人观看也会触发一次无人观看事件。触发时的协议 `schema` 不固定，请不要依赖它。
  触发一次后，要等观看人数再次变化(例如又有人观看后离开)才会再次触发。
  hls 播放器离开后，要等其会话超时(约 60 秒)才不再计入观看人数。
  目前 mp4/hls 录制不当做观看人数(mp4 录制可以通过配置 `protocol.mp4_as_player` 控制)，但是 rtsp/rtmp/rtp 转推算观看人数。
  mp4 点播(app 为 `record.appName`)无人观看时直接关闭，不触发本事件。

- 触发请求：

  ```http
  POST /index/hook/on_stream_none_reader HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 20,
     "app" : "live",
     "params" : "token=abc",
     "schema" : "rtmp",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |           参数解释           |
  | :-------------: | :------: | :--------------------------: |
  |      `app`      | `string` |           流应用名           |
  |    `params`     | `string` |           url 参数           |
  |    `schema`     | `string` |            流协议            |
  |    `stream`     | `string` |            流 ID             |
  |     `vhost`     | `string` |          流虚拟主机          |
  | `mediaServerId` | `string` | 服务器 id，通过配置文件设置  |
  |  `hook_index`   | `uint64` | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "close" : true,
     "code" : 0
  }
  ```

- 回复参数详解：

  | 参数名  | 参数类型 |      参数解释      |
  | :-----: | :------: | :----------------: |
  | `code`  |  `int`   |    请固定返回 0    |
  | `close` |  `bool`  | 是否关闭推流或拉流 |

  收到 `close` 为 true 时如果又有人观看，则不会关闭。流的 `auto_close` 开启时，本事件照常发送，但流直接关闭，回复被忽略。
  设置了 `cluster.origin_url` 时，溯源拉取的流无人观看直接关闭，不触发本事件。

### 14、on_stream_not_found：

- 解释:

  流未找到事件，用户可以在此事件触发时，立即去拉流，这样可以实现按需拉流。

  播放器会等待最多 `general.maxStreamWaitMS`(默认 15000 毫秒)，期间同一协议、vhost、app、流 id 的流注册成功则直接开始播放，超时返回未找到。回复 `close` 为 true 可让播放器立即失败。
  设置了 `cluster.origin_url` 时改为向源站溯源，不触发本事件。

- 触发请求：

  ```http
  POST /index/hook/on_stream_not_found HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 136,
     "app" : "live",
     "id" : "29-26",
     "ip" : "127.0.0.1",
     "params" : "",
     "port" : 37856,
     "protocol" : "rtmp",
     "schema" : "rtmp",
     "stream" : "x",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      |     参数类型     |                  参数解释                   |
  | :-------------: | :--------------: | :-----------------------------------------: |
  |      `app`      |     `string`     |                  流应用名                   |
  |      `id`       |     `string`     |                 连接唯一 ID                 |
  |      `ip`       |     `string`     |                  播放器 ip                  |
  |    `params`     |     `string`     |               播放器 url 参数               |
  |     `port`      | `unsigned short` |                播放器端口号                 |
  |   `protocol`    |     `string`     | 实际使用的传输协议，见[通用规则](#通用规则) |
  |    `schema`     |     `string`     |                   流协议                    |
  |    `stream`     |     `string`     |                    流 ID                    |
  |     `vhost`     |     `string`     |                 流虚拟主机                  |
  | `mediaServerId` |     `string`     |         服务器 id，通过配置文件设置         |
  |  `hook_index`   |     `uint64`     |        本进程内 hook 请求的递增序号         |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- 回复参数详解：

  | 参数名  | 参数类型 |                参数解释                 |
  | :-----: | :------: | :-------------------------------------: |
  | `code`  |  `int`   |              请固定返回 0               |
  | `close` |  `bool`  | 可省略；true 表示立即告知播放器流不存在 |

  超时未找到时：rtmp 播放器收到 `NetStream.Play.StreamNotFound`，rtsp 和 http 类播放器收到 404。

### 15、on_server_started

- 解释:

  服务器启动事件，可以用于监听服务器崩溃重启；此事件对回复不敏感。

- 触发请求：

  ```http
  POST /index/hook/on_server_started HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 0,
     "api.apiDebug" : "1",
     "api.secret" : "035c73f7-bb6b-4889-a715-d9eb2d1925cc",
     "general.mediaServerId" : "your_server_id",
     "general.maxStreamWaitMS" : "15000",
     "general.streamNoneReaderDelayMS" : "20000",
     "hook.enable" : "1",
     "hook.on_server_started" : "https://127.0.0.1/index/hook/on_server_started",
     "hook.timeoutSec" : "10",
     "http.port" : "80",
     "http.rootPath" : "./www",
     "protocol.enable_hls" : "1",
     "rtmp.port" : "1935",
     "rtsp.port" : "554"
     # ... 其余全部配置项
  }
  ```

- 请求参数详解：
  全部配置项(键为 `段名.参数名`，值均为字符串)。其中包含 `api.secret`，请注意保护。

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 16、on_server_keepalive

- 解释:

  服务器定时上报时间，上报间隔由 `alive_interval` 配置，`config.ini` 中默认 10 秒。

- 触发请求

  ```http
  POST /index/hook/on_server_keepalive HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "data" : {
        "Buffer" : 272,
        "BufferLikeString" : 39,
        "BufferList" : 0,
        "BufferRaw" : 152,
        "Frame" : 36,
        "FrameImp" : 17,
        "MediaSource" : 7,
        "MultiMediaSourceMuxer" : 1,
        "RtmpPacket" : 20,
        "RtpPacket" : 16,
        "Socket" : 26,
        "TcpClient" : 0,
        "TcpServer" : 21,
        "TcpSession" : 2,
        "UdpServer" : 7,
        "UdpSession" : 0
     },
     "hook_index" : 16,
     "mediaServerId" : "your_server_id"
  }
  ```

  `data` 是对象计数统计。

### 17、on_rtp_server_timeout

- 解释:

  调用 openRtpServer 接口创建的 rtp server 超过 `rtp_proxy.timeoutSec`(默认 15 秒)未收到数据时执行此 web hook，对回复不敏感。

- 触发请求

  ```http
  POST /index/hook/on_rtp_server_timeout HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "app" : "rtp",
     "hook_index" : 271,
     "local_port" : 30000,
     "mediaServerId" : "your_server_id",
     "re_use_port" : false,
     "ssrc" : 1234,
     "stream_id" : "cam1",
     "tcp_mode" : 0,
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |             参数解释             |
  | :-------------: | :------: | :------------------------------: |
  |     `vhost`     | `string` |            流虚拟主机            |
  |      `app`      | `string` |             流应用名             |
  |   `stream_id`   | `string` |    openRtpServer 输入的流 ID     |
  |  `local_port`   |  `int`   |       rtp server 监听端口        |
  |  `re_use_port`  |  `bool`  |     openRtpServer 输入的参数     |
  |     `ssrc`      | `uint32` |     openRtpServer 输入的参数     |
  |   `tcp_mode`    |  `int`   | 0：udp；1：tcp 被动；2：tcp 主动 |
  | `mediaServerId` | `string` |   服务器 id，通过配置文件设置    |
  |  `hook_index`   | `uint64` |   本进程内 hook 请求的递增序号   |

### 18、on_record_ts

- 解释:

  hls 切片(ts 或 fmp4)写完后的通知事件，此事件对回复不敏感。需要同时设置 `hls.broadcastRecordTs=1`(默认 0)。

- 触发请求

  ```http
  POST /index/hook/on_record_ts HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 9,
     "app" : "live",
     "file_name" : "2026-12-24/10/34-40_0.ts",
     "file_path" : "/path/to/ZLMediaKit/release/linux/Debug/hls_root/live/test/2026-12-24/10/34-40_0.ts",
     "file_size" : 77832,
     "folder" : "/path/to/ZLMediaKit/release/linux/Debug/hls_root/live/test",
     "params" : "token=abc",
     "start_time" : 1798137280,
     "stream" : "test",
     "time_len" : 3.9200000762939453,
     "url" : "live/test/2026-12-24/10/34-40_0.ts",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |           参数解释           |
  | :-------------: | :------: | :--------------------------: |
  |      `app`      | `string` |        录制的流应用名        |
  |   `file_name`   | `string` |            文件名            |
  |   `file_path`   | `string` |         文件绝对路径         |
  |   `file_size`   | `uint64` |      文件大小，单位字节      |
  |    `folder`     | `string` |       文件所在目录路径       |
  |  `start_time`   | `uint64` |   开始录制时间戳(unix 秒)    |
  |    `stream`     | `string` |         录制的流 ID          |
  |   `time_len`    | `float`  |       录制时长，单位秒       |
  |      `url`      | `string` |        相对 url 路径         |
  |    `params`     | `string` |        推流 url 参数         |
  |     `vhost`     | `string` |          流虚拟主机          |
  | `mediaServerId` | `string` | 服务器 id，通过配置文件设置  |
  |  `hook_index`   | `uint64` | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 19、on_server_exited

- 解释:

  服务器正常退出(收到 `SIGINT`、`SIGTERM`)时触发；进程崩溃或被强制杀死时不会触发。此事件对回复不敏感。

- 触发请求

  ```http
  POST /index/hook/on_server_exited HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "hook_index" : 274,
     "mediaServerId" : "your_server_id"
  }
  ```

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 20、on_send_rtp_stopped

- 解释:

  rtp 发送(`startSendRtp` 等接口)被动停止时触发，例如对端断开连接、等待连接超时、长时间收不到 rtcp。调用 `stopSendRtp` 主动停止不触发。此事件对回复不敏感。

- 触发请求

  ```http
  POST /index/hook/on_send_rtp_stopped HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 258,
     "app" : "live",
     "err" : 4,
     "msg" : "connection reset by peer",
     "originType" : 1,
     "originTypeStr" : "rtmp_push",
     "originUrl" : "rtmp://__defaultVhost__/live/test",
     "params" : "",
     "ssrc" : "1",
     "stream" : "test",
     "vhost" : "__defaultVhost__"
  }
  ```

- 请求参数详解：

  |     参数名      | 参数类型 |           参数解释           |
  | :-------------: | :------: | :--------------------------: |
  |     `vhost`     | `string` |          流虚拟主机          |
  |      `app`      | `string` |           流应用名           |
  |    `stream`     | `string` |            流 ID             |
  |    `params`     | `string` |           url 参数           |
  |     `ssrc`      | `string` |     停止发送的 rtp ssrc      |
  |  `originType`   |  `int`   |       该流的产生源类型       |
  | `originTypeStr` | `string` |        产生源类型名称        |
  |   `originUrl`   | `string` |         产生源的 url         |
  |      `err`      |  `int`   |            错误码            |
  |      `msg`      | `string` |           停止原因           |
  | `mediaServerId` | `string` | 服务器 id，通过配置文件设置  |
  |  `hook_index`   | `uint64` | 本进程内 hook 请求的递增序号 |

- 默认回复:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 21、stream_changed_schemas

- 解释:

  只对列出的协议发送 `on_stream_changed`，用 `/` 分隔，默认 `rtsp/rtmp/fmp4/ts/hls/hls.fmp4`；置空则不过滤。

### 22、alive_interval

- 解释:

  `on_server_keepalive` 的上报间隔，单位秒，float 类型。`config.ini` 中为 10.0，配置文件未写该项时为 30。定时器在启动时创建：启动时 hook 未开启或 `on_server_keepalive` 为空则不会上报，修改间隔需重启。

### 23、retry

- 解释:

  hook 请求失败后的重试次数，默认 1，0 为不重试。哪些失败会重试见[通用规则](#通用规则)。

### 24、retry_delay

- 解释:

  两次重试之间的延时，单位秒，float 类型，默认 3.0。
