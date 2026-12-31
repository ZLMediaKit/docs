---
title: Use cases
---

ZLMediaKit is a general-purpose streaming media server and development framework, and its users come from all kinds of industries. According to the author's incomplete count, they include several of the world's large technology companies, well-known internet companies, leading cloud service providers in China, several well-known AI unicorns, and many small and medium-sized companies and individual developers. Many companies use it in internal systems that cannot be made public.

The ones below can be checked in public sources. The links point to where they use or recommend ZLMediaKit.

## Chip and development board vendors

| Vendor     | Use                                                                                               | Source                                                                                                                                                                                             |
| :--------- | :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rockchip   | The official RKNN example uses the C API of ZLMediaKit to process video streams                   | [Example project](https://github.com/airockchip/rknn-toolkit2/blob/HEAD/rknpu2/examples/rknn_yolov5_demo/CMakeLists.txt)                                                                           |
| D-Robotics | The camera application of RDK wraps ZLMediaKit as a module for publishing streams and web preview | [Development documentation](https://github.com/D-Robotics/rdk_doc/blob/HEAD/docs_s/07_Advanced_development/03_multimedia_development/02_multimedia_application/11_sunrise_camera_develop_guide.md) |
| Canaan     | The K230 development documentation recommends ZLMediaKit for setting up a streaming media server  | [Development documentation](https://github.com/kendryte/k230_rtos_docs/blob/HEAD/zh/app_develop_guide/media/rtsp.md)                                                                               |

## Open source projects

| Project                                                         | Use                                                                                     | Source                                                                                        |
| :-------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| [osgverse](https://github.com/xarray/osgverse)                  | 3D engine that uses ZLMediaKit to read and write RTSP, RTMP and WebRTC streams          | [README](https://github.com/xarray/osgverse#readme)                                           |
| [FastBee](https://github.com/beecue/FastBee)                    | IoT platform that uses ZLMediaKit for its video part                                    | [Deployment file](https://github.com/beecue/FastBee/blob/HEAD/docker/data/docker-compose.yml) |
| [wvp-GB28181-pro](https://github.com/648540858/wvp-GB28181-pro) | GB28181 video platform that uses ZLMediaKit to receive and distribute streams           | [README](https://github.com/648540858/wvp-GB28181-pro#readme)                                 |
| [AKStream](https://github.com/chatop2020/AKStream)              | Video management platform with built-in ZLMediaKit that manages multiple servers        | [README](https://github.com/chatop2020/AKStream#readme)                                       |
| [srs-sip](https://github.com/ossrs/srs-sip)                     | GB28181 signaling server of the SRS community. ZLMediaKit can be chosen as media server | [Source code](https://github.com/ossrs/srs-sip/blob/HEAD/pkg/media/zlm.go)                    |

## Add your project

If you also use ZLMediaKit, you are welcome to leave the name of your company or project and how you use it in [issue #511](https://github.com/ZLMediaKit/ZLMediaKit/issues/511).
