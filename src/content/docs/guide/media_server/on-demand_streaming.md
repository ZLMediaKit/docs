---
title: Implement on-demand pull streaming
---

The MediaServer process of ZLMediaKit can be used to implement on-demand pull streaming:

![image](/images/on-demand_streaming_zh.png)

## Explanation

On-demand pull means that the stream is pulled only when someone plays it, and pulling stops when nobody is watching. The hooks used:

- [on_stream_not_found](/guide/media_server/web_hook_api): triggered when the played stream does not exist. Here you call [addStreamProxy](/guide/media_server/restful_api) to pull the stream.
- [on_stream_none_reader](/guide/media_server/web_hook_api): triggered when nobody is watching the stream. Reply with `close` to close the pull.

If `on_play` is also configured, it is triggered first, before the server looks for the stream.

Configuration:

```ini
[hook]
enable=1
on_stream_not_found=http://127.0.0.1:8000/index/hook/on_stream_not_found
on_stream_none_reader=http://127.0.0.1:8000/index/hook/on_stream_none_reader

[general]
# maximum time a player waits for the stream to register, in ms
maxStreamWaitMS=15000
# how long without viewers before on_stream_none_reader is triggered, in ms
streamNoneReaderDelayMS=20000
```

The `on_stream_not_found` request:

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

- Reply `{"code": 0}`: the player keeps waiting. A stream with the same `vhost`, `app` and `stream` must be registered within `maxStreamWaitMS`, and the player then starts playback directly.
- Reply `{"code": 0, "close": true}`: the player is told immediately that the stream does not exist.
- Still no stream at timeout: an RTMP player receives `NetStream.Play.StreamNotFound`, RTSP and HTTP-based players receive 404.

The `on_stream_none_reader` request:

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

- Reply `{"code": 0, "close": true}`: the stream is closed and pulling stops.
- Reply `{"code": 0, "close": false}`: the stream is kept.
- If `protocol.auto_close` is enabled for the stream, it is closed directly when nobody is watching, and the reply is ignored.
- After an HLS player leaves, the time without viewers starts only when its session times out (about 60 s).

## Minimal hook server

It only needs the Python standard library. Change `API`, `SECRET` and `CAMERAS`, then run it. Playing `rtsp://127.0.0.1/live/cam1` now triggers the pull:

```python
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlencode
from urllib.request import urlopen

API = "http://127.0.0.1/index/api"  # HTTP address of ZLMediaKit
SECRET = "035c73f7-bb6b-4889-a715-d9eb2d1925cc"  # api.secret in the configuration file
# app/stream -> pull URL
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
                # pull in a background thread, so the hook returns immediately
                threading.Thread(target=add_stream_proxy, args=(body, url)).start()
            else:
                reply["close"] = True  # no such stream, make the player fail immediately
        elif (self.path == "/index/hook/on_stream_none_reader"
              and f'{body["app"]}/{body["stream"]}' in CAMERAS):
            reply["close"] = True  # close the stream and stop pulling
        data = json.dumps(reply).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```
