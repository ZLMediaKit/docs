---
title: 实现推流鉴权
---

使用 ZLMediaKit 的 MediaServer 进程可以实现推流鉴权：

![image](/images/push_authentication_zh.png)

## 说明

涉及的 hook 是 [on_publish](/zh/guide/media_server/web_hook_api)，rtsp/rtmp/rtp/WebRTC/SRT 推流都会触发。

配置：

```ini
[hook]
enable=1
on_publish=http://127.0.0.1:8000/index/hook/on_publish
```

ZLMediaKit 向该地址 POST 如下请求，推流 url 中 `?` 之后的内容在 `params` 中：

```json
{
  "mediaServerId": "your_server_id",
  "hook_index": 2,
  "app": "live",
  "id": "1-10",
  "ip": "127.0.0.1",
  "originType": 1,
  "originTypeStr": "rtmp_push",
  "params": "token=123456",
  "port": 37362,
  "protocol": "rtmp",
  "schema": "rtmp",
  "stream": "test",
  "vhost": "__defaultVhost__"
}
```

允许推流时回复(HTTP 状态码 200)：

```json
{ "code": 0, "msg": "success" }
```

拒绝推流时回复：

```json
{ "code": -1, "msg": "invalid token" }
```

推流端的表现：

- 允许：正常推流。回复中还可以指定本次推流的转协议参数，见 [Web Hook 接口](/zh/guide/media_server/web_hook_api)。
- 拒绝：rtmp 推流器收到错误信息，rtsp 推流器收到 `401 Unauthorized`。
- hook 服务器无响应：每次请求的超时时间为 `hook.timeoutSec`(默认 10 秒)，按 `hook.retry`、`hook.retry_delay` 重试后仍失败则拒绝，默认配置下约需 23 秒以上，推流端可能先超时断开。
- 推流被主动关闭(例如无人观看时回复 `close`)后，推流端连接断开。推流端异常掉线时，流会保留 `protocol.continue_push_ms`(默认 15000 毫秒)等待重新推流。

## 最小 hook 服务器

只依赖 Python 标准库。推流地址带 `?token=123456` 时放行，例如 `rtmp://127.0.0.1/live/test?token=123456`：

```python
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs

TOKEN = "123456"

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        token = parse_qs(body.get("params", "")).get("token", [""])[0]
        if token == TOKEN:
            reply = {"code": 0, "msg": "success"}
        else:
            reply = {"code": -1, "msg": "invalid token"}
        data = json.dumps(reply).encode()
        self.send_response(200)  # 拒绝时同样返回 200，结果由 code 表达
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```
