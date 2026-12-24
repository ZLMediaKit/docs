---
title: Web Hook
sidebar:
  order: 4
---

## Web Hook Preview

MediaServer can report some internal events to a third-party HTTP server with HTTP POST. These are the related settings (by default the configuration file has `enable=0` and all hook URLs are empty):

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

Authentication events have no exemption for the local host: pushes and playback from `127.0.0.1` also trigger the authentication hooks. If you want to allow them, decide that in your hook server.

You can also refer to this [issue](https://github.com/zlmediakit/ZLMediaKit/issues/71).

## General Rules

- Request: `POST`, `Content-Type: application/json`. The body always contains `mediaServerId` and `hook_index`. When the body contains `vhost`, the request header `X-VHOST` is added too.
- `schema` is the protocol of the stream: `rtsp`, `rtmp`, `ts`, `fmp4`, `hls`, `hls.fmp4` and so on. `protocol` is the transport protocol actually used, for example `rtmp`, `rtmps`, `rtsp`, `rtsps`, `http`, `https`, `ws`, `wss`. When it is not recorded separately, it is the same as `schema` (for example `hls`).
- Reply: it must be JSON with HTTP status code 200 and must contain the integer field `code`. A `code` of 0 means success, any other value means rejection, and `msg` is the failure message. Notification events ignore the content of the reply, but an invalid reply is also retried, so you should reply `{"code":0}` to them too.
- Timeout and retry: each request times out after `hook.timeoutSec` seconds (the actual moment can be off by a few seconds). On a network error (including a timeout or a failed connection), a status code other than 200, a body that is not JSON, or a `code` that is missing or not an integer, the server waits `hook.retry_delay` seconds and retries, at most `hook.retry` times. The retry request has a new `hook_index`. There is no retry when `code` is a non-zero integer. With the default values, when the hook server does not respond to an authentication event, the client waits about 23 s or more for the result.

What happens when a hook is not enabled (`hook.enable=0` or its URL is empty), and when the request finally fails (it still fails after the retries, or `code` is not 0):

|          Event          |                                Not enabled                                |                  Request fails                   |
| :---------------------: | :-----------------------------------------------------------------------: | :----------------------------------------------: |
| `on_publish`, `on_play` |                                  Allowed                                  |                     Rejected                     |
|     `on_rtsp_realm`     |            No RTSP-specific authentication, `on_play` is used             | RTSP authentication is required and always fails |
|     `on_rtsp_auth`      | Authentication fails (only reached when `on_rtsp_realm` returned a realm) |               Authentication fails               |
|    `on_shell_login`     |                   Any user name and password can log in                   |                Login is rejected                 |
|    `on_http_access`     |                IPs are restricted by `http.allow_ip_range`                |  This access is rejected, result is not cached   |
| `on_stream_none_reader` |                         The stream is not closed                          |             The stream is not closed             |
|  `on_stream_not_found`  |              The player waits for `general.maxStreamWaitMS`               |                 Same as the left                 |
|      Other events       |                              No notification                              |                     Ignored                      |

A hook URL changed with [setServerConfig](/guide/media_server/restful_api) takes effect immediately. `on_server_started` is only triggered at startup.

## Explanation

### 1. enable:

- Explanation:

  Whether to enable HTTP hooks. Disabled by default. When disabled, ZLMediaKit takes the default actions (see [General Rules](#general-rules)).

### 2. timeoutSec:

- Explanation:

  Timeout of the HTTP POST sent for an event, in seconds. Default 10.

### 3. admin_params:

- Explanation:

  This setting no longer exists. It has no effect if you write it in the configuration file. If you want to let developers debug without authentication, check `params` or `ip` in your hook server and reply with `code` 0.

### 4. on_flow_report:

- Explanation:

  Traffic statistics event. It is triggered when a player or publisher disconnects and the traffic it used reaches the threshold. Set the threshold with `general.flowThreshold` in the configuration file (in KB, default 1024). This event does not depend on the reply. An HLS player is reported after its session times out.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                      Description                      |
  | :-------------: | :--------------: | :---------------------------------------------------: |
  |      `app`      |     `string`     |                App name of the stream                 |
  |   `duration`    |     `uint64`     |         How long the connection lasted, in s          |
  |    `params`     |     `string`     |          URL parameters of the push or play           |
  |    `player`     |      `bool`      |       true for a player, false for a publisher        |
  |   `protocol`    |     `string`     |           Transport protocol actually used            |
  |    `schema`     |     `string`     |          Stream protocol of the play or push          |
  |    `stream`     |     `string`     |                       Stream ID                       |
  |  `totalBytes`   |     `uint64`     | Total upstream and downstream traffic used, in bytes  |
  |     `vhost`     |     `string`     |              Virtual host of the stream               |
  |      `ip`       |     `string`     |                       Client IP                       |
  |     `port`      | `unsigned short` |                  Client port number                   |
  |      `id`       |     `string`     |                 Unique connection ID                  |
  | `mediaServerId` |     `string`     |       Server ID, set in the configuration file        |
  |  `hook_index`   |     `uint64`     | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 5. on_http_access：

- Explanation:

  Triggered when a file or directory on the HTTP file server is accessed. Live streams and HLS m3u8 files do not trigger it (they use `on_play`). It is also triggered when the [downloadFile](/guide/media_server/restful_api) API is called without the correct secret. The authentication result is cached per cookie.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                      Description                      |
  | :-------------: | :--------------: | :---------------------------------------------------: |
  |   `header.*`    |     `string`     |        Every header of the HTTP client request        |
  |      `id`       |     `string`     |                 Unique connection ID                  |
  |      `ip`       |     `string`     |                    HTTP client IP                     |
  |    `is_dir`     |      `bool`      |       Whether the accessed path is a directory        |
  |    `params`     |     `string`     |                  HTTP URL parameters                  |
  |     `path`      |     `string`     |              Requested file or directory              |
  |   `file_path`   |     `string`     |         Matching local file or directory path         |
  |     `port`      | `unsigned short` |                HTTP client port number                |
  | `mediaServerId` |     `string`     |       Server ID, set in the configuration file        |
  |  `hook_index`   |     `uint64`     | Increasing number of hook requests within the process |

- Default reply:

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

- Reply parameters:

  | Parameter |   Type   |                                                           Description                                                           |
  | :-------: | :------: | :-----------------------------------------------------------------------------------------------------------------------------: |
  |  `code`   |  `int`   |                                                         Always return 0                                                         |
  |   `err`   | `string` | Error message when access is denied (the client gets 401 with this message as the body). Leave empty or omit it to allow access |
  |  `path`   | `string` |                     Top directory that this result applies to. An empty string means the current directory                      |
  | `second`  |  `int`   |                         How long this authorization result is valid, in s. 0 or omitted means no cache                          |

  While the result is cached, this event is not triggered when the same client accesses the directory again. A rejected client is authenticated again after it changes the URL parameters.

### 6. on_play：

- Explanation:

  Player authentication event. RTSP, RTMP, HTTP-FLV, WS-FLV, HTTP-TS, HTTP-fMP4, HLS, WebRTC and SRT playback all trigger it.
  The server looks for the stream only after authentication passes. So if the stream does not exist, `on_play` is triggered first and then `on_stream_not_found`.
  When you play an RTSP stream that has RTSP-specific authentication enabled (`on_rtsp_realm`), `on_play` is not triggered.
  The authentication result of HLS playback is stored in a cookie (valid for 60 s, renewed during playback), so the event is not triggered for every segment.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                              Description                              |
  | :-------------: | :--------------: | :-------------------------------------------------------------------: |
  |      `app`      |     `string`     |                        App name of the stream                         |
  |      `id`       |     `string`     |                         Unique connection ID                          |
  |      `ip`       |     `string`     |                               Player IP                               |
  |    `params`     |     `string`     |                     URL parameters of the player                      |
  |     `port`      | `unsigned short` |                          Player port number                           |
  |   `protocol`    |     `string`     | Transport protocol actually used, see [General Rules](#general-rules) |
  |    `schema`     |     `string`     |                            Stream protocol                            |
  |    `stream`     |     `string`     |                               Stream ID                               |
  |     `vhost`     |     `string`     |                      Virtual host of the stream                       |
  | `mediaServerId` |     `string`     |               Server ID, set in the configuration file                |
  |  `hook_index`   |     `uint64`     |         Increasing number of hook requests within the process         |

  For HTTP-FLV and WS-FLV, `schema` is `rtmp`.

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- Reply parameters:

  | Parameter |   Type   |              Description              |
  | :-------: | :------: | :-----------------------------------: |
  |  `code`   |  `int`   |  Error code, 0 means allow playback   |
  |   `msg`   | `string` | Error message when playback is denied |

  On rejection: an RTMP player receives `NetStream.Play.BadAuth`, RTSP and HTTP-based players receive 401.

### 7. on_publish：

- Explanation:

  Push authentication event. RTSP, RTMP, RTP, WebRTC and SRT pushes all trigger it. The reply can also set the protocol conversion parameters of this push.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                                     Description                                     |
  | :-------------: | :--------------: | :---------------------------------------------------------------------------------: |
  |      `app`      |     `string`     |                               App name of the stream                                |
  |      `id`       |     `string`     |                                Unique connection ID                                 |
  |      `ip`       |     `string`     |                                    Publisher IP                                     |
  |    `params`     |     `string`     |                           URL parameters of the publisher                           |
  |     `port`      | `unsigned short` |                                Publisher port number                                |
  |   `protocol`    |     `string`     |        Transport protocol actually used, see [General Rules](#general-rules)        |
  |    `schema`     |     `string`     |                                   Stream protocol                                   |
  |    `stream`     |     `string`     |                                      Stream ID                                      |
  |     `vhost`     |     `string`     |                             Virtual host of the stream                              |
  |  `originType`   |      `int`       | Origin type: `rtmp_push`=1, `rtsp_push`=2, `rtp_push`=3, `rtc_push`=8, `srt_push`=9 |
  | `originTypeStr` |     `string`     |                                  Origin type name                                   |
  | `mediaServerId` |     `string`     |                      Server ID, set in the configuration file                       |
  |  `hook_index`   |     `uint64`     |                Increasing number of hook requests within the process                |

  For an RTP push, `schema` is `rtp` and `id` is the stream ID.

- Default reply:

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

- Reply parameters:

  All parameters except `code` are optional. When a parameter is omitted or `null`, the value from the `[protocol]` section of the configuration file is used (the table below shows the defaults in `config.ini`). Boolean values can be `true`/`false` or `1`/`0`.

  |     Parameter      |   Type   |                                                     Description                                                     | Required |  Default   |
  | :----------------: | :------: | :-----------------------------------------------------------------------------------------------------------------: | :------: | :--------: |
  |       `code`       |  `int`   |                                           Error code, 0 means allow push                                            |    Y     |     -      |
  |       `msg`        | `string` |                                          Error message when push is denied                                          |    N     |     -      |
  |    `enable_hls`    |  `bool`  |                                      Whether to convert to hls-mpegts protocol                                      |    N     |     1      |
  | `enable_hls_fmp4`  |  `bool`  |                                       Whether to convert to hls-fmp4 protocol                                       |    N     |     0      |
  |    `enable_mp4`    |  `bool`  |                                                Whether to record mp4                                                |    N     |     0      |
  |   `enable_rtsp`    |  `bool`  |                                     Whether to convert to rtsp/webrtc protocol                                      |    N     |     1      |
  |   `enable_rtmp`    |  `bool`  |                                       Whether to convert to rtmp/flv protocol                                       |    N     |     1      |
  |    `enable_ts`     |  `bool`  |                                    Whether to convert to http-ts/ws-ts protocol                                     |    N     |     1      |
  |   `enable_fmp4`    |  `bool`  |                                  Whether to convert to http-fmp4/ws-fmp4 protocol                                   |    N     |     1      |
  |    `hls_demand`    |  `bool`  |                                  Whether to generate hls only when someone watches                                  |    N     |     0      |
  |   `rtsp_demand`    |  `bool`  |                                 Whether to generate rtsp only when someone watches                                  |    N     |     0      |
  |   `rtmp_demand`    |  `bool`  |                                 Whether to generate rtmp only when someone watches                                  |    N     |     0      |
  |    `ts_demand`     |  `bool`  |                                Whether to generate http-ts only when someone watches                                |    N     |     0      |
  |   `fmp4_demand`    |  `bool`  |                               Whether to generate http-fmp4 only when someone watches                               |    N     |     0      |
  |   `enable_audio`   |  `bool`  |                                   Whether to enable audio in protocol conversion                                    |    N     |     1      |
  |  `add_mute_audio`  |  `bool`  |                               Whether to add silent aac audio when there is no audio                                |    N     |     1      |
  |  `mp4_save_path`   | `string` |                                       Root directory for mp4 recording files                                        |    N     | ./mp4_root |
  |  `mp4_max_second`  |  `int`   |                                        Length of an mp4 recording file, in s                                        |    N     |    3600    |
  |  `mp4_as_player`   |  `bool`  |                            Whether MP4 recording counts as a viewer in the viewer count                             |    N     |     0      |
  |  `hls_save_path`   | `string` |                                            Root directory for hls files                                             |    N     | ./hls_root |
  |   `modify_stamp`   |  `int`   |             Timestamp overwrite mode (0: absolute timestamp/1: system timestamp/2: relative timestamp)              |    N     |     2      |
  | `continue_push_ms` | `uint32` |                               Delay for continuing to push after a disconnect, in ms                                |    N     |   15000    |
  | `paced_sender_ms`  | `uint32` |                               Timer interval of paced sending, in ms. 0 turns it off                                |    N     |     0      |
  |    `auto_close`    |  `bool`  | Close the stream directly when nobody is watching (`on_stream_none_reader` is still sent, but its reply is ignored) |    N     |     0      |
  |  `stream_replace`  | `string` |                                Replace the stream ID (for example, replace the ssrc)                                |    N     |   empty    |
  |    `max_track`     |  `int`   |                                              Maximum number of tracks                                               |    N     |     2      |

  For RTSP/RTMP pushes in direct proxy mode (`rtsp.directProxy`, `rtmp.directProxy`, enabled by default), `stream_replace` does not change the stream ID of the source that uses the same protocol as the push. It only changes the sources generated by protocol conversion.

  On rejection: an RTMP publisher receives an error message, an RTSP publisher receives 401.

### 8、on_record_mp4:

- Explanation:

  Notification sent when an mp4 recording file is complete. This event does not depend on the reply. It needs the `ENABLE_MP4` build option. Recordings are saved under `protocol.mp4_save_path` (`./mp4_root`) by default.

- Request:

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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |      `app`      | `string` |            App name of the recorded stream            |
  |   `file_name`   | `string` |                       File name                       |
  |   `file_path`   | `string` |               Absolute path of the file               |
  |   `file_size`   | `uint64` |                  File size, in bytes                  |
  |    `folder`     | `string` |           Path of the directory of the file           |
  |  `start_time`   | `uint64` |       Recording start timestamp (unix seconds)        |
  |    `stream`     | `string` |           Stream ID of the recorded stream            |
  |   `time_len`    | `float`  |               Recording duration, in s                |
  |      `url`      | `string` |                   Relative URL path                   |
  |    `params`     | `string` |              URL parameters of the push               |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 9、on_rtsp_realm：

- Explanation:

  This event asks whether an RTSP stream uses RTSP-specific authentication. Only when it does is the `on_rtsp_auth` event triggered.

  RTSP playback has two ways of authentication, and only one of them is used. If the `realm` in the reply is not empty, the RTSP-specific way (user name and password) is used: `on_rtsp_auth` is triggered and `on_play` is not. If `realm` is empty, the URL parameters are used: `on_play` is triggered.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                              Description                              |
  | :-------------: | :--------------: | :-------------------------------------------------------------------: |
  |      `app`      |     `string`     |                        App name of the stream                         |
  |      `id`       |     `string`     |                         Unique connection ID                          |
  |      `ip`       |     `string`     |                            RTSP player IP                             |
  |    `params`     |     `string`     |                   URL parameters of the RTSP player                   |
  |     `port`      | `unsigned short` |                        RTSP player port number                        |
  |   `protocol`    |     `string`     | Transport protocol actually used, see [General Rules](#general-rules) |
  |    `schema`     |     `string`     |                            Stream protocol                            |
  |    `stream`     |     `string`     |                               Stream ID                               |
  |     `vhost`     |     `string`     |                      Virtual host of the stream                       |
  | `mediaServerId` |     `string`     |               Server ID, set in the configuration file                |
  |  `hook_index`   |     `uint64`     |         Increasing number of hook requests within the process         |

  For RTSPS playback, `schema` is `rtsp` and `protocol` is `rtsps`.

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "realm" : "zlmediakit_realm"
  }
  ```

- Reply parameters:

  | Parameter |   Type   |                                                                 Description                                                                  |
  | :-------: | :------: | :------------------------------------------------------------------------------------------------------------------------------------------: |
  |  `code`   |  `int`   |                                                               Always return 0                                                                |
  |  `realm`  | `string` | Whether this RTSP stream needs RTSP-specific authentication. An empty string means no authentication is needed (`on_play` is then triggered) |

### 10、on_rtsp_auth：

- Explanation:

  Authentication event specific to RTSP. The `on_rtsp_realm` event is triggered first. `on_rtsp_auth` is triggered only after the client sends the `Authorization` header. Digest authentication is used by default. Basic authentication is used when `rtsp.authBasic=1` is set.

- Request:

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

- Request parameters:

  |     Parameter     |       Type       |                                Description                                |
  | :---------------: | :--------------: | :-----------------------------------------------------------------------: |
  |       `app`       |     `string`     |                          App name of the stream                           |
  |       `id`        |     `string`     |                           Unique connection ID                            |
  |       `ip`        |     `string`     |                              RTSP player IP                               |
  |     `params`      |     `string`     |                     URL parameters of the RTSP player                     |
  |      `port`       | `unsigned short` |                          RTSP player port number                          |
  |    `protocol`     |     `string`     |   Transport protocol actually used, see [General Rules](#general-rules)   |
  |     `schema`      |     `string`     |                              Stream protocol                              |
  |     `stream`      |     `string`     |                                 Stream ID                                 |
  |      `vhost`      |     `string`     |                        Virtual host of the stream                         |
  | `must_no_encrypt` |      `bool`      | Whether you must reply with the plain text password (true for Basic auth) |
  |      `realm`      |     `string`     |             Encryption realm of RTSP playback authentication              |
  |    `user_name`    |     `string`     |                            Playback user name                             |
  |  `mediaServerId`  |     `string`     |                 Server ID, set in the configuration file                  |
  |   `hook_index`    |     `uint64`     |           Increasing number of hook requests within the process           |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "encrypted" : false,
     "passwd" : "test"
  }
  ```

- Reply parameters:

  |  Parameter  |   Type   |                                Description                                |
  | :---------: | :------: | :-----------------------------------------------------------------------: |
  |   `code`    |  `int`   |              Always return 0. Authentication fails if not 0               |
  |    `msg`    | `string` |               Message on failure (only written to the log)                |
  | `encrypted` |  `bool`  |   Whether `passwd` is a digest. Ignored when `must_no_encrypt` is true    |
  |  `passwd`   | `string` | User password in plain text or as a digest (md5(username:realm:password)) |

  You reply with the correct password of this user here. ZLMediaKit compares it with what the client sent.

### 11、on_shell_login：

- Explanation:

  Authentication of shell login. ZLMediaKit provides a simple telnet debugging interface. The shell port is set by `shell.port`, which is 0 (not listening) by default in `config.ini`.

  For example, after you set `shell.port=9000`, use `telnet 127.0.0.1 9000` to enter the shell of the MediaServer process.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                      Description                      |
  | :-------------: | :--------------: | :---------------------------------------------------: |
  |      `id`       |     `string`     |                 Unique connection ID                  |
  |      `ip`       |     `string`     |                  telnet terminal IP                   |
  |    `passwd`     |     `string`     |      Login password of the telnet terminal user       |
  |     `port`      | `unsigned short` |              telnet terminal port number              |
  |   `user_name`   |     `string`     |        Login user name of the telnet terminal         |
  | `mediaServerId` |     `string`     |       Server ID, set in the configuration file        |
  |  `hook_index`   |     `uint64`     | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- Reply parameters:

  | Parameter |   Type   |                Description                |
  | :-------: | :------: | :---------------------------------------: |
  |  `code`   |  `int`   |  Error code, 0 means allow telnet login   |
  |   `msg`   | `string` | Error message when telnet login is denied |

### 12、on_stream_changed:

- Explanation:

  Triggered when a stream is registered or unregistered. This event does not depend on the reply. The source of each protocol triggers it once. You can filter with [`stream_changed_schemas`](#_21-stream-changed-schemas).

- Request:

  - On unregistration:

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

  - On registration:

  ```http
  POST /index/hook/on_stream_changed HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1
  X-VHOST: __defaultVhost__

  {
     "mediaServerId" : "your_server_id",
     "hook_index" : 6,
     "regist" : true,
     "schema" : "ts", # protocol
     "vhost" : "__defaultVhost__",
     "app" : "live", # app name
     "stream" : "test", # stream ID
     "params" : "token=abc", # URL parameters of the push
     "createStamp" : 1798137280, # unix timestamp, in seconds
     "aliveSecond" : 0, # time alive, in seconds
     "bytesSpeed" : 0, # data rate, in byte/s
     "totalBytes" : 752, # total number of bytes
     "readerCount" : 0, # viewer count of this protocol
     "totalReaderCount" : 0, # total viewer count
     "originType" : 1, # origin type
     "originTypeStr" : "rtmp_push",
     "originUrl" : "rtmp://__defaultVhost__/live/test?token=abc", # URL of the origin
     "isRecordingHLS" : true,
     "isRecordingMP4" : false,
     "originSock" : { # null when there is no matching connection
        "identifier" : "1-10",
        "local_ip" : "127.0.0.1", # local IP
        "local_port" : 1935, # local port
        "peer_ip" : "127.0.0.1", # peer IP
        "peer_port" : 37362 # peer port
     },
     "tracks" : [
        {
           "codec_id" : 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4
           "codec_id_name" : "mpeg4-generic", # codec name
           "codec_type" : 1, # Video = 0, Audio = 1
           "ready" : true, # whether the track is ready
           "frames" : 2,
           "duration" : 0, # in milliseconds
           "loss" : -1.0, # packet loss rate, -1 means not available
           "channels" : 1, # number of audio channels
           "sample_bit" : 16, # audio sample bits
           "sample_rate" : 44100 # audio sample rate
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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |      `app`      | `string` |                App name of the stream                 |
  |    `regist`     |  `bool`  |           Stream registered or unregistered           |
  |    `schema`     | `string` |                    Stream protocol                    |
  |    `stream`     | `string` |                       Stream ID                       |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  |    `params`     | `string` |                    URL parameters                     |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

  See the comments above for the other fields of the registration event. `originType`: `unknown`=0, `rtmp_push`=1, `rtsp_push`=2, `rtp_push`=3, `pull`=4, `ffmpeg_pull`=5, `mp4_vod`=6, `device_chn`=7, `rtc_push`=8, `srt_push`=9.

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 13、on_stream_none_reader：

- Explanation:

  Event for a stream that nobody is watching. Use it to decide whether to close such a stream.
  It is triggered after the stream has had no viewers for `general.streamNoneReaderDelayMS` (default 20000 ms).
  A live stream that is registered and never watched also triggers this event once. The protocol `schema` at the time of the trigger is not fixed, so do not depend on it.
  After it is triggered once, it is triggered again only after the viewer count changes again (for example, someone watches and then leaves).
  An HLS player that leaves stays in the viewer count until its session times out (about 60 s).
  Currently mp4/hls recording does not count as a viewer (for mp4 recording you can control this with `protocol.mp4_as_player`), but rtsp/rtmp/rtp relay push does count.
  An mp4 VOD stream (the app is `record.appName`) is closed directly when nobody is watching. It does not trigger this event.

- Request:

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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |      `app`      | `string` |                App name of the stream                 |
  |    `params`     | `string` |                    URL parameters                     |
  |    `schema`     | `string` |                    Stream protocol                    |
  |    `stream`     | `string` |                       Stream ID                       |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "close" : true,
     "code" : 0
  }
  ```

- Reply parameters:

  | Parameter |  Type  |            Description            |
  | :-------: | :----: | :-------------------------------: |
  |  `code`   | `int`  |          Always return 0          |
  |  `close`  | `bool` | Whether to close the push or pull |

  If someone is watching again when `close` set to true is received, the stream is not closed. When `auto_close` is enabled for the stream, this event is still sent, but the stream is closed directly and the reply is ignored.
  When `cluster.origin_url` is set, a stream pulled by origin pull is closed directly when nobody is watching. It does not trigger this event.

### 14、on_stream_not_found：

- Explanation:

  Event for a stream that is not found. You can pull the stream as soon as this event is triggered. This gives you on-demand pulling.

  The player waits for at most `general.maxStreamWaitMS` (default 15000 ms). If a stream with the same protocol, vhost, app and stream ID is registered in that time, playback starts directly. On timeout the player gets "not found". Reply with `close` set to true to make the player fail immediately.
  When `cluster.origin_url` is set, the server does an origin pull from the origin server instead and does not trigger this event.

- Request:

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

- Request parameters:

  |    Parameter    |       Type       |                              Description                              |
  | :-------------: | :--------------: | :-------------------------------------------------------------------: |
  |      `app`      |     `string`     |                        App name of the stream                         |
  |      `id`       |     `string`     |                         Unique connection ID                          |
  |      `ip`       |     `string`     |                               Player IP                               |
  |    `params`     |     `string`     |                     URL parameters of the player                      |
  |     `port`      | `unsigned short` |                          Player port number                           |
  |   `protocol`    |     `string`     | Transport protocol actually used, see [General Rules](#general-rules) |
  |    `schema`     |     `string`     |                            Stream protocol                            |
  |    `stream`     |     `string`     |                               Stream ID                               |
  |     `vhost`     |     `string`     |                      Virtual host of the stream                       |
  | `mediaServerId` |     `string`     |               Server ID, set in the configuration file                |
  |  `hook_index`   |     `uint64`     |         Increasing number of hook requests within the process         |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

- Reply parameters:

  | Parameter |  Type  |                           Description                           |
  | :-------: | :----: | :-------------------------------------------------------------: |
  |  `code`   | `int`  |                         Always return 0                         |
  |  `close`  | `bool` | Optional. true tells the player at once that there is no stream |

  When the stream is not found before the timeout: an RTMP player receives `NetStream.Play.StreamNotFound`, RTSP and HTTP-based players receive 404.

### 15、on_server_started

- Explanation:

  Server start event. You can use it to detect that the server crashed and restarted. This event does not depend on the reply.

- Request:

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
     # ... all the other settings
  }
  ```

- Request parameters:
  All settings (the key is `section.parameter`, all values are strings). They include `api.secret`, so protect this data.

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 16、on_server_keepalive

- Explanation:

  The server reports periodically. The interval is set by `alive_interval`, 10 s by default in `config.ini`.

- Request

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

  `data` contains object count statistics.

### 17、on_rtp_server_timeout

- Explanation:

  This web hook runs when an RTP server created with the openRtpServer API receives no data for more than `rtp_proxy.timeoutSec` (default 15 s). It does not depend on the reply.

- Request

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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  |      `app`      | `string` |                App name of the stream                 |
  |   `stream_id`   | `string` |           Stream ID given to openRtpServer            |
  |  `local_port`   |  `int`   |           Listening port of the RTP server            |
  |  `re_use_port`  |  `bool`  |           Parameter given to openRtpServer            |
  |     `ssrc`      | `uint32` |           Parameter given to openRtpServer            |
  |   `tcp_mode`    |  `int`   |         0: udp; 1: tcp passive; 2: tcp active         |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

### 18. on_record_ts

- Explanation:

  Notification sent after an HLS segment (ts or fmp4) has been written. This event does not depend on the reply. You also need to set `hls.broadcastRecordTs=1` (default 0).

- Request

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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |      `app`      | `string` |            App name of the recorded stream            |
  |   `file_name`   | `string` |                       File name                       |
  |   `file_path`   | `string` |               Absolute path of the file               |
  |   `file_size`   | `uint64` |                  File size, in bytes                  |
  |    `folder`     | `string` |           Path of the directory of the file           |
  |  `start_time`   | `uint64` |       Recording start timestamp (unix seconds)        |
  |    `stream`     | `string` |           Stream ID of the recorded stream            |
  |   `time_len`    | `float`  |               Recording duration, in s                |
  |      `url`      | `string` |                   Relative URL path                   |
  |    `params`     | `string` |              URL parameters of the push               |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 19. on_server_exited

- Explanation:

  Triggered when the server exits normally (it received `SIGINT` or `SIGTERM`). It is not triggered when the process crashes or is force killed. This event does not depend on the reply.

- Request

  ```http
  POST /index/hook/on_server_exited HTTP/1.1
  Content-Type: application/json
  Host: 127.0.0.1

  {
     "hook_index" : 274,
     "mediaServerId" : "your_server_id"
  }
  ```

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 20. on_send_rtp_stopped

- Explanation:

  Triggered when RTP sending (`startSendRtp` and similar APIs) is stopped passively, for example when the peer disconnects, waiting for a connection times out, or no rtcp is received for a long time. Stopping it yourself with `stopSendRtp` does not trigger it. This event does not depend on the reply.

- Request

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

- Request parameters:

  |    Parameter    |   Type   |                      Description                      |
  | :-------------: | :------: | :---------------------------------------------------: |
  |     `vhost`     | `string` |              Virtual host of the stream               |
  |      `app`      | `string` |                App name of the stream                 |
  |    `stream`     | `string` |                       Stream ID                       |
  |    `params`     | `string` |                    URL parameters                     |
  |     `ssrc`      | `string` |            RTP ssrc whose sending stopped             |
  |  `originType`   |  `int`   |               Origin type of the stream               |
  | `originTypeStr` | `string` |                   Origin type name                    |
  |   `originUrl`   | `string` |                   URL of the origin                   |
  |      `err`      |  `int`   |                      Error code                       |
  |      `msg`      | `string` |                  Reason for stopping                  |
  | `mediaServerId` | `string` |       Server ID, set in the configuration file        |
  |  `hook_index`   | `uint64` | Increasing number of hook requests within the process |

- Default reply:

  ```http
  HTTP/1.1 200 OK
  Content-Type: application/json

  {
     "code" : 0,
     "msg" : "success"
  }
  ```

### 21. stream_changed_schemas

- Explanation:

  `on_stream_changed` is only sent for the listed protocols, separated by `/`. The default is `rtsp/rtmp/fmp4/ts/hls/hls.fmp4`. Leave it empty to disable filtering.

### 22. alive_interval

- Explanation:

  Report interval of `on_server_keepalive`, in seconds, float type. It is 10.0 in `config.ini`, and 30 when the configuration file does not contain this setting. The timer is created at startup: if hooks are not enabled or `on_server_keepalive` is empty at startup, nothing is reported. You must restart to change the interval.

### 23. retry

- Explanation:

  Number of retries after a hook request fails. Default 1, 0 means no retry. See [General Rules](#general-rules) for which failures are retried.

### 24. retry_delay

- Explanation:

  Delay between two retries, in seconds, float type. Default 3.0.
