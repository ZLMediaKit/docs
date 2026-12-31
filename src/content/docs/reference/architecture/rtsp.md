---
title: RTSP input
sidebar:
  order: 4
---

RTSP sends signaling over a TCP connection. Audio and video travel over RTP, which can use the same TCP connection or UDP. ZLMediaKit can receive RTSP pushes from software such as FFmpeg, handled by `RtspSession`. It can also pull RTSP streams from another streaming server, handled by `RtspPlayerImp`.

This page stops where the data becomes frames. For the later steps, see [A frame, from input to playback](/reference/architecture/frame_path). It is based on the master branch as of 2026-12-29 (commit `8f3293b`). Configuration items are described with their default values.

```mermaid
flowchart TB
    P["Push software<br/>such as FFmpeg"] -->|"RTSP push"| S["RtspSession"]
    O["Another streaming server"] -->|"RTSP pull"| R["RtspPlayerImp"]
    S --> Q["RtpReceiver<br/>checks and sorts RTP"]
    R --> Q
    Q --> D["RtspDemuxer<br/>splits into frames"]
    D --> M["MultiMediaSourceMuxer"]
    Q -.->|"direct forwarding"| RS["RtspMediaSource"]
```

## How a push comes in

The server listens on `rtsp.port` (554). RTSPS uses `rtsp.sslport`, which is 0 in the configuration file by default, so it is off. Each TCP connection has one `RtspSession`. A connection can only push or play, not both.

1. **`ANNOUNCE`**: carries the push URL and the SDP. The URL needs at least two levels, the app and the stream name. A trailing `.sdp` is removed.
2. **Authentication**: broadcasts `kBroadcastMediaPublish` (`on_publish`) and waits for your business server to answer. If it is not approved, the server replies 401 and disconnects.
3. **Duplicate check**: if a stream with the same name already exists (including one pulled by a pull proxy), the server replies 406 and disconnects.
4. **Create the media source**: parses the SDP and creates a `RtspMediaSourceImp`. It contains the `RtspDemuxer` that splits packets and the `MultiMediaSourceMuxer` that converts to other protocols. If the SDP has neither audio nor video, the server replies 403 and disconnects.
5. **`SETUP`**: once per track. It chooses TCP or UDP transport. The first `SETUP` decides the transport.
6. **`RECORD`**: every track must have completed `SETUP` first, otherwise the server disconnects.

If step 4 is not completed within `rtsp.handshakeSecond` (15 seconds) after the connection is made, the connection is closed. A business server that answers `on_publish` too slowly also hits this limit.

## How a pull comes in

For URLs that start with `rtsp://` or `rtsps://`, `PlayerProxy` uses `RtspPlayerImp`. Its parent class `RtspPlayer` handles the protocol exchange:

1. Connects to the origin server, sends `OPTIONS` and then `DESCRIBE`, and gets the SDP from the `DESCRIBE` reply.
2. Sends one `SETUP` for each track.
3. Sends `PLAY`.

If one of the first two commands gets 401, it retries with the username and password from the URL. Both Digest and Basic are supported. On 301 or 302, it starts again at the new URL. If the new URL belongs to another server, the original username and password are not sent.

**The pull succeeds when the 200 reply to `PLAY` arrives.** RTP may not have arrived yet at this point. It is a failure if more than 10 seconds pass from connecting to receiving this reply. You can change this with the API parameter `timeout_sec`. If no RTP ever arrives after success, it disconnects and reconnects according to the timeout rule below.

If you only want one of the tracks, set it with the API parameter `play_track`: 1 is video, 2 is audio. If the origin server does not have that track, the pull fails.

## Transport modes

Support for each transport mode differs by scenario:

|    Transport    | Push to ZLMediaKit         | ZLMediaKit pulls       | Play from ZLMediaKit                                           | ZLMediaKit pushes out |
| :-------------: | :------------------------- | :--------------------- | :------------------------------------------------------------- | :-------------------- |
|     **TCP**     | Supported                  | Supported, the default | Supported                                                      | Supported             |
|     **UDP**     | Supported                  | Supported              | Supported                                                      | Supported             |
|  **Multicast**  | Not supported, replies 461 | Supported, IPv4 only   | Currently unusable: `SETUP` succeeds, but `PLAY` gets no reply | Not supported         |
| **HTTP tunnel** | Currently unusable         | Not supported          | Supported                                                      | Not supported         |

- **Push and playback**: the client chooses in `SETUP`. If you set `rtsp.rtpTransportType` (-1, no restriction), a client that uses another mode gets 461. Some clients retry with another mode after 461. A comment in the configuration file says FFmpeg and VLC support this.
- **Pull**: choose with the API parameter `rtp_type`: 0 is TCP, 1 is UDP, 2 is multicast. The `Transport` in the origin server's reply has the final say. For example, if you request UDP but the origin server replies TCP, TCP is used.
- **UDP ports**: with UDP transport, whether pushing, pulling, playing or pushing out, each track takes a pair of ports (RTP and RTCP) from `rtp_proxy.port_range` (30000-35000). This range is shared with GB28181 input. Open it in your firewall.
- **UDP source**: only UDP packets from the same IP as the RTSP connection are accepted. Packets from other sources are dropped, and a warning is logged.
- **UDP pull**: at the start, a 4-byte packet is sent to the origin server's RTP port to get through NAT.
- **HTTP tunnel**: the client wraps RTSP in HTTP requests and uses the same RTSP port.

## The SDP decides the tracks

`SdpParser` parses the SDP:

- Only one audio track and one video track are supported. On push, if the SDP has several tracks of the same kind and the publisher sends `SETUP` for an extra track, the connection is closed. On pull, `SETUP` is sent only for the first audio track and the first video track.
- If an `m=` line has several payload types, only the first one is used.
- The SDP decides the number of tracks. There is no need to wait an extra 3 seconds, as RTMP does, to see whether there is another track.

`Factory` looks up the plugin for each codec in the SDP. If there is none, that track cannot be converted to other protocols, but direct forwarding still works and RTSP players receive it.

When RTP arrives, the payload type in the packet header tells which track it belongs to (for UDP, the port tells). With TCP transport, if the payload type is not in the SDP:

- **Push**: with only one track, the packet counts as part of that track. With two tracks, the connection is closed.
- **Pull**: the packet is dropped, without disconnecting.

## How it becomes frames

`RtpTrack` checks each RTP packet first. These packets are dropped:

- Larger than `rtp.rtpMaxSize` (10 KB).
- Wrong payload type. On push, the first packet of the track sets the expected value. On pull, the SDP does.
- The SSRC differs from the previous one, and the original SSRC was still seen within the last 3 seconds. It switches to the new SSRC only after the original one has stopped for 3 seconds.

`PacketSortor` sorts the packets that pass by sequence number and hands them to `RtspDemuxer`, where the RTP decoder of each codec rebuilds the frames.

### Packet loss and reordering

Packets with consecutive sequence numbers are output at once, so sorting adds no latency. When a packet is missing, later packets are held while it waits. It stops waiting and skips the missing packets when any one of these is true:

- More than 1024 packets are held.
- The newest sequence number and the awaited one differ by more than 256.
- More than 1 second has passed since the last output.

These conditions are checked when the next packet arrives. When it gives up, it logs `packet dropped` with the range of missing sequence numbers.

RTSP input does not ask the other side to retransmit. A packet lost over UDP can only be skipped. Video converted to other protocols usually freezes until the next keyframe. Players that get direct forwarding may show corrupted video. On a poor network, you can use TCP instead.

When the sequence number suddenly goes down, for example because the source restarted its encoder, output continues from the new numbers generally only after 256 such packets are held, or more than 1 second has passed since the last output.

## Direct forwarding

Both push and pull write the sorted RTP packets unchanged into `RtspMediaSource`, for RTSP and WebRTC players. This media source is registered when the first RTP packet arrives, without waiting for the tracks to be ready. On pull, setting `protocol.enable_rtsp` to 0 turns off direct forwarding too.

Direct forwarding has some costs. For example, RTP packets that are too large do not suit UDP playback, and WebRTC playback may lack SPS/PPS. See [Direct forwarding of raw packets within the same protocol](/reference/architecture/overview#the-same-protocol-forwards-the-original-packets-directly). If you hit these problems, set `rtsp.directProxy` to 0, so that `MultiMediaSourceMuxer` muxes the data again.

## RTCP and keepalive

**Push**: each track replies with an RTCP receiver report (RR) every 5 seconds, triggered by incoming RTP packets. Sender reports (SR) from the publisher are used to convert RTP timestamps to NTP time. The publisher does not need to send heartbeats. The connection does not time out as long as there is data.

**Pull**: some origin servers disconnect if they get no heartbeat for a long time, so `RtspPlayer` sends one every 5 seconds, also triggered by incoming RTP packets. Some origin servers require RTCP and some require signaling. By default the two are sent in turn, see [issue #642](https://github.com/ZLMediaKit/ZLMediaKit/issues/642). You can adjust this with API parameters:

|     Parameter      | Default | Effect                                                          |
| :----------------: | :------ | :-------------------------------------------------------------- |
|  `rtsp_beat_type`  | 0       | 0 sends them in turn, 1 sends only RTCP, 2 sends only signaling |
| `beat_interval_ms` | 5000    | Send interval in milliseconds                                   |

The signaling heartbeat uses `GET_PARAMETER`. If the origin server does not list this command in its `OPTIONS` reply, `OPTIONS` is used instead.

## After a disconnect

### Push

| Cause of the disconnect                                                                                                      | What happens                                                                                                                                                      |
| :--------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The publisher stops normally with `TEARDOWN`, or the stream is closed through the API                                        | The media source is destroyed at once, and players are disconnected with it                                                                                       |
| Data that breaks the protocol arrives, for example the unknown payload type above                                            | The connection is closed and the media source is destroyed at once                                                                                                |
| The connection drops without `TEARDOWN`, for example the push software crashes                                               | The media source is kept for `protocol.continue_push_ms` (15 seconds)                                                                                             |
| No data at all, neither signaling nor RTP, for more than `rtsp.keepAliveSecond` (15 seconds), for example the network is cut | The connection is closed, and the media source is kept for another 15 seconds. A new push before the connection is closed counts as a duplicate push and gets 406 |

A new push to the same URL during the grace period reuses the original media source, and players are not disconnected. The new push is still authenticated, but the SDP and the protocol conversion options stay as before. Only `continue_push_ms` in this answer takes effect.

WebRTC players are currently an exception: after a new push, if the RTP SSRC differs from the original one, their connection stays but they receive no new audio or video. They need to play again.

The grace period works only when `rtsp.directProxy` is on. When it is off, a new push within these 15 seconds counts as a duplicate push and gets 406.

### Pull

Each of these counts as a disconnect:

- The RTSP TCP connection closes. This also applies when RTP goes over UDP.
- After waiting 10 seconds (`general.wait_track_ready_ms`), not a single audio or video track is ready. UDP transport is an exception: currently it does not disconnect, only the direct forwarding `RtspMediaSource` remains, and the other protocols never appear.
- No RTP for more than 5 seconds. This is checked every 2.5 seconds. You can change it with the API parameter `media_timeout_ms`.
- An RTP packet with an incorrect length arrives. With TCP transport, signaling that cannot be parsed after success is only dropped, without disconnecting.

After a disconnect, `PlayerProxy` reconnects automatically, starting again from `OPTIONS`. See [Pull proxies, pushers and clusters](/reference/architecture/proxy) for the rules.

When `general.resetWhenRePlay` is 0, the re-muxed media sources are kept while reconnecting, but the direct forwarding `RtspMediaSource` is still destroyed. So RTSP and WebRTC players are still disconnected. Other players are not actively disconnected. For exceptions, see [Pull disconnect](/reference/architecture/frame_path#a-pull-disconnects).

## Related classes

All are in `src/Rtsp` unless a directory is given.

|                Class                 | Role                                                                                                        |
| :----------------------------------: | :---------------------------------------------------------------------------------------------------------- |
|            `RtspSession`             | Server-side connection, handles push and play commands                                                      |
|    `RtspPlayer`, `RtspPlayerImp`     | Pull client. The former handles the protocol exchange, the latter splits packets and does direct forwarding |
|            `RtspSplitter`            | Separates signaling and RTP packets from TCP data, shared by server and client                              |
|             `SdpParser`              | Parses SDP                                                                                                  |
|      `RtpTrack`, `PacketSortor`      | Check RTP packets and sort them by sequence number                                                          |
|            `RtspDemuxer`             | Creates tracks from the SDP and passes RTP to the decoder of each codec, which rebuilds frames              |
|          `RtspMediaSource`           | Holds the SDP and the ring buffer that players read                                                         |
|         `RtspMediaSourceImp`         | Media source for pushes, does direct forwarding, packet splitting and protocol conversion                   |
|             `RtspMuxer`              | Muxes frames into RTP, for converting other protocols to RTSP                                               |
|    `RtpMultiCaster`, `UDPServer`     | Send RTP for multicast playback; provide the shared RTCP port                                               |
| `RtcpContext` (directory `src/Rtcp`) | Collects statistics on sent and received RTP and builds RTCP reports                                        |

RTP muxing and demuxing for each codec is in `ext-codec/`, for example `H264Rtp.cpp`.
