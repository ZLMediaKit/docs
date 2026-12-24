---
title: 实现按需推流
---

使用 ZLMediaKit 的 MediaServer 进程可以实现按需推流：

![image](/images/on-demand_push_streaming_zh.png)

## 说明

按需推流是指有人播放时才通知设备推流，无人观看后让它停止推流。涉及的 hook：

- [on_stream_not_found](/zh/guide/media_server/web_hook_api)：播放的流不存在时触发，在此通过你的私有协议通知设备推流。
- [on_stream_none_reader](/zh/guide/media_server/web_hook_api)：流无人观看时触发，回复 `close` 断开推流。

如果还配置了 `on_play`，它会在查找流之前先触发；配置了 `on_publish` 时，设备推流还要通过[推流鉴权](/zh/guide/media_server/push_authentication)。

配置：

```ini
[hook]
enable=1
on_stream_not_found=http://127.0.0.1:8000/index/hook/on_stream_not_found
on_stream_none_reader=http://127.0.0.1:8000/index/hook/on_stream_none_reader

[general]
# 播放器等待流注册的最长时间，单位毫秒
maxStreamWaitMS=15000
# 无人观看多久后触发 on_stream_none_reader，单位毫秒
streamNoneReaderDelayMS=20000
```

`on_stream_not_found` 请求：

```json
{
  "mediaServerId": "your_server_id",
  "hook_index": 136,
  "app": "live",
  "id": "29-26",
  "ip": "127.0.0.1",
  "params": "",
  "port": 37856,
  "protocol": "rtmp",
  "schema": "rtmp",
  "stream": "cam1",
  "vhost": "__defaultVhost__"
}
```

- 回复 `{"code": 0}`：播放器继续等待。设备需在 `maxStreamWaitMS` 内按相同的 `app`、`stream` 推流成功，播放器随即开始播放。
- 回复 `{"code": 0, "close": true}`：例如设备不在线时，让播放器立即收到流不存在。
- 超时仍没有流：rtmp 播放器收到 `NetStream.Play.StreamNotFound`，rtsp 和 http 类播放器收到 404。

`on_stream_none_reader` 请求：

```json
{
  "mediaServerId": "your_server_id",
  "hook_index": 20,
  "app": "live",
  "params": "",
  "schema": "rtmp",
  "stream": "cam1",
  "vhost": "__defaultVhost__"
}
```

- 回复 `{"code": 0, "close": true}`：服务器断开推流连接。设备如果会自动重连，还应同时通知它停止推流。
- 回复 `{"code": 0, "close": false}`：保留该流。
- 如果流开启了 `protocol.auto_close`，无人观看时直接关闭，回复被忽略。
- 设备推流后一直没有人观看，也会触发一次本事件。
- hls 播放器离开后，要等其会话超时(约 60 秒)才开始计算无人观看。

[按需拉流](/zh/guide/media_server/on-demand_streaming) 页面末尾的 hook 服务器可作为起点，把其中调用 `addStreamProxy` 的部分换成通知设备推流的代码。
