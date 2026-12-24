---
title: Starting and Stopping the Server
sidebar:
  order: 1
---

## Program Path

After you compile ZLMediaKit, the MediaServer main program is generated. Its relative path is `release/${platform}/${build_type}/MediaServer` (multi-configuration generators such as Visual Studio and Xcode add one more directory level under `${build_type}`, named after the configuration).

`${platform}` depends on your operating system and can be `windows/linux/darwin` (darwin is macOS). `${build_type}` depends on the build type that you gave to cmake and can be `Debug/Release`. If you gave none, it is `Debug`.

## Start-up and Parameters

- First, look at the help for the startup parameters:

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

- Explanation:

  - -h(--help): Print this help.
  - -d(--daemon): Whether to start as a daemon. The daemon does only one thing: it checks whether the child process (the process that does the real work) has exited, and if so, keeps trying to restart it. It does not detach the program from the terminal. Windows does not have this parameter.
  - -l(--level): The log level, from 0 to 4. The higher the level, the fewer logs.
  - -m(--max_day): The number of days to keep log files. Older logs are deleted.
  - -c(--config): The configuration file path. The configuration file is in ini format, see [configuration file](/guide/media_server/config_file). If the file does not exist, it is generated automatically.
  - -s(--ssl): The SSL certificate path. The p12 and pem formats are supported. The certificate must contain both the public key and the private key, and the private key must not have a password. If you give a directory, all certificates in it are loaded.
  - -t(--threads): The number of event-driven threads (for the heavy work) and background worker threads (for blocking work). The default is the number of CPU cores.
  - --affinity: Whether to bind threads to CPU cores. 1 is on, 0 is off.
  - -v(--version): Print the compile date, code date, git branch and hash.
  - --log-slice, --log-size: The maximum number of log slices to keep, and the maximum size of one slice (MB).
  - --log-dir: The log directory. The default is `log/` in the program directory.

- On the first start, if the setting `api.secret` has the default value or is empty, the program replaces it with a random 32-character string, writes it back to the configuration file and prints a warning log. Use the new value when you call the [HTTP API](/guide/media_server/restful_api).

- Startup command:

![Image](/images/start_server_1.png)

- Notes:
  - 1. The default ports 80, 443 and 554 are below 1024. On Linux, startup fails for a normal user. Use `sudo` or change the ports in the configuration file.
  - 2. To keep the program running in the background (it does not exit when you close the terminal), start it like this: `nohup ./MediaServer -d &`. Without `nohup`, the SIGHUP signal sent when the terminal closes ends the daemon.

## Hot Loading of Configuration Files

After you change and save the configuration file, run `killall -1 MediaServer` in the shell to make ZLMediaKit reload the configuration file (it also reloads the SSL certificate). If it works, logs like this are printed:
![Image](/images/start_server_2.png)

:::caution

If you started with `-d` and without `nohup`, `killall -1` ends the daemon (the child process keeps running, but the daemon no longer watches it). In this case, send the signal only to the child process: `kill -1 <child process pid>`.

:::

Settings that are used at startup, such as listening ports, take effect only after a restart. Windows does not support this signal.

## Stopping the Server

- If you started the server in the background, run `killall -2 MediaServer` in the shell to shut it down gracefully (when the program receives the SIGINT or SIGTERM signal, it releases its resources and exits).
- Otherwise, you can press `Ctrl + C` to exit the program.
- The logs when MediaServer exits are as follows:

![Image](/images/start_server_3.png)
