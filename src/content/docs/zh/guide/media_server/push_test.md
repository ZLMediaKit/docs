---
title: 推流播放测试
sidebar:
  order: 6
---

## 推流测试

ZLMediaKit 支持 rtsp/rtmp/rtp/srt/webrtc 推流，一般通常使用 obs/ffmpeg 推流测试，其中 FFmpeg 推流命令支持以下：

- 1、使用 rtsp 方式推流

```bash
# h264推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtsp -rtsp_transport tcp rtsp://127.0.0.1/live/test
# h265推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f rtsp -rtsp_transport tcp rtsp://127.0.0.1/live/test
# rtp over udp推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtsp -rtsp_transport udp rtsp://127.0.0.1/live/test
```

- 2、使用 rtmp 方式推流

```bash
#如果未安装FFmpeg，你也可以用obs推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f flv rtmp://127.0.0.1/live/test
# h265推流(enhanced-rtmp)，需要FFmpeg 6.1及以上版本
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f flv rtmp://127.0.0.1/live/test
# av1推流(enhanced-rtmp)，需要FFmpeg 6.1及以上版本，并带有av1编码器
ffmpeg -re -i "/path/to/test.mp4" -vcodec libsvtav1 -acodec aac -f flv rtmp://127.0.0.1/live/test
```

旧版本 FFmpeg 如需推送 RTMP-H265(国内扩展)，请参照此文章编译：https://github.com/ksvc/FFmpeg/wiki/hevcpush 。详见 [RTMP 对 H265 和 OPUS 的支持](/zh/reference/resources/rtmp_support_for_h265_and_opus)。

- 3、使用 rtp 方式推流

```bash
# h264推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
# h265推流
ffmpeg -re -i "/path/to/test.mp4" -vcodec libx265 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
```

rtp 推流到`rtp_proxy.port`(默认 10000)时，应用名为`rtp`，流 ID 为 rtp 的 ssrc(16 进制)。如需指定流 ID，请使用`openRtpServer`接口，见 [restful api](/zh/guide/media_server/restful_api)。

- 4、使用 srt 方式推流

```bash
# 只支持ts封装；url中含有#等字符，请加引号
ffmpeg -re -i "/path/to/test.mp4" -vcodec h264 -acodec aac -f mpegts "srt://127.0.0.1:9000?streamid=#!::r=live/test,m=publish"
```

obs 推流地址填`srt://127.0.0.1:9000?streamid=#!::r=live/test,m=publish`。详见 [SRT](/zh/guide/protocol/srt)。

- 5、使用 webrtc 方式推流

  - 浏览器访问自带的测试页面`http://127.0.0.1/webrtc/`，选择推流(`push`)。浏览器通常只允许在 https 或本机地址下采集摄像头、麦克风。
  - 支持 WHIP 的推流器，服务地址填`http://127.0.0.1/index/api/whip?app=live&stream=test`。

详见 [WebRTC](/zh/guide/protocol/webrtc)。

rtsps、rtmps 推流地址把协议换成`rtsps://`、`rtmps://`并带上端口即可，需要先设置`rtsp.sslport`、`rtmp.sslport`(默认配置为 0，不监听)。

## 观察日志

如果推流成功，会打印这种日志：

```bash
2026-01-01 12:00:00.000 I [MediaServer] [1234-event poller 0] MediaSource.cpp:515 emitEvent | 媒体注册:rtsp://__defaultVhost__/live/test
```

日志中相关字符串分别代表：

```bash
rtsp://__defaultVhost__/live/test
 ^           ^           ^    ^
schema     vhost        app stream_id
```

每个开启的协议各打印一行(`rtsp`、`rtmp`、`ts`、`fmp4`、`hls`等)。

## 播放地址

请按照[播放 url 规则](/zh/guide/media_server/play_url_rules)来播放上述的推流。
