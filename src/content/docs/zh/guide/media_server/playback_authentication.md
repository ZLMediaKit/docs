---
title: 实现播放鉴权
---

使用 ZLMediaKit 的 MediaServer 进程可以实现播放鉴权：

![image](/images/playback_authentication_zh.png)

## 说明

涉及的 hook 是 [on_play](/zh/guide/media_server/web_hook_api)，rtsp/rtmp/http-flv/ws-flv/http-ts/http-fmp4/hls/WebRTC/SRT 播放都会触发。

配置：

```ini
[hook]
enable=1
on_play=http://127.0.0.1:8000/index/hook/on_play
```

ZLMediaKit 向该地址 POST 如下请求，播放 url 中 `?` 之后的内容在 `params` 中：

```json
{
  "mediaServerId": "your_server_id",
  "hook_index": 7,
  "app": "live",
  "id": "2-26",
  "ip": "127.0.0.1",
  "params": "token=123456",
  "port": 37372,
  "protocol": "rtmp",
  "schema": "rtmp",
  "stream": "test",
  "vhost": "__defaultVhost__"
}
```

允许播放时回复(HTTP 状态码 200)：

```json
{ "code": 0, "msg": "success" }
```

拒绝播放时回复：

```json
{ "code": -1, "msg": "invalid token" }
```

播放器的表现：

- 允许：开始播放。如果流还不存在，继续触发 `on_stream_not_found`，播放器最多等待 `general.maxStreamWaitMS`(默认 15000 毫秒)。
- 拒绝：rtmp 播放器收到 `NetStream.Play.BadAuth`，rtsp 和 http 类播放器收到 `401 Unauthorized`。
- hook 服务器无响应：每次请求的超时时间为 `hook.timeoutSec`(默认 10 秒)，按 `hook.retry`、`hook.retry_delay` 重试后仍失败则拒绝，默认配置下约需 23 秒以上，播放器可能先超时断开。

注意：

- hls 的鉴权结果保存在 cookie 中(有效期 60 秒，播放期间续期)，期间不会重复鉴权。
- rtsp 播放时，如果 `on_rtsp_realm` 返回了非空的 `realm`，则走 `on_rtsp_auth` 的用户名密码鉴权，不再触发 `on_play`。
- 来自 `127.0.0.1` 的播放同样需要鉴权。

[推流鉴权](/zh/guide/media_server/push_authentication) 页面末尾的 hook 服务器只检查 `token` 参数，把它配置给 `on_play` 即可用于播放鉴权。
