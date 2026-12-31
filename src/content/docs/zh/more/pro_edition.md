---
title: 闭源专业版
---

[闭源专业版](https://github.com/xia-chu/zlmediakit-pro)以最新的开源代码为基础，增加了下面这些功能。详情请联系 <1213642868@qq.com>。

## 音视频转码

- 音视频任意互转，包括 H265、H264、Opus、G711、AAC、G722、G722.1、MP3、SVAC、VP8、VP9、AV1 等
- 用配置文件设置转码，可以指定比特率、编码格式等参数
- 用 HTTP API 动态增减转码，可以指定比特率、分辨率倍数、编码格式、滤镜等参数
- 硬件和软件转码自动选择
- 按需转码，有人观看才转码。透明转码模式下，业务代码不用改
- 负载过高时主动降低帧率，不花屏
- 支持滤镜，可以叠加 OSD 文字、logo 角标等
- 支持编解码和滤镜全部在 GPU 上完成，避免显存和内存之间频繁拷贝

## JT1078 部标

- 接收 JT1078 推流并转换成其他协议，自动适应音视频共享 seq 和单独 seq 两种模式
- 支持 JT1078 级联和对讲
- 接口、端口和用法与 GB28181 一致，保持兼容
- 支持 H264、H265、G711、AAC、MP3、G721、G722、G723、G729、G726、ADPCM 等编码

## IPTV

- 拉取 RTSP-TS、HLS、HTTP-TS、RTP 组播、UDP 组播的流。TS 透传模式不用解复用，直接转成 RTSP-TS、HLS、HTTP-TS、SRT
- 接收 RTSP-TS、SRT、RTP-TS 推流，同样支持 TS 透传
- 也可以把 TS 解复用后，再转成 RTSP、RTMP、FLV、HTTP-TS、HLS、HLS-fMP4、MP4、fMP4、WebRTC 等协议

## S3 云存储

- 录像从内存直接写入 S3、MinIO，避开本地文件 IO 的瓶颈
- 通过 ZLMediaKit 的 HTTP 服务下载和点播云存储里的文件
- 遍历云存储里的文件，生成网页目录

## WebRTC 集群

- 支持 RTC 流量代理。用 Kubernetes 部署时，信令和媒体流量可能会到不同的 pod，这个功能用来解决这个问题

## AI 推理

- YOLO 推理插件，支持人员、车辆等目标的识别和跟踪，支持多边形布防和 OCR，可以用 C++ 和 Python 混合开发插件
- 支持 TensorRT 推理，全程 CUDA 加速
- 支持 ONNX Runtime 推理，可以用 CPU 或 GPU
- 支持昇腾 CANN 加速推理
- Python 插件可以调用 C++ 接口操作流媒体，并在当前画面上绘制

## WebRTC 语音聊天室

- MCU 多人语音聊天室。混音前消除背景噪声，静音的人不参与混音，适合 SFU 方案撑不住的超大规模聊天室
- 支持 100 人连麦、上千人旁听
