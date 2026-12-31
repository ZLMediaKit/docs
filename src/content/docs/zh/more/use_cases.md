---
title: 使用案例
---

ZLMediaKit 是通用的流媒体服务器和开发框架，使用者来自各行各业。据作者不完全统计，其中有全球多家大厂、知名的互联网巨头、国内排名前列的云服务公司、多家知名的 AI 独角兽公司，以及很多中小型公司和个人开发者。不少公司用在内部系统里，不便公开。

下面先列出可以公开查到的，链接指向它们用到或推荐 ZLMediaKit 的地方，再列出使用者自己登记的。

## 芯片和开发板厂商

| 厂商       | 用途                                                   | 出处                                                                                                                                                                              |
| :--------- | :----------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 瑞芯微     | RKNN 官方示例用 ZLMediaKit 的 C API 处理视频流         | [示例工程](https://github.com/airockchip/rknn-toolkit2/blob/HEAD/rknpu2/examples/rknn_yolov5_demo/CMakeLists.txt)                                                                 |
| 地瓜机器人 | RDK 的摄像头应用把 ZLMediaKit 封装成推流和网页预览模块 | [开发文档](https://github.com/D-Robotics/rdk_doc/blob/HEAD/docs_s/07_Advanced_development/03_multimedia_development/02_multimedia_application/11_sunrise_camera_develop_guide.md) |
| 嘉楠       | K230 的开发文档推荐用 ZLMediaKit 搭建流媒体服务器      | [开发文档](https://github.com/kendryte/k230_rtos_docs/blob/HEAD/zh/app_develop_guide/media/rtsp.md)                                                                               |

## 开源项目

| 项目                                                                                         | 用途                                                          | 出处                                                                                    |
| :------------------------------------------------------------------------------------------- | :------------------------------------------------------------ | :-------------------------------------------------------------------------------------- |
| [osgverse](https://github.com/xarray/osgverse)                                               | 三维引擎，用 ZLMediaKit 读写 RTSP、RTMP 和 WebRTC 流          | [README](https://github.com/xarray/osgverse#readme)                                     |
| [FastBee](https://github.com/beecue/FastBee)                                                 | 物联网平台，视频部分用 ZLMediaKit                             | [部署文件](https://github.com/beecue/FastBee/blob/HEAD/docker/data/docker-compose.yml)  |
| [wvp-GB28181-pro](https://github.com/648540858/wvp-GB28181-pro)                              | GB28181 视频平台，用 ZLMediaKit 收流和分发                    | [README](https://github.com/648540858/wvp-GB28181-pro#readme)                           |
| [AKStream](https://github.com/chatop2020/AKStream)                                           | 视频管理平台，内置 ZLMediaKit，并管理多台服务器               | [README](https://github.com/chatop2020/AKStream#readme)                                 |
| [srs-sip](https://github.com/ossrs/srs-sip)                                                  | SRS 社区的 GB28181 信令服务器，可以选 ZLMediaKit 作媒体服务器 | [源码](https://github.com/ossrs/srs-sip/blob/HEAD/pkg/media/zlm.go)                     |
| [Nanexus Media Signing Gateway](https://github.com/Nanexus-AI/nanexus-media-signing-gateway) | 给 RTSP 摄像机的视频加上 ONVIF 签名的网关原型                 | [README](https://github.com/Nanexus-AI/nanexus-media-signing-gateway#readme)            |
| [酷瓜云课堂](https://github.com/xiaochong0302/course-tencent-cloud)                          | 在线教育系统，局域网版用 ZLMediaKit 直播课程                  | [登记内容](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1084027480) |
| [StreamNode-GB28181](https://github.com/chatop2020/StreamNode-GB28181)                       | 流媒体管理接口平台，2021 年后没有更新                         | [README](https://github.com/chatop2020/StreamNode-GB28181#readme)                       |
| [ZLMediaKit.Autogen](https://github.com/malegend/ZLMediaKit.Autogen)                         | ZLMediaKit C API 的 C# 封装                                   | [登记内容](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1125654413) |

## 使用者登记

下面的内容来自 [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511)，由使用者自己登记，这里只做了归类和缩写，没有逐一核实。点击年份可以查看原文。名单不代表这些公司和本项目有合作关系。需要更正或移除，请在 issue #511 留言。

### 直播、教育和音视频处理

- **江苏金陵体育科技有限公司：** 杭州亚运会的钉钉直播和回放。用 10 台服务器拉取摄像头和编码器的流，单台测试可以支持 400 路拉流并录制成 MP4（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1759055294)）
- **成都奥瑞视讯科技有限公司：** 社区、酒店的 IPTV 系统和 OTT 系统（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-865704136)）
- **宁波博登智能科技有限责任公司：** 直播和视频流的实时超分辨率、插帧和去噪（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-741738395)）
- **北京中天灏景科技有限公司：** 三维引擎云渲染，用 WebRTC 把桌面软件的画面推送到浏览器（[2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1888353739)）
- **东方国信：** 数字人的推流（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1778574212)）
- **烟台艾睿光电科技有限公司：** 融合媒体云平台（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1030968867)）
- **卡莱特：** 分布式坐席系统（孵化中），使用 RTSP 推流和拉流（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1692961643)）
- **鉴微数字科技（重庆）有限公司：** 视频流平台，用于汇聚、转码、标注和转推（[2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2099593984)）

### 物联网平台和智能设备

- **重庆旱獭信息技术有限公司：** JetLinks 企业版物联网平台的视频中心（[2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-3034985490)）
- **深圳赢创万联科技有限公司：** 蜂鸟物联网平台（[2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2559076278)）
- **НИЦ Технологии（NIC Technologies，俄罗斯）：** 开发中的新网络摄像机产品线（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1515754063)）
- **南京云行数智信息技术有限公司：** AI 盒子和服务器软件，同时展示原始画面和 AI 分析后的画面（[2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2789612484)）
- **杭州宇泛智能科技有限公司：** 视频分析终端（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1521386509)）
- **聚图网络：** 1U 规格的流媒体服务器终端，使用 RK3568 芯片（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1809896408)）
- **PUSDN（平行宇宙软件开发者网）：** 低代码平台的流媒体服务（[2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2469746615)）

### 无人机、交通和物流

- **申通快递：** 基于视觉识别的物流监控和包裹检测系统（[2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-3569003257)）
- **百度：** AIR 云平台，接入 100 路交通摄像头，用于事件检测（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1759860342)）
- **南京神虎科技有限公司：** 基于 5G 的无人机巡检系统，支持高清直播、录制和回放（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-735529777)）
- **普宙科技有限公司：** 长江保护的视频接入平台，接入约 200 台设备（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1294390595)）
- **深圳市几米物联有限公司：** 车队管理平台“途强在线”（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1306841750)）
- **江苏长天智远交通科技有限公司：** 按需拉取 RTSP 流，转换后在网页上播放实时画面和回放（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1562968373)）

### 农业、环保和公共服务

- **重庆坤典科技有限公司：** 智慧农场系统，用户可以在小程序和 App 里远程查看农场，已接入 4000 多台国标设备（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1042574839)）
- **沈阳双杰网络科技集团有限公司：** 校园食品安全监管，家长和老师可以看到食堂后厨的直播（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1133522875)）
- **北京观川科技有限公司：** 文物保护和智慧校园的远程查看、点播和录播（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1206490940)）
- **广州风雨雷科技有限公司：** 野外灾害监测（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-920542476)）
- **浪潮软件科技有限公司：** 水利设施监控（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1120091348)）
- **重庆环问问科技有限公司：** 智慧环保管理系统，用 AI 分析废水、废气和固体废物的视频（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-967909711)）
- **山东微图数字科技：** 智慧化工园区和企业安全生产管理平台（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1730891183)）
- **智慧眼科技股份有限公司：** 医保定点机构的视频监控平台（[2026](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-7571843102)）
- **西安爱铭网络科技有限公司：** 市场监管系统的视频平台（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1560454059)）
- **北京数字智通科技有限公司：** 城市管理的视频平台，支持 GB28181、JT808、JT1078 等多种接入方式（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-823722327)）

### GB28181 和视频监控

- **百度：** 安防流媒体集群，接入 2000 路城市摄像头（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-799206061)）
- **中电信数字城市科技有限公司：** GB28181 视频监控平台，接入 2000 多个摄像头（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1432622992)）
- **曙光云计算集团有限公司：** GB28181 视频汇聚平台（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1866223594)）
- **润建：** 监控平台的底座（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1778595480)）
- **上海缓存命中科技有限公司：** 执法仪云平台，传输 RTSP 和 H265 视频流（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-989974205)）
- **武汉东智科技股份有限公司：** 视频云平台，把内网摄像机的画面推送到互联网（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-985193703)）
- **上海熙菱信息技术有限公司：** GB28181 视频网关（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1296242055)）
- **上海熙凌科技股份有限公司：** GB28181 接入平台（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-723004883)）
- **深圳金智凌轩视讯技术有限公司：** GB28181 和私有协议的接入（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-909940710)）
- **济南鲁科安全设备有限公司：** 视频监控平台，支持录像、回放和预览（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1612573560)）
- **上海顶昂科技：** 视频监控平台，对接海康、大华和私有协议的设备，支持转发、预览、回放和截图（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1643514396)）
- **苏州安软信息科技有限公司：** 视频汇聚和智能分析（[2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1996210611)）
- **华科智能：** 采集 GB28181 设备的视频，用于行为分析（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1865493589)）
- **重庆斯碧仕软件技术有限公司：** 按需拉取 GB28181 流，转换后在网页上播放（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1592310413)）
- **广州烽云信息科技有限公司：** 基于 WVP 的视频平台（[2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1586788370)）
- **南京达素科技有限责任公司：** 基于 WVP 的视频平台（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-701127169)）
- **北方激光研究院有限公司广西分公司：** 公司和数据中心的摄像头实时预览（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-705920182)）
- **重庆富沛和科技有限公司：** 低延迟的实时视频预览（[2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-981237018)）
- **烟台淼盾物联技术有限公司：** 远程视频预览（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1125655238)）

### 其他

- **Goose 厂：** 只登记了名字（[2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-701124586)）
- **杭州熙菱信息技术有限公司：** 视频接入平台，登记时还没有产品（[2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1321761247)）

## 加上你的项目

你也在用 ZLMediaKit 的话，欢迎到 [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511) 留下公司的名字和相关项目介绍，为本项目背书，感谢支持！
