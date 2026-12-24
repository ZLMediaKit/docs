---
title: 服务器的启动与关闭
sidebar:
  order: 1
---

## 程序所在路径

在编译 zlmediakit 后，会生成 MediaServer 主程序，该程序相对路径为`release/${platform}/${build_type}/MediaServer`（Visual Studio、Xcode 等多配置生成器会在 `${build_type}` 下再多一层以配置名命名的目录）。

`${platform}`根据您的操作系统，可能为`windows/linux/darwin`（darwin 即 macOS）,`${build_type}`根据您 cmake 时指定的编译类型，可能为`Debug/Release`，未指定时为`Debug`。

## 启动与参数

- 先参考启动参数帮助：

```bash
$ ./MediaServer -h
  -h  --help       无参  默认:null                                                  选填  打印此信息
  -d  --daemon     无参  默认:null                                                  选填  是否以Daemon方式启动
  -l  --level      有参  默认:1                                                     选填  日志等级,LTrace~LError(0~4)
  -m  --max_day    有参  默认:7                                                     选填  日志最多保存天数
  -c  --config     有参  默认:/path/to/ZLMediaKit/release/linux/Release/config.ini   选填  配置文件路径
  -s  --ssl        有参  默认:/path/to/ZLMediaKit/release/linux/Release/default.pem  选填  ssl证书文件或文件夹,支持p12/pem类型
  -t  --threads    有参  默认:8                                                     选填  启动事件触发线程数
      --affinity   有参  默认:1                                                     选填  是否启动cpu亲和性设置
  -v  --version    无参  默认:null                                                  选填  显示版本号
      --log-slice  有参  默认:100                                                   选填  最大保存日志切片个数
      --log-size   有参  默认:256                                                   选填  单个日志切片最大容量,单位MB
      --log-dir    有参  默认:/path/to/ZLMediaKit/release/linux/Release/log/         选填  日志保存文件夹路径
```

- 说明：

  - -h(--help): 打印帮助信息。
  - -d(--daemon): 是否以守护进程的方式启动，守护进程只做一件事，就是判断子进程(这个才是干活的进程)是否已经退出，退出后会不断尝试重启子进程。它不会让程序脱离终端，Windows 下没有该参数。
  - -l(--level): 指定日志打印等级，赋值范围为 0~4，等级越高，日志越少。
  - -m(--max_day): 日志文件保存天数，超过这个天数的日志会被删除。
  - -c(--config): 指定配置文件路径，配置文件为 ini 格式，请参考 [配置文件](/zh/guide/media_server/config_file)。文件不存在时会自动生成。
  - -s(--ssl): 指定 ssl 证书路径，证书格式支持 p12 和 pem 类型，里面必须包含公钥和私钥，私钥不能有加密密码。如果指定文件夹，会加载文件夹下所有证书。
  - -t(--threads): 指定事件驱动线程(干重活)和后台工作线程(干阻塞的活)个数，默认为 CPU 核心数。
  - --affinity: 是否把线程绑定到 CPU 核心，1 为开启，0 为关闭。
  - -v(--version): 打印编译日期、代码日期、git 分支与 hash。
  - --log-slice、--log-size: 保存的日志切片个数上限，以及单个切片的大小上限(MB)。
  - --log-dir: 日志保存目录，默认为程序所在目录下的 `log/`。

- 首次启动时，如果配置项 `api.secret` 为默认值或为空，程序会生成一个 32 位随机字符串替换它，写回配置文件并打印警告日志。调用 [HTTP API](/zh/guide/media_server/restful_api) 时请使用新的值。

- 启动命令:

![图片](/images/start_server_1.png)

- 注意事项：
  - 1、默认端口 80、443、554 小于 1024，Linux 下普通用户启动会失败，需要使用 `sudo` 或修改配置文件中的端口。
  - 2、需要在后台长期运行(关闭终端后不退出)时，请这样启动程序 `nohup ./MediaServer -d &`。不使用 `nohup` 时，终端关闭发出的 SIGHUP 信号会结束守护进程。

## 配置文件的热加载

修改并保存配置文件后，在 shell 里面输入`killall -1 MediaServer`就能使 ZLMediaKit 热加载配置文件(同时重新加载 ssl 证书)，如果生效，会打印下面样式的日志：
![图片](/images/start_server_2.png)

:::caution

如果用 `-d` 启动且没有使用 `nohup`，`killall -1` 会结束守护进程(子进程仍在运行，但不再被守护)。此时请只向子进程发送信号：`kill -1 <子进程 pid>`。

:::

监听端口等在启动时使用的配置，修改后需要重启才能生效。Windows 不支持该信号。

## 关闭服务器

- 如果你是后台启动方式，请在 shell 中输入`killall -2 MediaServer`以便优雅关闭服务器(程序收到 SIGINT 或 SIGTERM 信号后会自动释放资源并退出)。
- 否则你可以同时按下`Ctrl + C`退出程序。
- MediaServer 退出时日志如下：

![图片](/images/start_server_3.png)
