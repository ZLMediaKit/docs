---
title: Dependency and Copyright
sidebar:
  order: 1
---

## I. ZLMediaKit's List of Dependent Libraries

| Dependent components | License type |                                                                            Remarks                                                                            |                Project address                 |
| :------------------: | :----------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------: |
|      ZLToolKit       |     MIT      |                                              Strong dependency, ZLToolKit also depends on some open source code                                               |    https://github.com/ZLMediaKit/ZLToolKit     |
| ireader/media-server |     MIT      |                              Default dependency, can be removed by disabling ENABLE_HLS,ENABLE_MP4,ENABLE_RTPPROXY at build time                              |    https://github.com/ireader/media-server     |
|       jsoncpp        |     MIT      |                                                                    MediaServer dependency                                                                     | https://github.com/open-source-parsers/jsoncpp |
|       openssl        |  Apache-2.0  |          Needed for ssl and webrtc features and SRT encryption, can be removed by disabling ENABLE_OPENSSL at build time (this also disables webrtc)          |       https://github.com/openssl/openssl       |
|         srtp         |   MIT-like   |                                      Needed for webrtc features, can be removed by disabling ENABLE_WEBRTC at build time                                      |        https://github.com/cisco/libsrtp        |
|       usrsctp        | BSD-3-Clause |                                 Needed for webrtc datachannel features, can be removed by disabling ENABLE_SCTP at build time                                 |       https://github.com/sctplab/usrsctp       |
|      mediasoup       |     ISC      |                           Some webrtc source code is taken from mediasoup, can be removed by disabling ENABLE_WEBRTC at build time                            |     https://github.com/versatica/mediasoup     |
|        ffmpeg        |   GPL/LGPL   | Needed by the transcoding code (src/Codec, mk_api transcoding API), VideoStack and test_player; enabled with ENABLE_FFMPEG at build time, disabled by default |        https://github.com/FFmpeg/FFmpeg        |
|        wepoll        |   MIT-like   |                            Needed when building on Windows (the source ships with ZLToolKit), ENABLE_WEPOLL is enabled by default                             |     https://github.com/piscisaureus/wepoll     |
|       pybind11       | BSD-3-Clause |                                    Python plugin dependency, enabled with ENABLE_PYTHON at build time, disabled by default                                    |       https://github.com/pybind/pybind11       |

## II. Other Dependencies

- Building the test_player test program (ENABLE_PLAYER) depends on sdl2 and ffmpeg (ENABLE_FFMPEG must be enabled).
- The x264/faac features depend on libx264 and libfaac, disabled by default.
- If the jemalloc library is found at build time, it is linked automatically. Enabling ENABLE_TCMALLOC depends on tcmalloc, disabled by default.
- The mysql connection pool (ENABLE_MYSQL) depends on libmysqlclient, disabled by default.

## III. ZLToolkit Related Dependencies

- [getopt](https://github.com/ZLMediaKit/ZLToolKit/tree/master/src/win32) is a command line parsing tool for Windows, other platforms do not depend on it.
- [uv_errno](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/uv_errno.h) some of the error handling code comes from libuv.
- [strptime_win](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/strptime_win.cpp) is a port of the strptime function for Windows, taken from the internet, the origin can no longer be traced.
- [mini](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/mini.h) comes from [github](https://github.com/r-lyeh-archived/mINI), cleaned up and modified.

- [function_traits](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/function_traits.h) comes from the internet, probably written by Qi Yu.
- [base64](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/base64.h) comes from the internet, modified, probably from ffmpeg.
- [SHA1](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/SHA1.h) adapted from [GitHub](https://github.com/vog/sha1)
- [MD5](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/MD5.h) adapted from GitHub, the original source can no longer be found.
