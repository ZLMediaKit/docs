---
title: 实现按需拉流
---

使用 ZLMediaKit 的 MediaServer 进程可以实现按需拉流：

![image](/images/on-demand_streaming_zh.png)

## 说明

按需拉流是指有人播放时才去拉流，无人观看后停止拉流。涉及的 hook：

- [on_stream_not_found](/zh/guide/media_server/web_hook_api)：播放的流不存在时触发，在此调用 [addStreamProxy](/zh/guide/media_server/restful_api) 拉流。
- [on_stream_none_reader](/zh/guide/media_server/web_hook_api)：流无人观看时触发，回复 `close` 关闭拉流。

如果还配置了 `on_play`，它会在查找流之前先触发。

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

- 回复 `{"code": 0}`：播放器继续等待。应在 `maxStreamWaitMS` 内让同一 `vhost`、`app`、`stream` 的流注册成功，此时播放器直接开始播放。
- 回复 `{"code": 0, "close": true}`：播放器立即收到流不存在。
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

- 回复 `{"code": 0, "close": true}`：关闭该流，停止拉流。
- 回复 `{"code": 0, "close": false}`：保留该流。
- 如果流开启了 `protocol.auto_close`，无人观看时直接关闭，回复被忽略。
- hls 播放器离开后，要等其会话超时(约 60 秒)才开始计算无人观看。

## 最小 hook 服务器

只依赖 Python 标准库。修改 `API`、`SECRET` 和 `CAMERAS` 后运行，播放 `rtsp://127.0.0.1/live/cam1` 即会触发拉流：

```python
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlencode
from urllib.request import urlopen

API = "http://127.0.0.1/index/api"  # ZLMediaKit 的 http 地址
SECRET = "035c73f7-bb6b-4889-a715-d9eb2d1925cc"  # 配置文件中的 api.secret
# app/stream -> 拉流地址
CAMERAS = {"live/cam1": "rtsp://192.168.1.10/stream1"}

def add_stream_proxy(body, url):
    query = urlencode({"secret": SECRET, "vhost": body["vhost"], "app": body["app"],
                       "stream": body["stream"], "url": url})
    with urlopen(f"{API}/addStreamProxy?{query}", timeout=30) as res:
        print(res.read().decode())

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        reply = {"code": 0}
        if self.path == "/index/hook/on_stream_not_found":
            url = CAMERAS.get(f'{body["app"]}/{body["stream"]}')
            if url:
                # 在后台线程中拉流，让 hook 立即返回
                threading.Thread(target=add_stream_proxy, args=(body, url)).start()
            else:
                reply["close"] = True  # 没有这路流，让播放器立即失败
        elif (self.path == "/index/hook/on_stream_none_reader"
              and f'{body["app"]}/{body["stream"]}' in CAMERAS):
            reply["close"] = True  # 关闭流，停止拉流
        data = json.dumps(reply).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```
