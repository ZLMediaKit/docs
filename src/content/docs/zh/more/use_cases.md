---
title: 使用案例
---

ZLMediaKit 是通用的流媒体服务器和开发框架，使用者来自各行各业。据作者不完全统计，其中有全球多家大厂、知名的互联网公司、国内排名前列的云服务公司、多家知名的 AI 独角兽公司，以及很多中小型公司和个人开发者。不少公司用在内部系统里，不便公开。

下面这些是可以公开查到的，链接指向它们用到或推荐 ZLMediaKit 的地方。

## 芯片和开发板厂商

| 厂商       | 用途                                                   | 出处                                                                                                                                                                              |
| :--------- | :----------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 瑞芯微     | RKNN 官方示例用 ZLMediaKit 的 C API 处理视频流         | [示例工程](https://github.com/airockchip/rknn-toolkit2/blob/HEAD/rknpu2/examples/rknn_yolov5_demo/CMakeLists.txt)                                                                 |
| 地瓜机器人 | RDK 的摄像头应用把 ZLMediaKit 封装成推流和网页预览模块 | [开发文档](https://github.com/D-Robotics/rdk_doc/blob/HEAD/docs_s/07_Advanced_development/03_multimedia_development/02_multimedia_application/11_sunrise_camera_develop_guide.md) |
| 嘉楠       | K230 的开发文档推荐用 ZLMediaKit 搭建流媒体服务器      | [开发文档](https://github.com/kendryte/k230_rtos_docs/blob/HEAD/zh/app_develop_guide/media/rtsp.md)                                                                               |

## 开源项目

| 项目                                                            | 用途                                                          | 出处                                                                                   |
| :-------------------------------------------------------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| [osgverse](https://github.com/xarray/osgverse)                  | 三维引擎，用 ZLMediaKit 读写 RTSP、RTMP 和 WebRTC 流          | [README](https://github.com/xarray/osgverse#readme)                                    |
| [FastBee](https://github.com/beecue/FastBee)                    | 物联网平台，视频部分用 ZLMediaKit                             | [部署文件](https://github.com/beecue/FastBee/blob/HEAD/docker/data/docker-compose.yml) |
| [wvp-GB28181-pro](https://github.com/648540858/wvp-GB28181-pro) | GB28181 视频平台，用 ZLMediaKit 收流和分发                    | [README](https://github.com/648540858/wvp-GB28181-pro#readme)                          |
| [AKStream](https://github.com/chatop2020/AKStream)              | 视频管理平台，内置 ZLMediaKit，并管理多台服务器               | [README](https://github.com/chatop2020/AKStream#readme)                                |
| [srs-sip](https://github.com/ossrs/srs-sip)                     | SRS 社区的 GB28181 信令服务器，可以选 ZLMediaKit 作媒体服务器 | [源码](https://github.com/ossrs/srs-sip/blob/HEAD/pkg/media/zlm.go)                    |

## 加上你的项目

你也在用 ZLMediaKit 的话，欢迎到 [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511) 留下公司或项目的名字和用途。
