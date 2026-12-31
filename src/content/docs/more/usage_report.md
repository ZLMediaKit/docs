---
title: Usage reporting
---

ZLMediaKit sends a usage report at regular intervals, which is used to count the instances that are online. This page lists everything that is sent and how to turn it off.

## When it is sent

The first report is sent 5 minutes after the program starts, and then one every hour. The content is generated when the first report is sent, and every later report is the same.

It is sent with HTTP POST, without encryption, to `http://report.zlmediakit.com:8888/index/api/report`.

It is also sent when you embed ZLMediaKit in your own program through the C API or C++.

## What is sent

| Field                                                                   | Content                                                                                                                                        |
| :---------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| `os`                                                                    | Operating system, for example `linux`                                                                                                          |
| `arch`                                                                  | CPU architecture, for example `x86_64`                                                                                                         |
| `compiler`                                                              | Compiler, for example `gcc`                                                                                                                    |
| `cplusplus`                                                             | Version number of the C++ standard                                                                                                             |
| `build_date`                                                            | Build date                                                                                                                                     |
| `release`                                                               | Whether it is a Release build, 1 or 0                                                                                                          |
| `version`                                                               | Software version, including the git commit, branch name and build time                                                                         |
| `exe_name`                                                              | Program name. When embedded in your program, this is the name of your program                                                                  |
| `start_time`                                                            | Time of the first report                                                                                                                       |
| `rtp_proxy`, `hls`, `webrtc`, `sctp`, `srt`, `mp4`, `openssl`, `ffmpeg` | Whether this feature was enabled at build time, 1 or 0                                                                                         |
| `rand_str`                                                              | Random string of 32 characters, which changes every time the program starts                                                                    |
| `protocol.*`                                                            | Everything in the `[protocol]` section of the config file, including the paths where recordings are saved, `mp4_save_path` and `hls_save_path` |

The server can also see the source IP of the request.

Stream names, playback URLs, secrets and viewer information are not sent.

## How to turn it off

Add `-DDISABLE_REPORT=ON` when you build:

```bash
cmake .. -DDISABLE_REPORT=ON
```

There is currently no config option to turn it off. If you use prebuilt programs or Docker images, you need to build it yourself again.

## Check it yourself

- The content and the sending times are both in [`src/Http/HttpRequester.cpp`](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/src/Http/HttpRequester.cpp), see `httpBody` and `sendReport`.
- The content is not encrypted, so you can capture the packets on the machine that runs the program and check them. When the statistics server is not running, you only see the connection requests, not the content.
