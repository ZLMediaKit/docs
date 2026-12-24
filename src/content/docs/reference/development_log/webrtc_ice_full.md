---
title: "Major WebRTC update: ice-full and client mode"
---

> Written on September 22, 2025, for ZLMediaKit 9.0. For the current usage, see [Compilation and use](/guide/protocol/webrtc/webrtc_compilation_and_use).

## Summary

On August 10, we received a [major pull request](https://github.com/ZLMediaKit/ZLMediaKit/pull/4389) from @baigao-X on GitHub. It implements the complete WebRTC ice-full feature: zlmediakit can still be a WebRTC server based on ice-lite as before, and it can now also be a WebRTC client that starts WebRTC requests from behind NAT.

With this feature, zlmediakit can pull streams as a WebRTC player, push streams as a WebRTC publisher, and hold two-way video sessions as a P2P client.

## As a WebRTC player

### Pull and proxy a stream with the addStreamProxy API

![A WebRTC address in the addStreamProxy API](/images/webrtc_ice_full_1.webp)

![MediaServer log after a successful pull](/images/webrtc_ice_full_2.webp)

### Play with MediaPlayer (C++)

![Log of test_player playing a WebRTC stream](/images/webrtc_ice_full_3.webp)

![Picture played by test_player](/images/webrtc_ice_full_4.webp)

For the usage, see [test_player.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/player/test_player.cpp).

### Play with mk_player (C SDK)

![Log of api_tester_player_opencv playing a WebRTC stream](/images/webrtc_ice_full_5.webp)

For the usage, see [player_opencv.c](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/api/tests/player_opencv.c).

## As a WebRTC publisher

### Push with the addStreamPusherProxy API

![A WebRTC address in the addStreamPusherProxy API](/images/webrtc_ice_full_6.webp)

![MediaServer log after a successful push](/images/webrtc_ice_full_7.webp)

### Push with MediaPusher (C++)

![Log of test_pusherMp4 pushing a WebRTC stream](/images/webrtc_ice_full_8.webp)

![Successful push with test_pusherMp4](/images/webrtc_ice_full_9.webp)

For the usage, see [test_pusherMp4.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/tests/test_pusherMp4.cpp).

### Push with mk_pusher (C SDK)

![Log of api_tester_pusher pushing a WebRTC stream](/images/webrtc_ice_full_10.webp)

![Successful push with api_tester_pusher](/images/webrtc_ice_full_11.webp)

For the usage, see [pusher.c](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/api/tests/pusher.c).

## Notes

- **Stability**: after more than a month of review, improvements (more than 70 commits) and testing, the pull request was merged into the master branch, and the version became 9.0. The former stable main branch is kept as the 8.0 branch. The existing features (as a WebRTC server) run stably in general, and features other than WebRTC changed very little. But the WebRTC ice code was refactored and changed a lot, so the new WebRTC client features may still need time to become stable.
- **URL format**: the WebRTC client uses a private url format with the prefix `webrtc[s]://`. Internally it is converted into the whip and whep addresses of zlmediakit (`http[s]`), so you cannot yet use the whip and whep addresses of other servers directly. To support a third-party WebRTC server, you can change the address parsing in [WebRtcClient.cpp](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/webrtc/WebRtcClient.cpp).
- **Transport**: the WebRTC client does not support WebRTC over tcp yet, only over udp.

## Thanks

Many thanks to @baigao-X for this outstanding contribution! They have made many important contributions to zlmediakit and zltoolkit, including the complete client support of the srt module in zlmediakit and the kcp protocol in zltoolkit. Many thanks also to @mtdxc for the extensive work on the code review, and for the long-term contributions to the WebRTC features and the transcoding branch of zlmediakit.

We also thank all other developers for their support, their trust and their suggestions.
