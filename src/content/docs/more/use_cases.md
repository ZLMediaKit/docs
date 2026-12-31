---
title: Use cases
---

ZLMediaKit is a general-purpose streaming media server and development framework, and its users come from all kinds of industries. According to the author's incomplete count, they include several of the world's large technology companies, well-known internet giants, leading cloud service providers in China, several well-known AI unicorns, and many small and medium-sized companies and individual developers. Many companies use it in internal systems that cannot be made public.

The list below starts with those that can be checked in public sources, with links to where they use or recommend ZLMediaKit, followed by those registered by users themselves.

## Chip and development board vendors

| Vendor     | Use                                                                                               | Source                                                                                                                                                                                             |
| :--------- | :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rockchip   | The official RKNN example uses the C API of ZLMediaKit to process video streams                   | [Example project](https://github.com/airockchip/rknn-toolkit2/blob/HEAD/rknpu2/examples/rknn_yolov5_demo/CMakeLists.txt)                                                                           |
| D-Robotics | The camera application of RDK wraps ZLMediaKit as a module for publishing streams and web preview | [Development documentation](https://github.com/D-Robotics/rdk_doc/blob/HEAD/docs_s/07_Advanced_development/03_multimedia_development/02_multimedia_application/11_sunrise_camera_develop_guide.md) |
| Canaan     | The K230 development documentation recommends ZLMediaKit for setting up a streaming media server  | [Development documentation](https://github.com/kendryte/k230_rtos_docs/blob/HEAD/zh/app_develop_guide/media/rtsp.md)                                                                               |

## Open source projects

| Project                                                                                      | Use                                                                                     | Source                                                                                        |
| :------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| [osgverse](https://github.com/xarray/osgverse)                                               | 3D engine that uses ZLMediaKit to read and write RTSP, RTMP and WebRTC streams          | [README](https://github.com/xarray/osgverse#readme)                                           |
| [FastBee](https://github.com/beecue/FastBee)                                                 | IoT platform that uses ZLMediaKit for its video part                                    | [Deployment file](https://github.com/beecue/FastBee/blob/HEAD/docker/data/docker-compose.yml) |
| [wvp-GB28181-pro](https://github.com/648540858/wvp-GB28181-pro)                              | GB28181 video platform that uses ZLMediaKit to receive and distribute streams           | [README](https://github.com/648540858/wvp-GB28181-pro#readme)                                 |
| [AKStream](https://github.com/chatop2020/AKStream)                                           | Video management platform with built-in ZLMediaKit that manages multiple servers        | [README](https://github.com/chatop2020/AKStream#readme)                                       |
| [srs-sip](https://github.com/ossrs/srs-sip)                                                  | GB28181 signaling server of the SRS community. ZLMediaKit can be chosen as media server | [Source code](https://github.com/ossrs/srs-sip/blob/HEAD/pkg/media/zlm.go)                    |
| [Nanexus Media Signing Gateway](https://github.com/Nanexus-AI/nanexus-media-signing-gateway) | Prototype gateway that adds ONVIF signatures to the video of RTSP cameras               | [README](https://github.com/Nanexus-AI/nanexus-media-signing-gateway#readme)                  |
| [Koogua Cloud Classroom](https://github.com/xiaochong0302/course-tencent-cloud)              | Online education system. The LAN edition uses ZLMediaKit to live stream courses         | [Registration](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1084027480)   |
| [StreamNode-GB28181](https://github.com/chatop2020/StreamNode-GB28181)                       | Streaming media management API platform, not updated since 2021                         | [README](https://github.com/chatop2020/StreamNode-GB28181#readme)                             |
| [ZLMediaKit.Autogen](https://github.com/malegend/ZLMediaKit.Autogen)                         | C# wrapper of the ZLMediaKit C API                                                      | [Registration](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1125654413)   |

## Registered by users

The entries below come from [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511) and were registered by the users themselves. They have only been grouped and shortened here, and have not been verified one by one. Click the year to see the original text. The list does not mean that these companies have a partnership with this project. To correct or remove an entry, leave a comment in issue #511.

### Live streaming, education and audio/video processing

- **Jiangsu Jinling Sports Technology Co., Ltd.:** DingTalk live streaming and playback of the Hangzhou Asian Games. 10 servers pull streams from cameras and encoders; in tests, a single server can pull 400 streams and record them to MP4 ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1759055294))
- **Chengdu Aureus Vision Technology Co., Ltd.:** IPTV and OTT systems for residential communities and hotels ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-865704136))
- **Boden AI:** Real-time super-resolution, frame interpolation and denoising of live and video streams ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-741738395))
- **Beijing Zhongtian Haojing Technology Co., Ltd.:** Cloud rendering for a 3D engine, pushing the screen of desktop software to the browser over WebRTC ([2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1888353739))
- **BONC:** Stream publishing for digital humans ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1778574212))
- **Yantai IRay Technology Co., Ltd.:** Converged media cloud platform ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1030968867))
- **Colorlight:** Distributed operator workstation system (in incubation) that uses RTSP to publish and pull streams ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1692961643))
- **Jianwei Digital Technology (Chongqing) Co., Ltd.:** Video stream platform for aggregation, transcoding, annotation and relaying ([2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2099593984))

### IoT platforms and smart devices

- **JetLinks:** Video center of the JetLinks Enterprise Edition IoT platform ([2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-3034985490))
- **Shenzhen Yingchuang Wanlian Technology Co., Ltd.:** Hummingbird IoT Platform ([2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2559076278))
- **NIC Technologies (Russia):** A new line of network cameras under development ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1515754063))
- **Nanjing Yunxing Shuzhi Information Technology Co., Ltd.:** AI box and server software that shows the original picture and the AI-analyzed picture at the same time ([2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2789612484))
- **Uni-Ubi:** Video analysis terminal ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1521386509))
- **JuTu Network:** 1U streaming media server appliance based on the RK3568 chip ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1809896408))
- **PUSDN (Parallel Universe Software Developer Network):** Streaming media service of a low-code platform ([2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-2469746615))

### Drones, transportation and logistics

- **STO Express:** Logistics monitoring and parcel detection system based on visual recognition ([2025](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-3569003257))
- **Baidu:** AIR cloud platform that connects 100 traffic cameras for incident detection ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1759860342))
- **Nanjing Shenhu Technology Co., Ltd.:** 5G-based drone inspection system with HD live streaming, recording and playback ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-735529777))
- **GDU:** Video access platform for the protection of the Yangtze River, with about 200 devices connected ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1294390595))
- **Shenzhen Jimi IoT Co., Ltd.:** Fleet management platform "Tuqiang Online" ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1306841750))
- **Jiangsu Changtian Zhiyuan Transportation Technology Co., Ltd.:** Pulls RTSP streams on demand and converts them to play live video and recordings on web pages ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1562968373))

### Agriculture, environmental protection and public services

- **Chongqing Kundian Technology Co., Ltd.:** Smart farm system where users can view the farm remotely in a mini program and an app, with more than 4,000 GB28181 devices connected ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1042574839))
- **Shenyang Shuangjie Network Technology Group Co., Ltd.:** Campus food safety supervision, where parents and teachers can watch a live stream of the canteen kitchen ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1133522875))
- **Beijing Guanchuan Technology Co., Ltd.:** Remote viewing, VOD and recording for cultural relic protection and smart campuses ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1206490940))
- **Guangzhou Wind Rain Thunder Technology Co., Ltd.:** Monitoring of disasters in the field ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-920542476))
- **Inspur Software Technology Co., Ltd.:** Monitoring of water conservancy facilities ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1120091348))
- **Chongqing Huanwenwen Technology Co., Ltd.:** Smart environmental protection management system that uses AI to analyze video of wastewater, waste gas and solid waste ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-967909711))
- **Shandong Weitu Digital Technology:** Management platform for smart chemical industrial parks and workplace safety in enterprises ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1730891183))
- **AthenaEyes:** Video surveillance platform for designated medical insurance institutions ([2026](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-7571843102))
- **Xi'an Aiming Network Technology Co., Ltd.:** Video platform for a market supervision system ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1560454059))
- **Beijing Digital ZhiTong Technology Co., Ltd.:** Video platform for urban management that supports GB28181, JT808, JT1078 and other access methods ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-823722327))

### GB28181 and video surveillance

- **Baidu:** Security streaming media cluster that connects 2,000 city cameras ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-799206061))
- **China Telecom Digital City Technology Co., Ltd.:** GB28181 video surveillance platform that connects more than 2,000 cameras ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1432622992))
- **Sugon Cloud Computing:** GB28181 video aggregation platform ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1866223594))
- **Runjian:** Foundation of a monitoring platform ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1778595480))
- **Shanghai Cache Hit Technology Co., Ltd.:** Body camera cloud platform that transmits RTSP and H265 video streams ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-989974205))
- **Wuhan Dongzhi Technology Co., Ltd.:** Video cloud platform that pushes the picture of cameras on internal networks to the internet ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-985193703))
- **Shanghai Xiling Information Technology Co., Ltd.:** GB28181 video gateway ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1296242055))
- **Shanghai Xiling Technology Co., Ltd.:** GB28181 access platform ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-723004883))
- **Shenzhen Jinzhilingxuan Vision Technology Co., Ltd.:** Access over GB28181 and private protocols ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-909940710))
- **Jinan Luke Safety Equipment Co., Ltd.:** Video surveillance platform with recording, playback and preview ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1612573560))
- **Shanghai Dingang Technology:** Video surveillance platform that connects Hikvision, Dahua and private protocol devices, with forwarding, preview, playback and snapshots ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1643514396))
- **Suzhou Anruan Information Technology Co., Ltd.:** Video aggregation and intelligent analysis ([2024](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1996210611))
- **Huake Intelligent:** Collects video from GB28181 devices for behavior analysis ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1865493589))
- **Chongqing Sbishi Software Technology Co., Ltd.:** Pulls GB28181 streams on demand and converts them to play on web pages ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1592310413))
- **Guangzhou Fengyun Information Technology Co., Ltd.:** Video platform based on WVP ([2023](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1586788370))
- **Nanjing Dasu Technology Co., Ltd.:** Video platform based on WVP ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-701127169))
- **Northern Laser Research Institute Co., Ltd. Guangxi Branch:** Real-time preview of the cameras in the company and the data center ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-705920182))
- **Chongqing Fupeihe Technology Co., Ltd.:** Low-latency real-time video preview ([2021](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-981237018))
- **Yantai Miaodun IoT Technology Co., Ltd.:** Remote video preview ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1125655238))

### Others

- **Goose Factory:** Only the name was registered ([2020](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-701124586))
- **Hangzhou Xiling Information Technology Co., Ltd.:** Video access platform. There was no product yet at the time of registration ([2022](https://github.com/ZLMediaKit/ZLMediaKit/issues/511#issuecomment-1321761247))

## Add your project

If you also use ZLMediaKit, you are welcome to leave the name of your company and an introduction to the related project in [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511) to endorse this project. Thank you for your support!
