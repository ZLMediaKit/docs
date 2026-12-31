---
title: 使用信息上报
---

ZLMediaKit 会定时发送一份使用信息，用来统计在线实例的数量。这一页列出发送的全部内容，以及怎么关闭。

## 什么时候发送

程序启动 5 分钟后发送一次，之后每小时一次。内容在第一次发送时生成，之后每次都相同。

发送方式是 HTTP POST，没有加密，地址是 `http://report.zlmediakit.com:8888/index/api/report`。

用 C API 或 C++ 把 ZLMediaKit 嵌入自己的程序时，也会发送。

## 发送的内容

| 字段                                                                    | 内容                                                                                          |
| :---------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `os`                                                                    | 操作系统，例如 `linux`                                                                        |
| `arch`                                                                  | CPU 架构，例如 `x86_64`                                                                       |
| `compiler`                                                              | 编译器，例如 `gcc`                                                                            |
| `cplusplus`                                                             | C++ 标准的版本号                                                                              |
| `build_date`                                                            | 编译日期                                                                                      |
| `release`                                                               | 是否为 Release 编译，1 或 0                                                                   |
| `version`                                                               | 软件版本，包含 git 提交、分支名和编译时间                                                     |
| `exe_name`                                                              | 程序名。嵌入到你的程序时，就是你的程序名                                                      |
| `start_time`                                                            | 第一次发送时的时间                                                                            |
| `rtp_proxy`、`hls`、`webrtc`、`sctp`、`srt`、`mp4`、`openssl`、`ffmpeg` | 编译时是否开启这个功能，1 或 0                                                                |
| `rand_str`                                                              | 32 位随机字符串，每次启动程序都会变                                                           |
| `protocol.*`                                                            | 配置文件里 `[protocol]` 一节的全部内容，包括录像的保存路径 `mp4_save_path` 和 `hls_save_path` |

服务器还能看到请求的来源 IP。

不会发送流名、播放地址、密钥和观众信息。

## 怎么关闭

编译时加上 `-DDISABLE_REPORT=ON`：

```bash
cmake .. -DDISABLE_REPORT=ON
```

目前没有配置项可以关闭，使用编译好的程序或 Docker 镜像时，需要自己重新编译。

## 自己核对

- 内容和发送时间都在 [`src/Http/HttpRequester.cpp`](https://github.com/ZLMediaKit/ZLMediaKit/blob/master/src/Http/HttpRequester.cpp) 里，见 `httpBody` 和 `sendReport`。
- 内容没有加密，可以在运行程序的机器上抓包核对。统计服务器没有开启时，只能看到连接请求，看不到内容。
