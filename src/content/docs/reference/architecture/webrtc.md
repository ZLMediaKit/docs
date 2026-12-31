---
title: WebRTC input
sidebar:
  order: 6
---

When you push from a browser, the protocol is WebRTC. ZLMediaKit receives pushes from browsers or software that supports WHIP, handled by `WebRtcPusher`. It can also act as a client and pull from another ZLMediaKit, handled by `WebRtcProxyPlayerImp`. The audio and video that WebRTC carries are RTP too, so splitting them into frames uses the same code as RTSP.

This page stops where the data becomes frames. For the later steps, see [A frame, from input to playback](/reference/architecture/frame_path). It is based on the master branch as of 2026-12-29 (commit `8f3293b`). Configuration items are described with their default values. For how to build and use it, see [Build and use](/guide/protocol/webrtc/webrtc_compilation_and_use).

```mermaid
flowchart TB
    B["Browser<br/>WHIP push software"] -->|"HTTP signaling<br/>exchange SDP"| A["server/WebApi.cpp"]
    B -->|"audio and video<br/>UDP or TCP"| N["WebRtcSession"]
    A -->|"creates"| P["WebRtcPusher"]
    N --> P
    X["WebRtcProxyPlayerImp"] -->|"HTTP signaling<br/>exchange SDP"| O["Another ZLMediaKit"]
    X -->|"creates"| C["WebRtcPlayerClient"]
    O -->|"audio and video<br/>UDP"| C
    P --> D["RtspDemuxer<br/>splits into frames"]
    C --> D
    D --> M["MultiMediaSourceMuxer"]
    P -.->|"direct forwarding"| R["RtspMediaSource"]
    C -.->|"direct forwarding"| R
```

A WebRTC connection has two parts: first the SDP is exchanged through signaling, then an encrypted transport channel is set up to send and receive audio and video. The two parts use different ports.

## How a push comes in

### Signaling

The publisher sends its SDP (offer) to ZLMediaKit and gets the SDP of ZLMediaKit (answer). There are three entry points, and what follows is basically the same:

|              Entry point               | Where the code is     | Notes                                                                                                                                |
| :------------------------------------: | :-------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
|           `/index/api/whip`            | `server/WebApi.cpp`   | Standard WHIP API. Returns 201 on success, `Location` is the URL for ending the push                                                 |
|     `/index/api/webrtc?type=push`      | `server/WebApi.cpp`   | ZLMediaKit's own format, returns JSON                                                                                                |
| WebSocket signaling, that is, P2P mode | `WebRtcSignalingPeer` | First register ZLMediaKit with the signaling server using the `addWebrtcRoomKeeper` API, then the other side calls it by room number |

For the request and reply formats, see [Signaling exchange format](/guide/protocol/webrtc/webrtc_signaling_interaction_format). After the offer arrives:

1. **Authentication**: `WebRtcPluginManager::negotiateSdp` finds the handler for pushes, broadcasts `kBroadcastMediaPublish` (`on_publish`) and waits for your business server to answer.
2. **Duplicate check**: if a stream with the same name already exists (including one pulled by a pull proxy), it returns a failure.
3. **Create objects**: creates a `RtspMediaSourceImp` and a `WebRtcPusher`. The `WebRtcPusher` is usually on the thread that handles the signaling, and all sending and receiving for this stream then happens on this thread.
4. **Generate the answer**: done by `RtcConfigure` in `Sdp.cpp`, then returned to the publisher.

Two things are decided when generating the answer:

- **Which codec to use**: only one is chosen for each track. In the order of `rtc.preferredCodecV` (H264,H265,AV1,VP9,VP8) and `rtc.preferredCodecA` (PCMA,PCMU,opus,mpeg4-generic), the first one that the offer also has is chosen. So with the default configuration, audio pushed from a browser is usually PCMA. To use opus, put it first. If none is supported, that track is disabled.
- **Where to tell the other side to connect**: the address is `rtc.externIP`. If it is not configured, the IP in the `Host` of the request is used, and if there is still none, the network interface IP. The ports are `rtc.port` (UDP 8000) and `rtc.tcpPort` (TCP 8000). UDP is preferred by default, `rtc.preferred_tcp` (0) can change this to prefer TCP.

### Setting up the transport channel

After the publisher gets the answer, the connection is set up in the order below. Each step waits for the previous one to finish:

| Order | Protocol | Handling class  | What it does                                                                                                                                                                                              |
| :---: | :------: | :-------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   1   |   ICE    | `IceAgent`      | Confirms that both sides can send to and receive from each other, and selects an address. For a WHIP push, ZLMediaKit uses ICE Lite: it only replies to the other side's checks and does not send its own |
|   2   |   DTLS   | `DtlsTransport` | Handshake, verifies the other side's identity with the certificate fingerprint in the SDP, and gets the keys                                                                                              |
|   3   |   SRTP   | `SrtpSession`   | Uses the keys from the previous step to decrypt incoming RTP and RTCP, and to encrypt outgoing RTP and RTCP                                                                                               |

When step 2 finishes, `onStartWebRTC` is called: it records how SSRC, payload type and track map to each other according to the SDP, and hands the SDP to the media source. RTP that arrives before this is dropped.

The packets of all these protocols come in through the same port. `WebRtcTransport::inputSockData` tells them apart by their content.

## How a pull comes in

For URLs that start with `webrtc://` or `webrtcs://`, `PlayerProxy` uses `WebRtcProxyPlayerImp`. The `signaling_protocols` parameter in the URL decides the signaling method:

|                           | WHEP (default, value 0)                                                                                                      | P2P (value 1)                                                                                                                                          |
| :-----------------------: | :--------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
|   How signaling travels   | Sends an HTTP request to `/index/api/whep` on the origin server. This path is fixed, so the origin server must be ZLMediaKit | Connects to the WebSocket of the signaling server, and gives the other side's room number with the `peer_room_id` parameter                            |
| Address of the other side | In the answer                                                                                                                | Each side collects its own addresses and exchanges them through the signaling server. The addresses come from network interfaces and STUN/TURN servers |

`webrtc://` uses HTTP or WS, and `webrtcs://` uses HTTPS or WSS. If no port is written, they are 80 and 443.

After the SDP exchange, ICE, DTLS and SRTP are set up in the same order. The differences from a push are:

- ZLMediaKit is the active side. It starts the ICE checks and the DTLS handshake.
- Each network interface uses a random UDP port, not `rtc.port`. TCP addresses offered by the origin server are skipped, so pull works only over UDP.

**The pull succeeds when the DTLS handshake finishes.** RTP may not have arrived yet at this point. There are two ways to fail:

- Signaling timeout. For WHEP the default is 10 seconds. You can change it with the API parameter `timeout_sec`, but it cannot exceed the time in the next item. For P2P it cannot be changed: connecting to the signaling server takes at most 3 seconds, and registering and calling at most 10 seconds each.
- Signaling finished, but ICE or DTLS did not connect, for example because a firewall blocks the UDP port. It then fails only when the `rtc.timeoutSec` (15 seconds) timeout expires, regardless of `timeout_sec`. It counts from the start of the pull and is checked every 7.5 seconds, so it is actually 15 to 22.5 seconds.

## How it becomes frames

After decryption, incoming RTP goes to `WebRtcTransportImp::onRtp`. It looks at the mid in the RTP header extension first, then the SSRC if there is no mid, then the payload type if there is neither, and so finds the track. It then handles the packet by its kind:

|             Kind             | Handling class    | What it does                                                             |
| :--------------------------: | :---------------- | :----------------------------------------------------------------------- |
|         Ordinary RTP         | `WrappedRtpTrack` | Sends it straight to sorting                                             |
| Retransmission packet (RTX)  | `WrappedRtxTrack` | Restores the original sequence number, payload type and SSRC, then sorts |
| Redundant audio packet (RED) | `WrappedRedTrack` | Splits it into several ordinary RTP packets, then sorts                  |

After sorting it is the same as RTSP: a push goes to `RtspMediaSourceImp`, a pull goes to `RtspDemuxer`, and frames are rebuilt. The SDP decides which tracks there are. See [RTSP input](/reference/architecture/rtsp) for the rules.

### Direct forwarding

Sorted RTP packets are written unchanged into `RtspMediaSource`, for WebRTC and RTSP players. The switch is also `rtsp.directProxy` (1). There is no separate configuration item. A pull also requires `protocol.enable_rtsp` to be 1.

### Pushing several qualities at once (simulcast)

A browser can push several video streams of different quality at once. `WebRtcPusher` turns each one into a separate stream named "streamName_id". The id is the rid in the SDP. Without a rid, `r0` and `r1` are used in order. When RTP arrives, `RtpExtContext` determines which rid it belongs to. Audio is copied to every stream.

For example, pushing to `live/test` with rids `h` and `l` gives `live/test_h` and `live/test_l`, and generally no `live/test`.

Pull does not support simulcast.

## Packet loss and bitrate

|      Mechanism      | Handling class                       | What it does                                                                                                                                                                                        |
| :-----------------: | :----------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     **Sorting**     | `RtpChannel` (`WebRtcTransport.cpp`) | Packets with consecutive sequence numbers are output at once. When a packet is missing it waits first, and skips it beyond a limit                                                                  |
|      **NACK**       | `NackContext`                        | When a packet is found missing, asks the other side to retransmit it, at most `rtc.nackMaxCount` (15) times per packet, at intervals of about the round-trip time (taken as 10 to 200 milliseconds) |
|      **TWCC**       | `TwccContext`                        | Every 20 received packets or every 256 milliseconds, reports the arrival time of each packet to the other side, which adjusts its bitrate. Used only when the SDPs of both sides support it         |
|      **REMB**       | `WebRtcTransportImp`                 | When `rtc.rembBitRate` (0) is set to a non-zero value, TWCC is turned off and the other side is told a fixed bitrate limit instead                                                                  |
|       **PLI**       | `WebRtcTransportImp`                 | When receiving video, requests a keyframe every 2 seconds. A source code comment says this is to make playback over other protocols easier                                                          |
| **Receiver report** | `RtcpContextForRecv`                 | Sends an RTCP RR every 5 seconds                                                                                                                                                                    |

After a missing packet is detected, about 8 more packets must arrive for video, or about 4 for audio, before the first NACK is sent. `rtc.nackRtpSize` and `rtc.nackAudioRtpSize` control this.

The longest sorting wait differs between video and audio. The missing packet is skipped when any one condition is met. The conditions are checked when the next packet arrives:

|       | Packets held                   | Sequence number gap          | Time since last output                    |
| :---: | :----------------------------- | :--------------------------- | :---------------------------------------- |
| Video | `rtc.nackMaxSize` (2048)       | Half of `rtc.nackMaxSize`    | `rtc.nackMaxMS` (3 seconds)               |
| Audio | `rtc.jitterAudioMaxCache` (10) | `rtc.jitterAudioMaxJump` (5) | `rtc.jitterAudioMaxMS` (300 milliseconds) |

So on a good network, sorting adds no latency. But if one video packet is never successfully retransmitted, sorting waits up to about 3 seconds. After that, video converted to other protocols usually recovers only at the next keyframe.

## After a disconnect

### Push

| Cause of the disconnect                                                                              | What happens                                                                                           |
| :--------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| The publisher closes the connection (DTLS close notification), or sends DELETE to the `Location` URL | The media source is destroyed at once                                                                  |
| Closed through the API                                                                               | The media source is destroyed at once                                                                  |
| No RTP or RTCP report for more than `rtc.timeoutSec` (15 seconds), for example the network is cut    | The media source is destroyed. This is checked every 7.5 seconds, so it is actually 15 to 22.5 seconds |

- Whatever the cause, **the media source is not kept after a WebRTC push disconnects**, and `protocol.continue_push_ms` has no effect.
- Receiving only ICE check packets (STUN) still counts as no data.
- The timer starts when the `WebRtcPusher` is created, so if the SDP is exchanged but the connection is never established, it is also destroyed after the time in the table above.
- When the publisher changes networks (for example from Wi-Fi to 4G), the push does not break as long as it continues this connection from the new address. A disconnected `WebRtcSession` only removes one of the addresses.

### Pull

If no RTP or RTCP report arrives within `rtc.timeoutSec` (15 seconds), it counts as a disconnect. This is also checked every 7.5 seconds. The API parameter `media_timeout_ms`, used by other protocols, has no effect here.

After a disconnect, `PlayerProxy` reconnects automatically, starting again from the SDP exchange. See [Pull proxies, pushers and clusters](/reference/architecture/proxy) for the rules. The effect of `general.resetWhenRePlay` is the same as for an [RTSP pull](/reference/architecture/rtsp).

There are two points to watch in the current version:

- When the origin server closes the connection, it does not reconnect right away. It still waits for the timeout above.
- After a pull proxy is deleted, the direct forwarding `RtspMediaSource` is not unregistered right away. It also waits for the timeout.

## Ports and threads

| Configuration item (default) | Protocol  | Use                                                        |
| :--------------------------: | :-------- | :--------------------------------------------------------- |
|      `rtc.port` (8000)       | UDP       | Audio and video for all pushes and playback                |
|     `rtc.tcpPort` (8000)     | TCP       | Same as above, for networks where UDP does not get through |
|   `rtc.signalingPort` (0)    | WebSocket | P2P signaling server, 0 means off                          |
|      `rtc.icePort` (0)       | UDP       | STUN/TURN server, 0 means off                              |

P2P mode also uses an extra random UDP port on each network interface.

All clients share the one port `rtc.port` and are told apart by the ICE username (ufrag). The ufrag is the identifier of the connection, and `WebRtcTransportManager` uses it to find the matching `WebRtcTransportImp`.

`WebRtcTransportImp` picks its thread when it is created, but data may first arrive on another thread, so it has to be moved over:

- **UDP**: every thread listens on `rtc.port`. When an address sends its first STUN packet, the ufrag is read from it and the owner thread is looked up. A separate socket is created for this address on that thread, and later packets are generally received by it directly. If the first packet is not STUN, or no matching connection is found, it is dropped.
- **TCP**: each packet has a 2-byte length in front. If the thread that accepted the connection is the wrong one, the socket is moved to the correct thread and the `WebRtcSession` is created again.

A pull does not go through this step. Its sockets are all created on the thread of the `PlayerProxy`.

## Related classes

All are in `webrtc/`.

|                      Class                      | Role                                                                                                                               |
| :---------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------- |
|              `WebRtcPluginManager`              | Finds the handler by `push`, `play` or `talk`, does authentication and creates objects                                             |
|                `WebRtcTransport`                | Transport channel: SDP, ICE, DTLS, SRTP, and datachannel (needs `ENABLE_SCTP`)                                                     |
|              `WebRtcTransportImp`               | Inherits the class above and handles RTP and RTCP: telling tracks apart, retransmission, bitrate feedback, timeout                 |
|                 `WebRtcPusher`                  | Receives pushes                                                                                                                    |
|  `WebRtcProxyPlayerImp`, `WebRtcPlayerClient`   | Pull. The former handles signaling and the playback result, the latter receives audio and video                                    |
|          `WebRtcPlayer`, `WebRtcTalk`           | Send audio and video to players; two-way talk                                                                                      |
|                 `WebRtcSession`                 | One UDP address or one TCP connection, passes received packets to `WebRtcTransportImp`                                             |
|           `IceTransport`, `IceAgent`            | Base class for sending and receiving STUN packets; the ICE process of one connection                                               |
|            `IceServer`, `IceSession`            | Built-in STUN/TURN server                                                                                                          |
| `WebRtcSignalingPeer`, `WebRtcSignalingSession` | Client and server for P2P signaling                                                                                                |
|          `RtcSession`, `RtcConfigure`           | Parse and generate SDP, in `Sdp.cpp`                                                                                               |
|    `NackContext`, `NackList`, `TwccContext`     | Request retransmission when receiving; keep sent packets when sending, so the other side can request retransmission; TWCC feedback |
