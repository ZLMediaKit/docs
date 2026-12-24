---
title: How to create a live stream
---

![How to create a live steam](/images/how_to_create_a_live_stream.png)

The picture above shows how data flows inside the server: your application inputs H264/H265/AAC frames, `DevChannel` passes them to `MultiMediaSourceMuxer`, and the muxer converts them into protocols or files such as RTMP, RTSP, HLS and MP4. In the C API, one `mk_media` object corresponds to the `DevChannel` in the picture.

This page explains how to do this with the [C API](/guide/sdk/c_api).

## 1. Initialize the environment

```c
mk_config config = {
    .thread_num = 0,            // Number of event threads, 0 means the number of CPU cores
    .log_level = 1,             // 0:trace 1:debug 2:info 3:warn 4:error
    .log_mask = LOG_CONSOLE,    // Can be combined with LOG_FILE, LOG_CALLBACK
};
mk_env_init(&config);
```

If you need a configuration file, set `.ini` and `.ini_is_path = 1` (if the file does not exist, the default configuration is exported to that path). If you need an SSL certificate, set `.ssl`, `.ssl_is_path` and `.ssl_pwd`. Only the first call of `mk_env_init` takes effect. You can change settings at runtime with `mk_set_option`.

## 2. Start the servers

Start only the protocols you need. If you pass port 0, a random port is assigned. The functions return the actual port. A return value of 0 means failure (for example, the port is in use, or you have no permission to listen on a port below 1024):

```c
mk_http_server_start(80, 0);    // HTTP: http-flv, hls, ws-flv and so on; the second parameter is whether to use SSL
mk_rtsp_server_start(554, 0);   // RTSP
mk_rtmp_server_start(1935, 0);  // RTMP
mk_rtc_server_start(8000);      // WebRTC, requires ENABLE_WEBRTC
```

## 3. Create the media source

```c
// vhost, app, stream, duration (seconds, 0 means live), enable hls or not, record mp4 or not
mk_media media = mk_media_create("__defaultVhost__", "live", "test", 0, 1, 0);
```

If you need to control more protocol conversion options, use `mk_media_create2`. The key names are the same as the `[protocol]` settings:

```c
mk_ini option = mk_ini_create();
mk_ini_set_option_int(option, "enable_rtmp", 0);
mk_ini_set_option_int(option, "auto_close", 1);
mk_media media = mk_media_create2("__defaultVhost__", "live", "test", 0, option);
mk_ini_release(option);
```

## 4. Add audio and video tracks

```c
codec_args video_args = { 0 };
mk_track video = mk_track_create(MKCodecH264, &video_args); // Use MKCodecH265 for H265
mk_media_init_track(media, video);
mk_track_unref(video);

codec_args audio_args = { 0 };
audio_args.audio.sample_rate = 44100;
audio_args.audio.channels = 2;
mk_track audio = mk_track_create(MKCodecAAC, &audio_args);  // The parameter of an audio track must not be NULL
mk_media_init_track(media, audio);
mk_track_unref(audio);

mk_media_init_complete(media);
```

The video width, height and frame rate are parsed from the SPS. The AAC sample rate and channel count are parsed from the ADTS header.

`mk_media_init_complete` means that you have added all tracks. If you do not call it, a stream with only one track waits for an extra `general.wait_add_track_ms` (3 s by default) before it is registered. A track that never receives usable data is ignored after `general.wait_track_ready_ms` (10 s by default).

The old functions `mk_media_init_video` and `mk_media_init_audio` still work. Use `mk_media_init_track` in new code.

## 5. Input audio and video frames

```c
mk_media_input_h264(media, data, len, dts, pts);          // Use mk_media_input_h265 for H265
mk_media_input_aac(media, adts + 7, len - 7, dts, adts);  // adts points to an AAC frame with a 7 byte ADTS header
```

You can also create a frame object and then input it. This works for all codecs:

```c
mk_frame frame = mk_frame_create(MKCodecH264, dts, pts, data, len, NULL, NULL);
mk_media_input_frame(media, frame);
mk_frame_unref(frame);
```

Notes:

- Timestamps are in milliseconds and should increase monotonically. With B-frames, `pts` differs from `dts`. By default `protocol.modify_stamp=2`, and output timestamps are calculated from the increments of the input timestamps.
- For `mk_media_input_h264`, `mk_media_input_h265` and `mk_media_input_aac`, a `dts` of 0 means that the timestamp is generated internally, and a `pts` of 0 means that it equals `dts`.
- H264/H265 use the Annex-B format. Both start codes `00 00 01` and `00 00 00 01` are accepted.
- You must input the config frames (SPS and PPS for H264; VPS, SPS and PPS for H265). The video track becomes ready only after it receives them. After that, if a key frame has no config frames before it, the cached config frames are inserted automatically.
- Keep the ADTS header on AAC. The track needs it to get the codec parameters.
- Input audio such as G711 and Opus with `mk_frame_create` and `mk_media_input_frame`.
- The data is copied, so you can reuse the buffer after the function returns. You control the pace of real-time sending: when you read from a file, sleep for the frame interval.
- If you have a continuous raw H264/H265 stream, you can split it into frames with `mk_h264_splitter_create`, see the complete example below.

There are also `mk_media_input_yuv` (requires `ENABLE_X264`) and `mk_media_input_pcm` (requires `ENABLE_FAAC`). The library encodes the data and then inputs it.

## 6. Event callbacks

### Close

This callback is called when the stream is closed (for example when you call `mk_media_source_close`, or when nobody is watching and `auto_close` is enabled). Release the `mk_media` at this time:

```c
mk_media_set_on_close(media, on_close, user_data); // void on_close(void *user_data)
```

The callback runs in a ZLMediaKit thread. If another thread is still inputting frames into the object, do not release it directly in the callback. Set a flag instead, and let the input thread call `mk_media_release` after it stops inputting.

### No viewers

No viewers is a global event. It is triggered when the last viewer has been gone for longer than `general.streamNoneReaderDelayMS` (20 s by default). To close the stream, call `mk_media_source_close`. This then triggers the close callback above:

```c
static void API_CALL on_no_reader(const mk_media_source sender) {
    mk_media_source_close(sender, 0); // 0: do not close if someone is watching
}

mk_events events = { .on_mk_media_no_reader = on_no_reader };
mk_events_listen(&events);
```

You can get the current viewer count with `mk_media_total_reader_count`.

### Seek, pause, playback speed

For VOD playback (duration greater than 0), requests from the player reach your application through the following callbacks. Return 1 if you handled the request, or 0 if you do not support it. Your application has to continue inputting frames from the new position itself:

```c
mk_media_set_on_seek(media, on_seek, user_data);   // int on_seek(void *user_data, uint32_t stamp_ms)
mk_media_set_on_pause(media, on_pause, user_data); // int on_pause(void *user_data, int pause)
mk_media_set_on_speed(media, on_speed, user_data); // int on_speed(void *user_data, float speed)
```

### Register and unregister

The callback is called once each time the stream of a protocol is registered or unregistered:

```c
mk_media_set_on_regist(media, on_regist, user_data);
// void on_regist(void *user_data, mk_media_source sender, int regist)
```

## 7. Forward as RTP

`mk_media_start_send_rtp` sends the stream as PS-RTP to the given address (common with GB28181). It requires `ENABLE_RTPPROXY` (enabled by default). Call it after the stream is registered:

```c
static void API_CALL on_rtp_result(void *user_data, uint16_t local_port, int err, const char *msg) {
    log_info("send rtp: local_port=%d err=%d %s", local_port, err, msg);
}

static void API_CALL on_regist(void *user_data, mk_media_source sender, int regist) {
    mk_media media = (mk_media)user_data;
    if (regist && strcmp(mk_media_source_get_schema(sender), "rtsp") == 0) {
        // Target address, port, ssrc, connection type
        mk_media_start_send_rtp(media, "127.0.0.1", 10000, "1", 1, on_rtp_result, NULL);
    }
}

mk_media_set_on_regist(media, on_regist, media);
```

Connection type `con_type`:

| Value | Description                                                                |
| :---: | :------------------------------------------------------------------------- |
|   0   | TCP active, connect to the peer                                            |
|   1   | UDP active, send directly                                                  |
|   2   | TCP passive, wait for the peer to connect                                  |
|   3   | UDP passive, wait for a packet from the peer, then send back to it         |
|   4   | Voice talk, send back over the connection that the peer uses to push to us |

`mk_media_start_send_rtp3` lets you specify parameters such as `pt`, `data_type` (0:ES 1:PS 2:TS), `only_audio` and `src_port` through an `mk_ini`. To stop sending, use `mk_media_stop_send_rtp(media, ssrc)`. If `ssrc` is `NULL`, all sending stops. While RTP is being sent, the stream counts as being watched.

## 8. Release

```c
mk_media_release(media);
mk_stop_all_server(); // Before the program exits
```

## Complete example

Read an H264 file (Annex-B, no B-frames, 25 frames per second) and an AAC (ADTS) file, and loop them to create the live stream `live/test`. You can generate the test files like this:

```bash
ffmpeg -i test.mp4 -an -c:v libx264 -bf 0 -r 25 -f h264 test.h264
ffmpeg -i test.mp4 -vn -c:a aac -f adts test.aac
```

`demo.c`:

```c
#include <signal.h>
#include <stdio.h>
#include <unistd.h>
#include "mk_mediakit.h"

typedef struct {
    mk_media media;
    FILE *aac;
    uint64_t video_dts;     // Milliseconds
    uint64_t audio_samples; // Number of samples already input
} source_t;

static volatile sig_atomic_t s_exit = 0;

static void on_signal(int sig) {
    s_exit = 1;
}

// Called when the stream is closed (in a ZLMediaKit thread). Only set a flag here, the main thread releases the media
static void API_CALL on_close(void *user_data) {
    s_exit = 1;
}

// No viewer event, 0 means do not force the close
static void API_CALL on_no_reader(const mk_media_source sender) {
    mk_media_source_close(sender, 0);
}

// Input the AAC frames (with ADTS header) whose timestamps are not later than the current video frame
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

// Each callback from the splitter is one complete picture (key frames carry SPS/PPS)
static void API_CALL on_h264_frame(void *user_data, mk_h264_splitter splitter, const char *data, int size) {
    source_t *src = (source_t *)user_data;
    if (s_exit) {
        return;
    }
    mk_media_input_h264(src->media, data, size, src->video_dts, src->video_dts);
    input_aac_until(src, src->video_dts);
    src->video_dts += 40; // At 25 frames per second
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

    // 1. Initialize the environment
    mk_config config = {
        .thread_num = 0,
        .log_level = 1,
        .log_mask = LOG_CONSOLE,
    };
    mk_env_init(&config);

    // 2. Start the servers you need, a return value of 0 means failure
    if (!mk_http_server_start(80, 0) || !mk_rtsp_server_start(554, 0) || !mk_rtmp_server_start(1935, 0)) {
        log_error("server start failed");
        return -1;
    }
    mk_events events = { .on_mk_media_no_reader = on_no_reader };
    mk_events_listen(&events);

    // 3. Create the media source: duration 0 means live, enable hls, disable mp4 recording
    source_t src = { .aac = aac, .video_dts = 1 };
    src.media = mk_media_create("__defaultVhost__", "live", "test", 0, 1, 0);
    mk_media_set_on_close(src.media, on_close, NULL);

    // 4. Add audio and video tracks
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

    // 5. Read the files and input frames, start again from the beginning at the end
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

    // 6. Release
    mk_h264_splitter_release(splitter);
    mk_media_release(src.media);
    mk_stop_all_server();
    fclose(h264);
    fclose(aac);
    return 0;
}
```

Build and run (see the [C API overview](/guide/sdk/c_api) for how to build and install the library). On Linux, you need root permission to listen on ports 80 and 554:

```bash
gcc demo.c -o demo -I/path/to/ZLMediaKit/api/include -L/path/to/ZLMediaKit/release/linux/Release -lmk_api
sudo LD_LIBRARY_PATH=/path/to/ZLMediaKit/release/linux/Release ./demo test.h264 test.aac
```

Playback URLs:

- `rtsp://127.0.0.1/live/test`
- `rtmp://127.0.0.1/live/test`
- `http://127.0.0.1/live/test.live.flv`
- `http://127.0.0.1/live/test/hls.m3u8`

For other URL formats, see [play URL rules](/guide/media_server/play_url_rules). For more examples, see the `api/tests` directory of the source code (for example `h264_media_server.c`).
