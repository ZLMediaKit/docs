---
title: SRT input
sidebar:
  order: 7
---

SRT is based on UDP and has built-in packet loss retransmission and encryption. It is often used to carry live streams over the public internet. Both OBS and FFmpeg can push with it. ZLMediaKit can receive an SRT push, and can also pull from another SRT server.

This page goes as far as the data becoming frames. For the steps after that, see [A frame, from input to playback](/reference/architecture/frame_path). The content matches the master branch of 2026-12-29 (commit `8f3293b`), and config options are described with their default values.

```mermaid
flowchart TB
    P["OBS, FFmpeg"] -->|"SRT push"| S["SrtSession<br/>receives UDP"]
    S --> T["SrtTransportImp<br/>handshake, retransmission,<br/>authentication"]
    O["Another SRT server"] -->|"SRT pull"| C["SrtPlayerImp<br/>handshake,<br/>retransmission"]
    T --> D1["DecoderImp<br/>demuxes TS<br/>into frames"]
    C --> D2["DecoderImp<br/>demuxes TS<br/>into frames"]
    D2 --> H["HlsDemuxer<br/>waits for ready tracks,<br/>releases by timestamp"]
    D1 --> M["MultiMediaSourceMuxer"]
    H --> M
```

SRT only handles transport. What it carries must be TS. You need `ENABLE_SRT` and `ENABLE_HLS` (used for TS demuxing) at build time. Both are on by default. For the URL format, parameters, and how to use OBS and FFmpeg, see the [SRT guide](/guide/protocol/srt).

## How a push comes in

The server listens on UDP port `srt.port` (9000). Set it to 0 to leave it off. Push and playback share this port.

Each peer address has one `SrtSession`, which only receives packets. The protocol is handled in `SrtTransportImp` and its parent class `SrtTransport`.

1. **First handshake** (INDUCTION): creates an `SrtTransportImp` and replies with a cookie.
2. **Second handshake** (CONCLUSION): the peer sends a request again with the cookie, `streamid`, latency and encryption information. The server checks the encryption, decides the latency, and replies. The handshake is then complete.
3. **Parse `streamid`**: gets the vhost, app, stream name, and whether this is a push or a playback.
4. **Authentication**: broadcasts `kBroadcastMediaPublish` (`on_publish`) and waits for your business server to answer.
5. **Create `MultiMediaSourceMuxer`**: the protocol conversion options come from the answer.

Authentication happens after the handshake. So when a push is rejected, the publisher first sees a successful connection and is then disconnected.

While waiting for authentication, received data is still demuxed into frames. The frames are cached first and delivered after authentication passes. At most 200 items are cached. Frames beyond that are dropped, and the connection is not disconnected.

The code has no separate check for whether a stream with the same name is being pushed. With a duplicate name, `on_publish` fires as usual. The new stream does not fail until it registers its media source, and is then disconnected.

### Rules for `streamid`

`streamid` must start with `#!::`, followed by `key=value` pairs separated by commas, for example `#!::r=live/test,m=publish`.

|  Key   | Meaning                                                                                                          |
| :----: | :--------------------------------------------------------------------------------------------------------------- |
|  `r`   | `app/stream name`, required. Only the first two parts are used, and extra parts are ignored                      |
|  `m`   | `publish` means push. Any other value, or no value, means playback                                               |
|  `h`   | vhost. If not given, the default is used. It only takes effect when `general.enableVhost` (off by default) is on |
| Others | Put into the URL parameters together with `m`. Your business server can read them in `on_publish` and `on_play`  |

If the format is wrong or `r` is missing, the connection is disconnected right after the handshake.

## How a pull comes in

When the URL starts with `srt://`, `PlayerProxy` uses `SrtPlayerImp`. The protocol handling, such as handshake and retransmission, is in its parent class `SrtCaller`.

ZLMediaKit can only connect to the other side as the caller. The other side's domain name is resolved to IPv4 only. The `streamid` is written in the URL and sent to the other side as is. Currently, a `streamid` that does not start with `#!::` is ignored, and an empty value is sent.

The following values are set by parameters of `addStreamProxy`. Writing them in the URL has no effect:

|   Parameter   | Effect                                                                                                                |
| :-----------: | :-------------------------------------------------------------------------------------------------------------------- |
|   `latency`   | Latency in milliseconds. If not given, it is calculated from the round-trip time, see [Latency](#latency)             |
| `passPhrase`  | Password. It is unrelated to the config option `srt.passPhrase`, which is only used on the receiving side             |
| `timeout_sec` | Timeout, 10 seconds by default. Both the handshake and the pull use it, see [After a disconnect](#after-a-disconnect) |

A successful handshake does not yet mean the pull succeeded. It must wait until the audio and video tracks in the TS are ready. Only then does `PlayerProxy` create the `MultiMediaSourceMuxer`. So when the other side does not have the stream, the handshake may still succeed, and then the other side disconnects or the connection times out. Both count as a failed pull.

If no track is usable after waiting 10 seconds (`general.wait_track_ready_ms`), but the other side keeps sending data, currently the connection is not disconnected. The proxy stays in the connecting state, and you need to delete it with `delStreamProxy` and add it again. During this time the `addStreamProxy` API does not return either.

## How it becomes frames

For both push and pull, `DecoderImp` demuxes TS into `Frame` objects. HLS and HTTP-TS use the same class. Frames found to be incomplete during demuxing are dropped.

For H264 and H265, by default the next frame must arrive before the previous frame is known to be complete. `rtp_proxy.merge_frame` (1) controls this step. Its name belongs to RTP, but it also applies to SRT. If audio arrives first after a keyframe, the keyframe is output immediately.

After the data becomes frames, push and pull take different paths:

- **Push**: frames go directly to `MultiMediaSourceMuxer`.
- **Pull**: frames first go through `HlsDemuxer`, which checks every 50 milliseconds and releases the frames that are due. The rules are the same as for [HLS and HTTP-TS pulls](/reference/architecture/hls_ts#how-it-becomes-frames). On a stable network this adds about 3 seconds of latency. It is more when the other side sends a lot of data at once, see [Latency](/reference/architecture/hls_ts#latency).

SRT has no direct forwarding. Even if the player also uses SRT, it receives re-muxed TS.

## After a disconnect

### Push

The push counts as disconnected in these cases:

- The publisher sends SHUTDOWN, or it is closed through the API.
- No packet is received for more than `srt.timeoutSec` (5 seconds). Keep-alive packets count too, so a publisher that has no picture but still sends keep-alives is not disconnected.
- The name duplicates an existing stream, or after waiting 10 seconds (`general.wait_track_ready_ms`), not one of the discovered audio and video tracks is ready.
- The publisher's IP or port changes. Connection migration is currently not supported. Packets from the new address are not handled, and the old connection is disconnected after it times out.

After the disconnect, the media source is destroyed immediately, and players are disconnected with it. The grace period after a disconnect, `protocol.continue_push_ms` (15 seconds), does not apply to SRT.

### Pull

The pull counts as disconnected in these cases:

- The other side sends SHUTDOWN.
- No packet is received for more than `timeout_sec` (10 seconds).
- After the handshake, no media data is received for more than `timeout_sec`. Receiving only keep-alives also counts as disconnected. This differs from push.

In the current version, if the connection is disconnected after the pull has succeeded, `PlayerProxy` is not notified, so it does not reconnect. The proxy still shows as playing and the media source still exists, but there is no new data. You need to delete it with `delStreamProxy` and add it again.

Failures before the pull succeeds are not affected. The proxy is still retried or deleted according to the rules of [pull proxies](/reference/architecture/proxy).

## Packet loss and retransmission

`SrtTransport` (server side) and `SrtCaller` (client side) each have their own send and receive logic. They work the same way and share the same set of queue classes.

**When receiving**, a packet first enters `PacketRecvQueue`:

- Packets in the right order are taken out immediately, without waiting.
- When a packet is missing in the middle, the later ones stay in the queue, and a NAK listing the missing sequence numbers is sent to the other side. The NAK interval depends on the round-trip time, with a minimum of 20 milliseconds.
- If the packet has still not arrived after waiting longer than the latency, the missing packet is skipped and reading continues.

**When sending**, sent packets are kept in `PacketSendQueue` until the other side confirms them, or until the latency time is exceeded. When a NAK arrives, the packets are resent from here. If a packet is no longer in the queue, a DROPREQ is sent to tell the other side to stop waiting.

Each of the two queues holds at most `srt.pktBufSize` (8192) packets. Packets that do not fit are dropped. When the bitrate is very high and the latency is set large, you need to increase this value too.

## Latency

SRT latency means "how long to wait at most when a packet is missing". Both sides agree on it during the handshake. Without packet loss, ZLMediaKit processes packets as soon as they arrive and does not delay them by this fixed amount.

|      | Value                                                                                                                                                                                                                                          |
| :--: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push | The largest of three: the value the peer asks for, the round-trip time measured during the handshake × `srt.latencyMul` (4), and 120 milliseconds                                                                                              |
| Pull | If `latency` is given, it is used. If not, the round-trip time × `srt.latencyMul` is used, no less than 120 milliseconds. If the value replied by the other side is larger, that one is used. The actual maximum wait is 1.25 times this value |

When there are many picture artifacts or dropped frames, you can increase the publisher's latency or `srt.latencyMul` to leave more time for retransmission.

## Encryption

The server password is `srt.passPhrase`. It is empty by default, which means no encryption. This is a global setting shared by push and playback.

- If only one side sets a password, or the two passwords differ, the handshake is rejected.
- The encryption is AES-CTR. The key length follows the side that initiates the connection. ZLMediaKit uses AES-128 when it pulls.
- OpenSSL is required at build time.

## Related classes

|                Class                 | Location   | Role                                                                                                |
| :----------------------------------: | :--------- | :-------------------------------------------------------------------------------------------------- |
|             `SrtSession`             | `srt/`     | Receives packets on the server, finds the matching `SrtTransportImp` by handshake info or socket id |
|            `SrtTransport`            | `srt/`     | Server protocol: handshake, encryption, retransmission, timeout                                     |
|          `SrtTransportImp`           | `srt/`     | Parses `streamid`, authenticates, demuxes TS on push, reads `TSMediaSource` on playback             |
|             `SrtCaller`              | `srt/`     | Client protocol, shared by pull and push out                                                        |
|     `SrtPlayer`, `SrtPlayerImp`      | `srt/`     | Pull client                                                                                         |
| `PacketRecvQueue`, `PacketSendQueue` | `srt/`     | Receive and send queues: ordering, keeping packets for retransmission                               |
|               `Crypto`               | `srt/`     | Encryption and decryption                                                                           |
|      `DecoderImp`, `TSDecoder`       | `src/Rtp`  | Demux TS into frames                                                                                |
|             `HlsDemuxer`             | `src/Http` | On pull, waits for ready tracks and releases by timestamp. Defined in `HlsPlayer.h`                 |
