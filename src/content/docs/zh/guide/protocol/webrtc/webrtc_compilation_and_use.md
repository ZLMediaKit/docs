---
title: webrtc 编译与使用
---

## 环境

```shell
编译机器：
centos 7.6
gcc version 5.4.0 (GCC)
cmake version 3.20.5
```

## 依赖准备

`ENABLE_WEBRTC`默认为`ON`，但依赖 OpenSSL 和 libsrtp(2.x 版本)。任一依赖找不到时，cmake 只打印警告并关闭 WebRTC，编译仍会成功，生成的程序没有 WebRTC 功能。执行 cmake 后请确认输出中有`WebRTC 功能已开启`。

- OpenSSL 装在非默认目录时，用`-DOPENSSL_ROOT_DIR=<目录>`指定。
- cmake 查找`srtp2/srtp.h`头文件和`srtp2`库，libsrtp 装在非默认目录时，用`-DSRTP_PREFIX=<目录>`指定。
- datachannel 功能另外依赖 usrsctp，见下文。

- openssl 安装 (openssl 版本要求 1.1 以上)

  ```shell
  $ wget https://www.openssl.org/source/openssl-1.1.1k.tar.gz
  $ tar -xvzf openssl-1.1.1k.tar.gz
  $ cd openssl-1.1.1k
  $ yum install -y zlib zlib-devel perl-CPAN
  $ ./config shared --openssldir=/usr/local/openssl --prefix=/usr/local/openssl
  $ make && make install
  $ echo "/usr/local/lib64/" >> /etc/ld.so.conf
  $ echo "/usr/local/openssl/lib" >> /etc/ld.so.conf
  $ ldconfig
  $ ln -s /usr/local/openssl/bin/openssl  /usr/local/bin/openssl # 替换系统openssl，非必须
  $ openssl version -a
  ```

- libsrtp 安装

  点击[这里](https://codeload.github.com/cisco/libsrtp/tar.gz/refs/tags/v2.3.0)下载安装

  ```shell
  $ tar -xvzf libsrtp-2.3.0.tar.gz
  $ cd libsrtp-2.3.0
  $ ./configure --enable-openssl --with-openssl-dir=/usr/local/openssl
  $ make -j8 && make install
  ```

  对于一些比较新的编译环境（如 GCC 10+），编译 libsrtp-2.3.0 可能会存在问题，可以考虑切换到 2.5.0 版本，即

  ```sh
  $ wget https://github.com/cisco/libsrtp/archive/refs/tags/v2.5.0.tar.gz
  $ tar -xvzf libsrtp-2.5.0.tar.gz
  $ cd libsrtp-2.5.0
  ```

## 编译

- 下载 zlm 源码

  ```shell
  #国内用户推荐从同步镜像网站gitee下载
  git clone --depth 1 https://gitee.com/xia-chu/ZLMediaKit
  cd ZLMediaKit
  #千万不要忘记执行这句命令
  git submodule update --init
  ```

- 编译

  未指定`CMAKE_BUILD_TYPE`时默认编译 Debug 版本，输出在`release/linux/Debug`目录。

  ```shell
  $ mkdir build
  $ cd build
  $ cmake .. -DOPENSSL_ROOT_DIR=/usr/local/openssl  # WebRTC 默认开启
  $ cmake --build . --target MediaServer

  # 最终输出
  [ 96%] Built target test_rtcp_fci
  [ 96%] Building CXX object tests/CMakeFiles/test_rtp.dir/test_rtp.cpp.o
  [ 97%] Linking CXX executable ../../release/linux/Debug/test_rtp
  [ 97%] Built target test_rtp
  [ 97%] Building CXX object tests/CMakeFiles/test_wsServer.dir/test_wsServer.cpp.o
  [ 97%] Linking CXX executable ../../release/linux/Debug/test_wsServer
  [ 97%] Built target test_wsServer
  [ 97%] Building CXX object tests/CMakeFiles/test_server.dir/test_server.cpp.o
  [ 97%] Linking CXX executable ../../release/linux/Debug/test_server
  [ 97%] Built target test_server
  [ 98%] Built target jsoncpp
  [ 98%] Linking CXX executable ../../release/linux/Debug/MediaServer
  [100%] Built target MediaServer
  ```

## 修改配置文件

由于 webrtc 协议需要告知播放器服务器所在 ip，如果该 ip 对播放器不可见，会导致 webrtc 无法联通。请修改配置文件中`rtc.externIP`为播放器可见 ip，如果不设置该配置项，zlmediakit 将获取网卡 ip(一般是内网 ip)，那么将无法跨 nat 使用 webrtc。

```ini
[rtc]
#rtc推流、播放超时时间,单位秒
timeoutSec=15
#本机对rtc客户端的可见ip，作为服务器时一般为公网ip，可有多个，用','分开，当置空时，会自动获取网卡ip
#支持环境变量，以$开头，如"$EXTERN_IP"
externIP=
#rtc udp服务器监听端口号，所有rtc客户端将通过该端口传输stun/dtls/srtp/srtcp数据，
#该端口是多线程的，同时支持客户端网络切换导致的连接迁移
#需要注意的是，如果服务器在nat内，需要做端口映射时，必须确保外网映射端口跟该端口一致
port=8000
#rtc tcp服务器监听端口号，在udp 不通的情况下，会使用tcp传输数据，端口映射要求同上
tcpPort=8000
#是否优先采用webrtc over tcp模式
preferred_tcp=0
#设置remb比特率(bit/s)，非0时关闭twcc并开启remb。该设置在rtc推流时有效，可以控制推流画质
rembBitRate=0
#rtc支持的音频、视频codec类型,在前面的优先级更高
preferredCodecA=PCMA,PCMU,opus,mpeg4-generic
preferredCodecV=H264,H265,AV1,VP9,VP8
```

其它配置项：

| 配置项                                                          | 默认值           | 说明                                                                                               |
| --------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| `interfaces`                                                    | 空               | ICE/TURN 绑定 socket 使用的网卡名(取第一个)，用于无法直接绑定公网 ip 的机器；支持`$`开头的环境变量 |
| `start_bitrate`、`max_bitrate`、`min_bitrate`                   | `0`              | 非 0 时写入 sdp 的`x-google-start-bitrate`、`x-google-max-bitrate`、`x-google-min-bitrate`         |
| `bfilter`                                                       | `0`              | 是否尝试过滤 B 帧                                                                                  |
| `datachannel_echo`                                              | `1`              | datachannel 收到的数据是否原样回显(测试用)                                                         |
| `maxRtpCacheMS`、`maxRtpCacheSize`                              | `5000`、`2048`   | 发送端 rtp 重传缓存的最大时长(毫秒)和个数                                                          |
| `nackMaxSize`、`nackMaxMS`                                      | `2048`、`3000`   | 接收视频的排序缓存最大个数和最大延迟(毫秒)                                                         |
| `jitterAudioMaxCache`、`jitterAudioMaxJump`、`jitterAudioMaxMS` | `10`、`5`、`300` | 接收音频的排序缓存个数、最大跳跃包数、最大延迟(毫秒)                                               |
| `nackMaxCount`                                                  | `15`             | nack 最多请求重传次数                                                                              |
| `nackIntervalRatio`                                             | `1.0`            | nack 重传间隔，rtt 的倍数                                                                          |
| `nackRtpSize`、`nackAudioRtpSize`                               | `8`、`4`         | 一个视频/音频 nack 包包含的 rtp 个数                                                               |

P2P 信令服务器和 STUN/TURN 相关配置项见下文。

### TCP 模式

zlm 默认同时监听`rtc.port`(udp)和`rtc.tcpPort`(tcp)，返回的 sdp 中两种 candidate 都有，udp 优先。udp 不通时客户端使用 tcp。如需优先使用 tcp，设置`rtc.preferred_tcp=1`，或在信令请求的 url 上加`preferred_tcp=1`。端口设置为`0`表示不监听。

## 测试

测试页面在`www/webrtc`目录，启动 MediaServer 后访问`http://127.0.0.1/webrtc/`即可(http 端口非 80 时请带上端口)。页面提供`push`、`play`、`talk`、`echo`四种模式，请先推流后，再测试播放。其中`echo`仅 Debug 编译版本支持。

浏览器只允许在 https 或本机地址(`localhost`、`127.0.0.1`)下使用摄像头和麦克风，从其它机器推流时需要通过 https 访问。源码自带的证书`default.pem`(域名`default.zlmediakit.com`)已经过期，请替换为自己的证书。如果 webrtc 无法播放，
请参考此[issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/1277)

## 问题解决

- 提示 `gmake[3]: *** No rule to make target `/usr/lib64/libssl.so', needed by `../release/linux/Debug/MediaServer'.  Stop.`

  ```sh
  cd /usr/local/openssl/lib
  cp -r ./* /usr/lib64/
  ```

- ubuntu22.04编译(wsl安装虚拟机)
  openssl 安装

  ```shell
  sudo apt update
  sudo apt install libssl-dev
  ls /usr/lib/x86_64-linux-gnu/libssl* /usr/lib/x86_64-linux-gnu/libcrypto*
  ##测试openssl是否安装成功
  openssl version -a
  ```

  libsrtp 安装

  ```shell
  $ wget https://github.com/cisco/libsrtp/archive/refs/tags/v2.5.0.tar.gz
  $ tar -xvzf libsrtp-2.5.0.tar.gz
  $ cd libsrtp-2.5.0
  $./configure --enable-openssl
  $ make -j8 && make install
  ```

  zlm 编译

  ```shell
  $ mkdir build
  $ cd build
  $ cmake ..
  $ cmake --build . --target MediaServer
  ```

  运行测试

  ```shell
  $ cd release/linux/Debug
  $ sudo ./MediaServer
  ```

  访问http://localhost/webrtc/ 测试，选择"echo"，点击"开始(start)"，使用本地不需要证书
  使用wsl安装ubuntu,启动后可以本地访问

- datachannel(usrsctp)

  `ENABLE_SCTP`默认为`ON`，cmake 找到 usrsctp(头文件`usrsctp.h`和库`usrsctp`)后才会开启 datachannel，并打印`WebRTC datachannel 功能已打开`；找不到时其它 WebRTC 功能不受影响。请在编译 zlm 之前安装 [usrsctp](https://github.com/sctplab/usrsctp)：

  ```shell
  $ git clone https://github.com/sctplab/usrsctp
  $ cd usrsctp && mkdir build && cd build
  $ cmake -DCMAKE_POSITION_INDEPENDENT_CODE=ON .. && make -j8 && make install
  ```

- ubuntu 编译

  可以参考网友大神自制[这里](https://blog.csdn.net/haysonzeng/article/details/116754065)

- windows 编译

  可以参考网友大神自制[这里](https://blog.csdn.net/byna11sina11/article/details/119786889)

  还有[这里](https://github.com/ZLMediaKit/ZLMediaKit/issues/1081#issuecomment-910141630)

## Q And A(播放问题) ?

- obs 推流 rtc 播放一卡一卡？

  web 的 rtc h264 不支持 B 帧，需要去掉 B 帧, 使用 FFmpeg 时需要添加`-bf 0`参数，或者指定 h264 profile 为 baseline

- rtsp 推流，rtc 播放不成功？

  rtsp 推流需要把 zlm 的配置文件中的 directProxy 设置为 0

- webrtc 视频或者音频播放不出来？

  web 客户端的 rtc 支持 h264,opus/48000/2,pcma/8000,pcmu/8000 等编码格式，检查一下编码格式是否正确，一般都是音频不支持，需要使用 transcode 分支来转码（视频不会转码）

## 作为 WebRTC 客户端拉流和推流

zlm 可以作为 WebRTC 客户端，从另一台 zlm 拉流，或把本机的流推给另一台 zlm。分别使用[addStreamProxy 和 addStreamPusherProxy 接口](/zh/guide/media_server/restful_api)。C++ 和 C SDK 的用法以及运行效果见[webrtc 重磅更新](/zh/reference/development_log/webrtc_ice_full)。

### url 格式

```
webrtc://host[:port]/app/stream[?参数]
webrtcs://host[:port]/app/stream[?参数]
```

- `webrtc`表示信令走 http(或 ws)，`webrtcs`表示走 https(或 wss)；端口默认分别为`80`和`443`。
- `host`为域名(且不是`localhost`)时会作为虚拟主机名，也可用参数`vhost`指定；仅在开启虚拟主机时生效。
- `signaling_protocols`：`0`(默认)为 WHIP/WHEP，`1`为 websocket P2P 信令。
- `peer_room_id`：P2P 模式下对端的房间号。

WHIP/WHEP 模式下，实际请求的地址固定为`http(s)://host:port/index/api/whep`(拉流)或`/index/api/whip`(推流)，并带上`app`、`stream`和 url 中的全部参数(例如鉴权参数)。因此不能填写任意第三方服务器的 WHIP/WHEP 地址。

作为客户端时，媒体传输只支持 udp，不支持 webrtc over tcp。

### 拉流

```bash
curl "http://127.0.0.1/index/api/addStreamProxy" \
  --data "secret=your_secret" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "url=webrtc://source.server.com:80/live/source_stream"
```

连接信息可通过`/index/api/getWebrtcProxyPlayerInfo`接口查询。

### 推流

`schema`必须为`rtsp`。

```bash
curl "http://127.0.0.1/index/api/addStreamPusherProxy" \
  --data "secret=your_secret" \
  --data "schema=rtsp" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "dst_url=webrtc://target.server.com:80/live/target_stream"
```

`url`和`dst_url`本身带有`?`和`&`时必须做 url 编码(上例使用`--data-urlencode`)。

## P2P 模式

P2P 模式使用 zlm 自定义的 websocket 信令：被呼叫方以房间号注册到信令服务器，呼叫方指定该房间号拉流或推流，双方交换 ICE candidate 后建立连接。信令服务器和 STUN/TURN 服务器都内置在 zlm 中。

```mermaid
sequenceDiagram
    participant A as zlm A(被呼叫方)
    participant S as 信令服务器
    participant B as zlm B(呼叫方)
    A->>S: addWebrtcRoomKeeper(room_id=peer_a)
    B->>S: addStreamProxy(peer_room_id=peer_a)
    S->>A: 转发呼叫(offer)
    A->>S: answer
    S->>B: 转发 answer
    A-->>B: 交换 ICE candidate 后传输媒体(直连或经 TURN)
```

1. 在作为信令服务器的 zlm 上开启信令和 STUN/TURN 端口(默认都是`0`，即不开启)：

   ```ini
   [rtc]
   signalingPort=3000
   signalingSslPort=3001
   icePort=3478
   iceTcpPort=3478
   ```

2. 在被呼叫方 zlm A 上注册房间：

   ```bash
   curl "http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=your_secret&server_host=signaling.server.com&server_port=3000&room_id=peer_a&ssl=0"
   ```

3. 在呼叫方 zlm B 上拉取 A 的流`live/test`(url 中填信令服务器地址)：

   ```bash
   curl "http://127.0.0.1/index/api/addStreamProxy" \
     --data "secret=your_secret" \
     --data "vhost=__defaultVhost__" \
     --data "app=live" \
     --data "stream=test" \
     --data-urlencode "url=webrtc://signaling.server.com:3000/live/test?signaling_protocols=1&peer_room_id=peer_a"
   ```

   推流时用`addStreamPusherProxy`，`dst_url`格式相同。使用 wss 时用`webrtcs://`和`signalingSslPort`端口，注册时用`ssl=1`。

被呼叫方收到呼叫后照常触发`on_play`(被拉流)或`on_publish`(被推流) hook。

:::caution
信令服务器不做鉴权，任何能访问信令端口的客户端都可以注册和呼叫。信令端口和 STUN/TURN 端口监听时不受`general.listen_ip`限制。
:::

相关接口`addWebrtcRoomKeeper`、`delWebrtcRoomKeeper`、`listWebrtcRoomKeepers`、`listWebrtcRooms`见[RESTful API](/zh/guide/media_server/restful_api)。

## STUN/TURN 服务器

设置`rtc.icePort`(udp)或`rtc.iceTcpPort`(tcp)后，zlm 即作为 STUN/TURN 服务器，默认都不开启。

| 配置项                 | 默认值        | 说明                                                                |
| ---------------------- | ------------- | ------------------------------------------------------------------- |
| `signalingPort`        | `0`           | websocket 信令服务器端口，`0`不开启                                 |
| `signalingSslPort`     | `0`           | wss 信令服务器端口，`0`不开启                                       |
| `icePort`              | `0`           | STUN/TURN udp 端口，`0`不开启                                       |
| `iceTcpPort`           | `0`           | STUN/TURN tcp 端口，`0`不开启                                       |
| `enableTurn`           | `1`           | STUN/TURN 端口是否提供 TURN 中继服务                                |
| `iceUfrag`             | `ZLMediaKit`  | STUN/TURN 用户名                                                    |
| `icePwd`               | `ZLMediaKit`  | STUN/TURN 密码                                                      |
| `port_range`           | `49152-65535` | TURN 中继分配的端口范围，至少 36 个端口                             |
| `iceTransportPolicy`   | `0`           | zlm 选择连接路径的策略：`0`不限制，`1`仅中继(Relay)，`2`仅直连(P2P) |
| `iceSessionTimeoutSec` | `60`          | udp ICE 会话空闲超时时间(秒)，`0`关闭；有 TURN 分配时不会关闭       |
| `max_stun_retry`       | `7`           | STUN 请求最大重传次数                                               |

P2P 模式下，信令服务器会把自身的 STUN/TURN 地址和账号下发给注册者：ip 取`externIP`的第一个值(未配置时取网卡 ip)，端口为`icePort`，走 udp；`enableTurn=0`时只作为 STUN 使用。因此使用 P2P 时需要设置`icePort`。目前不支持配置第三方 STUN/TURN 服务器。

:::caution
公网部署时请修改默认的`iceUfrag`和`icePwd`，并在防火墙放行信令端口、STUN/TURN 端口和`port_range`范围内的 udp 端口。
:::
