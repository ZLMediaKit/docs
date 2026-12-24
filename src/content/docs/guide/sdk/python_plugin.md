---
title: Python plugin
---

MediaServer can embed a Python interpreter and load a Python module. When an event happens on the server, it calls the function with the matching name in the module directly. Use this for authentication, on-demand pull, custom HTTP APIs and other business logic, without deploying a separate [Web Hook](/guide/media_server/web_hook_api) service.

The plugin belongs only to the MediaServer program (the `server` directory). It has nothing to do with the [C API](/guide/sdk/c_api).

## Build

You can also download a ready-made program: versions with `Python` in the name have this feature turned on. See [Download Prebuilt Binaries](/guide/install/start#_10-download-prebuilt-binaries).

To build it yourself, you need the Python3 development package (such as `python3-dev`) and the `3rdpart/pybind11` submodule. The cmake option `ENABLE_PYTHON` is disabled by default:

```bash
cd ZLMediaKit
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_PYTHON=ON -DPython3_EXECUTABLE=$(which python3)
cmake --build . -j
```

`dockerfile_py` in the root of the source code builds an image with the Python plugin. The image uses the `mk_plugin` plugin provided by [pymkui](https://github.com/ZLMediaKit/pymkui).

## Enable the plugin

Set the module name (without `.py`) in the configuration file:

```ini
[python]
plugin=mk_auth
```

The module is searched by the `import` rules of Python:

- If the environment variable `PYTHONPATH` is set, it is used.
- If it is not set, MediaServer automatically sets it to two directories below the directory of the executable: `python` and `pymkui/backend`.

```bash
PYTHONPATH=/path/to/plugins ./MediaServer -c config.ini
```

If `systemd` manages the service, set the environment variable in the `[Service]` section:

```ini
[Service]
Environment="PYTHONPATH=/path/to/plugins"
ExecStart=/opt/zlm/MediaServer -c /opt/zlm/config.ini
```

The plugin is loaded only once, when MediaServer starts. Restart the server after you change the plugin or `python.plugin`. If loading fails, the log prints `Python exception:...` and the server keeps running. If the error is `ModuleNotFoundError`, check `PYTHONPATH`.

The plugin calls ZLMediaKit through the built-in module `mk_loader`. This module exists only in the interpreter embedded in MediaServer.

## Example: push authentication by token

`mk_auth.py`:

```python
from urllib.parse import parse_qs

import mk_loader

TOKEN = "123456"
LOG_INFO = 2  # 0:trace 1:debug 2:info 3:warn 4:error


def log(msg: str) -> None:
    mk_loader.log(LOG_INFO, __file__, 0, "mk_auth", msg)


def on_start() -> None:
    log("plugin loaded, http.port=" + mk_loader.get_config("http.port"))


def on_exit() -> None:
    log("plugin exit")


def on_publish(type: str, args: dict, invoker, sender: dict) -> bool:
    token = parse_qs(args["params"]).get("token", [""])[0]
    err = "" if token == TOKEN else "invalid token"
    log(f"{type} {args['app']}/{args['stream']} from {sender['peer_ip']}: {err or 'allow'}")
    # The authentication result must be returned through the invoker; an empty err means allow, the dict overrides [protocol] settings
    mk_loader.publish_auth_invoker_do(invoker, err, {})
    return True  # True means handled, the on_publish web hook is not triggered


def on_media_changed(is_register: bool, sender) -> bool:
    log(f"{sender.getSchema()} {sender.getUrl()} {'register' if is_register else 'unregister'}")
    return False  # False means continue with the web hook
```

```bash
# Push allowed
ffmpeg -re -i test.mp4 -c copy -f flv "rtmp://127.0.0.1/live/test?token=123456"
# Push rejected, ffmpeg reports Server error: invalid token
ffmpeg -re -i test.mp4 -c copy -f flv "rtmp://127.0.0.1/live/test?token=bad"
```

## Example: pull a stream on demand

When a player requests a stream that does not exist, `on_stream_not_found` is triggered. You can add a pull proxy there. After the pull succeeds, the player starts to play automatically:

```python
import mk_loader

PULL_URLS = {
    "live/cam1": "rtsp://192.168.1.10/stream1",
}


def on_stream_not_found(args: dict, sender: dict, close_player) -> bool:
    url = PULL_URLS.get(f"{args['app']}/{args['stream']}")
    if not url:
        return False  # Not handled, continue with the web hook

    def on_result(err: str, key: str) -> None:
        mk_loader.log(2, __file__, 0, "on_result", f"{key} {err or 'success'}")

    mk_loader.add_stream_proxy(
        args["vhost"], args["app"], args["stream"], url, on_result,
        retry_count=3, timeout_sec=10, opt={"auto_close": True},
    )
    return True
```

With `auto_close`, the stream is closed automatically when nobody is watching. The player waits up to `general.maxStreamWaitMS` (15 s by default); after that, playback fails.

## Example: switch to a backup address when a pull fails

Every failure of a pull proxy triggers `on_player_proxy_failed`. Set another address there, and the proxy uses it for the next retry:

```python
import mk_loader

BACKUP_URLS = {
    "live/cam1": ["rtsp://192.168.1.10/stream1", "rtsp://192.168.1.11/stream1"],
}


def on_player_proxy_failed(url: str, tuple, ex) -> bool:
    urls = BACKUP_URLS.get(f"{tuple.app}/{tuple.stream}", [])
    if url not in urls:
        return False
    # Switch to the next address in the list; start again after the last one
    next_url = urls[(urls.index(url) + 1) % len(urls)]
    mk_loader.update_stream_proxy(tuple.vhost, tuple.app, tuple.stream, next_url)
    return True
```

The `retry_count` of the pull proxy must be `-1` (the default, unlimited retries) or large enough. When the retries are used up, the proxy is deleted and a new address has no effect. If you add the proxy through the API, you also need `force=1`; without it, the proxy is deleted when the first pull fails.

## Example: extend the HTTP API

`set_fastapi` connects a [FastAPI](https://fastapi.tiangolo.com) application to the http server of MediaServer. Both share the same port, and you do not need another process. First install the dependencies for the Python that MediaServer uses: `pip install fastapi httpx`.

`mk_http.py`:

```python
import asyncio
import threading

import httpx
import mk_loader
from fastapi import FastAPI, Request
from starlette.routing import Match

app = FastAPI()
loop = asyncio.new_event_loop()


@app.post("/index/pyapi/echo")
async def echo(request: Request):
    return {"code": 0, "data": await request.json()}


@app.get("/index/pyapi/streams")
async def streams():
    # Call a built-in ZLMediaKit API and process the result
    url = f"http://127.0.0.1:{mk_loader.get_config('http.port')}/index/api/getMediaList"
    async with httpx.AsyncClient(timeout=5) as client:
        res = await client.get(url, params={"secret": mk_loader.get_config("api.secret")})
    names = {f"{x['app']}/{x['stream']}" for x in res.json().get("data", [])}
    return {"code": 0, "data": sorted(names)}


# Boilerplate: check whether the app handles the request, and pass it to the asyncio thread
def check_route(scope: dict) -> bool:
    return any(route.matches(scope)[0] == Match.FULL for route in app.routes)


def submit_coro(scope: dict, body: bytes, send):
    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def async_send(message):
        send(message)

    return asyncio.run_coroutine_threadsafe(app(scope, receive, async_send), loop)


def on_start() -> None:
    threading.Thread(target=loop.run_forever, daemon=True).start()
    mk_loader.set_fastapi(check_route, submit_coro)
```

```bash
curl "http://127.0.0.1/index/pyapi/streams?secret=your_secret"
# {"code":0,"data":["live/test"]}
```

We recommend paths that start with `/index/pyapi/`, to keep them apart from the built-in `/index/api/`. These requests also need `secret` authentication.

## Callback functions

A function is called only if the module defines it, so you can leave out the ones you do not need. Except for `on_start`, `on_exit`, `on_reload_config` and `on_create_muxer`, callbacks return a `bool`:

- `True`: the plugin handled the event, the corresponding web hook and default logic are not run.
- `False` or `None`: handled as if there were no plugin (the web hook runs, or the default behavior applies).

`hook.enable` does not affect Python callbacks.

When a callback with an `invoker` returns `True`, you must call the corresponding `mk_loader` function to give the result. You can call it after the callback has returned.

In the table below, `args`, `sender` (when its type is dict) and `info` are dictionaries, and **all values are strings**.

| Function                                                                                                         | When it is called                                                                               | How to reply                                                             |
| :--------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `on_start()`                                                                                                     | The module has been loaded                                                                      | -                                                                        |
| `on_exit()`                                                                                                      | The server exits                                                                                | -                                                                        |
| `on_reload_config()`                                                                                             | The configuration is hot reloaded                                                               | -                                                                        |
| `on_publish(type: str, args: dict, invoker, sender: dict) -> bool`                                               | Push authentication                                                                             | `publish_auth_invoker_do`                                                |
| `on_play(args: dict, invoker, sender: dict) -> bool`                                                             | Play authentication                                                                             | `play_auth_invoker_do`                                                   |
| `on_flow_report(args: dict, total_bytes: int, total_seconds: int, is_player: bool, sender: dict) -> bool`        | Traffic statistics when a session ends (limited by `general.flowThreshold`)                     | -                                                                        |
| `on_media_changed(is_register: bool, sender: MediaSource) -> bool`                                               | A stream is registered or unregistered (filtered by `hook.stream_changed_schemas`)              | -                                                                        |
| `on_player_proxy_failed(url: str, tuple: MediaTuple, ex: SockException) -> bool`                                 | A pull proxy fails                                                                              | -                                                                        |
| `on_get_rtsp_realm(args: dict, invoker, sender: dict) -> bool`                                                   | Whether RTSP needs its own authentication                                                       | `rtsp_get_realm_invoker_do`, an empty `realm` means not needed           |
| `on_rtsp_auth(args: dict, realm: str, user_name: str, must_no_encrypt: bool, invoker, sender: dict) -> bool`     | RTSP authentication                                                                             | `rtsp_auth_invoker_do`                                                   |
| `on_stream_not_found(args: dict, sender: dict, close_player) -> bool`                                            | The requested stream does not exist (not called if `cluster.origin_url` is set for origin pull) | Call `close_player_invoker_do(close_player)` to close the player at once |
| `on_record_mp4(info: dict) -> bool`                                                                              | An MP4 recording file is generated                                                              | -                                                                        |
| `on_record_ts(info: dict) -> bool`                                                                               | A TS segment is generated                                                                       | -                                                                        |
| `on_stream_none_reader(sender: MediaSource) -> bool`                                                             | Nobody is watching the stream                                                                   | Call `sender.close(False)` to close the stream                           |
| `on_send_rtp_stopped(sender: MultiMediaSourceMuxer, ssrc: str, ex: SockException) -> bool`                       | RTP sending stopped                                                                             | -                                                                        |
| `on_http_access(parser: Parser, path: str, file_path: str, is_dir: bool, invoker, sender: dict) -> bool`         | HTTP file access authentication                                                                 | `http_access_invoker_do`                                                 |
| `on_rtp_server_timeout(local_port: int, tuple: MediaTuple, tcp_mode: int, re_use_port: bool, ssrc: int) -> bool` | An RTP server received no data for a long time                                                  | -                                                                        |
| `on_create_muxer(sender: MultiMediaSourceMuxer)`                                                                 | A media source is created, use it to get audio and video frames                                 | Return an object or `None`                                               |

Dictionary fields:

| Parameter | Fields                                                                                                               |
| :-------- | :------------------------------------------------------------------------------------------------------------------- |
| `args`    | `schema`, `protocol`, `vhost`, `app`, `stream`, `params` (the part of the url after `?`)                             |
| `sender`  | `peer_ip`, `peer_port`, `local_ip`, `local_port`, `identifier`                                                       |
| `info`    | `start_time`, `file_size`, `time_len`, `file_path`, `file_name`, `folder`, `url`, `vhost`, `app`, `stream`, `params` |

The `type` of `on_publish` is the type of the push source, such as `rtmp_push`, `rtsp_push`, `rtp_push`, `rtc_push` or `srt_push`.

### on_create_muxer

Return `None` if you do not want to handle the stream. A returned object must implement the following methods, which receive the audio and video data of the stream:

```python
class MyMuxer:
    def addTrack(self, track) -> bool: return True     # track: mk_loader.Track
    def addTrackCompleted(self) -> None: pass
    def inputFrame(self, frame) -> bool: return True   # frame: mk_loader.Frame
    def destroy(self) -> None: pass

def on_create_muxer(sender):
    return MyMuxer()
```

## mk_loader functions

| Function                                                                                                      | Description                                                                                                   |
| :------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------ |
| `log(level: int, file: str, line: int, func: str, content: str) -> None`                                      | Write to the server log                                                                                       |
| `get_config(key: str) -> str`                                                                                 | Read a setting, such as `http.port`; returns an empty string if it does not exist                             |
| `set_config(key: str, value: str) -> bool`                                                                    | Change a setting in memory                                                                                    |
| `update_config() -> bool`                                                                                     | Trigger a configuration hot reload and write the current configuration back to the configuration file         |
| `get_full_path(path: str, current_path: str = "") -> str`                                                     | Convert a relative path to an absolute path                                                                   |
| `publish_auth_invoker_do(invoker, err: str, opt: dict) -> None`                                               | Reply to push authentication; the keys of `opt` are the same as `[protocol]` settings, such as `enable_mp4`   |
| `play_auth_invoker_do(invoker, err: str) -> None`                                                             | Reply to play authentication; an empty `err` means allow                                                      |
| `rtsp_get_realm_invoker_do(invoker, realm: str) -> None`                                                      | Reply with the RTSP realm                                                                                     |
| `rtsp_auth_invoker_do(invoker, encrypted: bool, pwd_or_md5: str) -> None`                                     | Reply with the RTSP password; `encrypted` set to `True` means that you pass an md5                            |
| `close_player_invoker_do(close_player) -> None`                                                               | Close the player that is waiting for the stream                                                               |
| `http_access_invoker_do(invoker, err: str, path: str, cookie_life_seconds: int) -> None`                      | Reply to HTTP access authentication, same meaning as `err`, `path`, `second` of the `on_http_access` web hook |
| `add_stream_proxy(vhost, app, stream, url, cb, retry_count=-1, force=False, timeout_sec=0.0, opt={}) -> None` | Add a pull proxy                                                                                              |
| `update_stream_proxy(vhost, app, stream, url, opt={}) -> None`                                                | Update the URL and parameters of an existing pull proxy; raises an exception if the proxy does not exist      |
| `set_fastapi(check_route, submit_coro) -> None`                                                               | Handle HTTP requests with an ASGI application                                                                 |

About `add_stream_proxy`:

- If `vhost` is an empty string, `__defaultVhost__` is used.
- `cb(err: str, key: str)` is called when the first pull ends. An empty `err` means success, and `key` is `vhost/app/stream`.
- If `retry_count` is `-1`, it retries forever.
- If `force` is `True`, the proxy is kept and keeps retrying even if the first pull fails, and `cb` is called as a success.
- `opt` can contain `[protocol]` settings and pull parameters (such as `rtp_type`).

The two parameters of `set_fastapi`: `check_route(scope: dict) -> bool` decides whether the plugin handles the request. `submit_coro(scope: dict, body: bytes, send)` handles the request, and `send` receives the ASGI `http.response.start` and `http.response.body` messages. Requests handled by the plugin still have to pass the `secret` authentication of the API.

## mk_loader classes

These objects are passed in as callback parameters. `MediaSource`, `MultiMediaSourceMuxer`, `MediaTuple`, `Parser` and others refer to internal objects of the server. They are **valid only during the callback**. Do not store them for later use.

| Class                   | Methods / attributes                                                                                                                                                                                                                                                                                                                                                                                                             |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MediaSource`           | `getSchema()`, `getUrl()`, `getMediaTuple()`, `getOriginUrl()`, `getCreateStamp()`, `getAliveSecond()`, `readerCount()`, `totalReaderCount()`, `getBytesSpeed(track_type)`, `getTotalBytes(track_type)`, `getLossRate(track_type)`, `getMuxer()`, `seekTo(stamp_ms)`, `pause(bool)`, `speed(float)`, `close(force)`, `setupRecord(record_type, start, custom_path, max_second)`, `isRecording(record_type)`, `stopSendRtp(ssrc)` |
| `MultiMediaSourceMuxer` | `getMediaTuple()`, `getOption()`, `isEnabled()`, `totalReaderCount()`, `setupRecord(media_source, record_type, start, custom_path, max_second)`, `startRecord(path, back_ms, forward_ms)`, `isRecording(record_type)`, `stopSendRtp(ssrc)`                                                                                                                                                                                       |
| `MediaTuple`            | Attributes `vhost`, `app`, `stream`, `params`; method `shortUrl()`                                                                                                                                                                                                                                                                                                                                                               |
| `ProtocolOption`        | The attributes correspond to the `[protocol]` settings, such as `enable_mp4`, `enable_hls`, `auto_close`                                                                                                                                                                                                                                                                                                                         |
| `Parser`                | `method()`, `url()`, `fullUrl()`, `params()`, `protocol()`, `status()`, `statusStr()`, `content()`, `getHeader()` (returns a dict)                                                                                                                                                                                                                                                                                               |
| `SockException`         | `what()`                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Track`                 | `getCodecName()`, `getTrackType()`, `getTrackTypeStr()`, `getIndex()`, `setIndex(i)`, `ready()`, `update()`, `getBitRate()`, `setBitRate(v)`, `getFrames()`, `getDuration()`, `getVideoWidth()`, `getVideoHeight()`, `getVideoFps()`, `getVideoKeyFrames()`, `getVideoGopSize()`, `getVideoGopInterval()`, `getAudioSampleRate()`, `getAudioSampleBit()`, `getAudioChannel()`                                                    |
| `Frame`                 | `getCodecName()`, `getTrackType()`, `getTrackTypeStr()`, `getIndex()`, `setIndex(i)`, `dts()`, `pts()`, `size()`, `prefixSize()`, `getCapacity()`, `keyFrame()`, `configFrame()`, `cacheAble()`, `dropAble()`, `decodeAble()`, `data()`, `toString()`                                                                                                                                                                            |

Enums: `mk_loader.TrackType` (`Invalid`, `Video`, `Audio`, `Title`, `Application`), `mk_loader.RecordType` (`hls`, `mp4`, `hls_fmp4`, `fmp4`, `ts`).

:::caution[Methods that do not work]
Some methods are visible, but their parameter or return types are not exported to Python, so calling them raises an exception: `MediaSource.getOriginType()`, `MediaSource.getOriginSock()`, `MultiMediaSourceMuxer.startSendRtp()`, `SockException.code()`, `Track.getCodecId()`, `Track.getExtraData()`, `Track.setExtraData()`, `Track.getSdp()`, `Frame.getCodecId()`.

`Frame.data()` and `Frame.toString()` return `str`, and raise `UnicodeDecodeError` for binary data that is not valid UTF-8.
:::

## Threads and exceptions

- Callbacks run synchronously in the server thread that triggered the event, and the GIL is acquired before each call. Slow operations (database access, requests to other services and so on) block the network thread. Hand them to your own thread. A callback with an `invoker` can reply after the work is done.
- An exception raised in a callback is passed to the C++ code that triggered the event. For example, if `on_publish` raises an exception, that push connection is closed. Catch exceptions inside your callbacks.
- Callbacks are normal functions. You cannot use `await` in them, and you must not call `asyncio.run()`. To run an asynchronous task, pass it with `asyncio.run_coroutine_threadsafe` to an event loop in another thread, for example `loop` in `mk_http.py` above:

  ```python
  async def notify(info: dict) -> None:
      async with httpx.AsyncClient(timeout=10) as client:
          await client.post("https://your-server.com/hook", json=info)


  def on_record_mp4(info: dict) -> bool:
      asyncio.run_coroutine_threadsafe(notify(info), loop)
      return True
  ```

For a more complete plugin (management pages, database, processing after recording and so on), see [pymkui](https://github.com/ZLMediaKit/pymkui).
