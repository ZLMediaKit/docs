---
title: 代码依赖与版权声明
---

## 一、zlmediakit 依赖的库列表

|       依赖组件       |   协议类型   |                                                      备注                                                       |                    项目地址                    |
| :------------------: | :----------: | :-------------------------------------------------------------------------------------------------------------: | :--------------------------------------------: |
|      ZLToolKit       |     MIT      |                                    强依赖，ZLToolKit 也部分依赖某些开源代码                                     |    https://github.com/ZLMediaKit/ZLToolKit     |
| ireader/media-server |     MIT      |                 默认依赖，编译时指定 ENABLE_HLS,ENABLE_MP4,ENABLE_RTPPROXY 为关闭时可以去除依赖                 |    https://github.com/ireader/media-server     |
|       jsoncpp        |     MIT      |                                                MediaServer 依赖                                                 | https://github.com/open-source-parsers/jsoncpp |
|       openssl        |  Apache-2.0  |  开启 ssl、webrtc 相关功能及 SRT 加密时依赖，编译时指定 ENABLE_OPENSSL 为关闭时可以去除依赖(webrtc 会一并关闭)  |       https://github.com/openssl/openssl       |
|         srtp         |    类 MIT    |                    开启 webrtc 相关功能时依赖，编译时指定 ENABLE_WEBRTC 为关闭时可以去除依赖                    |        https://github.com/cisco/libsrtp        |
|       usrsctp        | BSD-3-Clause |               开启 webrtc datachannel 相关功能时依赖，编译时指定 ENABLE_SCTP 为关闭时可以去除依赖               |       https://github.com/sctplab/usrsctp       |
|      mediasoup       |     ISC      |                 部分 webrtc 源码提取自 mediasoup，编译时指定 ENABLE_WEBRTC 为关闭时可以去除依赖                 |     https://github.com/versatica/mediasoup     |
|        ffmpeg        |   GPL/LGPL   | 转码相关代码(src/Codec、mk_api 转码接口)、VideoStack、test_player 依赖，编译时指定 ENABLE_FFMPEG 开启，默认关闭 |        https://github.com/FFmpeg/FFmpeg        |
|        wepoll        |    类 MIT    |                        Windows 下编译时依赖(ZLToolKit 自带源码)，ENABLE_WEPOLL 默认开启                         |     https://github.com/piscisaureus/wepoll     |
|       pybind11       | BSD-3-Clause |                            python 插件依赖，编译时指定 ENABLE_PYTHON 开启，默认关闭                             |       https://github.com/pybind/pybind11       |

## 二、其他依赖

- 编译 test_player 测试程序(ENABLE_PLAYER)时依赖 sdl2 和 ffmpeg(需开启 ENABLE_FFMPEG)。
- 开启 x264/faac 相关功能时依赖 libx264 与 libfaac，默认关闭。
- 编译时如果找到 jemalloc 库会自动链接。开启 ENABLE_TCMALLOC 时依赖 tcmalloc，默认关闭。
- 开启 mysql 连接池功能(ENABLE_MYSQL)时依赖 libmysqlclient，默认关闭。

## 三、ZLToolkit 相关依赖

- [getopt](https://github.com/ZLMediaKit/ZLToolKit/tree/master/src/win32) windows 下命令行解析工具，其他平台不依赖。
- [uv_errno](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/uv_errno.h) 部分错误处理代码来自 libuv。
- [strptime_win](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/strptime_win.cpp) windows 下 strptime 移植函数代码，来源网络，出处已不可考。
- [mini](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/mini.h) 来源于[github](https://github.com/r-lyeh-archived/mINI),经过整理和修改。

- [function_traits](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/function_traits.h)来源自网络，应该出自祁宇。
- [base64](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/base64.h) 来源自网络，经过修改，应该出自 ffmpeg。
- [SHA1](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/SHA1.h) 整理自[GitHub](https://github.com/vog/sha1)
- [MD5](https://github.com/ZLMediaKit/ZLToolKit/blob/master/src/Util/MD5.h) 整理自 GitHub,已无法找到原始出处。
