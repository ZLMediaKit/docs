---
title: Commercial edition
---

The [commercial edition](https://github.com/xia-chu/zlmediakit-pro) is closed source. It is based on the latest open source code and adds the features below. For details, contact <1213642868@qq.com>.

## Audio and video transcoding

- Transcoding between any audio and video formats, including H265, H264, Opus, G711, AAC, G722, G722.1, MP3, SVAC, VP8, VP9, AV1 and others
- Set up transcoding in the config file. You can specify the bitrate, codec and other parameters
- Add and remove transcoding at run time through the HTTP API. You can specify the bitrate, resolution scale, codec, filters and other parameters
- Hardware or software transcoding is selected automatically
- On-demand transcoding: transcode only when someone is watching. In transparent transcoding mode, your application code does not need to change
- Lowers the frame rate on its own when the load is too high, without visual artifacts
- Filters are supported, for example to overlay OSD text or a logo
- Decoding, encoding and filters can all run on the GPU, which avoids frequent copies between GPU memory and system memory

## JT1078 (Chinese vehicle video standard)

- Receives JT1078 published streams and converts them to other protocols. It adapts automatically to both modes: audio and video sharing one sequence number, or using separate ones
- Supports JT1078 cascading and two-way talk
- The APIs, ports and usage are the same as for GB28181 and stay compatible with it
- Supports H264, H265, G711, AAC, MP3, G721, G722, G723, G729, G726, ADPCM and other codecs

## IPTV

- Pulls RTSP-TS, HLS, HTTP-TS, RTP multicast and UDP multicast streams. TS pass-through mode needs no demuxing and converts directly to RTSP-TS, HLS, HTTP-TS and SRT
- Receives RTSP-TS, SRT and RTP-TS published streams, also with TS pass-through
- You can also demux TS and then convert it to RTSP, RTMP, FLV, HTTP-TS, HLS, HLS-fMP4, MP4, fMP4, WebRTC and other protocols

## S3 cloud storage

- Writes recordings from memory directly to S3 or MinIO, which avoids the bottleneck of local file IO
- Download and play on demand files in cloud storage through the HTTP server of ZLMediaKit
- Lists the files in cloud storage and generates web directory pages

## WebRTC cluster

- Supports RTC traffic proxying. When deployed with Kubernetes, signaling and media traffic may reach different pods. This feature solves that problem

## AI inference

- YOLO inference plugin that recognizes and tracks targets such as people and vehicles, with polygon detection zones and OCR. Plugins can be developed with a mix of C++ and Python
- Supports TensorRT inference with CUDA acceleration all the way
- Supports ONNX Runtime inference on CPU or GPU
- Supports accelerated inference with Ascend CANN
- Python plugins can call C++ interfaces to control streams and draw on the current picture

## WebRTC voice chat room

- MCU voice chat room for many people. Background noise is removed before mixing, and silent participants are not mixed. It suits very large chat rooms that an SFU design cannot handle
- Supports 100 speakers and over a thousand listeners
