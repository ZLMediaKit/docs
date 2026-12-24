---
title: Exclusive Features of ZLMediakit
---

## 1. Play before Publishing

- Pain point: You cannot start playback before the push succeeds.

- Scenario:

  In some real-time push scenarios, pushing and playing happen at the same time. These scenarios are usually one-to-one. Take a dash camera that pushes over RTMP: when a user wants to watch the video of the car camera, the app sends a push command to the device and starts playback at the same time. If the play request reaches the media server before the push, the server usually returns a stream not found error at once. The common solution is to start playback only after the device confirms that the push succeeded. But this often increases the time it takes to open the video and hurts the user experience. ZLMediaKit optimizes this scenario: if the stream does not exist, the server does not reply to the player yet, and returns a successful playback response after the push succeeds. If the push does not come online within the timeout, the server then returns the stream does not exist error. You can change this delay in the configuration file:

  ```ini
  [general]
  # Maximum waiting time for playback, in milliseconds
  # When playing a stream, if the stream does not exist,
  # ZLMediaKit lets the player wait for at most maxStreamWaitMS milliseconds
  # If the stream is registered within this time, the player immediately gets a successful playback response
  # Otherwise the player gets a stream not found response. The purpose of this mechanism is to allow playing before pushing
  maxStreamWaitMS=15000
  ```

  > Note: This feature also applies to pulling streams. With it you can push and pull on demand.

## 2. No Viewer Event

- Pain point: A push with no viewers wastes bandwidth.

- Scenario:

  In some Internet of Things (IoT) applications, a device pushes a stream to the server, and users watch the device video through an app. When the user closes the app, the device should stop pushing to save bandwidth. The common solution is that the player sends heartbeats to keep the device pushing. But this often leaves the state uncertain and makes the system more complex (think of an app, a web page and a mini program that all keep the push alive with heartbeats). For this scenario, ZLMediaKit provides viewer statistics. When the viewer count is 0, it triggers a no viewer event. You receive the hook (an HTTP request) from ZLMediaKit and return whether ZLMediaKit should close the pushed (or pulled) stream. The hook address is set in the configuration file:

  ```ini
  [hook]
  # Whether to enable hook events. When enabled, both push and pull require authentication
  enable=1
  # No viewer stream event. With this event you can choose whether to close a stream with no viewers. Use together with the general.streamNoneReaderDelayMS option
  on_stream_none_reader=https://127.0.0.1/index/hook/on_stream_none_reader

  [general]
  # The on_stream_none_reader event is triggered after nobody has watched a stream for longer than this time (milliseconds)
  streamNoneReaderDelayMS=20000
  ```

  If you do not need your business server to decide, you can enable `protocol.auto_close` to close the stream directly when nobody is watching.

  > Note: Introduction to hooks can be found [here](/guide/media_server/web_hook_api#_13、on-stream-none-reader).

## 3. Stream Not Found Event

- Pain point: We only want to give out a playback URL, nothing else!

- Scenario:

  Usually we distribute video content through playback URLs. But this video content is generated just in time and does not exist while nobody plays it (there is no push or pull proxy). In this case, the usual approach is to restrict the client: you give it an API that returns a URL instead of the playback URL. The user first gets the playback URL, which triggers the device to push, and only then can play. This is usually cumbersome, needs special logic before playback, and limits some use cases. ZLMediaKit provides a stream not found event, which can report to your business server that the stream does not exist. You can then take your time to tell the device to start pushing, or let ZLMediaKit start a pull proxy. The hook address is set in the configuration file:

  ```ini
  [hook]
  # Whether to enable hook events. When enabled, both push and pull require authentication
  enable=1
  # Stream not found event during playback. Together with the hook.on_stream_none_reader event it gives you on-demand pull
  on_stream_not_found=https://127.0.0.1/index/hook/on_stream_not_found
  ```

  > Note: Introduction to hooks can be found [here](/guide/media_server/web_hook_api#_14、on-stream-not-found).

## 4. Reconnect after disconnection and continue pushing stream

- Pain point: The push disconnects and the publisher reconnects, but all players have been disconnected!

- Scenario:

  When a publisher disconnects, a server can handle the players in a few ways. One is to disconnect all players of the stream at once and destroy the publisher and player objects to save resources. This is also the default behavior of ZLMediaKit. Another, represented by SRS, does almost nothing when the publisher disconnects: it does not reclaim the resources of the publisher and does not disconnect the players (it lets the players time out and disconnect themselves).

  The advantage of the SRS approach is that players can continue playing after the publisher pushes again, which gives a better user experience. The disadvantage is that resources are not reclaimed in time. Malicious connections that do not time out and disconnect in time may consume a large number of file descriptors on the server. Also, the media source resources created by publishers cannot be released actively, so with many pushes, memory usage cannot be reduced in time.

  For this scenario, ZLMediaKit now supports continuing to push after a disconnect. It solves the problem of players being disconnected when a publisher reconnects, and also the problem of resources not being reclaimed in time. When the publisher disconnects, the server delays the destruction of the media source object (and so delays the disconnection of the players). When the publisher pushes again, the object is reused and the players continue watching. If the publisher does not come back before the timeout, the server disconnects the players and reclaims all resources. The timeout is set in the configuration file:

  ```ini
  [protocol]
  # After a push disconnects, it can reconnect within the timeout and continue pushing, so players continue playing.
  # Set to 0 to disable this feature (a push disconnect then disconnects the players at once)
  # This value should not be greater than the player timeout
  continue_push_ms=15000
  ```

- Implementation code snippet:

  ```cpp
  void RtmpSession::onError(const SockException& err) {
      // Irrelevant code omitted

      // If closed by the server itself, do not delay the unregistration
      if (_push_src && _continue_push_ms && err.getErrCode() != Err_shutdown) {
          // Give up ownership of the push object
          _push_src_ownership = nullptr;
          auto push_src = std::move(_push_src);
          // Destroy the object after a few seconds (unregister the stream, which also disconnects all players)
          getPoller()->doDelayTask(_continue_push_ms, [push_src]() { return 0; });
      }
  }

  void RtmpSession::onCmd_publish(AMFDecoder &dec) {
    // Lots of irrelevant code omitted
    auto src = MediaSource::find(RTMP_SCHEMA, _media_info.vhost, _media_info.app, _media_info.stream);
    auto push_failed = (bool)src;
    while (src) {
      // Try to continue pushing after a disconnect
      auto rtmp_src = dynamic_pointer_cast<RtmpMediaSourceImp>(src);
      if (!rtmp_src) {
        // The source was not created by an rtmp push
        break;
      }
      auto ownership = rtmp_src->getOwnership();
      if (!ownership) {
        // Failed to get ownership of the push source
        break;
      }
      // Reuse the previous push resource object
      _push_src = std::move(rtmp_src);
      // Hold ownership of the object
      _push_src_ownership = std::move(ownership);
      push_failed = false;
      break;
    }
    // Lots of irrelevant code omitted
  }
  ```

  > Note: Continuing to push after a disconnect works for rtsp/rtmp/webrtc push. If the server closes an rtsp/rtmp push itself (for example through the `close_streams` API), the stream is unregistered at once. You can also set `continue_push_ms` for a single stream in the `on_publish` hook.

## 5. Cluster Deployment

- Pain point: There is only one kind of origin pull, and edge servers cannot use HLS.

- Scenario:

  A streaming media cluster is usually built with origin pull, where servers are divided into origin servers and edge servers. The origin server usually receives the pushed streams. It generally does not serve play requests of users directly. Instead, edge servers pull the streams from it and distribute them to players. This model supports a huge number of play requests. SRS has long supported this through its configuration file. ZLMediaKit has provided on-demand pull for a long time, so it also supports clusters with origin pull in essence, but you had to integrate hooks and APIs, which raised the development effort. So ZLMediaKit recently added cluster mode through the configuration file:

  ```ini
  [cluster]
  # Set the pull URL template of the origin server. The format is like printf: the first %s is the app, the second %s is the stream_id,
  # After cluster mode is enabled, a stream that is not found is pulled from the origin directly, and the on_stream_not_found hook is not triggered;
  # a pulled stream with no viewers is closed directly, and the on_stream_none_reader hook is not triggered.
  # Origin pull supports the following types:
  # rtmp: rtmp://127.0.0.1:1935/%s/%s
  # rtsp: rtsp://127.0.0.1:554/%s/%s
  # hls: http://127.0.0.1:80/%s/%s/hls.m3u8
  # http-ts: http://127.0.0.1:80/%s/%s.live.ts
  # http-flv: http://127.0.0.1:80/%s/%s.live.flv
  # Multiple origin servers are supported, separated by semicolons (;)
  origin_url=
  # Total timeout of origin pull, in seconds, float; with 3 origin servers, the timeout of a single origin pull is timeout_sec divided by 3
  # The timeout of a single origin pull should not exceed the general.maxStreamWaitMS setting
  timeout_sec=15
  # Number of retries after a failed origin pull, -1 retries forever
  retry_count=3
  ```

  Origin pull in ZLMediaKit supports rtsp/rtmp/hls/http-ts/http-flv, so you have many choices. The origin servers are not split into primary and backup: round robin balances the load across them. Note that ZLMediaKit has supported on-demand pull for HLS for a long time, so ZLMediaKit edge servers also support the HLS protocol (in fact, any protocol that ZLMediaKit supports). SRS cannot do this.

  Also, ZLMediaKit supports both rtsp and webrtc, which are both based on rtp. Inside ZLMediaKit they can interoperate after simple processing, without protocol conversion. So it is now possible to use ZLMediaKit for large-scale, low-latency WebRTC live streaming. Compared with a traditional rtmp-based CDN, rtsp is a better base transport protocol for a webrtc CDN. You can convert smoothly between rtsp and webrtc without dealing with tedious demuxing and muxing logic.

## 6. WebRTC Single Port, Multi-threading, and Connection Migration Support

- Pain point: webrtc servers that support multi-threading do not support a single port, and those that support a single port do not support multi-threading (and may not support connection migration).

- Scenario:

  webrtc runs over udp, and traditional webrtc servers, such as janus/mediasoup, use many ports. This makes deployment and management very painful. The number of ports is also limited (a little over 60,000 in theory), and each webrtc client takes 1 to 4 ports. Because of this limit, one webrtc server can carry at most about 10,000 to 60,000 clients.

  webrtc servers that support a single port (such as SRS) do not support multi-threading. webrtc needs much more computation (encryption and decryption) than live streaming, so its performance is an order of magnitude lower. A single thread is often not enough for webrtc.

  ZLMediaKit offers the best solution to these pain points:

  - It supports deployment on a single udp port: one udp port serves all clients.
  - The single udp port supports multi-threading. By calling bind/connect on the same port many times, each client gets its own fd, and the fds are spread evenly over the threads.
  - When the network of a user changes (for example from wifi to 4G), stun packets identify the user. The connection migrates without the user noticing, and the experience is not interrupted.

  ZLMediaKit is currently the only open source project that has all 3 of these features.

  > Note: To learn how to solve the thread safety problems of webrtc single port connection migration and multi-threaded connection migration, watch this [video](https://mp.weixin.qq.com/s?t=pages/video_detail_new&scene=23&vid=wxv_2170272938552328197&__biz=MzkzNjI5ODIyMg==&mid=2247483673&idx=1&sn=14bc138d91292a1c256c138c822d9c40&vidsn=#wechat_redirect)

## 7. Long Connection for HLS Playback

ZLMediaKit uses cookie tracking to turn the short connections of hls into a long connection. Thanks to this, the hls server of zlm has these exclusive features:

- HLS playback authentication, with no need to authenticate again during playback.
- HLS playback traffic statistics: the total traffic of all short connections of a player during playback.
- HLS on-demand pull: you can play an HLS link of ZLMediaKit first, and ZLMediaKit then starts an origin pull proxy.
- When nobody is watching HLS, the origin pull proxy is stopped automatically or the upstream push is cut off.

The performance of the hls server of ZLMediaKit is also highly optimized (with shared ts mmap and m3u8 in memory). A single process can carry around 100,000 hls players and around 100 Gb/s of bandwidth.
