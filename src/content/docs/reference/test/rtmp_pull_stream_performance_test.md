---
title: rtmp pull stream performance test
---

## 1. Test environment

- Test date: 2022/5/18
- Code version: git hash: c7d7999f
- cpu: Intel(R) Xeon(R) Gold 6148 CPU @ 2.40GHz
- Operating system: CentOS release 6.3 (Final)
- Memory: 16GB
- Network card: 127.0.0.1
- Test stream: [200kbps.768x320.flv](https://raw.githubusercontent.com/ossrs/srs/develop/trunk/doc/source.200kbps.768x320.flv)
- Compiler: gcc (GCC) 8.2.0
- zlmediakit build type: Release
- malloc library: ptmalloc (jemalloc not enabled)
- Changes to the config.ini configuration file (mainly enabling merged write and on-demand protocol conversion):

```patch
diff --git a/conf/config.ini b/conf/config.ini
index c2d4613f..99ce5c84 100644
--- a/conf/config.ini
+++ b/conf/config.ini
@@ -51,12 +51,12 @@ addMuteAudio=1
 #If not deleted, writing continues after the previous data (when recording hls/mp4, it keeps writing at the end of the previous file)
 resetWhenRePlay=1
 #Whether to convert to hls on push by default; the hook (on_publish) can override this setting
-publishToHls=1
+publishToHls=0
 #Whether to record mp4 on push by default; the hook (on_publish) can override this setting
 publishToMP4=0
 #Merged write buffer size (in ms). Merged write means the server buffers some data and then writes it to the socket in one go. This improves performance but increases latency
 #When enabled, TCP_NODELAY is also disabled and MSG_MORE is enabled
-mergeWriteMS=0
+mergeWriteMS=300
 #Global switch for timestamp overwriting: frame timestamps are overwritten during protocol conversion
 #The switch applies to protocol conversion of rtsp/rtmp/rtp pushes and rtsp/rtmp/hls pull proxies
 #It directly affects the timestamps of rtsp/rtmp/hls/mp4/flv and other protocols
@@ -72,15 +72,15 @@ enable_audio=1
 ####### If you want the best user experience for a protocol, set it to 0 (the first player gets an instant first frame without artifacts)

 #Whether hls is generated on demand; if hls.segNum is set to 0 (which means hls recording), hls is always generated (regardless of this switch)
-hls_demand=0
+hls_demand=1
 #Whether rtsp[s] is generated on demand
-rtsp_demand=0
+rtsp_demand=1
 #Whether rtmp[s], http[s]-flv and ws[s]-flv are generated on demand
-rtmp_demand=0
+rtmp_demand=1
 #Whether http[s]-ts is generated on demand
-ts_demand=0
+ts_demand=1
 #Whether http[s]-fmp4 and ws[s]-fmp4 are generated on demand
-fmp4_demand=0
+fmp4_demand=1
```

- Push command:

```bash
ffmpeg -stream_loop -1 -re -i ~/Downloads/source.200kbps.768x320.flv -acodec copy -vcodec copy -f flv  rtmp://ip:port/live/test
```

## 2. rtmp pull stream performance test (10000 streams)

- Pull command:

```bash
#Increase the number of file descriptors
ulimit -n 102400
#Start 10000 rtmp pull streams
./test_bench_pull -c 10000 -i rtmp://127.0.0.1/live/test
```

- top output:

![image](https://user-images.githubusercontent.com/11495632/169045558-bcf711b8-b27c-4372-a1d2-ccb0e1a33d65.png)

- perf top output:

![image](https://user-images.githubusercontent.com/11495632/169045971-ebf7da67-00f1-4c63-8c17-3c27937a5016.png)

- nload output (average 2.34Gb/s):

![image](https://user-images.githubusercontent.com/11495632/169046147-39376f04-471b-4de2-a345-0e41982a612b.png)

## 3. rtmp pull stream performance test (30000 streams)

- Pull command:

```bash
#Increase the number of file descriptors
ulimit -n 102400
#Start 10000 rtmp pull streams
./test_bench_pull -c 30000 -i rtmp://127.0.0.1/live/test
```

- top output:

![image](https://user-images.githubusercontent.com/11495632/169049433-97174931-5f6b-45db-a320-0c4257b37fad.png)

- perf top output:

![image](https://user-images.githubusercontent.com/11495632/169049184-951a7108-c3e6-451f-97c9-164abf439ed2.png)

- nload output (average 7.09Gb/s):

![image](https://user-images.githubusercontent.com/11495632/169049082-cf6c665f-b876-4e7d-91d6-391b10ec2b52.png)
