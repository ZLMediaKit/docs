---
title: Pull proxies, pushers and clusters
sidebar:
  order: 12
---

ZLMediaKit itself initiates two kinds of media connections: a pull proxy takes a stream from another server, and a pusher sends a local stream to another server. A cluster is built on top of pull proxies: when this server does not have a stream, it pulls it from the origin server automatically.

This page explains how these three things are managed: how they are created, how they retry after a failure, and when they end. For how each protocol connects and what counts as a disconnect, see the input chapters, listed in [A frame, from input to playback](/reference/architecture/frame_path). This page matches the master branch as of 2026-12-29 (commit `8f3293b`). All config items are described with their default values.

## Pull proxies

Each pulled stream has one `PlayerProxy`. It inherits from `MediaPlayer`, which uses `PlayerBase::createPlayer` to create the client for the protocol of the address.

```mermaid
flowchart TB
    A["addStreamProxy"] --> B["First connection"]
    B -->|"Success"| C["Create MultiMediaSourceMuxer<br/>start protocol conversion"]
    B -->|"Failed, without force=1"| X["Delete the proxy,<br/>API returns an error"]
    B -->|"Failed, with force=1"| W["Wait for a while"]
    C -->|"Disconnect"| W
    W --> R["Reconnect"]
    R -->|"Success"| C
    R -->|"Failed"| W
    R -->|"Failed,<br/>no retries left"| Y["Close and delete<br/>the proxy"]
    C -->|"Closed by API,<br/>or automatically when<br/>nobody is watching"| Y
```

### Creating a proxy

The `addStreamProxy` API uses `vhost/app/stream` as the key of the proxy and stores it in `s_player_proxy` in `server/WebApi.cpp`. It is kept only in memory and is gone after a restart. If a proxy with the same key already exists, the API returns the error `This stream already exists`.

The API returns only after the first connection has a result, so when the origin server is slow, this request also waits a long time. Connecting and the handshake wait at most `timeout_sec`, 10 seconds by default. When pulling from HLS, HTTP-TS or SRT, you also have to wait for the tracks to be ready after connecting, which may take longer.

The parameters fall into two groups that go to different places:

|                     Parameters                     | Where they go                                                                                                                                                                            |
| :------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enable_*`, `*_demand`, `mp4_*`, `auto_close` etc. | Make up the `ProtocolOption`, which decides which protocols to convert to and whether to record. For those not passed, the values in `[protocol]` are used                               |
|   `rtp_type`, `schema`, `media_timeout_ms` etc.    | Passed unchanged to `MediaPlayer`, to choose the protocol client, or to be read by the client itself. The parameter names are defined in the `Client` namespace of `src/Common/config.h` |

For all parameters, see [addStreamProxy](/guide/media_server/restful_api).

The proxy itself uses the three parameters below:

- **`force`**: what to do when the first connection fails. Without it, the proxy is deleted and an error is returned. With 1, the API returns success, the proxy is kept and retries continue according to `retry_count`.
- **`retry_count`**: the maximum number of retries in a row. The default is -1, which means no limit. The count starts over after one success. With 0, there is no reconnect after a disconnect.
- **`timeout_sec`**: the maximum wait for each connection and handshake. It also applies to reconnects.

The number of tracks is also limited here. HLS, HTTP-TS and SRT pulls keep at most 16 tracks, other protocols at most 2. Only the first video track is taken. When there is no video, only one audio track is taken too.

### Retries

A failed connection and a disconnect after success follow the same retry rules. The first wait is 2 seconds, then 3, 6, 9, 12 seconds, 3 seconds more each time, up to 60 seconds. After a successful connection, the next disconnect starts from 2 seconds again.

Each failure or disconnect broadcasts `kBroadcastPlayerProxyFailed`. This event is currently passed only to `on_player_proxy_failed` of the Python plugin. There is no Web Hook for it.

SRT is the exception: if it disconnects after the pull has started, it currently does not reconnect automatically, and the proxy stays in the list. You have to delete it with `delStreamProxy` first and then add it again.

### How it resumes after a reconnect

On a disconnect, the media source used for direct forwarding is always destroyed. Whether `MultiMediaSourceMuxer` is kept is decided by `general.resetWhenRePlay` (1):

- **1**: destroyed immediately, and players are disconnected. It is created again after a successful reconnect.
- **0**: kept. Players that are watching are not actively disconnected, there is just no new data for a while. It is destroyed only when reconnecting is given up. Players that use HTTP-FLV, HTTP-TS or HTTP-fMP4 are still disconnected if there is no data for too long. See [Pull disconnect](/reference/architecture/frame_path#a-pull-disconnects).

With 0, after a successful reconnect the server has to check whether the new stream can continue the old one. `PlayerProxy` first compares the number and indexes of the tracks, then compares them one by one:

- The comparison covers codec type, decoder configuration (for example SPS/PPS), video width and height, and audio sample rate, channel count and bit depth. Frame rate is not compared.
- If all are the same, the data of the new client is connected to the old `MultiMediaSourceMuxer`, and recording and segmenting also continue.
- If any item differs, `resetTracks` is called so that each muxer clears the old tracks, then the new tracks are added. An MP4 being recorded starts a new file. The media source object is still kept, and RTMP, RTSP, HTTP-FLV and HTTP-TS players are not disconnected by the server. Whether they can handle the change of codec parameters depends on the player itself. HTTP-fMP4 players are disconnected. The connections of WebRTC players remain, but they receive no new audio or video and need to play again.

There is currently one case where every reconnect is treated as "different": the source stream has only video and ZLMediaKit added silent audio, or the source stream has audio but `enable_audio=0` is set. Pulling a video-only stream from HLS, HTTP-TS or SRT does not have this problem.

In both cases, the default timestamp correction makes timestamps continue to increase from where they were before the disconnect.

### How a proxy ends

These cases end a proxy:

|                              Cause                               | Description                                                                                                                                                                                                  |
| :--------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                    `delStreamProxy` is called                    | Deletes by key. A proxy that is waiting to reconnect is also canceled                                                                                                                                        |
|                    `close_streams` is called                     | Closes by stream, with the same effect. When someone is watching, you need `force=1`. If the media source has already been destroyed during a reconnect, the stream cannot be found, so use `delStreamProxy` |
| Nobody is watching, and `on_stream_none_reader` replies to close | Goes through the same function `PlayerProxy::close` as `close_streams`. No more reconnects                                                                                                                   |
|          Nobody is watching, and `auto_close=1` is set           | Same as above, without a reply from your application server                                                                                                                                                  |
|          `retry_count` retries in a row have all failed          | Deleted automatically                                                                                                                                                                                        |

### Checking the status

`listStreamProxy` lists all proxies, and `getProxyInfo` queries one of them. When you troubleshoot, watch two fields:

- `status` only tells whether it has ever succeeded. It does not change back after a disconnect. To see the current state, use `status_str`, which contains the reason on failure.
- `rePullCount` is the number of times the stream was pulled again after a disconnect. It does not include retries after a failed connection.

### Changing the address

The HTTP API currently has no API to change the address, so you have to delete and then add. A Python plugin can call `mk_loader.update_stream_proxy`. The new address and parameters take effect at the next reconnect, and the current connection is not affected. Client parameters that are not passed again, such as `timeout_sec` and `rtp_type`, go back to their defaults. Protocol conversion options cannot be changed this way. For usage, see [Python plugins](/guide/sdk/python_plugin).

## Pushers

Pushing out is handled by `PusherProxy`, which you create with `addStreamPusherProxy`. Like a player, it reads the ring buffer of a media source and sends the data out with a push client, without muxing it again. So the protocol of the target address must match `schema`. A wrong value currently does not return a clear error, so check it yourself:

|      Target address       | Value of `schema` | Media source read |
| :-----------------------: | :---------------: | :---------------- |
|   `rtmp://`, `rtmps://`   |      `rtmp`       | `RtmpMediaSource` |
|   `rtsp://`, `rtsps://`   |      `rtsp`       | `RtspMediaSource` |
| `webrtc://`, `webrtcs://` |      `rtsp`       | `RtspMediaSource` |
|         `srt://`          |       `ts`        | `TSMediaSource`   |

It does not matter which protocol the source stream came in with, as long as the matching media source has been produced. For example, a stream pushed from OBS over RTMP can be pushed out to an SRT server with `schema=ts`.

Compared with a pull proxy, there are these differences:

- **The source stream must already exist**. If it is not found, an error is returned immediately. It does not wait and does not trigger `on_stream_not_found`.
- **There is no `force`**. If the first push fails, the pusher is deleted and an error is returned. Only after it has succeeded does it retry according to `retry_count`, with the same wait times as a pull proxy.
- **Adding it again returns success**. The key is made of the source stream and the MD5 of the target address, so one stream can be pushed out to several addresses.
- **SRT push out** that disconnects after it has started currently does not reconnect automatically and also stays in the list. You have to delete it with `delStreamPusherProxy` first and then add it again.

A pusher also counts as a viewer, so a stream that is being pushed out does not trigger nobody watching.

### The source stream disappears

After the media source of the source stream is destroyed, the pusher ends with it and is deleted from the list. When the source stream comes back, it **is not pushed out again automatically**. Your application server has to add it again. You can call `addStreamPusherProxy` when `on_stream_changed` reports that the stream is online.

Whether this happens on a short interruption of the source stream depends on whether the media source is kept:

|           Source stream            | Does the pusher continue after a short interruption?                                                                             |
| :--------------------------------: | :------------------------------------------------------------------------------------------------------------------------------- |
|          RTMP, RTSP push           | It continues if the stream comes back within `protocol.continue_push_ms` (15 seconds), provided the matching `directProxy` is on |
|         Other ways to push         | It ends                                                                                                                          |
| Pull proxy, `resetWhenRePlay` is 1 | It ends                                                                                                                          |
| Pull proxy, `resetWhenRePlay` is 0 | It continues if it reads a remuxed media source. It ends if it reads a direct forwarding media source                            |

Pushing out an RTSP source stream to WebRTC is currently an exception: after a new push, if the SSRC of the RTP differs from before, the pusher is still in the list but no longer sends data. You need to delete it and add it again.

## Clusters

A server with `cluster.origin_url` configured (empty by default) is an edge server. When someone plays a stream that this server does not have, it pulls it from the origin server automatically. The origin server needs no cluster options.

```mermaid
flowchart TB
    P["Player"] -->|"plays live/test"| E["Edge server"]
    E -->|"on_play passed,<br/>stream not found locally"| N["kBroadcastNotFoundStream"]
    N --> F["pullStreamFromOrigin<br/>builds the address<br/>from the template"]
    F -->|"address carries edge=1"| O["Origin server"]
    O -->|"has the stream"| K["Edge creates a pull proxy,<br/>waiting players<br/>start playing"]
    O -->|"no such stream"| Z["Fails immediately,<br/>edge tries the<br/>next origin server"]
```

All the code is in `server/WebHook.cpp`. So when you embed `mk_api` in your own program, you do not have this feature.

### Building the origin address

`origin_url` is a template. The first `%s` is replaced with the app and the second with the stream name, for example `rtmp://192.168.1.10/%s/%s`. The comments in the config file list four forms: RTMP, RTSP, HLS and HTTP-TS.

`edge=1`, the vhost and the parameters the player sent are appended to the address. So authentication parameters in the player's address are also passed to the origin server, and `on_play` of the origin server can use them for authentication.

The pull uses the option values in `[protocol]`, with two exceptions: MP4 is not recorded, and when the player requests HLS, it is turned on even if `protocol.enable_hls` is off.

### Multiple origin servers

You can configure multiple origin servers separated by semicolons. Each time an origin pull is triggered, it starts trying from the next one:

1. Each origin server is tried only once. The wait time is `cluster.timeout_sec` (15 seconds) divided by the number of origin servers.
2. On failure, the next one is tried. After all of them fail, the player is told immediately that the stream does not exist.
3. If the pull disconnects after it has succeeded, only the current origin server is retried, at most `cluster.retry_count` (3) times in a row. If all fail, the proxy is deleted. When someone plays the stream again later, a new origin pull is triggered.

A player waits at most `general.maxStreamWaitMS` (15 seconds), which is timed separately from the origin pull. If the origin pull takes longer than that, the player fails first.

When the pull proxy already exists but the media source the player wants has not been registered yet, a new play request currently fails immediately and the player has to retry. For example, the origin pull triggered by the first viewer is still connecting, and a second person comes to play the same stream.

### How endless waiting and loops are avoided

When an origin server receives a play request and finds that the stream does not exist, it replies with a failure immediately if the parameters start with `edge=1`. It does not wait 15 seconds and does not trigger `on_stream_not_found`. So the edge server can quickly move on to the next origin server. If the `origin_url` template has its own `?` parameters, `edge=1` is not at the start, and this rule does not apply.

When the origin server itself also has `cluster.origin_url` configured, this rule is not used, and it goes on to pull from its own upstream level. So you can build multiple levels. Two servers can be set as origin servers of each other: when the stream is on the other side, it is pulled normally. When neither side has it, the request comes back around and fails immediately because a pull proxy of the same name already exists, so there is no endless loop.

### When nobody is watching

With `cluster.origin_url` configured, every pull proxy is closed automatically once nobody has watched it for `general.streamNoneReaderDelayMS` (20 seconds) in a row, including those added through the API, and `on_stream_none_reader` is no longer triggered for them. Streams from other sources (for example pushes) are not affected and still trigger it.

### Relation to `on_stream_not_found`

Only one of the two is used. With `cluster.origin_url` configured, `on_stream_not_found` is no longer called, and neither is the Python plugin function of the same name.

## On-demand pull and on-demand push

Without a cluster, you can also pull or push only when someone is watching. Your application server controls this. Both approaches rely on the time the player waits:

- **On-demand pull**: call `addStreamProxy` in `on_stream_not_found`. After the pull succeeds, the waiting player starts playing automatically. See [On-demand pull](/guide/media_server/on-demand_streaming).
- **On-demand push**: in `on_stream_not_found`, tell the publisher to start pushing. See [On-demand push](/guide/media_server/on-demand_push_streaming).

When nobody is watching, reply in `on_stream_none_reader` to close the stream. When addresses follow a fixed pattern, a cluster is simpler. When the address and parameters differ for each stream, use on-demand pull.

## Related classes

|            Class or function             | Location             | Role                                                  |
| :--------------------------------------: | :------------------- | :---------------------------------------------------- |
|              `PlayerProxy`               | `src/Player`         | Pull proxy: retry, resume after reconnect, close      |
|       `MediaPlayer`, `PlayerBase`        | `src/Player`         | Unified pull client, chooses the protocol by address  |
|              `PusherProxy`               | `src/Pusher`         | Pusher proxy                                          |
|       `MediaPusher`, `PusherBase`        | `src/Pusher`         | Unified push client, checks that the protocol matches |
|           `ServiceController`            | `server/WebApi.h`    | Stores objects such as proxies and pushers by key     |
| `addStreamProxy`, `addStreamPusherProxy` | `server/WebApi.cpp`  | Create pull proxies and pushers                       |
|          `pullStreamFromOrigin`          | `server/WebHook.cpp` | Origin pull for clusters                              |
