---
title: WebRTC Signaling Interaction Format
---

## Introduction

The zlmediakit WebRTC signaling supports the whip/whep standard. The addresses are:

Push: `http://127.0.0.1/index/api/whip?app=live&stream=test`, public test address https://zlmediakit.com/index/api/whip?app=live&stream=test

Pull: `http://127.0.0.1/index/api/whep?app=live&stream=test`, public test address https://zlmediakit.com/index/api/whep?app=live&stream=test

A whip/whep request works like this:

- Request method: HTTP POST, `Content-Type: application/sdp`, the body is the WebRTC offer SDP
- Success response: status code `201`, the body is the answer SDP, `Content-Type: application/sdp`, and the `Location` header is the address that deletes the connection
- Negotiation failure: status code `406`, the body is a plain text error message (when the body or the `app`/`stream` parameter is missing, the server returns 200 and a JSON error message)
- Delete the connection: send an HTTP `DELETE` request to the `Location` address. It returns 200 on success

```http
HTTP/1.1 201 Created
Content-Type: application/sdp
Location: http://127.0.0.1/index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F1&token=mA0r1UFFunAW1A1mVc9jKBf7DHHyZ928

v=0
o=...
```

These APIs do not check the secret. The `on_publish` hook authenticates push and the `on_play` hook authenticates playback. For the parameters, see [RESTful API](/guide/media_server/restful_api).

The request URLs of whip/whep and of the private signaling below support these optional url parameters:

| Parameter       | Description                                                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preferred_tcp` | Whether to prefer webrtc over tcp: `1` prefers tcp, `0` prefers udp. The default is the setting `rtc.preferred_tcp`                                                                |
| `cand_udp`      | Sets the udp candidate in the answer sdp, format `ip:port`. If the server has several IP addresses or is behind NAT, the client can choose the address it uses to reach the server |
| `cand_tcp`      | Sets the tcp candidate in the answer sdp, same format                                                                                                                              |

For example: `http://127.0.0.1/index/api/whep?app=live&stream=test&preferred_tcp=1&cand_tcp=192.168.1.10:8000`

The rest of this page covers the private signaling format.

## 1. Basic Format of WebRTC SDP Exchange Request

- Request URL: /index/api/webrtc?app=live&stream=test&type=[push/play/talk/echo]
- Request method: HTTP POST
- Request body: WebRTC offer SDP
- Response body:

```json
{
  "code": 0,
  "id": "rBIAAU+4T7g/1",
  "sdp": "v=0\r\no=mozilla...THIS_IS_SDPARTA-99.0 6880954646154322397 0 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0 1\r\na=extmap-allow-mixed\r\na=msid-semantic: WMS *\r\na=ice-lite\r\nm=audio 8000 UDP/TLS/RTP/SAVPF 8\r\nc=IN IP4 127.0.0.1\r\na=rtcp:8000 IN IP4 127.0.0.1\r\na=ice-ufrag:rBIAAU+4T7g/1\r\na=ice-pwd:2NaJls51BT2gYpTqmVBbFL85\r\na=fingerprint:sha-256 5D:43:0F:2C:BD:82:BB:C5:B4:77:42:D3:8C:2B:D5:1A:32:59:39:1D:78:7A:BB:88:E2:EF:2A:60:37:AD:6E:A3\r\na=setup:passive\r\na=mid:0\r\na=ice-lite\r\na=extmap:1 urn:ietf:params:rtp-hdrext:ssrc-audio-level\r\na=extmap:2/sendonly urn:ietf:params:rtp-hdrext:csrc-audio-level\r\na=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid\r\na=recvonly\r\na=rtcp-mux\r\na=rtpmap:8 PCMA/8000/1\r\na=candidate:a5a82204 1 udp 110 127.0.0.1 8000 typ host\r\na=candidate:30f55f5a 1 tcp 105 127.0.0.1 8000 typ host tcptype passive\r\nm=video 8000 UDP/TLS/RTP/SAVPF 126 127\r\nc=IN IP4 127.0.0.1\r\na=rtcp:8000 IN IP4 127.0.0.1\r\na=ice-ufrag:rBIAAU+4T7g/1\r\na=ice-pwd:2NaJls51BT2gYpTqmVBbFL85\r\na=fingerprint:sha-256 5D:43:0F:2C:BD:82:BB:C5:B4:77:42:D3:8C:2B:D5:1A:32:59:39:1D:78:7A:BB:88:E2:EF:2A:60:37:AD:6E:A3\r\na=setup:passive\r\na=mid:1\r\na=ice-lite\r\na=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid\r\na=extmap:4 http://www.webrtc.org/experiments/rtp-hdrext/abs-send-time\r\na=extmap:5 urn:ietf:params:rtp-hdrext:toffset\r\na=extmap:6/sendonly http://www.webrtc.org/experiments/rtp-hdrext/playout-delay\r\na=extmap:7 http://www.ietf.org/id/draft-holmer-rmcat-transport-wide-cc-extensions-01\r\na=recvonly\r\na=rtcp-mux\r\na=rtpmap:126 H264/90000\r\na=rtcp-fb:126 ccm fir\r\na=rtcp-fb:126 goog-remb\r\na=rtcp-fb:126 nack\r\na=rtcp-fb:126 nack pli\r\na=rtcp-fb:126 transport-cc\r\na=fmtp:126 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f\r\na=rtpmap:127 rtx/90000\r\na=fmtp:127 apt=126\r\na=candidate:a5a82204 1 udp 110 127.0.0.1 8000 typ host\r\na=candidate:30f55f5a 1 tcp 105 127.0.0.1 8000 typ host tcptype passive\r\n",
  "type": "answer"
}
```

`id` is the unique identifier of this connection, and `type` is always `answer`. On failure, the HTTP status code is still 200, and the response has a non-zero `code` and a `msg`, for example:

```json
{
  "code": -400,
  "msg": "already publishing"
}
```

## 2. Supported Type Types

- push: WebRTC push
- play: WebRTC playback
- talk: voice talk. It plays the given stream and sends the audio from the client back along the push link of that stream (only for streams received through RTP push, such as GB28181). For the url parameters, see [RESTful API](/guide/media_server/restful_api)
- echo: WebRTC mirror echo (only for WebRTC two-way testing, only in Debug builds)
- You can develop and register more type plugins.

## 3. Example

- Request:

```http
POST /index/api/webrtc?app=live&stream=test&type=push HTTP/1.1
Host: 127.0.0.1:8080
User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:109.0) Gecko/20100101 Firefox/111.0
Accept: application/json, text/plain, */*
Accept-Language: zh-CN,zh;q=0.8,zh-TW;q=0.7,zh-HK;q=0.5,en-US;q=0.3,en;q=0.2
Accept-Encoding: gzip, deflate, br
Content-Type: text/plain;charset=utf-8
Content-Length: 2654
Origin: http://127.0.0.1:8080
Connection: keep-alive
Referer: http://127.0.0.1:8080/webrtc/
Cookie: ZL_COOKIE=45bcd71af9fbfa8fe576d1ef3f42ef69
Sec-Fetch-Dest: empty
Sec-Fetch-Mode: cors
Sec-Fetch-Site: same-origin

v=0
o=mozilla...THIS_IS_SDPARTA-99.0 6880954646154322397 0 IN IP4 0.0.0.0
s=-
t=0 0
a=fingerprint:sha-256 10:09:E1:DB:B6:2D:58:ED:B3:7A:7A:B7:77:34:64:06:65:E7:5F:F2:CB:B5:BA:1A:C5:7C:A6:F5:8C:29:45:E0
a=group:BUNDLE 0 1
a=ice-options:trickle
a=msid-semantic:WMS *
m=audio 9 UDP/TLS/RTP/SAVPF 109 9 0 8 101
c=IN IP4 0.0.0.0
a=sendrecv
a=extmap:1 urn:ietf:params:rtp-hdrext:ssrc-audio-level
a=extmap:2/recvonly urn:ietf:params:rtp-hdrext:csrc-audio-level
a=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid
a=fmtp:109 maxplaybackrate=48000;stereo=1;useinbandfec=1
a=fmtp:101 0-15
a=ice-pwd:e4efb3b86c1b7e1cb8fd949db7796641
a=ice-ufrag:24ab201c
a=mid:0
a=msid:- {2320d86d-4e2f-4c3f-a378-b9e701dceeae}
a=rtcp-mux
a=rtpmap:109 opus/48000/2
a=rtpmap:9 G722/8000/1
a=rtpmap:0 PCMU/8000
a=rtpmap:8 PCMA/8000
a=rtpmap:101 telephone-event/8000/1
a=setup:actpass
a=ssrc:1347702353 cname:{e94c5049-fb95-4bd6-b2d1-221cd51b713f}
m=video 9 UDP/TLS/RTP/SAVPF 120 124 121 125 126 127 97 98
c=IN IP4 0.0.0.0
a=sendrecv
a=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid
a=extmap:4 http://www.webrtc.org/experiments/rtp-hdrext/abs-send-time
a=extmap:5 urn:ietf:params:rtp-hdrext:toffset
a=extmap:6/recvonly http://www.webrtc.org/experiments/rtp-hdrext/playout-delay
a=extmap:7 http://www.ietf.org/id/draft-holmer-rmcat-transport-wide-cc-extensions-01
a=fmtp:126 profile-level-id=42e01f;level-asymmetry-allowed=1;packetization-mode=1
a=fmtp:97 profile-level-id=42e01f;level-asymmetry-allowed=1
a=fmtp:120 max-fs=12288;max-fr=60
a=fmtp:124 apt=120
a=fmtp:121 max-fs=12288;max-fr=60
a=fmtp:125 apt=121
a=fmtp:127 apt=126
a=fmtp:98 apt=97
a=ice-pwd:e4efb3b86c1b7e1cb8fd949db7796641
a=ice-ufrag:24ab201c
a=mid:1
a=msid:- {270d6bf9-cf47-4e3f-9bb5-e9bf7143ea4a}
a=rtcp-fb:120 nack
a=rtcp-fb:120 nack pli
a=rtcp-fb:120 ccm fir
a=rtcp-fb:120 goog-remb
a=rtcp-fb:120 transport-cc
a=rtcp-fb:121 nack
a=rtcp-fb:121 nack pli
a=rtcp-fb:121 ccm fir
a=rtcp-fb:121 goog-remb
a=rtcp-fb:121 transport-cc
a=rtcp-fb:126 nack
a=rtcp-fb:126 nack pli
a=rtcp-fb:126 ccm fir
a=rtcp-fb:126 goog-remb
a=rtcp-fb:126 transport-cc
a=rtcp-fb:97 nack
a=rtcp-fb:97 nack pli
a=rtcp-fb:97 ccm fir
a=rtcp-fb:97 goog-remb
a=rtcp-fb:97 transport-cc
a=rtcp-mux
a=rtcp-rsize
a=rtpmap:120 VP8/90000
a=rtpmap:124 rtx/90000
a=rtpmap:121 VP9/90000
a=rtpmap:125 rtx/90000
a=rtpmap:126 H264/90000
a=rtpmap:127 rtx/90000
a=rtpmap:97 H264/90000
a=rtpmap:98 rtx/90000
a=setup:actpass
a=ssrc:3676200744 cname:{e94c5049-fb95-4bd6-b2d1-221cd51b713f}
a=ssrc:3937745592 cname:{e94c5049-fb95-4bd6-b2d1-221cd51b713f}
a=ssrc-group:FID 3676200744 3937745592
```

- Response:

```http
HTTP/1.1 200 OK
Connection: keep-alive
Content-Length: 2069
Content-Type: application/json; charset=utf-8
Keep-Alive: timeout=30, max=100

{
   "code" : 0,
   "id" : "rBIAAU+4T7g/1",
   "sdp" : "v=0\r\no=mozilla...THIS_IS_SDPARTA-99.0 6880954646154322397 0 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0 1\r\na=extmap-allow-mixed\r\na=msid-semantic: WMS *\r\na=ice-lite\r\nm=audio 8000 UDP/TLS/RTP/SAVPF 8\r\nc=IN IP4 127.0.0.1\r\na=rtcp:8000 IN IP4 127.0.0.1\r\na=ice-ufrag:rBIAAU+4T7g/1\r\na=ice-pwd:2NaJls51BT2gYpTqmVBbFL85\r\na=fingerprint:sha-256 5D:43:0F:2C:BD:82:BB:C5:B4:77:42:D3:8C:2B:D5:1A:32:59:39:1D:78:7A:BB:88:E2:EF:2A:60:37:AD:6E:A3\r\na=setup:passive\r\na=mid:0\r\na=ice-lite\r\na=extmap:1 urn:ietf:params:rtp-hdrext:ssrc-audio-level\r\na=extmap:2/sendonly urn:ietf:params:rtp-hdrext:csrc-audio-level\r\na=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid\r\na=recvonly\r\na=rtcp-mux\r\na=rtpmap:8 PCMA/8000/1\r\na=candidate:a5a82204 1 udp 110 127.0.0.1 8000 typ host\r\na=candidate:30f55f5a 1 tcp 105 127.0.0.1 8000 typ host tcptype passive\r\nm=video 8000 UDP/TLS/RTP/SAVPF 126 127\r\nc=IN IP4 127.0.0.1\r\na=rtcp:8000 IN IP4 127.0.0.1\r\na=ice-ufrag:rBIAAU+4T7g/1\r\na=ice-pwd:2NaJls51BT2gYpTqmVBbFL85\r\na=fingerprint:sha-256 5D:43:0F:2C:BD:82:BB:C5:B4:77:42:D3:8C:2B:D5:1A:32:59:39:1D:78:7A:BB:88:E2:EF:2A:60:37:AD:6E:A3\r\na=setup:passive\r\na=mid:1\r\na=ice-lite\r\na=extmap:3 urn:ietf:params:rtp-hdrext:sdes:mid\r\na=extmap:4 http://www.webrtc.org/experiments/rtp-hdrext/abs-send-time\r\na=extmap:5 urn:ietf:params:rtp-hdrext:toffset\r\na=extmap:6/sendonly http://www.webrtc.org/experiments/rtp-hdrext/playout-delay\r\na=extmap:7 http://www.ietf.org/id/draft-holmer-rmcat-transport-wide-cc-extensions-01\r\na=recvonly\r\na=rtcp-mux\r\na=rtpmap:126 H264/90000\r\na=rtcp-fb:126 ccm fir\r\na=rtcp-fb:126 goog-remb\r\na=rtcp-fb:126 nack\r\na=rtcp-fb:126 nack pli\r\na=rtcp-fb:126 transport-cc\r\na=fmtp:126 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f\r\na=rtpmap:127 rtx/90000\r\na=fmtp:127 apt=126\r\na=candidate:a5a82204 1 udp 110 127.0.0.1 8000 typ host\r\na=candidate:30f55f5a 1 tcp 105 127.0.0.1 8000 typ host tcptype passive\r\n",
   "type" : "answer"
}
```
