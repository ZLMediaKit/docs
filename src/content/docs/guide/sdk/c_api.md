---
title: C API overview
---

ZLMediaKit provides an SDK with a C interface in the `api` directory. The library name is `mk_api`. With it, C/C++ and other languages that can call C functions can embed the streaming media server, publishers and players in their own programs.

For a complete example of creating a live stream, see [How to create a live stream](/guide/sdk/how_to_create_a_live_steam).

## Header files

The header files are in `api/include`. Including `mk_mediakit.h` gives you the whole API.

| Header file           | Content                                                                                                    | Main functions                                                                                                                                                                                                  |
| :-------------------- | :--------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mk_common.h`         | Environment initialization, logging, settings, starting servers                                            | `mk_env_init`, `mk_set_log`, `mk_set_option`, `mk_http_server_start`, `mk_rtsp_server_start`, `mk_rtmp_server_start`, `mk_rtp_server_start`, `mk_rtc_server_start`, `mk_srt_server_start`, `mk_stop_all_server` |
| `mk_media.h`          | Custom media sources: input audio and video frames to create live or VOD streams                           | `mk_media_create`, `mk_media_init_track`, `mk_media_init_complete`, `mk_media_input_frame`, `mk_media_start_send_rtp`, `mk_media_release`                                                                       |
| `mk_frame.h`          | Audio and video frame objects, frame merging, TS/PS muxing and PS demuxing                                 | `mk_frame_create`, `mk_frame_unref`, `mk_frame_merger_create`, `mk_mpeg_muxer_create`, `mk_ps_decoder_create`                                                                                                   |
| `mk_track.h`          | Audio and video track objects                                                                              | `mk_track_create`, `mk_track_unref`, `mk_track_add_delegate`, `mk_track_codec_id`                                                                                                                               |
| `mk_h264_splitter.h`  | Split raw H264/H265 streams into frames                                                                    | `mk_h264_splitter_create`, `mk_h264_splitter_input_data`                                                                                                                                                        |
| `mk_events.h`         | Global event callbacks                                                                                     | `mk_events_listen`                                                                                                                                                                                              |
| `mk_events_objects.h` | Objects used in event callbacks: media source, HTTP request and reply, authentication invoker, record info | `mk_media_source_find2`, `mk_media_source_for_each`, `mk_media_source_close`, `mk_media_source_start_send_rtp`, `mk_publish_auth_invoker_do`, `mk_http_response_invoker_do_string`                              |
| `mk_player.h`         | Player that pulls streams                                                                                  | `mk_player_create`, `mk_player_play`, `mk_player_set_on_result`, `mk_player_release`                                                                                                                            |
| `mk_proxyplayer.h`    | Pull proxy: pull a stream and turn it into a live stream on this server                                    | `mk_proxy_player_create`, `mk_proxy_player_play`, `mk_proxy_player_release`                                                                                                                                     |
| `mk_pusher.h`         | Push a live stream of this server to another server                                                        | `mk_pusher_create`, `mk_pusher_publish`, `mk_pusher_release`                                                                                                                                                    |
| `mk_recorder.h`       | Recording and MP4 VOD playback                                                                             | `mk_recorder_start`, `mk_recorder_stop`, `mk_recorder_start_task`, `mk_flv_recorder_start`, `mk_load_mp4_file`                                                                                                  |
| `mk_rtp_server.h`     | GB28181 RTP server (requires `ENABLE_RTPPROXY`, enabled by default)                                        | `mk_rtp_server_create`, `mk_rtp_server_connect`, `mk_rtp_server_set_on_detach`, `mk_rtp_server_release`                                                                                                         |
| `mk_tcp.h`            | Custom TCP/WebSocket servers and clients                                                                   | `mk_tcp_server_start`, `mk_tcp_server_events_listen`, `mk_tcp_client_create`, `mk_tcp_client_connect`                                                                                                           |
| `mk_httpclient.h`     | HTTP requests and file download                                                                            | `mk_http_requester_create`, `mk_http_requester_start`, `mk_http_downloader_start`                                                                                                                               |
| `mk_thread.h`         | Thread switching, timers, thread pools, semaphores                                                         | `mk_thread_from_pool`, `mk_async_do`, `mk_sync_do`, `mk_timer_create`, `mk_thread_pool_create`                                                                                                                  |
| `mk_util.h`           | Utility functions, standalone ini configuration objects, log printing, statistics                          | `mk_util_get_exe_dir`, `mk_free`, `mk_ini_create`, `mk_ini_set_option`, `mk_log_printf`, `mk_get_statistic`                                                                                                     |
| `mk_transcode.h`      | Decoding and pixel format conversion, requires `ENABLE_FFMPEG=ON` (disabled by default)                    | `mk_decoder_create`, `mk_decoder_decode`, `mk_decoder_set_cb`, `mk_swscale_create`                                                                                                                              |
| `mk_webrtc.h`         | WebRTC SDP exchange and signaling rooms (requires `ENABLE_WEBRTC`)                                         | `mk_webrtc_get_answer_sdp`, `mk_webrtc_add_room_keeper`, `mk_webrtc_list_rooms`                                                                                                                                 |

## Build and link

The related cmake options:

| Option                  | Default | Description                                              |
| :---------------------- | :-----: | :------------------------------------------------------- |
| `ENABLE_API`            |  `ON`   | Build the C SDK (`mk_api`)                               |
| `ENABLE_API_STATIC_LIB` |  `OFF`  | Build `mk_api` as a static library; always static on iOS |
| `ENABLE_TESTS`          |  `ON`   | Also build the examples in `api/tests`                   |

```bash
cd ZLMediaKit
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_API=ON
cmake --build . --target mk_api -j
```

The library is generated in `release/<system>/<build type>/`. On Linux it is `release/linux/Release/libmk_api.so`. If you do not specify `CMAKE_BUILD_TYPE`, the build type is `Debug`.

Install the header files and libraries (the `install` target installs all build outputs, so you need a full build first):

```bash
cmake .. -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/path/to/sdk
cmake --build . -j
cmake --build . --target install
```

The header files are installed to `<prefix>/include` and the libraries to `<prefix>/lib`. Link the shared library:

```bash
gcc main.c -o demo -I/path/to/sdk/include -L/path/to/sdk/lib -lmk_api
LD_LIBRARY_PATH=/path/to/sdk/lib ./demo
```

When you link the static library, you have to link the ZLMediaKit static libraries, third-party system libraries and the C++ runtime library that `mk_api` depends on yourself.

## Threads and releasing objects

### Threads

- Only the first call of `mk_env_init` takes effect. `thread_num` is the number of event threads, 0 means the number of CPU cores. Call it before you use any other function.
- Callbacks run in internal ZLMediaKit threads, not in the thread that registered them. Lock your own shared data when you access it. Do not block for a long time in a callback.
- The `mk_media_input_*` functions copy the data and switch to the owner thread of the media source to process it. You can call them from your own threads.
- `mk_media_start_send_rtp` and `mk_media_stop_send_rtp` are thread safe. You can get the owner thread with `mk_media_get_owner_thread`.
- When you operate on ZLMediaKit objects from another thread, you can switch to the thread of the object with `mk_async_do` or `mk_sync_do`.
- The `send` functions of TCP sessions and clients are not thread safe. To send from another thread, use the versions with the `_safe` suffix.
- The callback of `mk_recorder_start_task2` runs in the owner thread of the stream. Its `user_data_free` may run in the calling thread or in the owner thread.

### Release

You have to release the objects that you create or reference:

| How you get it                                                             | How you release it                                                                      |
| :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `mk_media_create`                                                          | `mk_media_release`                                                                      |
| `mk_player_create`                                                         | `mk_player_release`                                                                     |
| `mk_proxy_player_create`                                                   | `mk_proxy_player_release`                                                               |
| `mk_pusher_create`                                                         | `mk_pusher_release`                                                                     |
| `mk_frame_create`, `mk_frame_ref`                                          | `mk_frame_unref`                                                                        |
| `mk_track_create`, `mk_track_ref`, `mk_media_source_get_track`             | `mk_track_unref`                                                                        |
| `mk_rtp_server_create`                                                     | `mk_rtp_server_release`                                                                 |
| `mk_tcp_client_create`                                                     | `mk_tcp_client_release`                                                                 |
| `mk_http_requester_create`, `mk_http_downloader_create`                    | `mk_http_requester_release`, `mk_http_downloader_release`                               |
| `mk_h264_splitter_create`                                                  | `mk_h264_splitter_release`                                                              |
| `mk_timer_create`                                                          | `mk_timer_release`                                                                      |
| `mk_ini_create`                                                            | `mk_ini_release` (do not release the global configuration returned by `mk_ini_default`) |
| `mk_*_invoker_clone`                                                       | `mk_*_invoker_clone_release`                                                            |
| `char *` returned by `mk_util_get_exe_dir`, `mk_ini_dump_string` and so on | `mk_free`                                                                               |

Objects passed as parameters of event callbacks (`mk_media_source`, `mk_parser`, `mk_media_info`, `mk_sock_info`, invokers and so on) are valid only during the callback. If you need an invoker after the callback returns, call the matching `clone` function first.

Set a close callback on media sources and pull proxies (`mk_media_set_on_close`, `mk_proxy_player_set_on_close`), and release the object when the stream is closed.

The setter functions with the `2` suffix (such as `mk_media_set_on_close2`) take an extra `user_data_free` parameter, which releases `user_data` when it is no longer needed.

## Event callbacks

Fill in the `mk_events` structure and call `mk_events_listen` to register the global events. Set the members you do not need to `NULL`. The C SDK has no [Web Hook](/guide/media_server/web_hook_api). Write the corresponding business logic in these callbacks.

| `mk_events` member          | Corresponding web hook  | Description                                                                                         |
| :-------------------------- | :---------------------- | :-------------------------------------------------------------------------------------------------- |
| `on_mk_media_changed`       | `on_stream_changed`     | Stream registration and unregistration                                                              |
| `on_mk_media_publish`       | `on_publish`            | Push authentication, reply with `mk_publish_auth_invoker_do`; if not set, pushing is allowed        |
| `on_mk_media_play`          | `on_play`               | Play authentication, reply with `mk_auth_invoker_do`; if not set, playback is allowed               |
| `on_mk_media_not_found`     | `on_stream_not_found`   | The requested stream does not exist; return 1 to close the player at once, 0 to wait for the stream |
| `on_mk_media_no_reader`     | `on_stream_none_reader` | Nobody is watching the stream                                                                       |
| `on_mk_rtsp_get_realm`      | `on_rtsp_realm`         | Whether RTSP needs its own authentication                                                           |
| `on_mk_rtsp_auth`           | `on_rtsp_auth`          | RTSP authentication                                                                                 |
| `on_mk_record_mp4`          | `on_record_mp4`         | An MP4 recording file was generated                                                                 |
| `on_mk_record_ts`           | `on_record_ts`          | A TS segment was generated                                                                          |
| `on_mk_shell_login`         | `on_shell_login`        | Shell login authentication                                                                          |
| `on_mk_flow_report`         | `on_flow_report`        | Traffic statistics when a session ends                                                              |
| `on_mk_http_access`         | `on_http_access`        | HTTP file access authentication; if not set, access is allowed                                      |
| `on_mk_http_before_access`  | None                    | Change the mapping from HTTP url to file path                                                       |
| `on_mk_http_request`        | None                    | Custom HTTP API. The SDK does not include the `/index/api/*` API of MediaServer                     |
| `on_mk_media_send_rtp_stop` | `on_send_rtp_stopped`   | RTP sending stopped                                                                                 |
| `on_mk_log`                 | None                    | Log output (`log_mask` must include `LOG_CALLBACK`)                                                 |
| `on_mk_rtc_sctp_*`          | None                    | WebRTC data channel events                                                                          |

If you set an authentication callback, you must call the matching invoker to give the result.

The web hooks `on_server_started`, `on_server_keepalive` and `on_server_exited` have no callback in the SDK. The equivalent of `on_rtp_server_timeout` is `mk_rtp_server_set_on_detach`.

## Examples

The examples are in `api/tests`. With `ENABLE_TESTS` enabled, the executables are named `api_tester_<file name>`:

| File                  | Content                                                              |
| :-------------------- | :------------------------------------------------------------------- |
| `server.c`            | Start the servers and listen for events                              |
| `h264_media_server.c` | Read an H264 file and create a live stream                           |
| `pusher.c`            | Pull a stream and then push it                                       |
| `h264_pusher.c`       | Read an H264 file and push it                                        |
| `httpclient.c`        | HTTP client and download                                             |
| `websocket.c`         | WebSocket server and client                                          |
| `player_opencv.c`     | Pull, decode and show with OpenCV (needs `ENABLE_FFMPEG` and OpenCV) |
