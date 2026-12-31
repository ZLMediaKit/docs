---
title: GB28181 and RTP input
sidebar:
  order: 8
---

GB28181 negotiates with SIP and carries audio and video over RTP. ZLMediaKit handles only the RTP part. An external signaling server does the SIP signaling and then tells ZLMediaKit through the API to open and close ports. Without GB28181, you can also use this to receive ordinary RTP pushes, for example `rtp_mpegts` from FFmpeg.

This page stops where the data becomes frames. For the later steps, see [A frame, from input to playback](/reference/architecture/frame_path). It is based on the master branch as of 2026-12-29 (commit `8f3293b`). Configuration items are described with their default values.

```mermaid
flowchart TB
    A["Sender"] -->|"UDP, or TCP<br/>connecting in"| R["RtpServer<br/>listens on a port"]
    R -->|"TCP active mode<br/>connects to sender"| A
    R --> P["RtpProcess<br/>one per stream<br/>authentication, timeout"]
    P --> G["GB28181Process<br/>sorts, identifies payload"]
    G -->|"PS, TS"| D["DecoderImp"]
    G -->|"H264, H265<br/>and audio"| E["RTP decoder<br/>of each codec"]
    D --> M["MultiMediaSourceMuxer"]
    E --> M
```

This kind of input has only two directions: the sender delivers the data, or ZLMediaKit actively connects to the sender over TCP and then receives. It has no pull URL and does not go through `PlayerProxy`, so there is no automatic reconnect.

You need `ENABLE_RTPPROXY` at build time, and also `ENABLE_HLS` to receive TS. Both are on by default. For the API parameters and usage, see [GB28181 push](/guide/protocol/gb28181/push_streaming) and [RESTful API](/guide/media_server/restful_api).

## How data comes in

### Three ways to open a port

|                 Way                 | Streams per port                              | Stream name                                                                                                               |
| :---------------------------------: | :-------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ |
| Fixed port `rtp_proxy.port` (10000) | Several                                       | The SSRC, written as 8 uppercase hex digits, app is `rtp`                                                                 |
|           `openRtpServer`           | One                                           | API parameter `stream_id`                                                                                                 |
|      `openRtpServerMultiplex`       | Several over UDP, currently only one over TCP | UDP uses the SSRC. TCP always uses the API parameter `stream_id`, so later connections fail because of the duplicate name |

- The **fixed port** starts with the server and listens on both UDP and TCP. Setting it to 0 turns it off.
- When the port number given to **`openRtpServer`** is 0, an even port is picked from `rtp_proxy.port_range` (30000-35000), and the next port is used for RTCP.

On a port that can receive several streams, each UDP peer address or each TCP connection has one `RtpSession`. It accepts only the first SSRC it receives from that peer. Packets with other SSRCs are dropped, and a warning is logged.

The UDP port of `openRtpServer` binds to the first address that sends data, and afterwards accepts packets only from this address. When the API parameter `ssrc` is given, packets with a different SSRC are dropped. `updateRtpServerSSRC` changes the SSRC to check against. It takes effect at once for UDP, and for new connections made afterwards for TCP.

### UDP and TCP

The API parameter `tcp_mode` decides this:

| `tcp_mode` | What it does                                                                                                                                                                                |
| :--------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|     0      | Listens on UDP only                                                                                                                                                                         |
|     1      | TCP passive: listens on both UDP and TCP, and waits for the sender to connect                                                                                                               |
|     2      | TCP active: create the port first, then call `connectRtpServer` to connect to the sender. An error is returned if it does not connect within 5 seconds. Only for ports from `openRtpServer` |

`RtpSplitter` cuts out the RTP packets in TCP. It supports three formats: a 2-byte length in front, a 4-byte prefix with `$` and the channel number, and the private header of the ehome protocol.

If the length cut out exceeds `rtp.rtpMaxSize` (10 KB), or the RTP header is invalid, the connection is not closed right away. `RtpSession` searches the following data for the SSRC or the PS system header, and continues from there once it finds it.

### Authentication

`kBroadcastMediaPublish` (`on_publish`) is broadcast only when the first RTP packet arrives. Opening a port does not trigger it.

While waiting for the answer, data is still split into frames and cached, and is delivered after approval. Only frames within 10 seconds after the first packet are cached, later ones are dropped, so your business server should answer within 10 seconds.

After a rejection, the connection is closed when another packet arrives, and the `openRtpServer` port closes with it, without triggering `on_rtp_server_timeout`. TCP active mode is currently an exception: it closes only on timeout.

The code has no separate check for whether a stream with the same name is being pushed. With a duplicate name, `on_publish` is triggered as usual, and the new stream fails only when it registers its media source. See [How each kind of disconnect is handled](#how-each-kind-of-disconnect-is-handled).

## How it becomes frames

### Sorting and packet loss

Each payload type has its own `RtpReceiverImp`, which first sorts by sequence number, for both UDP and TCP. When a packet is missing, it waits for it to arrive, and skips it only when any of these happens:

- More than 1 second has passed since the last output.
- More than 1024 packets are cached.
- The sequence numbers differ by more than 256.

ZLMediaKit does not ask the other side to retransmit.

### Identifying the payload

`GB28181Process` first looks at the payload type (pt) in the RTP header:

|                               pt                               | Treated as                               |
| :------------------------------------------------------------: | :--------------------------------------- |
| Static payload types such as 0 and 8, used for example by G711 | The matching codec, not through PS or TS |
|                    `rtp_proxy.h264_pt` (98)                    | H264                                     |
|                    `rtp_proxy.h265_pt` (99)                    | H265                                     |
|                   `rtp_proxy.opus_pt` (100)                    | Opus                                     |
|      33, `rtp_proxy.ps_pt` (96), and other unknown types       | PS or TS, unknown types log a warning    |

PS and TS are not told apart by pt but by content: if the length of the first piece of data is a multiple of 188 and it starts with `0x47`, it is TS, otherwise it is treated as PS. This is detected once and does not change afterwards.

When the pt of the sender does not match the table above, for example it sends H264 with 96, the data is treated as PS and no audio or video can be parsed. In that case, change the matching configuration item.

### Splitting into frames

- **PS, TS**: `CommonRtpDecoder` joins packets with the same timestamp, and `DecoderImp` then splits the result into frames. If a missing packet is found while joining, this piece is dropped, until the timestamp changes or a packet with the end marker arrives.
- **Single codec**: the codec's own RTP decoder rebuilds the frames, the same one RTSP uses.

For H264 and H265 taken from PS or TS, by default it still waits for the next frame to arrive before it can tell that the previous frame is complete. `rtp_proxy.merge_frame` (1) controls this.

When the payload is a single codec, there is no program table to say how many tracks there are. A stream with only one audio or video track has to wait an extra `general.wait_add_track_ms` (3 seconds) before it can be played. You can skip this wait by saying with the `only_track` parameter, when opening the port, that there is only audio or only video. The same applies when PS or TS contains only audio.

RTP input has no direct forwarding. Even if the player uses RTSP, it receives re-muxed RTP.

### Skipping demux when nothing needs the data

When every protocol is set to convert only when someone is watching, and nobody is watching, nothing is being recorded, and no feature such as `startSendRtp` is in use, `RtpProcess` drops the received data right away without demuxing it. It still counts as having data, so there is no timeout. This does not happen with the default configuration.

## After a disconnect

### Timeout

`RtpProcess` checks every 3 seconds. If no new frame is produced for more than `rtp_proxy.timeoutSec` (15 seconds), it counts as a disconnect.

The timer counts **frames**. Receiving only RTP packets does not count. So these cases also time out:

- The port is open but no data ever arrives. `openRtpServer` starts the timer when the port is opened.
- RTP packets keep arriving, but no frame can be parsed, for example because pt is configured wrongly.
- `on_publish` is not answered for too long.

When the sender needs to pause, for example a paused replay, you can call `pauseRtpCheck` to pause the check, for at most 5 minutes by default, and resume it with `resumeRtpCheck`.

### How each kind of disconnect is handled

|                                                               | Fixed port, `openRtpServerMultiplex`      | `openRtpServer`                                                                                                                                               |
| :-----------------------------------------------------------: | :---------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|                            Timeout                            | Closes this stream, the port stays in use | Closes the port and triggers `on_rtp_server_timeout`                                                                                                          |
|             TCP passive mode, sender disconnects              | Closes this stream, the port stays in use | Closes the port, does not trigger `on_rtp_server_timeout`                                                                                                     |
|              TCP active mode, sender disconnects              | Active mode is not supported              | Does not reconnect, closes the port after the timeout                                                                                                         |
|             This stream is closed through the API             | Closes this stream, the port stays in use | Closes the port, does not trigger `on_rtp_server_timeout`                                                                                                     |
| Duplicate name, or not a single track ready within 10 seconds | Closes this stream, the port stays in use | UDP and TCP passive mode: closes the port, does not trigger `on_rtp_server_timeout`. TCP active mode: currently not closed, you need to call `closeRtpServer` |

UDP has no disconnect notification. After the sender stops, this is noticed only on timeout.

After a disconnect, the media source is destroyed at once, and players are disconnected with it. The grace period of `protocol.continue_push_ms` (15 seconds) has no effect on RTP. After an `openRtpServer` port closes, you need to open a port again before the sender can push again.

## RTCP

When a port from `openRtpServer` receives over UDP, it sends RTCP receiver reports (RR), at most once every 5 seconds. If it has received RTCP from the other side, it sends to that address. If not, it sends to the port after the other side's RTP port. The fixed port and `openRtpServerMultiplex` do not send RTCP.

## Sending out

ZLMediaKit can also send any existing stream out over RTP, for example to cascade to an upper-level platform. `RtpSender` does this. It takes data from the frame cache in `MultiMediaSourceMuxer`, regardless of where the stream comes from.

- `startSendRtp`: actively sends to the other side, over UDP or TCP.
- `startSendRtpPassive`: waits for the other side to connect first, or for UDP, waits for the other side to send a packet first.
- `startSendRtpTalk`: voice talk, reuses the connection of the other side's push to send audio back.

The payload is PS by default. You can also choose TS or a single codec. For usage, see [RESTful API](/guide/media_server/restful_api).

## Debugging

Set `rtp_proxy.dumpDir` (empty by default, nothing is saved) to a directory to save the received RTP packets, the joined PS/TS data and the extracted video. Use them to find which step went wrong, see [Generating debug files](/guide/protocol/gb28181/push_streaming#generating-debug-files).

## Related classes

All are in `src/Rtp` unless noted otherwise.

|                 Class                  | Role                                                                   |
| :------------------------------------: | :--------------------------------------------------------------------- |
|              `RtpServer`               | One receiving port, including UDP, TCP and TCP active connections      |
|              `RtpSession`              | Each stream on a multi-stream port, and all TCP connections            |
|             `RtpSplitter`              | Cuts RTP packets out of TCP data                                       |
|              `RtpProcess`              | Entry point of one stream: authentication, caching, timeout            |
|            `GB28181Process`            | Chooses the decoder by pt, tells PS from TS                            |
|     `RtpTrackImp`, `PacketSortor`      | Sort by sequence number, in `src/Rtsp/RtpReceiver.h`, shared with RTSP |
|           `CommonRtpDecoder`           | Joins packets with the same timestamp, in `src/Extension`              |
| `DecoderImp`, `PSDecoder`, `TSDecoder` | Split PS and TS into frames                                            |
|              `RtpSender`               | Sends RTP out                                                          |

The RTP decoder of each codec is in `ext-codec/`, for example `H264Rtp.cpp`.
