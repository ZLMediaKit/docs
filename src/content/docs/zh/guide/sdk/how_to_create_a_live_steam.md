---
title: 怎样创建直播流
---

![How to create a live steam](/images/how_to_create_a_live_stream.png)

上图是数据在服务器内部的流向：应用输入 H264/H265/AAC 帧，由 `DevChannel` 交给 `MultiMediaSourceMuxer`，再转换成 RTMP、RTSP、HLS、MP4 等协议或文件。使用 C API 时，一个 `mk_media` 对象就对应图中的 `DevChannel`。

本文说明如何用 [C API](/zh/guide/sdk/c_api) 完成这个过程。

## 1、初始化环境

```c
mk_config config = {
    .thread_num = 0,            // 事件线程数，0 为 CPU 核数
    .log_level = 1,             // 0:trace 1:debug 2:info 3:warn 4:error
    .log_mask = LOG_CONSOLE,    // 可组合 LOG_FILE、LOG_CALLBACK
};
mk_env_init(&config);
```

需要配置文件时设置 `.ini`、`.ini_is_path = 1`(文件不存在时会导出默认配置到该路径)；需要 SSL 证书时设置 `.ssl`、`.ssl_is_path`、`.ssl_pwd`。`mk_env_init` 只有第一次调用生效。运行中可用 `mk_set_option` 修改配置项。

## 2、启动服务器

只启动需要的协议，端口传 0 时随机分配，返回实际端口，返回 0 代表失败(例如端口被占用，或没有权限监听 1024 以下的端口)：

```c
mk_http_server_start(80, 0);    // HTTP：http-flv、hls、ws-flv 等，第二个参数为是否 SSL
mk_rtsp_server_start(554, 0);   // RTSP
mk_rtmp_server_start(1935, 0);  // RTMP
mk_rtc_server_start(8000);      // WebRTC，需 ENABLE_WEBRTC
```

## 3、创建媒体源

```c
// vhost、app、stream、时长(秒，0 为直播)、是否开启 hls、是否录制 mp4
mk_media media = mk_media_create("__defaultVhost__", "live", "test", 0, 1, 0);
```

需要控制更多转协议选项时使用 `mk_media_create2`，键名与 `[protocol]` 配置项相同：

```c
mk_ini option = mk_ini_create();
mk_ini_set_option_int(option, "enable_rtmp", 0);
mk_ini_set_option_int(option, "auto_close", 1);
mk_media media = mk_media_create2("__defaultVhost__", "live", "test", 0, option);
mk_ini_release(option);
```

## 4、添加音视频轨道

```c
codec_args video_args = { 0 };
mk_track video = mk_track_create(MKCodecH264, &video_args); // H265 使用 MKCodecH265
mk_media_init_track(media, video);
mk_track_unref(video);

codec_args audio_args = { 0 };
audio_args.audio.sample_rate = 44100;
audio_args.audio.channels = 2;
mk_track audio = mk_track_create(MKCodecAAC, &audio_args);  // 音频轨道的参数不能为 NULL
mk_media_init_track(media, audio);
mk_track_unref(audio);

mk_media_init_complete(media);
```

视频的宽高、帧率从 SPS 中解析，AAC 的采样率和声道数从 ADTS 头中解析。

`mk_media_init_complete` 表示轨道已添加完毕。不调用时，只有一个轨道的流要多等待 `general.wait_add_track_ms`(默认 3 秒)才会注册。轨道一直没有收到可用数据时，超过 `general.wait_track_ready_ms`(默认 10 秒)后被忽略。

旧接口 `mk_media_init_video`、`mk_media_init_audio` 仍然可用，新代码请使用 `mk_media_init_track`。

## 5、输入音视频帧

```c
mk_media_input_h264(media, data, len, dts, pts);          // H265 使用 mk_media_input_h265
mk_media_input_aac(media, adts + 7, len - 7, dts, adts);  // adts 指向带 7 字节 ADTS 头的 AAC 帧
```

也可以创建帧对象后输入，适用于所有编码格式：

```c
mk_frame frame = mk_frame_create(MKCodecH264, dts, pts, data, len, NULL, NULL);
mk_media_input_frame(media, frame);
mk_frame_unref(frame);
```

注意事项：

- 时间戳单位是毫秒，应单调递增；有 B 帧时 `pts` 与 `dts` 不同。默认 `protocol.modify_stamp=2`，输出时间戳按输入时间戳的增量计算。
- `mk_media_input_h264`、`mk_media_input_h265`、`mk_media_input_aac` 的 `dts` 传 0 表示由内部生成时间戳，`pts` 传 0 表示等于 `dts`。
- H264/H265 使用 Annex-B 格式，起始码 `00 00 01`、`00 00 00 01` 均可。
- 配置帧(H264 的 SPS、PPS，H265 的 VPS、SPS、PPS)必须输入，视频轨道收到后才就绪。之后关键帧前没有配置帧时，会自动插入缓存的配置帧。
- AAC 请带上 ADTS 头，轨道依靠它获取编码参数。
- G711、Opus 等音频用 `mk_frame_create` 加 `mk_media_input_frame` 输入。
- 数据会被复制，函数返回后即可复用缓冲区；实时发送的节奏由调用者控制，读文件时需要按帧间隔休眠。
- 如果拿到的是连续的 H264/H265 裸流，可用 `mk_h264_splitter_create` 按帧切分，见下面的完整例子。

另有 `mk_media_input_yuv`(需 `ENABLE_X264`)和 `mk_media_input_pcm`(需 `ENABLE_FAAC`)，由库内编码后输入。

## 6、事件回调

### 关闭

流被关闭时(例如调用 `mk_media_source_close`、无人观看且开启了 `auto_close`)回调。应在此时释放 `mk_media`：

```c
mk_media_set_on_close(media, on_close, user_data); // void on_close(void *user_data)
```

回调在 ZLMediaKit 线程中执行。如果其他线程还在向该对象输入帧，不要在回调里直接释放，应置标志位，由输入线程停止输入后调用 `mk_media_release`。

### 无人观看

无人观看是全局事件，最后一个观看者离开超过 `general.streamNoneReaderDelayMS`(默认 20 秒)后触发。需要关闭时调用 `mk_media_source_close`，随后触发上面的关闭回调：

```c
static void API_CALL on_no_reader(const mk_media_source sender) {
    mk_media_source_close(sender, 0); // 0：有人观看时不关闭
}

mk_events events = { .on_mk_media_no_reader = on_no_reader };
mk_events_listen(&events);
```

当前观看人数可用 `mk_media_total_reader_count` 获取。

### seek、暂停、倍速

点播(时长大于 0)时，播放器的请求通过以下回调通知应用，返回 1 表示已处理，0 表示不支持。应用需要自行从新位置继续输入帧：

```c
mk_media_set_on_seek(media, on_seek, user_data);   // int on_seek(void *user_data, uint32_t stamp_ms)
mk_media_set_on_pause(media, on_pause, user_data); // int on_pause(void *user_data, int pause)
mk_media_set_on_speed(media, on_speed, user_data); // int on_speed(void *user_data, float speed)
```

### 注册与注销

每种协议的流注册、注销时各回调一次：

```c
mk_media_set_on_regist(media, on_regist, user_data);
// void on_regist(void *user_data, mk_media_source sender, int regist)
```

## 7、转发为 RTP

`mk_media_start_send_rtp` 把该流以 PS-RTP 发送到指定地址(GB28181 常用)，需 `ENABLE_RTPPROXY`(默认开启)。应在流注册之后调用：

```c
static void API_CALL on_rtp_result(void *user_data, uint16_t local_port, int err, const char *msg) {
    log_info("send rtp: local_port=%d err=%d %s", local_port, err, msg);
}

static void API_CALL on_regist(void *user_data, mk_media_source sender, int regist) {
    mk_media media = (mk_media)user_data;
    if (regist && strcmp(mk_media_source_get_schema(sender), "rtsp") == 0) {
        // 目标地址、端口、ssrc、连接方式
        mk_media_start_send_rtp(media, "127.0.0.1", 10000, "1", 1, on_rtp_result, NULL);
    }
}

mk_media_set_on_regist(media, on_regist, media);
```

连接方式 `con_type`：

| 值  | 含义                             |
| :-: | :------------------------------- |
|  0  | TCP 主动连接对方                 |
|  1  | UDP 主动发送                     |
|  2  | TCP 被动，等待对方连接           |
|  3  | UDP 被动，等待对方发包后回发     |
|  4  | 语音对讲，复用对方推流的链路回发 |

`mk_media_start_send_rtp3` 可以通过 `mk_ini` 指定 `pt`、`data_type`(0:ES 1:PS 2:TS)、`only_audio`、`src_port` 等参数。停止发送使用 `mk_media_stop_send_rtp(media, ssrc)`，`ssrc` 为 `NULL` 时停止全部。发送 RTP 期间该流视为有人观看。

## 8、释放

```c
mk_media_release(media);
mk_stop_all_server(); // 程序退出前
```

## 完整例子

读取 H264(Annex-B，无 B 帧，25 帧/秒)和 AAC(ADTS)文件，循环生成直播流 `live/test`。测试文件可以这样生成：

```bash
ffmpeg -i test.mp4 -an -c:v libx264 -bf 0 -r 25 -f h264 test.h264
ffmpeg -i test.mp4 -vn -c:a aac -f adts test.aac
```

`demo.c`：

```c
#include <signal.h>
#include <stdio.h>
#include <unistd.h>
#include "mk_mediakit.h"

typedef struct {
    mk_media media;
    FILE *aac;
    uint64_t video_dts;     // 毫秒
    uint64_t audio_samples; // 已输入的采样数
} source_t;

static volatile sig_atomic_t s_exit = 0;

static void on_signal(int sig) {
    s_exit = 1;
}

// 流被关闭时回调(在 ZLMediaKit 线程)，这里只置标志，由 main 线程释放 media
static void API_CALL on_close(void *user_data) {
    s_exit = 1;
}

// 无人观看事件，0 表示非强制关闭
static void API_CALL on_no_reader(const mk_media_source sender) {
    mk_media_source_close(sender, 0);
}

// 输入时间戳不晚于当前视频帧的 AAC 帧(带 ADTS 头)
static void input_aac_until(source_t *src, uint64_t until) {
    static const int rates[16] = { 96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050,
                                   16000, 12000, 11025, 8000, 7350 };
    unsigned char buf[8192];
    while (!s_exit) {
        if (fread(buf, 1, 7, src->aac) != 7) {
            rewind(src->aac);
            return;
        }
        int len = ((buf[3] & 0x03) << 11) | (buf[4] << 3) | (buf[5] >> 5);
        int rate = rates[(buf[2] >> 2) & 0x0f];
        if (len <= 7 || !rate || fread(buf + 7, 1, len - 7, src->aac) != (size_t)(len - 7)) {
            rewind(src->aac);
            return;
        }
        uint64_t dts = 1 + src->audio_samples * 1000 / rate;
        mk_media_input_aac(src->media, buf + 7, len - 7, dts, buf);
        src->audio_samples += 1024;
        if (dts >= until) {
            return;
        }
    }
}

// 分帧器每回调一次是一帧完整画面(关键帧带 SPS/PPS)
static void API_CALL on_h264_frame(void *user_data, mk_h264_splitter splitter, const char *data, int size) {
    source_t *src = (source_t *)user_data;
    if (s_exit) {
        return;
    }
    mk_media_input_h264(src->media, data, size, src->video_dts, src->video_dts);
    input_aac_until(src, src->video_dts);
    src->video_dts += 40; // 按 25 帧/秒
    usleep(40 * 1000);
}

int main(int argc, char *argv[]) {
    if (argc < 3) {
        printf("usage: %s video.h264 audio.aac\n", argv[0]);
        return -1;
    }
    FILE *h264 = fopen(argv[1], "rb");
    FILE *aac = fopen(argv[2], "rb");
    if (!h264 || !aac) {
        perror("fopen");
        return -1;
    }

    // 1、初始化环境
    mk_config config = {
        .thread_num = 0,
        .log_level = 1,
        .log_mask = LOG_CONSOLE,
    };
    mk_env_init(&config);

    // 2、启动需要的服务器，返回 0 代表失败
    if (!mk_http_server_start(80, 0) || !mk_rtsp_server_start(554, 0) || !mk_rtmp_server_start(1935, 0)) {
        log_error("server start failed");
        return -1;
    }
    mk_events events = { .on_mk_media_no_reader = on_no_reader };
    mk_events_listen(&events);

    // 3、创建媒体源：时长 0 代表直播，开启 hls，关闭 mp4 录制
    source_t src = { .aac = aac, .video_dts = 1 };
    src.media = mk_media_create("__defaultVhost__", "live", "test", 0, 1, 0);
    mk_media_set_on_close(src.media, on_close, NULL);

    // 4、添加音视频轨道
    codec_args video_args = { 0 };
    mk_track video = mk_track_create(MKCodecH264, &video_args);
    mk_media_init_track(src.media, video);
    mk_track_unref(video);

    codec_args audio_args = { 0 };
    audio_args.audio.sample_rate = 44100;
    audio_args.audio.channels = 2;
    mk_track audio = mk_track_create(MKCodecAAC, &audio_args);
    mk_media_init_track(src.media, audio);
    mk_track_unref(audio);

    mk_media_init_complete(src.media);

    // 5、读文件并输入帧，读完后从头循环
    mk_h264_splitter splitter = mk_h264_splitter_create(on_h264_frame, &src, 0);
    signal(SIGINT, on_signal);
    char buf[4096];
    while (!s_exit) {
        size_t size = fread(buf, 1, sizeof(buf), h264);
        if (size > 0) {
            mk_h264_splitter_input_data(splitter, buf, (int)size);
        } else if (ftell(h264) > 0) {
            rewind(h264);
        } else {
            break;
        }
    }

    // 6、释放
    mk_h264_splitter_release(splitter);
    mk_media_release(src.media);
    mk_stop_all_server();
    fclose(h264);
    fclose(aac);
    return 0;
}
```

编译运行(库的编译与安装见 [C API 概览](/zh/guide/sdk/c_api))。Linux 上监听 80、554 端口需要 root 权限：

```bash
gcc demo.c -o demo -I/path/to/ZLMediaKit/api/include -L/path/to/ZLMediaKit/release/linux/Release -lmk_api
sudo LD_LIBRARY_PATH=/path/to/ZLMediaKit/release/linux/Release ./demo test.h264 test.aac
```

播放地址：

- `rtsp://127.0.0.1/live/test`
- `rtmp://127.0.0.1/live/test`
- `http://127.0.0.1/live/test.live.flv`
- `http://127.0.0.1/live/test/hls.m3u8`

其他地址格式见 [播放url规则](/zh/guide/media_server/play_url_rules)，更多例子见源码的 `api/tests` 目录(如 `h264_media_server.c`)。
