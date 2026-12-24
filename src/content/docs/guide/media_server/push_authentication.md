---
title: Implementing Push Streaming Authentication
---

The MediaServer process of ZLMediaKit can be used to implement push authentication:

![image](/images/push_authentication_zh.png)

## Explanation

The hook used here is [on_publish](/guide/media_server/web_hook_api). RTSP, RTMP, RTP, WebRTC and SRT pushes all trigger it.

Configuration:

```ini
[hook]
enable=1
on_publish=http://127.0.0.1:8000/index/hook/on_publish
```

ZLMediaKit sends the following POST request to this URL. The part of the push URL after `?` is in `params`:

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

To allow the push, reply with (HTTP status code 200):

```json
{ "code": 0, "msg": "success" }
```

To reject the push, reply with:

```json
{ "code": -1, "msg": "invalid token" }
```

What the publisher sees:

- Allowed: the push works normally. The reply can also set the protocol conversion parameters of this push, see [Web Hook](/guide/media_server/web_hook_api).
- Rejected: an RTMP publisher receives an error message, an RTSP publisher receives `401 Unauthorized`.
- The hook server does not respond: each request times out after `hook.timeoutSec` (default 10 s). If it still fails after the retries set by `hook.retry` and `hook.retry_delay`, the push is rejected. With the default configuration this takes about 23 s or more, and the publisher may time out and disconnect first.
- After the server closes a push (for example, you reply `close` when nobody is watching), the publisher connection is closed. When the publisher disconnects unexpectedly, the stream is kept for `protocol.continue_push_ms` (default 15000 ms) to wait for a new push.

## Minimal hook server

It only needs the Python standard library. It allows the push when the push URL has `?token=123456`, for example `rtmp://127.0.0.1/live/test?token=123456`:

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
        self.send_response(200)  # also return 200 on rejection, code carries the result
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```
