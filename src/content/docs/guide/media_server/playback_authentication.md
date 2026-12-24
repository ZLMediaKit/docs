---
title: Implementing Playback Authentication
---

The MediaServer process of ZLMediaKit can be used to implement playback authentication:

![image](/images/playback_authentication_zh.png)

## Explanation

The hook used here is [on_play](/guide/media_server/web_hook_api). RTSP, RTMP, HTTP-FLV, WS-FLV, HTTP-TS, HTTP-fMP4, HLS, WebRTC and SRT playback all trigger it.

Configuration:

```ini
[hook]
enable=1
on_play=http://127.0.0.1:8000/index/hook/on_play
```

ZLMediaKit sends the following POST request to this URL. The part of the play URL after `?` is in `params`:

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

To allow playback, reply with (HTTP status code 200):

```json
{ "code": 0, "msg": "success" }
```

To reject playback, reply with:

```json
{ "code": -1, "msg": "invalid token" }
```

What the player sees:

- Allowed: playback starts. If the stream does not exist yet, `on_stream_not_found` is triggered next, and the player waits for at most `general.maxStreamWaitMS` (default 15000 ms).
- Rejected: an RTMP player receives `NetStream.Play.BadAuth`, RTSP and HTTP-based players receive `401 Unauthorized`.
- The hook server does not respond: each request times out after `hook.timeoutSec` (default 10 s). If it still fails after the retries set by `hook.retry` and `hook.retry_delay`, playback is rejected. With the default configuration this takes about 23 s or more, and the player may time out and disconnect first.

Notes:

- The HLS authentication result is stored in a cookie (valid for 60 s, renewed during playback). There is no new authentication during that time.
- For RTSP playback, if `on_rtsp_realm` returns a non-empty `realm`, the user name and password authentication of `on_rtsp_auth` is used, and `on_play` is not triggered.
- Playback from `127.0.0.1` also needs authentication.

The hook server at the end of the [push authentication](/guide/media_server/push_authentication) page only checks the `token` parameter. Set it for `on_play` to use it for playback authentication.
