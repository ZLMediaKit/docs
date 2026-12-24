---
title: Introduction to streaming media technologies
---

## 1. Introduction to streaming media

**Streaming media** is a technology and process that compresses a sequence of media data, sends it over the network in segments, and delivers audio and video in real time for viewing on the network. It lets data packets be sent like flowing water. Without it, you would have to download the whole media file before using it, which is obviously impractical for scenarios with high real-time requirements. Streaming media technology was born for this.

Traditional video surveillance, IPTV, and the live video streaming and online teaching that have risen in recent years all belong to streaming media. In a broad sense, video calls and video conferences are also streaming media.

## 2. Video surveillance

### 2.1 Current state and challenges of traditional solutions

Video surveillance is a traditional application of streaming media technology. It is widely used by governments and enterprises, and in the personal consumer market, which is now becoming popular. In recent years in particular, major cities in China have been advancing safe city projects, and the video surveillance market has kept growing in fields such as security and transportation. With the spread of home cameras and dashcams, video surveillance is now everywhere in people's lives.

Traditional video surveillance solutions are mainly built on LAN-based networks, servers, video recorders and cameras. These highly complex solutions have high construction and maintenance costs, because traditional infrastructure is expensive and takes time to plan, implement and maintain. Traditional video surveillance solutions are also hard to expand and maintain. They are not friendly to users either: operation is limited to the local area network. They can hardly keep up with the development of the new era.

### 2.2 Development trends

With some internet companies entering the market, the video surveillance industry is also going through a series of changes. For example, the popularity of Xiaomi cameras and 360 Shuidi cameras is pushing companies in the traditional video surveillance industry to change (such as the EZVIZ cloud platform launched by Hikvision). Although most of these changes are still limited to the personal consumer market, in the long run moving video surveillance to the cloud is the major trend of the future.

Cloud-based video surveillance solutions are becoming more and more popular because of their high quality, reliability, security, convenience, and low deployment and maintenance costs.

I expect that in the future video surveillance will be as convenient as today's popular web live streaming. After installing a camera, the user connects it to the network and the video goes to the cloud. Users can view the live feed and the history recordings of all cameras in a browser or APP, and can receive event notifications from the cameras (such as intrusion events) in real time through the APP or a bound mobile number.

### 2.3 Technical difficulties

For historical reasons, the technology stack of the traditional video surveillance industry mostly uses private protocol SDKs and protocol stacks such as onvif/rtsp. These protocols are currently not friendly to browsers. When IE was still popular, you could connect to them with ocx plugins. But with the decline of IE, and with today's popular chrome and firefox browsers becoming less and less friendly to native plugins, accessing surveillance video through plugins will become harder and harder. If you want to access surveillance video in chrome or firefox, these approaches are currently feasible:

- rtmp

  The mainstream chrome and firefox browsers still support the flash plugin, so you can currently still access surveillance video in a browser through rtmp. But with the spread of html5 and the end of flash updates, I expect that in the foreseeable future rtmp technology will die together with flash (Google announced that the chrome browser will no longer support flash player from December 2020).

- http-flv

http-flv live streaming is a fairly new approach. It is based on html5 and delivers live video without plugins. Because the rtmp payload converts smoothly to the http-flv protocol, it is gradually replacing rtmp as the new live streaming standard, and the major live streaming sites (such as Douyu and bilibili) have been switching from rtmp to it one after another.
But because of browser limits, you cannot open too many live windows of the same domain at the same time (chrome limits it to 6), so this technology is not well suited to video surveillance, where many streams are opened at once (such as a 9-grid view). And because Adobe does nothing, the flv container format has stopped being updated, and H265 support is nowhere in sight.

- ws-flv

  ws-flv live streaming is basically the same as http-flv, except that the transport `medium` is the websocket protocol. Apart from removing the http-flv limit on the number of live windows of the same domain, its technical characteristics and parameters are basically the same as http-flv. At present, ws-flv suits both video surveillance (you can open many surveillance videos at once) and the live streaming industry, and it is a very good upgrade replacement for rtmp.

- webrtc

  webrtc is a video call standard led by Google, and all the mainstream browsers are now compatible with it. With it, users can make video calls in the browser without plugins, and it can also be used for low-latency live video. There are many applications and products based on webrtc in the industry, but many are limited to low-latency interactive scenarios such as video chat, and it is not yet popular in video surveillance. The technology stack is also still being updated and has many technical difficulties, so merging it with the video surveillance field will take time.

- hls

  hls is a standard led by Apple and has the best compatibility. Not only desktop browsers but also mobile browsers, and even mobile QQ and WeChat, support this live streaming protocol.
  But the protocol has a fairly high latency and is not well suited to latency-sensitive industries such as video surveillance. However, Apple recently introduced a new low-latency hls live streaming standard, and I expect the hls standard to take a larger market share.

None of the live streaming standards above fully meets the needs of the video surveillance industry. To get a good user experience, they are usually combined.

## 3. Live video streaming

### 3.1 Current state and challenges of live streaming

Live streaming is an industry that emerged only in recent years. With the popularity of game streaming and mobile streaming in particular, live streaming has become commonplace and is now part of everyone's view.
With cloud platforms such as Alibaba and Tencent entering the market, excellent software such as OBS and SRS being open sourced, video acceleration CDN technology maturing, and business models such as tipping and advertising being established, the live streaming industry chain is now very mature, and well-known platforms such as Douyu, Huya, Inke and Huajiao have appeared.

At present, the technology stack of these platforms is basically rtmp. But because flash is about to be phased out, the live streaming industry will face some changes and challenges.
Now, on the web side, basically all live streaming platforms have moved or are moving to http-flv. flv and rtmp come from the same family (both are Adobe products) and use the same payload format, so the upgrade is smooth and reliable. http-flv has a natural advantage as a replacement for rtmp, and I believe that in the future http-flv can take over the leading role of rtmp well.

### 3.2 Development trends

In terms of content, live streaming currently covers games, beauty hosts, outdoor, entertainment, sports and more. In terms of devices, it covers PC, mobile, web, TV and other clients, and leading companies such as Douyu have appeared. For now, the market structure of the live streaming industry is fairly stable, and it has entered a period of steady development.

Technically, the live streaming industry will also see some changes.
First, as rtmp is phased out together with flash, web rtmp players will become history.
Second, with the strong popularity of webrtc, the live streaming technology stack may merge with webrtc.
Third, the low-latency hls led by Apple may eventually unify everything.

In the near term, however, http-flv is the best replacement for rtmp. But like rtmp, it has the weakness of not supporting H265, and mobile browsers do not support it well, so it is very likely to be replaced by other solutions in the future.

### 3.3 Technical difficulties

Compared with video surveillance, the live streaming industry is more commercialized, more oriented to ordinary consumers, has more users, and has a more mature industry chain. But because of how interests are divided and how the giants fight over setting standards, the technical standards and user experience of live streaming are currently fragmented.

On the desktop web, live streaming used to be dominated by Adobe's flash/rtmp technology. But because Adobe does nothing, and companies such as Google and Apple resist it, flash has entered its death countdown. At present, http-flv has taken over from rtmp and become the new de facto live streaming standard on the desktop web. But because of its weakness of not supporting H265 (Adobe may never officially support H265), its position is not secure either. Some companies are now trying to use webrtc for live video, but the technology is a very big leap, its technology stack is too large and complex, and the upstream and downstream industry chain is incomplete. So far I have not seen any large-scale deployment of it in live streaming.

In mobile APPs, you control the playback technology yourself, and for historical reasons rtmp is still generally used (note that WeChat mini programs also support an rtmp player). The user experience is fairly good, and the latency is usually 3 s or less.

On the mobile web, there are even fewer live streaming options. Basically only Apple's hls can be used. But because of the characteristics of hls, the latency is very high (usually more than 5 s, up to more than 10 s), so the viewing experience is badly disconnected from that of mobile APPs and the desktop web.

The analysis above shows that live streaming currently uses a different technical solution on each kind of device, with very different user experiences. There is no satisfactory general solution that supports multiple platforms. To build a complete live streaming product today, you need at least 3 technologies, rtmp/http-flv/hls, and none of the three is satisfactory (rtmp/http-flv do not support H265, hls has high latency).

## 4. Our solution and its advantages

Our streaming media server framework currently supports rtsp/rtmp publisher clients and rtsp/rtmp/http-flv/ws-flv/hls player clients. It can seamlessly convert rtsp/rtmp pushes into those 4 playback protocols. We also support mp4 recording for archiving and, when needed, can load an mp4 file as a live stream.

In addition, we support pulling rtsp/rtmp streams and proxying them as rtsp/rtmp/http-flv/ws-flv/hls, and pushing live rtsp/rtmp streams to other servers.

We also provide a rich http api and http hook api. With these APIs, we can build rich business logic together with other business servers.

Our streaming media framework supports all of linux, macos, ios, android and windows. It can be used as a commercial streaming media server, or ported to embedded devices as a basic streaming media service component.

The code is written to the C++11 standard and avoids raw pointers, so it is stable and reliable. It is built with epoll multiplexing, thread pools and asynchronous network IO, has excellent concurrency performance, and has passed long-term high-concurrency verification. We also made a special optimization for instant push, which reduces the delay in opening video and raises the success rate of showing the picture, so users get an instant first frame and very low latency.
