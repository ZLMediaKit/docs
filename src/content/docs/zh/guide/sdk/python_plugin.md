---
title: Python 插件
---

MediaServer 可以内嵌 Python 解释器并加载一个 Python 模块。服务器发生事件时直接调用模块中的同名函数，用来实现鉴权、按需拉流、自定义 HTTP 接口等业务，不需要另外部署 [Web Hook](/zh/guide/media_server/web_hook_api) 服务。

插件只属于 MediaServer 程序(`server` 目录)，与 [C API](/zh/guide/sdk/c_api) 无关。

## 编译

也可以直接下载编译好的程序：名称中带 `Python` 的版本已开启该功能，见[下载编译好的程序](/zh/guide/install/start#_10、下载编译好的程序)。

自行编译时，需要 Python3 的开发包(如 `python3-dev`)和 `3rdpart/pybind11` 子模块，cmake 选项 `ENABLE_PYTHON` 默认关闭：

```bash
cd ZLMediaKit
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_PYTHON=ON -DPython3_EXECUTABLE=$(which python3)
cmake --build . -j
```

源码根目录的 `dockerfile_py` 可以构建带 Python 插件的镜像，镜像内使用 [pymkui](https://github.com/ZLMediaKit/pymkui) 提供的插件 `mk_plugin`。

## 启用

在配置文件中填写模块名(不带 `.py`)：

```ini
[python]
plugin=mk_auth
```

模块按 Python 的 `import` 规则查找：

- 设置了环境变量 `PYTHONPATH` 时使用它；
- 未设置时，MediaServer 自动把它设为可执行文件所在目录下的 `python` 和 `pymkui/backend` 两个目录。

```bash
PYTHONPATH=/path/to/plugins ./MediaServer -c config.ini
```

使用 `systemd` 管理服务时，在 `[Service]` 段设置环境变量：

```ini
[Service]
Environment="PYTHONPATH=/path/to/plugins"
ExecStart=/opt/zlm/MediaServer -c /opt/zlm/config.ini
```

插件只在 MediaServer 启动时加载一次，修改插件或 `python.plugin` 后需要重启。加载失败时日志中打印 `Python exception:...`，服务器继续运行；如果错误是 `ModuleNotFoundError`，请检查 `PYTHONPATH`。

插件内通过内置模块 `mk_loader` 调用 ZLMediaKit。该模块只在 MediaServer 内嵌的解释器中存在。

## 示例：按 token 鉴权推流

`mk_auth.py`：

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
    # 鉴权结果必须通过 invoker 返回；err 为空表示允许，字典用于覆盖 [protocol] 配置
    mk_loader.publish_auth_invoker_do(invoker, err, {})
    return True  # True 表示已处理，不再触发 on_publish web hook


def on_media_changed(is_register: bool, sender) -> bool:
    log(f"{sender.getSchema()} {sender.getUrl()} {'register' if is_register else 'unregister'}")
    return False  # False 表示继续执行 web hook
```

```bash
# 允许推流
ffmpeg -re -i test.mp4 -c copy -f flv "rtmp://127.0.0.1/live/test?token=123456"
# 拒绝推流，ffmpeg 报错 Server error: invalid token
ffmpeg -re -i test.mp4 -c copy -f flv "rtmp://127.0.0.1/live/test?token=bad"
```

## 示例：按需拉流

播放器请求的流不存在时会触发 `on_stream_not_found`，可以在其中添加拉流代理，拉流成功后播放器会自动开始播放：

```python
import mk_loader

PULL_URLS = {
    "live/cam1": "rtsp://192.168.1.10/stream1",
}


def on_stream_not_found(args: dict, sender: dict, close_player) -> bool:
    url = PULL_URLS.get(f"{args['app']}/{args['stream']}")
    if not url:
        return False  # 不处理，继续执行 web hook

    def on_result(err: str, key: str) -> None:
        mk_loader.log(2, __file__, 0, "on_result", f"{key} {err or 'success'}")

    mk_loader.add_stream_proxy(
        args["vhost"], args["app"], args["stream"], url, on_result,
        retry_count=3, timeout_sec=10, opt={"auto_close": True},
    )
    return True
```

`auto_close` 使该流在无人观看后自动关闭。播放器最多等待 `general.maxStreamWaitMS`(默认 15 秒)，超时后播放失败。

## 示例：拉流失败时切换备用地址

拉流代理每次失败都会触发 `on_player_proxy_failed`，在其中换一个地址，代理下次重试时就会使用新地址：

```python
import mk_loader

BACKUP_URLS = {
    "live/cam1": ["rtsp://192.168.1.10/stream1", "rtsp://192.168.1.11/stream1"],
}


def on_player_proxy_failed(url: str, tuple, ex) -> bool:
    urls = BACKUP_URLS.get(f"{tuple.app}/{tuple.stream}", [])
    if url not in urls:
        return False
    # 换成列表中的下一个地址，到末尾后从头开始
    next_url = urls[(urls.index(url) + 1) % len(urls)]
    mk_loader.update_stream_proxy(tuple.vhost, tuple.app, tuple.stream, next_url)
    return True
```

拉流代理的 `retry_count` 需要为 `-1`(默认，无限重试)或足够大；达到重试次数后代理会被删除，切换地址不再有效。通过接口添加代理时还需要 `force=1`，否则首次拉流失败时代理就会被删除。

## 示例：扩展 HTTP 接口

`set_fastapi` 可以把一个 [FastAPI](https://fastapi.tiangolo.com) 应用接入 MediaServer 的 http 服务器，两者共用端口，不需要另起进程。先为 MediaServer 使用的 Python 安装依赖：`pip install fastapi httpx`。

`mk_http.py`：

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
    # 调用 ZLMediaKit 自带的接口，加工后返回
    url = f"http://127.0.0.1:{mk_loader.get_config('http.port')}/index/api/getMediaList"
    async with httpx.AsyncClient(timeout=5) as client:
        res = await client.get(url, params={"secret": mk_loader.get_config("api.secret")})
    names = {f"{x['app']}/{x['stream']}" for x in res.json().get("data", [])}
    return {"code": 0, "data": sorted(names)}


# 以下为固定写法：判断请求是否由 app 处理，并把请求交给 asyncio 线程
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

路径建议以 `/index/pyapi/` 开头，与自带的 `/index/api/` 区分。这些请求同样需要通过 `secret` 鉴权。

## 回调函数

模块中定义了哪个函数就回调哪个，不需要的可以不写。除 `on_start`、`on_exit`、`on_reload_config`、`on_create_muxer` 外，回调返回 `bool`：

- `True`：插件已处理该事件，不再执行对应的 web hook 及默认逻辑；
- `False` 或 `None`：按没有插件处理(执行 web hook，或使用默认行为)。

Python 回调不受 `hook.enable` 影响。

带 `invoker` 的回调返回 `True` 时，必须调用对应的 `mk_loader` 函数给出结果；可以在回调返回之后再调用。

下表中的 `args`、`sender`(dict 类型时)、`info` 是字典，**值都是字符串**。

| 函数                                                                                                             | 触发时机                                                 | 回复方式                                                         |
| :--------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------- | :--------------------------------------------------------------- |
| `on_start()`                                                                                                     | 模块加载完成                                             | -                                                                |
| `on_exit()`                                                                                                      | 服务器退出                                               | -                                                                |
| `on_reload_config()`                                                                                             | 配置热更新                                               | -                                                                |
| `on_publish(type: str, args: dict, invoker, sender: dict) -> bool`                                               | 推流鉴权                                                 | `publish_auth_invoker_do`                                        |
| `on_play(args: dict, invoker, sender: dict) -> bool`                                                             | 播放鉴权                                                 | `play_auth_invoker_do`                                           |
| `on_flow_report(args: dict, total_bytes: int, total_seconds: int, is_player: bool, sender: dict) -> bool`        | 会话结束时的流量统计(受 `general.flowThreshold` 限制)    | -                                                                |
| `on_media_changed(is_register: bool, sender: MediaSource) -> bool`                                               | 流注册、注销(受 `hook.stream_changed_schemas` 过滤)      | -                                                                |
| `on_player_proxy_failed(url: str, tuple: MediaTuple, ex: SockException) -> bool`                                 | 拉流代理失败                                             | -                                                                |
| `on_get_rtsp_realm(args: dict, invoker, sender: dict) -> bool`                                                   | RTSP 是否需要专属鉴权                                    | `rtsp_get_realm_invoker_do`，`realm` 为空表示不需要              |
| `on_rtsp_auth(args: dict, realm: str, user_name: str, must_no_encrypt: bool, invoker, sender: dict) -> bool`     | RTSP 专属鉴权                                            | `rtsp_auth_invoker_do`                                           |
| `on_stream_not_found(args: dict, sender: dict, close_player) -> bool`                                            | 播放的流不存在(配置了 `cluster.origin_url` 溯源时不回调) | 需要立即关闭播放器时调用 `close_player_invoker_do(close_player)` |
| `on_record_mp4(info: dict) -> bool`                                                                              | 生成一个 MP4 录像文件                                    | -                                                                |
| `on_record_ts(info: dict) -> bool`                                                                               | 生成一个 TS 切片                                         | -                                                                |
| `on_stream_none_reader(sender: MediaSource) -> bool`                                                             | 流无人观看                                               | 需要关闭时调用 `sender.close(False)`                             |
| `on_send_rtp_stopped(sender: MultiMediaSourceMuxer, ssrc: str, ex: SockException) -> bool`                       | 发送 RTP 中止                                            | -                                                                |
| `on_http_access(parser: Parser, path: str, file_path: str, is_dir: bool, invoker, sender: dict) -> bool`         | HTTP 文件访问鉴权                                        | `http_access_invoker_do`                                         |
| `on_rtp_server_timeout(local_port: int, tuple: MediaTuple, tcp_mode: int, re_use_port: bool, ssrc: int) -> bool` | RTP 服务器长时间未收到数据                               | -                                                                |
| `on_create_muxer(sender: MultiMediaSourceMuxer)`                                                                 | 创建媒体源时，用于获取音视频帧                           | 返回对象或 `None`                                                |

字典的字段：

| 参数     | 字段                                                                                                                 |
| :------- | :------------------------------------------------------------------------------------------------------------------- |
| `args`   | `schema`、`protocol`、`vhost`、`app`、`stream`、`params`(url 中 `?` 之后的部分)                                      |
| `sender` | `peer_ip`、`peer_port`、`local_ip`、`local_port`、`identifier`                                                       |
| `info`   | `start_time`、`file_size`、`time_len`、`file_path`、`file_name`、`folder`、`url`、`vhost`、`app`、`stream`、`params` |

`on_publish` 的 `type` 是推流来源类型，如 `rtmp_push`、`rtsp_push`、`rtp_push`、`rtc_push`、`srt_push`。

### on_create_muxer

返回 `None` 表示不处理；返回的对象需要实现以下方法，用于接收该流的音视频数据：

```python
class MyMuxer:
    def addTrack(self, track) -> bool: return True     # track: mk_loader.Track
    def addTrackCompleted(self) -> None: pass
    def inputFrame(self, frame) -> bool: return True   # frame: mk_loader.Frame
    def destroy(self) -> None: pass

def on_create_muxer(sender):
    return MyMuxer()
```

## mk_loader 函数

| 函数                                                                                                          | 说明                                                                            |
| :------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------ |
| `log(level: int, file: str, line: int, func: str, content: str) -> None`                                      | 写入服务器日志                                                                  |
| `get_config(key: str) -> str`                                                                                 | 读取配置项，如 `http.port`；不存在时返回空字符串                                |
| `set_config(key: str, value: str) -> bool`                                                                    | 修改内存中的配置项                                                              |
| `update_config() -> bool`                                                                                     | 触发配置热更新，并把当前配置写回配置文件                                        |
| `get_full_path(path: str, current_path: str = "") -> str`                                                     | 相对路径转绝对路径                                                              |
| `publish_auth_invoker_do(invoker, err: str, opt: dict) -> None`                                               | 回复推流鉴权；`opt` 的键同 `[protocol]` 配置项，如 `enable_mp4`                 |
| `play_auth_invoker_do(invoker, err: str) -> None`                                                             | 回复播放鉴权；`err` 为空表示允许                                                |
| `rtsp_get_realm_invoker_do(invoker, realm: str) -> None`                                                      | 回复 RTSP realm                                                                 |
| `rtsp_auth_invoker_do(invoker, encrypted: bool, pwd_or_md5: str) -> None`                                     | 回复 RTSP 密码；`encrypted` 为 `True` 表示传的是 md5                            |
| `close_player_invoker_do(close_player) -> None`                                                               | 关闭等待流的播放器                                                              |
| `http_access_invoker_do(invoker, err: str, path: str, cookie_life_seconds: int) -> None`                      | 回复 HTTP 访问鉴权，含义同 `on_http_access` web hook 的 `err`、`path`、`second` |
| `add_stream_proxy(vhost, app, stream, url, cb, retry_count=-1, force=False, timeout_sec=0.0, opt={}) -> None` | 添加拉流代理                                                                    |
| `update_stream_proxy(vhost, app, stream, url, opt={}) -> None`                                                | 更新已有拉流代理的地址和参数；代理不存在时抛出异常                              |
| `set_fastapi(check_route, submit_coro) -> None`                                                               | 用 ASGI 应用处理 HTTP 请求                                                      |

`add_stream_proxy` 的说明：

- `vhost` 传空字符串时使用 `__defaultVhost__`。
- `cb(err: str, key: str)` 在首次拉流结束时回调，`err` 为空表示成功，`key` 为 `vhost/app/stream`。
- `retry_count` 为 `-1` 时一直重试。
- `force` 为 `True` 时，即使首次拉流失败也保留代理继续重试，`cb` 按成功回调。
- `opt` 可以包含 `[protocol]` 配置项和拉流参数(如 `rtp_type`)。

`set_fastapi` 的两个参数：`check_route(scope: dict) -> bool` 判断请求是否由插件处理；`submit_coro(scope: dict, body: bytes, send)` 处理请求，`send` 接收 ASGI 的 `http.response.start`、`http.response.body` 消息。被插件处理的请求仍需要通过 API 的 `secret` 鉴权。

## mk_loader 类

这些对象由回调参数传入。`MediaSource`、`MultiMediaSourceMuxer`、`MediaTuple`、`Parser` 等引用的是服务器内部对象，**只在回调期间有效**，不要保存后使用。

| 类                      | 方法 / 属性                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MediaSource`           | `getSchema()`、`getUrl()`、`getMediaTuple()`、`getOriginUrl()`、`getCreateStamp()`、`getAliveSecond()`、`readerCount()`、`totalReaderCount()`、`getBytesSpeed(track_type)`、`getTotalBytes(track_type)`、`getLossRate(track_type)`、`getMuxer()`、`seekTo(stamp_ms)`、`pause(bool)`、`speed(float)`、`close(force)`、`setupRecord(record_type, start, custom_path, max_second)`、`isRecording(record_type)`、`stopSendRtp(ssrc)` |
| `MultiMediaSourceMuxer` | `getMediaTuple()`、`getOption()`、`isEnabled()`、`totalReaderCount()`、`setupRecord(media_source, record_type, start, custom_path, max_second)`、`startRecord(path, back_ms, forward_ms)`、`isRecording(record_type)`、`stopSendRtp(ssrc)`                                                                                                                                                                                       |
| `MediaTuple`            | 属性 `vhost`、`app`、`stream`、`params`，方法 `shortUrl()`                                                                                                                                                                                                                                                                                                                                                                       |
| `ProtocolOption`        | 属性与 `[protocol]` 配置项对应，如 `enable_mp4`、`enable_hls`、`auto_close`                                                                                                                                                                                                                                                                                                                                                      |
| `Parser`                | `method()`、`url()`、`fullUrl()`、`params()`、`protocol()`、`status()`、`statusStr()`、`content()`、`getHeader()`(返回 dict)                                                                                                                                                                                                                                                                                                     |
| `SockException`         | `what()`                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Track`                 | `getCodecName()`、`getTrackType()`、`getTrackTypeStr()`、`getIndex()`、`setIndex(i)`、`ready()`、`update()`、`getBitRate()`、`setBitRate(v)`、`getFrames()`、`getDuration()`、`getVideoWidth()`、`getVideoHeight()`、`getVideoFps()`、`getVideoKeyFrames()`、`getVideoGopSize()`、`getVideoGopInterval()`、`getAudioSampleRate()`、`getAudioSampleBit()`、`getAudioChannel()`                                                    |
| `Frame`                 | `getCodecName()`、`getTrackType()`、`getTrackTypeStr()`、`getIndex()`、`setIndex(i)`、`dts()`、`pts()`、`size()`、`prefixSize()`、`getCapacity()`、`keyFrame()`、`configFrame()`、`cacheAble()`、`dropAble()`、`decodeAble()`、`data()`、`toString()`                                                                                                                                                                            |

枚举：`mk_loader.TrackType`(`Invalid`、`Video`、`Audio`、`Title`、`Application`)，`mk_loader.RecordType`(`hls`、`mp4`、`hls_fmp4`、`fmp4`、`ts`)。

:::caution[无法使用的方法]
部分方法虽然可以看到，但参数或返回值类型没有导出到 Python，调用时抛出异常：`MediaSource.getOriginType()`、`MediaSource.getOriginSock()`、`MultiMediaSourceMuxer.startSendRtp()`、`SockException.code()`、`Track.getCodecId()`、`Track.getExtraData()`、`Track.setExtraData()`、`Track.getSdp()`、`Frame.getCodecId()`。

`Frame.data()`、`Frame.toString()` 返回 `str`，遇到不是合法 UTF-8 的二进制数据会抛出 `UnicodeDecodeError`。
:::

## 线程与异常

- 回调在触发事件的服务器线程中同步执行，每次调用前获取 GIL。耗时操作(访问数据库、请求其他服务等)会阻塞网络线程，应该交给自己的线程处理，带 `invoker` 的回调可以在处理完成后再回复。
- 回调中抛出的异常会传给触发事件的 C++ 代码，例如 `on_publish` 抛出异常时，该推流连接会被断开。请在回调中自行捕获异常。
- 回调函数是普通函数，不能在其中使用 `await`，也不要调用 `asyncio.run()`。需要执行异步任务时，用 `asyncio.run_coroutine_threadsafe` 交给另一个线程中的事件循环，例如上文 `mk_http.py` 中的 `loop`：

  ```python
  async def notify(info: dict) -> None:
      async with httpx.AsyncClient(timeout=10) as client:
          await client.post("https://your-server.com/hook", json=info)


  def on_record_mp4(info: dict) -> bool:
      asyncio.run_coroutine_threadsafe(notify(info), loop)
      return True
  ```

更完整的插件(管理界面、数据库、录制后处理等)请参考 [pymkui](https://github.com/ZLMediaKit/pymkui)。
