---
title: Implement on-demand push streaming
---

The MediaServer process of ZLMediaKit can be used to implement on-demand push streaming:

![image](/images/on-demand_push_streaming_zh.png)

## Explanation

On-demand push means that the device is told to push only when someone plays the stream, and to stop pushing when nobody is watching. The hooks used:

- [on_stream_not_found](/guide/media_server/web_hook_api): triggered when the played stream does not exist. Here you tell the device to push, over your private protocol.
- [on_stream_none_reader](/guide/media_server/web_hook_api): triggered when nobody is watching the stream. Reply with `close` to disconnect the push.

If `on_play` is also configured, it is triggered first, before the server looks for the stream. When `on_publish` is configured, the push of the device must also pass [push authentication](/guide/media_server/push_authentication).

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

- Reply `{"code": 0}`: the player keeps waiting. The device must push successfully with the same `app` and `stream` within `maxStreamWaitMS`, and the player then starts playback.
- Reply `{"code": 0, "close": true}`: for example when the device is offline, to tell the player immediately that the stream does not exist.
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

- Reply `{"code": 0, "close": true}`: the server closes the push connection. If the device reconnects automatically, also tell it to stop pushing.
- Reply `{"code": 0, "close": false}`: the stream is kept.
- If `protocol.auto_close` is enabled for the stream, it is closed directly when nobody is watching, and the reply is ignored.
- If nobody ever watches after the device pushes, this event is also triggered once.
- After an HLS player leaves, the time without viewers starts only when its session times out (about 60 s).

You can start from the hook server at the end of the [on-demand pulling](/guide/media_server/on-demand_streaming) page. Replace the part that calls `addStreamProxy` with code that tells the device to push.
