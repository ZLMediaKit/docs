---
title: SRT
---

## feature

- NACK (retransmission)
- listener support (server mode)
- caller support: pull a stream with `addStreamProxy`, push a stream with `addStreamPusherProxy`
- Encryption is supported (AES-128/192/256; AES-128 is used when zlm connects actively in caller mode)
- Push supports ts only
- Pull supports ts only
- Protocol implementation [reference](https://haivision.github.io/srt-rfc/draft-sharabayko-srt.html)
- version support (>=1.3.0)
- fec is not implemented

## usage

SRT in zlm uses the streamid to decide whether the request is a push or a pull, and to determine vhost, app and streamid (the ones in ZLM).

The streamid in srt is `#!::key1=value1,key2=value2,key3=value4......`

h and r are special keys that determine vhost, app and streamid. If there is no h, vhost has its default value.

m is a special key that decides between push and pull. If it is publish, the request is a push, otherwise it is a pull. If there is no m, it is a pull by default.

The other keys and m are passed to the webhook as authentication parameters.

For example:

```
#!::h=zlmediakit.com,r=live/test,m=publish

vhost = zlmediakit.com

app = live

streamid = test
```

is a push.

- OBS push URL

  `srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish`

- ffmpeg push

  `ffmpeg -re -stream_loop -1 -i test.ts -c:v copy -c:a copy -f mpegts srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish`

- ffplay pull

  `ffplay -i srt://192.168.1.105:9000?streamid=#!::r=live/test`

- vlc pull
  - To pull with vlc, set the streamid in Preferences -> Stream output -> Access output -> SRT, for example `#!::r=live/test`
  - When you pull, you only need to enter `srt://192.168.1.105:9000`

## configuration

```ini
[srt]
#Timeout for srt playback and push, in seconds
timeoutSec=5
#Listening port of the srt udp server, 0 means off
port=9000
#Estimation factor for the latency buffer. rtt is estimated during the handshake, and latencyMul*rtt is the maximum buffer duration (not less than 120 ms)
latencyMul=4
#Size of the packet buffer
pktBufSize=8192
#Password of the srt udp server, empty means no encryption
passPhrase=
```

The build option is `ENABLE_SRT`, enabled by default. Encryption requires that OpenSSL is found at build time.

## encryption

After you set `srt.passPhrase`, push and pull clients must use the same password, otherwise the handshake is rejected. When no password is set, a client with a password is rejected too.

```bash
ffmpeg -re -stream_loop -1 -i test.ts -c copy -f mpegts "srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish&passphrase=0123456789abc"
```

## pull and push as a caller

zlm can actively connect to other SRT servers (including another zlm). The URL format is:

```
srt://host:port?streamid=#!::r=app/stream          # pull
srt://host:port?streamid=#!::r=app/stream,m=publish  # push
```

- `streamid` must start with `#!::`, otherwise it is not sent to the peer.
- Only ipv4 (or a domain name that resolves to ipv4) is supported.

Optional parameters of the `addStreamProxy` and `addStreamPusherProxy` APIs:

| Parameter     | Description                                                                                               |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| `passPhrase`  | Encryption password (note the case), empty means no encryption; unrelated to the setting `srt.passPhrase` |
| `latency`     | Latency buffer duration (ms), `0` (default) means estimated as `latencyMul*rtt`, not less than 120        |
| `timeout_sec` | Timeout (s)                                                                                               |

Pull:

```bash
curl "http://127.0.0.1/index/api/addStreamProxy" \
  --data "secret=your_secret" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data "passPhrase=0123456789abc" \
  --data-urlencode "url=srt://192.168.1.105:9000?streamid=#!::r=live/test"
```

For push, `schema` must be `ts`:

```bash
curl "http://127.0.0.1/index/api/addStreamPusherProxy" \
  --data "secret=your_secret" \
  --data "schema=ts" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "dst_url=srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish"
```
