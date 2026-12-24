---
title: C API 概览
---

ZLMediaKit 在 `api` 目录提供 C 接口的 SDK，库名为 `mk_api`。C/C++ 以及其他支持调用 C 函数的语言，都可以用它把流媒体服务器、推流器、拉流器嵌入到自己的程序中。

创建直播流的完整例子见 [怎样创建直播流](/zh/guide/sdk/how_to_create_a_live_steam)。

## 头文件

头文件位于 `api/include`，包含 `mk_mediakit.h` 即包含了全部接口。

| 头文件                | 内容                                                                  | 主要函数                                                                                                                                                                                                        |
| :-------------------- | :-------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mk_common.h`         | 环境初始化、日志、配置项、启动服务器                                  | `mk_env_init`、`mk_set_log`、`mk_set_option`、`mk_http_server_start`、`mk_rtsp_server_start`、`mk_rtmp_server_start`、`mk_rtp_server_start`、`mk_rtc_server_start`、`mk_srt_server_start`、`mk_stop_all_server` |
| `mk_media.h`          | 自定义媒体源：输入音视频帧，生成直播流或点播流                        | `mk_media_create`、`mk_media_init_track`、`mk_media_init_complete`、`mk_media_input_frame`、`mk_media_start_send_rtp`、`mk_media_release`                                                                       |
| `mk_frame.h`          | 音视频帧对象、帧合并、TS/PS 复用与 PS 解复用                          | `mk_frame_create`、`mk_frame_unref`、`mk_frame_merger_create`、`mk_mpeg_muxer_create`、`mk_ps_decoder_create`                                                                                                   |
| `mk_track.h`          | 音视频轨道对象                                                        | `mk_track_create`、`mk_track_unref`、`mk_track_add_delegate`、`mk_track_codec_id`                                                                                                                               |
| `mk_h264_splitter.h`  | 把 H264/H265 裸流按帧切分                                             | `mk_h264_splitter_create`、`mk_h264_splitter_input_data`                                                                                                                                                        |
| `mk_events.h`         | 全局事件回调                                                          | `mk_events_listen`                                                                                                                                                                                              |
| `mk_events_objects.h` | 事件回调中用到的对象：媒体源、HTTP 请求与回复、鉴权 invoker、录像信息 | `mk_media_source_find2`、`mk_media_source_for_each`、`mk_media_source_close`、`mk_media_source_start_send_rtp`、`mk_publish_auth_invoker_do`、`mk_http_response_invoker_do_string`                              |
| `mk_player.h`         | 拉流播放器                                                            | `mk_player_create`、`mk_player_play`、`mk_player_set_on_result`、`mk_player_release`                                                                                                                            |
| `mk_proxyplayer.h`    | 拉流代理：拉流并转为本机的直播流                                      | `mk_proxy_player_create`、`mk_proxy_player_play`、`mk_proxy_player_release`                                                                                                                                     |
| `mk_pusher.h`         | 把本机的直播流推送到其他服务器                                        | `mk_pusher_create`、`mk_pusher_publish`、`mk_pusher_release`                                                                                                                                                    |
| `mk_recorder.h`       | 录制与 MP4 点播                                                       | `mk_recorder_start`、`mk_recorder_stop`、`mk_recorder_start_task`、`mk_flv_recorder_start`、`mk_load_mp4_file`                                                                                                  |
| `mk_rtp_server.h`     | GB28181 RTP 服务器(需 `ENABLE_RTPPROXY`，默认开启)                    | `mk_rtp_server_create`、`mk_rtp_server_connect`、`mk_rtp_server_set_on_detach`、`mk_rtp_server_release`                                                                                                         |
| `mk_tcp.h`            | 自定义 TCP/WebSocket 服务器与客户端                                   | `mk_tcp_server_start`、`mk_tcp_server_events_listen`、`mk_tcp_client_create`、`mk_tcp_client_connect`                                                                                                           |
| `mk_httpclient.h`     | HTTP 请求与文件下载                                                   | `mk_http_requester_create`、`mk_http_requester_start`、`mk_http_downloader_start`                                                                                                                               |
| `mk_thread.h`         | 线程切换、定时器、线程池、信号量                                      | `mk_thread_from_pool`、`mk_async_do`、`mk_sync_do`、`mk_timer_create`、`mk_thread_pool_create`                                                                                                                  |
| `mk_util.h`           | 工具函数、独立的 ini 配置对象、日志打印、统计信息                     | `mk_util_get_exe_dir`、`mk_free`、`mk_ini_create`、`mk_ini_set_option`、`mk_log_printf`、`mk_get_statistic`                                                                                                     |
| `mk_transcode.h`      | 解码与像素格式转换，需要 `ENABLE_FFMPEG=ON`(默认关闭)                 | `mk_decoder_create`、`mk_decoder_decode`、`mk_decoder_set_cb`、`mk_swscale_create`                                                                                                                              |
| `mk_webrtc.h`         | WebRTC SDP 交换与信令房间(需 `ENABLE_WEBRTC`)                         | `mk_webrtc_get_answer_sdp`、`mk_webrtc_add_room_keeper`、`mk_webrtc_list_rooms`                                                                                                                                 |

## 编译与链接

相关的 cmake 选项：

| 选项                    | 默认值 | 说明                                         |
| :---------------------- | :----: | :------------------------------------------- |
| `ENABLE_API`            |  `ON`  | 编译 C SDK(`mk_api`)                         |
| `ENABLE_API_STATIC_LIB` | `OFF`  | 把 `mk_api` 编译为静态库；iOS 下固定为静态库 |
| `ENABLE_TESTS`          |  `ON`  | 同时编译 `api/tests` 中的例子                |

```bash
cd ZLMediaKit
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_API=ON
cmake --build . --target mk_api -j
```

生成的库在 `release/<系统>/<编译类型>/` 下，Linux 上为 `release/linux/Release/libmk_api.so`。不指定 `CMAKE_BUILD_TYPE` 时编译类型为 `Debug`。

安装头文件和库(`install` 目标会安装全部编译产物，需要先完整编译)：

```bash
cmake .. -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/path/to/sdk
cmake --build . -j
cmake --build . --target install
```

头文件安装到 `<前缀>/include`，库安装到 `<前缀>/lib`。链接动态库：

```bash
gcc main.c -o demo -I/path/to/sdk/include -L/path/to/sdk/lib -lmk_api
LD_LIBRARY_PATH=/path/to/sdk/lib ./demo
```

链接静态库时，`mk_api` 依赖的 ZLMediaKit 静态库、第三方系统库和 C++ 运行库需要自行链接。

## 线程与对象释放

### 线程

- `mk_env_init` 只有第一次调用生效，`thread_num` 为事件线程数，传 0 时按 CPU 核数。使用其他接口前要先调用它。
- 回调函数在 ZLMediaKit 的内部线程中执行，不是调用注册函数的线程；访问自己的共享数据要加锁。不要在回调中做长时间阻塞的操作。
- `mk_media_input_*` 系列函数会复制数据并切换到媒体源的归属线程处理，可以在自己的线程中调用。
- `mk_media_start_send_rtp`、`mk_media_stop_send_rtp` 是线程安全的。归属线程可通过 `mk_media_get_owner_thread` 获取。
- 在其他线程操作 ZLMediaKit 对象时，可以用 `mk_async_do`、`mk_sync_do` 切换到它所在的线程。
- TCP 会话和客户端的 `send` 函数不是线程安全的，跨线程发送请使用带 `_safe` 后缀的版本。
- `mk_recorder_start_task2` 的回调在流的归属线程执行，其 `user_data_free` 可能在调用线程或归属线程执行。

### 释放

自己创建或引用的对象需要自己释放：

| 获得方式                                                       | 释放方式                                                  |
| :------------------------------------------------------------- | :-------------------------------------------------------- |
| `mk_media_create`                                              | `mk_media_release`                                        |
| `mk_player_create`                                             | `mk_player_release`                                       |
| `mk_proxy_player_create`                                       | `mk_proxy_player_release`                                 |
| `mk_pusher_create`                                             | `mk_pusher_release`                                       |
| `mk_frame_create`、`mk_frame_ref`                              | `mk_frame_unref`                                          |
| `mk_track_create`、`mk_track_ref`、`mk_media_source_get_track` | `mk_track_unref`                                          |
| `mk_rtp_server_create`                                         | `mk_rtp_server_release`                                   |
| `mk_tcp_client_create`                                         | `mk_tcp_client_release`                                   |
| `mk_http_requester_create`、`mk_http_downloader_create`        | `mk_http_requester_release`、`mk_http_downloader_release` |
| `mk_h264_splitter_create`                                      | `mk_h264_splitter_release`                                |
| `mk_timer_create`                                              | `mk_timer_release`                                        |
| `mk_ini_create`                                                | `mk_ini_release`(`mk_ini_default` 返回的全局配置不要释放) |
| `mk_*_invoker_clone`                                           | `mk_*_invoker_clone_release`                              |
| `mk_util_get_exe_dir`、`mk_ini_dump_string` 等返回的 `char *`  | `mk_free`                                                 |

事件回调参数中传入的对象(`mk_media_source`、`mk_parser`、`mk_media_info`、`mk_sock_info`、invoker 等)只在回调期间有效。invoker 需要在回调返回后再使用时，先调用对应的 `clone` 函数。

媒体源和拉流代理应该设置关闭回调(`mk_media_set_on_close`、`mk_proxy_player_set_on_close`)，在流被关闭时释放对象。

带 `2` 后缀的设置函数(如 `mk_media_set_on_close2`)多一个 `user_data_free` 参数，用于在不再需要时释放 `user_data`。

## 事件回调

填写 `mk_events` 结构体后调用 `mk_events_listen` 注册全局事件，不需要的成员置为 `NULL`。C SDK 中没有 [Web Hook](/zh/guide/media_server/web_hook_api)，对应的业务逻辑写在这些回调里。

| `mk_events` 成员            | 对应的 web hook         | 说明                                                             |
| :-------------------------- | :---------------------- | :--------------------------------------------------------------- |
| `on_mk_media_changed`       | `on_stream_changed`     | 流注册与注销                                                     |
| `on_mk_media_publish`       | `on_publish`            | 推流鉴权，用 `mk_publish_auth_invoker_do` 回复；未设置时允许推流 |
| `on_mk_media_play`          | `on_play`               | 播放鉴权，用 `mk_auth_invoker_do` 回复；未设置时允许播放         |
| `on_mk_media_not_found`     | `on_stream_not_found`   | 播放的流不存在；返回 1 立即关闭播放器，返回 0 等待流注册         |
| `on_mk_media_no_reader`     | `on_stream_none_reader` | 流无人观看                                                       |
| `on_mk_rtsp_get_realm`      | `on_rtsp_realm`         | RTSP 是否需要专属鉴权                                            |
| `on_mk_rtsp_auth`           | `on_rtsp_auth`          | RTSP 专属鉴权                                                    |
| `on_mk_record_mp4`          | `on_record_mp4`         | 生成了一个 MP4 录像文件                                          |
| `on_mk_record_ts`           | `on_record_ts`          | 生成了一个 TS 切片                                               |
| `on_mk_shell_login`         | `on_shell_login`        | shell 登录鉴权                                                   |
| `on_mk_flow_report`         | `on_flow_report`        | 会话结束时的流量统计                                             |
| `on_mk_http_access`         | `on_http_access`        | HTTP 文件访问鉴权；未设置时允许访问                              |
| `on_mk_http_before_access`  | 无                      | 修改 HTTP url 到文件路径的映射                                   |
| `on_mk_http_request`        | 无                      | 自定义 HTTP 接口。SDK 不包含 MediaServer 的 `/index/api/*` 接口  |
| `on_mk_media_send_rtp_stop` | `on_send_rtp_stopped`   | 发送 RTP 中止                                                    |
| `on_mk_log`                 | 无                      | 日志输出(`log_mask` 需包含 `LOG_CALLBACK`)                       |
| `on_mk_rtc_sctp_*`          | 无                      | WebRTC 数据通道事件                                              |

设置了鉴权类回调后，必须调用对应的 invoker 给出结果。

web hook 中的 `on_server_started`、`on_server_keepalive`、`on_server_exited` 在 SDK 中没有对应回调；`on_rtp_server_timeout` 对应的是 `mk_rtp_server_set_on_detach`。

## 例子

例子位于 `api/tests`，开启 `ENABLE_TESTS` 时生成的可执行文件名为 `api_tester_<文件名>`：

| 文件                  | 内容                                                     |
| :-------------------- | :------------------------------------------------------- |
| `server.c`            | 启动各服务器并监听事件                                   |
| `h264_media_server.c` | 读取 H264 文件生成直播流                                 |
| `pusher.c`            | 拉流后再推流                                             |
| `h264_pusher.c`       | 读取 H264 文件并推流                                     |
| `httpclient.c`        | HTTP 客户端与下载                                        |
| `websocket.c`         | WebSocket 服务器与客户端                                 |
| `player_opencv.c`     | 拉流解码并用 OpenCV 显示(需要 `ENABLE_FFMPEG` 和 OpenCV) |
