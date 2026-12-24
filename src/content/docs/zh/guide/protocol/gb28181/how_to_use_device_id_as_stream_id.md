---
title: GB28181怎么用设备ID作为流ID
---

为了支持 RTP 流的识别(与摄像头 ID 产生关联), 必须通过 `源地址` 或 `ssrc` 或 `本地端口号` 来区分.

但是在 issue #338 里面有开发者反馈，有些设备不支持设置 ssrc，ssrc 一直为 0.

而源地址端口也会一直变，RTP 推流前 SIP 服务器也不知道摄像头推流端口(甚至 IP 都不知道) 那么区分流只通过源地址也不现实,
因为一个局域网内也可能多个设备, 如果 ZLMediaKit 在公网,那么这些流的 IP 是一致的,而端口是随机的,根本没法跟摄像头 ID 对应起来.

所以为了实现 RTP 推流参数的流 ID 与摄像头 ID 产生关联，就基本只剩下`本地端口号`这条路了，这就意味着一个端口只能接受一个流。

在不指定流 ID 时，ZLMediaKit 的行为跟之前完全一样，单端口支持多流，ssrc 作为 stream id。

如果指定了该端口绑定的流 ID，那么该端口只能接收一路流。

现在通过 [restful api](/zh/guide/media_server/restful_api) 的 `openRtpServer` 接口即可做到，用 `stream_id` 参数传入设备 ID：

```bash
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=34020000001320000001"
# 响应: {"code": 0, "port": 30000}
```

把返回的端口通过 SIP 告知设备，推上来的流即为 `rtp/34020000001320000001`。

如果只能使用单端口，流 ID 仍是十六进制的 ssrc，可以在 `on_publish` hook 中返回 `stream_replace` 字段把它替换为设备 ID（SIP 服务器需要自己维护 ssrc 与设备 ID 的对应关系）。

以下是关键代码（早期版本的截图，仅说明原理，与当前源码不完全一致）：

![image](/images/how_to_use_device_id_as_stream_id_1.png)

![image](/images/how_to_use_device_id_as_stream_id_2.png)

![image](/images/how_to_use_device_id_as_stream_id_3.png)

![image](/images/how_to_use_device_id_as_stream_id_4.png)

![image](/images/how_to_use_device_id_as_stream_id_5.png)

![image](/images/how_to_use_device_id_as_stream_id_6.png)
