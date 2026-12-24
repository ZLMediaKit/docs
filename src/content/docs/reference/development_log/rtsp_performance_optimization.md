---
title: RTSP performance optimization
sidebar:
  order: 1
---

## Overview

In a recent commit to ZLMediaKit, I [improved](https://github.com/xiongziliang/ZLMediaKit/commit/b169f94cce1ecbab50248f25ee3b33dd40602fe1) the performance of the rtsp server. The core idea of this improvement is:

- **Buffer the RTP packets that have the same timestamp (which means they belong to the same frame) and distribute them as one packet**.

In theory, this can greatly **reduce the number of thread switches during multi-threaded distribution, the execution of redundant sending logic, and the number of system calls**. The expectation is that it greatly improves the performance of the rtsp server without adding playback latency.

## Testing

To check whether this optimization met its goal, I ran a series of comparison tests on a linux server. This was the test environment:

- Operating system: ubuntu16 desktop 64bit
- cpu: 4-core Intel(R) Core(TM) i7-4790 CPU @ 3.60GHz
- Compiler: gcc 5.4.0, Release build (cmake -DCMAKE_BUILD_TYPE=Release)
- malloc library: linked with jemalloc
- Network: 127.0.0.1 local loopback network
- Test client: [test_benchmark](https://github.com/xiongziliang/ZLMediaKit/blob/master/tests/test_benchmark.cpp)
- Test server: [MediaServer](https://github.com/xiongziliang/ZLMediaKit/tree/master/server)
- Test stream: a 4K H264 RTSP stream, provided by MP4 Rtsp VOD playback, file of 200 s and 190MB, bitrate about 8Mb/s
- Test method: play 500 RTSP 4K VOD streams with test_benchmark, total bitrate about 4Gb/s, and test the MediaServer processes of the old and new versions.

## Test data

- Number of players started:
  ![image](https://user-images.githubusercontent.com/11495632/78686734-f6d31180-7925-11ea-9ba3-864865a910b9.png)
- Real-time bitrate:
  ![image](https://user-images.githubusercontent.com/11495632/78686849-1b2eee00-7926-11ea-9434-a4f943021be5.png)

## Performance comparison

### Old version data

- cpu usage (fluctuates a lot, up to 200%+):

  ![image](https://user-images.githubusercontent.com/11495632/78687097-621ce380-7926-11ea-9adb-80ccbbfca1f3.png)
  ![image](https://user-images.githubusercontent.com/11495632/78687391-b031e700-7926-11ea-9b81-0339d8d9dafd.png)

- Profiling (perf top):

  ![image](https://user-images.githubusercontent.com/11495632/78687480-c8096b00-7926-11ea-9d72-f21fffa8fd7d.png)

- Summary: cpu time is mainly spent in kernel space on system calls (syscall), tcp_sendmsg and memory copies.

### New version data

- cpu usage (fluctuates little, below 50%):

  ![image](https://user-images.githubusercontent.com/11495632/78688226-9e9d0f00-7927-11ea-8d31-49d487f339b4.png)
  ![image](https://user-images.githubusercontent.com/11495632/78687893-3b12e180-7927-11ea-9e41-653b771405de.png)

- Later I also tested 2000 players. Some dropped, and it finally stabilized at about 1800, with real-time traffic of about 17.5Gb/s (one direction) and cpu usage of about 300%:

  ![image](https://user-images.githubusercontent.com/11495632/78741558-39c7d000-798c-11ea-9860-6dc18db1ef0c.png)
  ![image](https://user-images.githubusercontent.com/11495632/78741649-78f62100-798c-11ea-85a9-1810bf1deaf1.png)
  ![image](https://user-images.githubusercontent.com/11495632/78741678-8d3a1e00-798c-11ea-9aec-dff834620781.png)
  ![image](https://user-images.githubusercontent.com/11495632/78741720-ad69dd00-798c-11ea-83c6-1b0b57d79ba2.png)

- Profiling (perf top):

  ![image](https://user-images.githubusercontent.com/11495632/78688104-7a413280-7927-11ea-953b-d3b9a4c5ed0c.png)

- Summary: cpu time is mainly spent on memory copies in kernel space; the cost of system calls (syscall) and tcp_sendmsg is very small.

## Summary

This performance test basically confirmed the expectation: performance improved by more than about 4 times.
This machine is an i7-4790 with 4 cores and 8 threads, so the maximum cpu usage is 800%. ZLMediaKit on it now supports 500 4K RTSP players, about 4Gb/s of real-time traffic, with less than 50% cpu usage. By simple conversion, this cpu can support about 8000 4K RTSP players and up to 64Gb/s of real-time traffic. Allowing for performance loss, a conservative estimate is 6000 4K RTSP players and 50Gb/s of traffic.

## Finally

In the ZLMediaKit streaming media server, multi-threaded data distribution is implemented with smart pointer reference counting. No matter how many times data is distributed, the number of data copies is fixed, so ZLMediaKit can reach such striking performance figures. But the tests also show that most of the load is now in kernel space, and application-level cpu usage is no longer the bottleneck. This is because writing to the socket buffer in kernel space needs a memory copy. As the number of players grows, there are more and more memory copies. At that point the bottleneck is no longer the application layer but the kernel, limited by memory bandwidth.
