---
title: RTMP supports H265 and OPUS
---

## Background

rtmp/flv is the de facto standard in the live streaming industry, and both are very widely used for live streaming in China. To play low-latency live streams in a browser without plugins, you can hardly do without rtmp/flv.
rtmp/flv is a private protocol designed by Adobe. Natively (before the extension standard [enhanced-rtmp](https://github.com/veovera/enhanced-rtmp) appeared), it does not support H265 (widely used in video surveillance) or opus (widely used in RTC). The video surveillance and RTC industries now both need to use live streaming infrastructure, so it is important to modify rtmp to add support for H265 and opus.

## Implementation Approach

rtmp identifies the codec by the codec id and the data type (audio packet or video packet) by the message type. So audio and video can use the same codec_id (it is enough that codecs of the same type do not conflict).
For example, the codec id of H264 is 7, and the codec id of G711A is also 7.
In China, the codec id of H265 is currently **12** by default (first [implemented and published](https://github.com/ksvc/FFmpeg/wiki) by Kingsoft Cloud).
There is no broad consensus yet on an rtmp extension for opus. After discussions with people involved, the author agreed to define its codec id as **13**. FFmpeg (based on the latest version) has been modified to add the [h265/opus rtmp extension](https://gitee.com/xia-chu/FFmpeg).

Besides the Chinese extension above, there is now the [enhanced-rtmp](https://github.com/veovera/enhanced-rtmp) standard, which identifies the codec by a FourCC (such as `hvc1`, `av01`, `Opus`). FFmpeg 6.1 and later support muxing H265/AV1/VP9 with enhanced-rtmp.

## Server Implementation

ZLMediaKit already fully supports h265/opus in rtsp/rtmp/mp4/hls. You are welcome to test and use it.

When ZLMediaKit receives rtmp, it recognizes both extensions. When it outputs rtmp/flv, the setting `rtmp.enhanced` decides the packaging (for H265/AV1/VP8/VP9/OPUS):

- `rtmp.enhanced=1` (default): use enhanced-rtmp.
- `rtmp.enhanced=0`: use the codec ids of the Chinese extension: 12 for H265, 13 for AV1, 14 for VP8, 15 for VP9, and 13 for OPUS.

If your player does not support enhanced-rtmp, set `rtmp.enhanced=0`. Note that with `rtmp.directProxy=1` (default), a stream pushed over rtmp is forwarded to rtmp/flv players as it is, so the packaging is the same as that of the publisher.
