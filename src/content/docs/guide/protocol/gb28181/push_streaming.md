---
title: GB28181 push
---

## Introduction

ZLMediaKit supports ps-rtp push of GB28181, with the codecs `h264/h265/aac/g711/opus`.
After it receives a GB28181 push, ZLMediaKit does the following in order:

- Reorders and deduplicates the rtp packets.
- Parses rtp into ps or ts.
- Parses ps or ts into `h264/h265/aac/g711/opus`.
- Feeds the data into the muxers, which generate rtsp/rtmp/ts/fmp4 and other formats, so that it can be converted to other protocols or containers.

Besides ps/ts, raw audio and video carried directly in RTP is also supported, and the codec is identified by pt: static pt (less than 96, for example G.711), and `h264_pt` (default 98), `h265_pt` (default 99) and `opus_pt` (default 100) in `[rtp_proxy]` of the configuration file. Other pt values are parsed as ps/ts.

The RTP push function requires the build option `ENABLE_RTPPROXY` (enabled by default).

## Simple usage

ZLMediaKit opens port 10000 by default (setting `rtp_proxy.port`, set it to 0 to close the port) to receive GB28181 push over UDP/TCP. Because GB28181 push is not easy to test, ZLMediaKit also supports rtp_mpegts push, and the code detects automatically whether the data is ps or ts.
So if you do not have a camera, you can do a simple test with FFmpeg. The experience is basically the same as a GB28181 push.

- ffmpeg push command:

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:10000
```

- Log of MediaServer after it receives the push:
  ![image](/images/gb28181_push_streaming_1.png)

In the picture above, the rtp ssrc of this push is BFC2C622 (printed in hexadecimal). The app of this stream is `rtp` and the stream_id is `BFC2C622`. You can use the [wiki](/guide/media_server/play_url_rules) to build the url and play this stream.

Note that on this fixed port, the app of a stream is always `rtp`, and the stream_id is the ssrc of the rtp stream (8 uppercase hexadecimal digits). In GB28181, the SIP server specifies the ssrc in the SDP. If you want to use another stream_id, you can return the `stream_replace` field in the `on_publish` hook, or use the openRtpServer API described below.

When you test with FFmpeg, you can specify the ssrc like this (decimal 777 corresponds to stream_id `00000309`):

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts -rtp_muxer_options ssrc=777 rtp://127.0.0.1:10000
```

Also, the ssrc cannot repeat on the same port: while a stream with a certain ssrc still exists, a push with the same ssrc from another source (different IP address or port) is rejected (the log shows `media source already existed`). This prevents two devices that push with the same ssrc from interfering with each other (see the [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/267)). For UDP push, the old stream is unregistered only after there has been no data for more than `rtp_proxy.timeoutSec` (default 15 s).

## Advanced usage

When you push to port 10000, you may notice a drawback: the stream_id is the ssrc, which is abstract and which you may not be able to control.

So can you choose your own stream_id? Yes. With the [restful api](/guide/media_server/restful_api#_24-index-api-openrtpserver), ZLMediaKit can open a GB28181 receiving port dynamically (both udp and tcp modes are supported).

After you open a GB28181 receiving port with the openRtpServer API, this port can produce only one stream. In other words, each camera needs its own server port to receive its GB28181 push. The stream ID is the `stream_id` passed in the call and has nothing to do with the ssrc. `app` is `rtp` by default, and you can also specify it with a parameter.

```bash
# port=0 means a random port, the port field in the response is the actual port
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=34020000001320000001"
# Response: {"code": 0, "port": 30000}
# Close it when you no longer use it
curl "http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=34020000001320000001"
```

How to choose between the two ways of receiving streams:

|                 Way                  |       Stream ID       |                                               Use case                                                |
| :----------------------------------: | :-------------------: | :---------------------------------------------------------------------------------------------------: |
|     Fixed port `rtp_proxy.port`      |  ssrc in hexadecimal  |             You can open only a few ports, and the device pushes with the ssrc in the SDP             |
| `openRtpServer`, one port per stream | The given `stream_id` | You want a device ID or similar as the stream ID, or you cannot control the device ssrc (recommended) |

There is also the `openRtpServerMultiplex` API, which can open one more UDP port that tells streams apart by ssrc. For details, see [restful api](/guide/media_server/restful_api).

Random ports are allocated from the setting `rtp_proxy.port_range` (default `30000-35000`).

:::caution
The `rtp_proxy.port_range` range must contain at least 36 ports, otherwise the allocation of a random port fails.
:::

Values of `tcp_mode`:

- `0`: listen on UDP only (default).
- `1`: listen on both UDP and TCP. TCP is in passive mode and waits for the device to connect.
- `2`: TCP active mode, ZLMediaKit connects to the device. In this case you also need to call `connectRtpServer` after you create the port:

```bash
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=2&stream_id=test"
# After you get the IP address and port of the device through SIP negotiation
curl "http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=15060"
```

- A demonstration follows (the postman tool calls the openRtpServer API to create a random port):

<img src="https://user-images.githubusercontent.com/11495632/93871851-e232dc00-fd01-11ea-8802-b8e91e5f6de1.png" alt="image" width="1631" />

- Then start the FFmpeg push

```bash
 ffmpeg -re -i www/record/robot.mp4 -vcodec h264 -acodec aac -f rtp_mpegts rtp://127.0.0.1:50077
```

- Server log of the registration after the push
  ![image](/images/gb28181_push_streaming_2.png)

- Note that if a port created by the openRtpServer API receives no stream (or no stream can be parsed) for more than `rtp_proxy.timeoutSec` (default 15 s), it is closed and released automatically, and the `on_rtp_server_timeout` hook is triggered. In TCP passive mode, the port is also released when the connection is closed. For cases such as paused playback, you can pause and resume the timeout check with `pauseRtpCheck` / `resumeRtpCheck`.

## Generating debug files

If your MediaServer receives the GB28181 push but the `媒体注册` (media registered) log does not appear, the stream may be abnormal. You can set `rtp_proxy.dumpDir` in the configuration file to the directory where debug files are exported.
ZLMediaKit then exports the GB28181 stream to that folder, like this:

<img src="https://user-images.githubusercontent.com/11495632/93872911-6c2f7480-fd03-11ea-85d4-911d6d998c83.png" alt="image" width="631" />

In this directory, `.rtp` (received rtp packets), `.mpeg` (ps/ts data) and `.video` (parsed raw video stream) files are generated per stream ID. You can play the files with the `mpeg/video` suffix directly with ffplay. You can debug files with the `rtp` suffix with the test tool `test_rtp`, or share them with others who can help you find the cause.

## Make ZLMediaKit push to other GB28181 servers

You can use the [restful api](/guide/media_server/restful_api#_27-index-api-startsendrtp) to make ZLMediaKit generate a GB28181 stream and push it to another server. Any other registered stream can be converted to a GB28181 stream.

- postman calls the startSendRtp API to push a GB28181 stream:

<img src="https://user-images.githubusercontent.com/11495632/93873636-a0576500-fd04-11ea-8b0f-98fb3f60c778.png" alt="image" width="1551" />

![image](/images/gb28181_push_streaming_3.png)

- The picture above pushes a GB28181 stream to itself. You can of course push to other servers. udp and tcp push are supported.

When you cascade to an upper-level platform, choose the API according to the result of the SIP negotiation:

- The peer provides an address to receive the stream (UDP or TCP passive): call `startSendRtp` with `is_udp` set to 1 or 0.
- The peer requires you to wait for its connection (TCP active) or sends a packet first to open a hole (UDP passive): call `startSendRtpPassive` and tell the peer the `local_port` in the response. For UDP, pass `is_udp=1`. By default it waits only 5 s, which you can change with `close_delay_ms` (ms).

```bash
# Push actively
curl "http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=1&dst_url=192.168.1.200&dst_port=10000&is_udp=0"
# Wait passively for the TCP connection from the peer
curl "http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=2"
# Stop (without ssrc, all sending of this stream stops)
curl "http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=test&ssrc=1"
```

After sending is interrupted, it does not reconnect automatically, and the `on_send_rtp_stopped` hook is triggered.

### Voice talk

When it is inconvenient for the device to open another port to receive a stream, use `startSendRtpTalk` to send audio back over the same link that the device pushes on:

1. The device pushes to ZLMediaKit as described above (for example `rtp/test`).
2. Publish the audio to send to the device (for example a WebRTC push from a browser) under **the same vhost and app** (for example `rtp/talk`). The codec must be one that the device supports, because this API does not transcode.
3. Call the API:

```bash
curl "http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=talk&ssrc=1&recv_stream_id=test&type=0&pt=8&only_audio=1"
```

Set `type` and `pt` according to the result of the SIP negotiation. The example above sends G.711A in ES mode (the audio of the `talk` stream itself must be G.711A; to send audio in ES mode you must pass `only_audio=1`, otherwise video is sent). The default is PS packaging with pt 96. If the peer provides a separate address to receive audio, use `startSendRtp` above.

## Performance

For GB28181 push performance tests, see [#961](https://github.com/ZLMediaKit/ZLMediaKit/issues/961)

## Debugging packet loss

If the following log is printed frequently when you test GB28181 UDP push:

![image](/images/gb28181_push_streaming_4.png)

see this [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/1221). Note in particular that over wifi, radio interference is severe, so packet loss may well be caused by a poor network.

## Recommended reading

[Camera GB28181 push, playback and recording with WVP+ZLMediaKit+MediaServerUI](https://notemi.cn/wvp---zlmedia-kit---mediaserverui-to-realize-streaming-playback-and-recording-of-camera-gb28181.html)

[Camera push and playback with GB28181.Solution + ZLMediaKit + MediaServerUI](http://dlgcy.com/gb28181-solution-zlmediakit-mediaserverui/)

[GB28181 voice talk](https://github.com/ZLMediaKit/ZLMediaKit/issues/2217)
