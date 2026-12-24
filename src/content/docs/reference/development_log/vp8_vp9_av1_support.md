---
title: Full support for vp8/vp9/av1 in zlmediakit
---

> Written on October 17, 2025. The test results are based on the code of that time and FFmpeg 8.0.

## Summary

On September 26, @Dw9, one of the core developers of zlmediakit, submitted [pull request #4479](https://github.com/ZLMediaKit/ZLMediaKit/pull/4479) with support for av1. It added rtp packing and unpacking for av1, so that rtsp, webrtc, mp4 and other protocols support av1, but it did not yet support av1 over ertmp (enhanced rtmp).

On October 15, @mtdxc, another core developer, submitted [pull request #4498](https://github.com/ZLMediaKit/ZLMediaKit/pull/4498). It completed the ertmp support for av1, and added support for vp8 and vp9 in rtsp, webrtc, mp4, rtmp and other protocols, and for opus over ertmp.

Both pull requests are merged into the master branch. All protocols of zlmediakit now support vp8, vp9 and av1. Together with h264/h265/g711/aac/mp3, which were already supported, the codec support of zlmediakit is far ahead in the open source world!

## First tests of each codec

All tests push over webrtc, and then play, record and play back over the other protocols. Unless noted otherwise, FFmpeg 8.0 is the player.

| Protocol            | vp8                                             | vp9                                             | av1                                                   |
| ------------------- | ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| webrtc push         | Works                                           | Works                                           | Works                                                 |
| rtsp playback       | Works                                           | Works                                           | Recognized, cannot be decoded on mac                  |
| rtmp (flv) playback | FFmpeg does not recognize it, test_player works | Works                                           | Recognized, cannot be decoded on mac                  |
| http-fmp4 playback  | Works                                           | FFmpeg fails, vlc works                         | Recognized, cannot be decoded on mac; chrome works    |
| mp4 recording       | Works                                           | FFmpeg fails, vlc works                         | Recognized, cannot be decoded on mac; quicktime works |
| mp4 VOD playback    | Works                                           | Works                                           | Recognized, cannot be decoded on mac                  |
| ts (hls) playback   | FFmpeg does not recognize it, test_player works | FFmpeg does not recognize it, test_player works | FFmpeg does not recognize it, not verified            |

`test_player` in the table is the [player](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/player/test_player.cpp) that comes with zlmediakit. FFmpeg does not recognize some streams because the support of FFmpeg 8.0 for vp8 in ertmp, and for vp8/vp9/av1 in ts, is not complete yet.

## Thanks

Many thanks to @Dw9 and @mtdxc for their outstanding contributions, which keep improving the codec support of zlmediakit. We also thank all other developers for their support, and our users for their trust and suggestions.
