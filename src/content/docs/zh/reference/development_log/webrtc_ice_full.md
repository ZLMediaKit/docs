---
title: webrtc 重磅更新：支持 ice-full 与客户端模式
---

> 本文写于 2025 年 9 月 22 日，对应 ZLMediaKit 9.0 版本。最新用法请参考[编译与使用](/zh/guide/protocol/webrtc/webrtc_compilation_and_use)。

## 摘要

8 月 10 号，我们在 github 收到了一个来自 @baigao-X 同学的[重磅 pr](https://github.com/ZLMediaKit/ZLMediaKit/pull/4389)。该 pr 实现了完整的 webrtc ice-full 功能：zlmediakit 不仅可以像之前那样基于 ice-lite 作为 webrtc 服务端，还能作为 webrtc 客户端在 NAT 内主动发起 webrtc 请求。

基于该特性，zlmediakit 可以作为 webrtc 播放器主动拉流，也可以作为 webrtc 推流器主动推流，还可以作为 P2P 客户端进行双向视频会话。

## 作为 webrtc 播放器

### 使用 addStreamProxy 接口拉流并代理

![在 addStreamProxy 接口中填写 webrtc 地址](/images/webrtc_ice_full_1.webp)

![MediaServer 拉流成功的日志](/images/webrtc_ice_full_2.webp)

### 使用 MediaPlayer(c++) 播放

![test_player 播放 webrtc 流的日志](/images/webrtc_ice_full_3.webp)

![test_player 的播放画面](/images/webrtc_ice_full_4.webp)

用法请参考 [test_player.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/player/test_player.cpp)。

### 使用 mk_player(c sdk) 播放

![api_tester_player_opencv 播放 webrtc 流的日志](/images/webrtc_ice_full_5.webp)

用法请参考 [player_opencv.c](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/api/tests/player_opencv.c)。

## 作为 webrtc 推流器

### 使用 addStreamPusherProxy 接口推流

![在 addStreamPusherProxy 接口中填写 webrtc 地址](/images/webrtc_ice_full_6.webp)

![MediaServer 推流成功的日志](/images/webrtc_ice_full_7.webp)

### 使用 MediaPusher(c++) 推流

![test_pusherMp4 推送 webrtc 流的日志](/images/webrtc_ice_full_8.webp)

![test_pusherMp4 推流成功](/images/webrtc_ice_full_9.webp)

用法请参考 [test_pusherMp4.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/tests/test_pusherMp4.cpp)。

### 使用 mk_pusher(c sdk) 推流

![api_tester_pusher 推送 webrtc 流的日志](/images/webrtc_ice_full_10.webp)

![api_tester_pusher 推流成功](/images/webrtc_ice_full_11.webp)

用法请参考 [pusher.c](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/api/tests/pusher.c)。

## 友情提示

- **稳定性**：经过一个多月的审核、完善(共计 70 多个提交)和测试，该 pr 合并进 master 分支并升级为 9.0 版本，原稳定的主分支存档为 8.0 分支。原有功能(作为 webrtc 服务端)基本可以保障稳定运行，其他非 webrtc 功能改动很小；但 webrtc ice 相关代码经过重构，变动极大，新增的 webrtc 客户端功能可能还有待稳定。
- **url 格式**：webrtc 客户端的 url 采用`webrtc[s]://`前缀的私有格式，内部会转换成 zlmediakit 特有的 whip、whep 地址(`http[s]`)，所以还不能直接使用其他服务器的 whip、whep 地址。如需兼容第三方 webrtc 服务器，可以修改 [WebRtcClient.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/webrtc/WebRtcClient.cpp) 中的地址解析。
- **传输方式**：webrtc 客户端还不支持 webrtc over tcp，只支持 over udp。

## 致谢

在此，对 @baigao-X 同学的卓越贡献表示由衷的感谢！他对 zlmediakit 以及 zltoolkit 做出许多重要的贡献，包括 zlmediakit 中 srt 模块对客户端的完整支持，以及 zltoolkit 中 kcp 协议的支持。同时也非常感谢 @mtdxc 同学大量参与本次代码审核工作，以及长期以来对 zlmediakit webrtc 相关功能和转码分支的贡献。

另外，还非常感谢其他开发者对 zlmediakit 的厚爱和支持，以及广大开发者对 zlmediakit 的信任和意见建议。
