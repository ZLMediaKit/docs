---
title: Compiling and Using WebRTC
---

## Environment

```shell
Build machine:
centos 7.6
gcc version 5.4.0 (GCC)
cmake version 3.20.5
```

## Dependency Preparation

`ENABLE_WEBRTC` is `ON` by default, but it depends on OpenSSL and libsrtp (version 2.x). If cmake cannot find one of them, it only prints a warning and turns WebRTC off. The build still succeeds, but the program has no WebRTC function. After you run cmake, check that the output contains `WebRTC 功能已开启` (the WebRTC function is enabled).

- If OpenSSL is not installed in the default directory, set the path with `-DOPENSSL_ROOT_DIR=<directory>`.
- cmake looks for the `srtp2/srtp.h` header file and the `srtp2` library. If libsrtp is not installed in the default directory, set the path with `-DSRTP_PREFIX=<directory>`.
- The datachannel function also depends on usrsctp, see below.

- Install openssl (version 1.1 or above is required)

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
  $ ln -s /usr/local/openssl/bin/openssl  /usr/local/bin/openssl # Replace the system openssl, optional
  $ openssl version -a
  ```

- Install libsrtp

  Click [here](https://codeload.github.com/cisco/libsrtp/tar.gz/refs/tags/v2.3.0) to download, then install it.

  ```shell
  $ tar -xvzf libsrtp-2.3.0.tar.gz
  $ cd libsrtp-2.3.0
  $ ./configure --enable-openssl --with-openssl-dir=/usr/local/openssl
  $ make -j8 && make install
  ```

  In some newer build environments (such as GCC 10+), libsrtp-2.3.0 may fail to compile. You can switch to version 2.5.0:

  ```sh
  $ wget https://github.com/cisco/libsrtp/archive/refs/tags/v2.5.0.tar.gz
  $ tar -xvzf libsrtp-2.5.0.tar.gz
  $ cd libsrtp-2.5.0
  ```

## Compilation

- Download the zlm source code

  ```shell
  #Users in China are recommended to download from the mirror site gitee
  git clone --depth 1 https://gitee.com/xia-chu/ZLMediaKit
  cd ZLMediaKit
  #Do not forget to run this command
  git submodule update --init
  ```

- Compile

  If `CMAKE_BUILD_TYPE` is not set, the build is a Debug build and the output goes to the `release/linux/Debug` directory.

  ```shell
  $ mkdir build
  $ cd build
  $ cmake .. -DOPENSSL_ROOT_DIR=/usr/local/openssl  # WebRTC is enabled by default
  $ cmake --build . --target MediaServer

  # Final output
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

## Modify Configuration File

The WebRTC protocol has to tell the player the IP address of the server. If the player cannot reach this IP address, the WebRTC connection fails. Set `rtc.externIP` in the configuration file to an IP address that the player can reach. If you do not set it, zlmediakit uses the IP address of the network card (usually a private IP address), and then you cannot use WebRTC across NAT.

```ini
[rtc]
#Timeout for rtc playback and push, in seconds
timeoutSec=15
#IP address of this machine that rtc clients can reach, usually the public IP address for a server. You can set several, separated by ','. If empty, the IP address of the network card is used
#Environment variables are supported, starting with $, such as "$EXTERN_IP"
externIP=
#Listening port of the rtc udp server. All rtc clients send stun/dtls/srtp/srtcp data through this port.
#This port is multithreaded and supports connection migration caused by a client switching networks.
#Note: if the server is behind NAT and needs port mapping, the external mapped port must be the same as this port
port=8000
#Listening port of the rtc tcp server. tcp is used to send data when udp does not work. The port mapping requirement is the same as above
tcpPort=8000
#Whether to prefer webrtc over tcp mode
preferred_tcp=0
#remb bitrate (bit/s). When not 0, twcc is turned off and remb is turned on. It applies to rtc push and can control the quality of the pushed stream
rembBitRate=0
#Audio and video codec types supported by rtc, earlier entries have higher priority
preferredCodecA=PCMA,PCMU,opus,mpeg4-generic
preferredCodecV=H264,H265,AV1,VP9,VP8
```

Other settings:

| Setting                                                         | Default          | Description                                                                                                                                                                                |
| --------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `interfaces`                                                    | empty            | Name of the network card that ICE/TURN sockets bind to (the first one is used), for machines that cannot bind the public IP address directly; environment variables starting with `$` work |
| `start_bitrate`, `max_bitrate`, `min_bitrate`                   | `0`              | When not 0, written to `x-google-start-bitrate`, `x-google-max-bitrate` and `x-google-min-bitrate` in the sdp                                                                              |
| `bfilter`                                                       | `0`              | Whether to try to filter out B-frames                                                                                                                                                      |
| `datachannel_echo`                                              | `1`              | Whether to echo back the data received on the datachannel unchanged (for testing)                                                                                                          |
| `maxRtpCacheMS`, `maxRtpCacheSize`                              | `5000`, `2048`   | Maximum duration (ms) and number of packets of the sender rtp retransmission cache                                                                                                         |
| `nackMaxSize`, `nackMaxMS`                                      | `2048`, `3000`   | Maximum number of packets and maximum delay (ms) of the reorder buffer for received video                                                                                                  |
| `jitterAudioMaxCache`, `jitterAudioMaxJump`, `jitterAudioMaxMS` | `10`, `5`, `300` | Number of packets, maximum packet jump and maximum delay (ms) of the reorder buffer for received audio                                                                                     |
| `nackMaxCount`                                                  | `15`             | Maximum number of nack retransmission requests                                                                                                                                             |
| `nackIntervalRatio`                                             | `1.0`            | nack retransmission interval, as a multiple of rtt                                                                                                                                         |
| `nackRtpSize`, `nackAudioRtpSize`                               | `8`, `4`         | Number of rtp packets covered by one video/audio nack packet                                                                                                                               |

The settings for the P2P signaling server and STUN/TURN are described below.

### TCP Mode

By default, zlm listens on both `rtc.port` (udp) and `rtc.tcpPort` (tcp). The returned sdp contains both kinds of candidates, and udp has priority. If udp does not work, the client uses tcp. To prefer tcp, set `rtc.preferred_tcp=1`, or add `preferred_tcp=1` to the url of the signaling request. A port set to `0` means no listening.

## Testing

The test page is in the `www/webrtc` directory. Start MediaServer and open `http://127.0.0.1/webrtc/` (include the port if the http port is not 80). The page has four modes: `push`, `play`, `talk` and `echo`. Push a stream first, then test playback. `echo` works only in Debug builds.

Browsers allow the camera and microphone only over https or on a local address (`localhost`, `127.0.0.1`). To push from another machine, you have to access the page over https. The certificate `default.pem` shipped with the source code (domain `default.zlmediakit.com`) has expired, so replace it with your own certificate. If WebRTC playback does not work,
see this [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues/1277)

## Troubleshooting

- Error `gmake[3]: *** No rule to make target `/usr/lib64/libssl.so', needed by `../release/linux/Debug/MediaServer'.  Stop.`

  ```sh
  cd /usr/local/openssl/lib
  cp -r ./* /usr/lib64/
  ```

- Compiling on ubuntu22.04 (virtual machine installed with wsl)
  Install openssl

  ```shell
  sudo apt update
  sudo apt install libssl-dev
  ls /usr/lib/x86_64-linux-gnu/libssl* /usr/lib/x86_64-linux-gnu/libcrypto*
  ##Check that openssl is installed
  openssl version -a
  ```

  Install libsrtp

  ```shell
  $ wget https://github.com/cisco/libsrtp/archive/refs/tags/v2.5.0.tar.gz
  $ tar -xvzf libsrtp-2.5.0.tar.gz
  $ cd libsrtp-2.5.0
  $./configure --enable-openssl
  $ make -j8 && make install
  ```

  Compile zlm

  ```shell
  $ mkdir build
  $ cd build
  $ cmake ..
  $ cmake --build . --target MediaServer
  ```

  Run it for testing

  ```shell
  $ cd release/linux/Debug
  $ sudo ./MediaServer
  ```

  Open http://localhost/webrtc/ to test, select "echo" and click "开始(start)". No certificate is needed for local use.
  After you install ubuntu with wsl and start it, you can access it locally.

- datachannel (usrsctp)

  `ENABLE_SCTP` is `ON` by default. datachannel is enabled only after cmake finds usrsctp (header file `usrsctp.h` and library `usrsctp`), and cmake then prints `WebRTC datachannel 功能已打开` (the WebRTC datachannel function is enabled). If usrsctp is not found, the other WebRTC functions are not affected. Install [usrsctp](https://github.com/sctplab/usrsctp) before you compile zlm:

  ```shell
  $ git clone https://github.com/sctplab/usrsctp
  $ cd usrsctp && mkdir build && cd build
  $ cmake -DCMAKE_POSITION_INDEPENDENT_CODE=ON .. && make -j8 && make install
  ```

- Compiling on Ubuntu

  You can refer to the guide written by a skilled community member [here](https://blog.csdn.net/haysonzeng/article/details/116754065).

- Compiling on Windows

  You can refer to the guide written by a skilled community member [here](https://blog.csdn.net/byna11sina11/article/details/119786889).

  See also [here](https://github.com/ZLMediaKit/ZLMediaKit/issues/1081#issuecomment-910141630).

## Q&A(Playback Issues) ?

- Stuttering when OBS pushes and rtc plays?

  Web rtc h264 does not support B-frames, so you need to remove them. With FFmpeg, add the `-bf 0` parameter, or set the h264 profile to baseline.

- RTSP push works, but rtc playback fails?

  For rtsp push, set directProxy to 0 in the zlm configuration file.

- WebRTC video or audio does not play?

  rtc in the web client supports codecs such as h264, opus/48000/2, pcma/8000 and pcmu/8000. Check that the codec is correct. Usually the audio codec is the unsupported one, and you need the transcode branch to transcode it (video is not transcoded).

## Pulling and Pushing as a WebRTC Client

zlm can act as a WebRTC client: it can pull a stream from another zlm, or push a local stream to another zlm. Use the [addStreamProxy and addStreamPusherProxy APIs](/guide/media_server/restful_api). For the C++ and C SDK usage and screenshots, see [Major WebRTC update](/reference/development_log/webrtc_ice_full).

### URL Format

```
webrtc://host[:port]/app/stream[?parameters]
webrtcs://host[:port]/app/stream[?parameters]
```

- `webrtc` means signaling uses http (or ws), and `webrtcs` means it uses https (or wss). The default ports are `80` and `443`.
- When `host` is a domain name (and not `localhost`), it is used as the virtual host name. You can also set it with the `vhost` parameter. This applies only when virtual hosts are enabled.
- `signaling_protocols`: `0` (default) is WHIP/WHEP, `1` is websocket P2P signaling.
- `peer_room_id`: the room ID of the peer in P2P mode.

In WHIP/WHEP mode, the requested address is always `http(s)://host:port/index/api/whep` (pull) or `/index/api/whip` (push), with `app`, `stream` and all parameters of the url (for example authentication parameters). So you cannot use the WHIP/WHEP address of an arbitrary third-party server.

As a client, zlm supports media transport over udp only. WebRTC over tcp is not supported.

### Pull a Stream

```bash
curl "http://127.0.0.1/index/api/addStreamProxy" \
  --data "secret=your_secret" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "url=webrtc://source.server.com:80/live/source_stream"
```

You can query the connection information with the `/index/api/getWebrtcProxyPlayerInfo` API.

### Push a Stream

`schema` must be `rtsp`.

```bash
curl "http://127.0.0.1/index/api/addStreamPusherProxy" \
  --data "secret=your_secret" \
  --data "schema=rtsp" \
  --data "vhost=__defaultVhost__" \
  --data "app=live" \
  --data "stream=test" \
  --data-urlencode "dst_url=webrtc://target.server.com:80/live/target_stream"
```

If `url` or `dst_url` itself contains `?` and `&`, you must url encode it (the examples above use `--data-urlencode`).

## P2P Mode

P2P mode uses the custom websocket signaling of zlm: the callee registers with the signaling server under a room ID, the caller gives this room ID to pull or push a stream, and the two sides set up the connection after they exchange ICE candidates. The signaling server and the STUN/TURN server are both built into zlm.

```mermaid
sequenceDiagram
    participant A as zlm A (callee)
    participant S as Signaling server
    participant B as zlm B (caller)
    A->>S: addWebrtcRoomKeeper(room_id=peer_a)
    B->>S: addStreamProxy(peer_room_id=peer_a)
    S->>A: Forward the call (offer)
    A->>S: answer
    S->>B: Forward the answer
    A-->>B: Exchange ICE candidates, then send media (direct or via TURN)
```

1. On the zlm that acts as the signaling server, open the signaling and STUN/TURN ports (all are `0` by default, which means off):

   ```ini
   [rtc]
   signalingPort=3000
   signalingSslPort=3001
   icePort=3478
   iceTcpPort=3478
   ```

2. Register a room on the callee, zlm A:

   ```bash
   curl "http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=your_secret&server_host=signaling.server.com&server_port=3000&room_id=peer_a&ssl=0"
   ```

3. On the caller, zlm B, pull the stream `live/test` of A (put the address of the signaling server in the url):

   ```bash
   curl "http://127.0.0.1/index/api/addStreamProxy" \
     --data "secret=your_secret" \
     --data "vhost=__defaultVhost__" \
     --data "app=live" \
     --data "stream=test" \
     --data-urlencode "url=webrtc://signaling.server.com:3000/live/test?signaling_protocols=1&peer_room_id=peer_a"
   ```

   To push, use `addStreamPusherProxy`; `dst_url` has the same format. For wss, use `webrtcs://` and the `signalingSslPort` port, and register with `ssl=1`.

When the callee receives the call, it triggers the `on_play` (a stream is pulled from it) or `on_publish` (a stream is pushed to it) hook as usual.

:::caution
The signaling server does no authentication. Any client that can reach the signaling port can register and call. The signaling port and the STUN/TURN ports are not limited by `general.listen_ip` when they listen.
:::

For the related APIs `addWebrtcRoomKeeper`, `delWebrtcRoomKeeper`, `listWebrtcRoomKeepers` and `listWebrtcRooms`, see [RESTful API](/guide/media_server/restful_api).

## STUN/TURN Server

When you set `rtc.icePort` (udp) or `rtc.iceTcpPort` (tcp), zlm acts as a STUN/TURN server. Both are off by default.

| Setting                | Default       | Description                                                                                             |
| ---------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| `signalingPort`        | `0`           | websocket signaling server port, `0` is off                                                             |
| `signalingSslPort`     | `0`           | wss signaling server port, `0` is off                                                                   |
| `icePort`              | `0`           | STUN/TURN udp port, `0` is off                                                                          |
| `iceTcpPort`           | `0`           | STUN/TURN tcp port, `0` is off                                                                          |
| `enableTurn`           | `1`           | Whether the STUN/TURN port provides the TURN relay service                                              |
| `iceUfrag`             | `ZLMediaKit`  | STUN/TURN user name                                                                                     |
| `icePwd`               | `ZLMediaKit`  | STUN/TURN password                                                                                      |
| `port_range`           | `49152-65535` | Port range for TURN relay allocation, at least 36 ports                                                 |
| `iceTransportPolicy`   | `0`           | How zlm selects the connection path: `0` no limit, `1` relay only (Relay), `2` direct only (P2P)        |
| `iceSessionTimeoutSec` | `60`          | Idle timeout of a udp ICE session (s), `0` turns it off; a session with a TURN allocation is not closed |
| `max_stun_retry`       | `7`           | Maximum number of STUN request retransmissions                                                          |

In P2P mode, the signaling server sends its own STUN/TURN address and account to the registrant: the IP address is the first value of `externIP` (the IP address of the network card if it is not set), and the port is `icePort`, over udp. With `enableTurn=0`, it is used only as STUN. So you need to set `icePort` to use P2P. Third-party STUN/TURN servers cannot be configured at present.

:::caution
For a public deployment, change the default `iceUfrag` and `icePwd`, and open the signaling ports, the STUN/TURN ports and the udp ports in `port_range` in your firewall.
:::
