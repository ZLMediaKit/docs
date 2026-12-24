---
title: How to use the device ID as the stream ID in GB28181
---

To identify an RTP stream (and link it to the camera ID), you have to tell streams apart by `source address`, `ssrc` or `local port number`.

But in issue #338, developers reported that some devices cannot set the ssrc, and the ssrc is always 0.

The source address and port also keep changing. Before the RTP push, the SIP server does not know the port that the camera pushes from (it does not even know the IP address). So telling streams apart by source address alone is not realistic either,
because there can be several devices in one LAN. If ZLMediaKit is on the public network, these streams have the same IP address and random ports, and there is no way to match them with camera IDs.

So to link the stream ID of an RTP push with the camera ID, basically only the `local port number` is left. This means that one port can receive only one stream.

When you do not specify a stream ID, ZLMediaKit behaves exactly as before: one port supports several streams, and the ssrc is the stream ID.

If you specify the stream ID bound to the port, the port can receive only one stream.

You can now do this with the `openRtpServer` API of the [restful api](/guide/media_server/restful_api). Pass the device ID in the `stream_id` parameter:

```bash
curl "http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=34020000001320000001"
# Response: {"code": 0, "port": 30000}
```

Tell the device the returned port through SIP. The pushed stream is then `rtp/34020000001320000001`.

If you can only use a single port, the stream ID is still the ssrc in hexadecimal. You can return the `stream_replace` field in the `on_publish` hook to replace it with the device ID (the SIP server has to keep the mapping between ssrc and device ID itself).

The key code is shown below (screenshots of an early version, they only illustrate the principle and do not fully match the current source code):

![image](/images/how_to_use_device_id_as_stream_id_1.png)

![image](/images/how_to_use_device_id_as_stream_id_2.png)

![image](/images/how_to_use_device_id_as_stream_id_3.png)

![image](/images/how_to_use_device_id_as_stream_id_4.png)

![image](/images/how_to_use_device_id_as_stream_id_5.png)

![image](/images/how_to_use_device_id_as_stream_id_6.png)
