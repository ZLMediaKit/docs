---
title: SRT
---

## 特性

- NACK(重传)
- listener 支持(服务器模式)
- caller 支持：通过`addStreamProxy`拉流，通过`addStreamPusherProxy`推流
- 支持加密(AES-128/192/256，caller 模式主动连接时使用 AES-128)
- 推流只支持 ts 推流
- 拉流只支持 ts 拉流
- 协议实现 [参考](https://haivision.github.io/srt-rfc/draft-sharabayko-srt.html)
- 版本支持(>=1.3.0)
- fec 没有实现

## 使用

zlm 中的 srt 根据 streamid 来确定是推流还是拉流，来确定 vhost,app,streamid(ZLM 中的)、

srt 中的 streamid 为 `#!::key1=value1,key2=value2,key3=value4......`

h,r 为特殊的 key,来确定 vhost,app,streamid,如果没有 h 则 vhost 为默认值

m 为特殊 key 来确定是推流还是拉流，如果为 publish 则为推流，否则为拉流 ,如果不存在 m,则默认为拉流

其他 key 与 m 会作为 webhook 的鉴权参数

如：

```
#!::h=zlmediakit.com,r=live/test,m=publish

vhost = zlmediakit.com

app = live

streamid = test
```

是推流

- OBS 推流地址

  `srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish`

- ffmpeg 推流

  `ffmpeg -re -stream_loop -1 -i test.ts -c:v copy -c:a copy -f mpegts srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish`

- ffplay 拉流

  `ffplay -i srt://192.168.1.105:9000?streamid=#!::r=live/test`

- vlc 拉流
  - vlc 拉流需要在偏好设置->串流输出->访问输出->SRT 中设置 streamid,例如`#!::r=live/test`
  - 拉流时只需填入`srt://192.168.1.105:9000`即可

## 配置

```ini
[srt]
#srt播放推流、播放超时时间,单位秒
timeoutSec=5
#srt udp服务器监听端口号，0为不开启
port=9000
#延迟缓存的估算参数，握手阶段估算rtt，latencyMul*rtt为最大缓存时长(不小于120毫秒)
latencyMul=4
#包缓存的大小
pktBufSize=8192
#srt udp服务器的密码,为空表示不加密
passPhrase=
```

编译选项为`ENABLE_SRT`，默认开启；加密功能需要编译时找到 OpenSSL。

## 加密

设置`srt.passPhrase`后，推流和拉流客户端都必须使用相同的密码，否则握手被拒绝；未设置密码时，带密码的客户端同样会被拒绝。

```bash
ffmpeg -re -stream_loop -1 -i test.ts -c copy -f mpegts "srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish&passphrase=0123456789abc"
```

## 作为 caller 拉流和推流

zlm 可以主动连接其它 SRT 服务器(包括另一台 zlm)，url 格式如下：

```
srt://host:port?streamid=#!::r=app/stream          # 拉流
srt://host:port?streamid=#!::r=app/stream,m=publish  # 推流
```

- `streamid`必须以`#!::`开头，否则不会发送给对端。
- 仅支持 ipv4(或解析到 ipv4 的域名)。

`addStreamProxy`和`addStreamPusherProxy`接口的可选参数：

| 参数          | 说明                                                                |
| ------------- | ------------------------------------------------------------------- |
| `passPhrase`  | 加密密码(注意大小写)，为空表示不加密；与配置项`srt.passPhrase`无关  |
| `latency`     | 延迟缓存时长(毫秒)，`0`(默认)表示按`latencyMul*rtt`估算，不小于 120 |
| `timeout_sec` | 超时时间(秒)                                                        |

拉流：

```bash
curl "http://127.0.0.1/index/api/addStreamProxy" \
  --data "secret=your_secret" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data "passPhrase=0123456789abc" \
  --data-urlencode "url=srt://192.168.1.105:9000?streamid=#!::r=live/test"
```

推流时`schema`必须为`ts`：

```bash
curl "http://127.0.0.1/index/api/addStreamPusherProxy" \
  --data "secret=your_secret" \
  --data "schema=ts" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "dst_url=srt://192.168.1.105:9000?streamid=#!::r=live/test,m=publish"
```
