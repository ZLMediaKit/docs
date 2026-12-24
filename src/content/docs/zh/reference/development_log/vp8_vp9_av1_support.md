---
title: zlmediakit 对 vp8/vp9/av1 编码的全面支持
---

> 本文写于 2025 年 10 月 17 日，测试结果基于当时的代码和 FFmpeg 8.0。

## 摘要

9 月 26 号，zlmediakit 的核心开发者之一 @Dw9 同学提交了支持 av1 编码的 [pr #4479](https://github.com/ZLMediaKit/ZLMediaKit/pull/4479)，新增了 av1 的 rtp 打包和解包，使 rtsp/webrtc/mp4 等协议支持 av1，但还未实现 ertmp(增强型 rtmp)对 av1 的支持。

10 月 15 日，另外一位核心开发者 @mtdxc 同学提交了 [pr #4498](https://github.com/ZLMediaKit/ZLMediaKit/pull/4498)，完善了 ertmp 对 av1 的支持，同时新增了 rtsp/webrtc/mp4/rtmp 等协议对 vp8、vp9 的支持，以及 ertmp 对 opus 的支持。

上述 pr 都已经合并至 master 分支。至此，zlmediakit 所有协议都支持 vp8、vp9、av1 编码，加上之前已有的 h264/h265/g711/aac/mp3 编码，zlmediakit 对各编码格式的支持在开源界可谓是一骑绝尘！

## 各编码格式使用初体验

以下测试都使用 webrtc 推流，再用其他协议播放、录制和点播。除特别说明外，使用 FFmpeg 8.0 播放。

| 协议           | vp8                                   | vp9                                   | av1                                        |
| -------------- | ------------------------------------- | ------------------------------------- | ------------------------------------------ |
| webrtc 推流    | 正常                                  | 正常                                  | 正常                                       |
| rtsp 播放      | 正常                                  | 正常                                  | 能识别，mac 下无法解码                     |
| rtmp(flv) 播放 | FFmpeg 无法识别，test_player 播放正常 | 正常                                  | 能识别，mac 下无法解码                     |
| http-fmp4 播放 | 正常                                  | FFmpeg 未通过，vlc 播放正常           | 能识别，mac 下无法解码；chrome 播放正常    |
| mp4 录制       | 正常                                  | FFmpeg 未通过，vlc 播放正常           | 能识别，mac 下无法解码；quicktime 播放正常 |
| mp4 点播       | 正常                                  | 正常                                  | 能识别，mac 下无法解码                     |
| ts(hls) 播放   | FFmpeg 无法识别，test_player 播放正常 | FFmpeg 无法识别，test_player 播放正常 | FFmpeg 无法识别，未能验证                  |

表中的`test_player`是 zlmediakit 自带的[播放器](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/player/test_player.cpp)。FFmpeg 无法识别是因为 FFmpeg 8.0 对 vp8 的 ertmp 格式，以及 vp8/vp9/av1 的 ts 格式支持还不完善。

## 致谢

在此，对 @Dw9 和 @mtdxc 同学的卓越贡献表示由衷的感谢，在他们的努力下，zlmediakit 对各编码格式的支持日臻完善；同时，还非常感谢其他开发者对 zlmediakit 的厚爱和支持，以及广大用户对 zlmediakit 的信任和支持以及意见建议。
