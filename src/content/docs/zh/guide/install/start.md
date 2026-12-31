---
title: 快速开始
sidebar:
  order: 1
---

## 1、获取代码

**请不要使用 github 下载 zip 包的方式下载源码**，务必使用 git 克隆 ZLMediaKit 的代码，因为 ZLMediaKit 依赖于第三方代码，zip 包不会下载第三方依赖源码，你可以这样操作：

```bash
#国内用户推荐从同步镜像网站gitee下载
git clone --depth 1 https://gitee.com/xia-chu/ZLMediaKit
cd ZLMediaKit
#千万不要忘记执行这句命令
git submodule update --init
```

## 2、强烈推荐

如果你是位新手，强烈建议使用 ubuntu16 或更新版本编译 ZLMediaKit，macOS 是次选推荐平台，最不推荐的是 centos6.\*或 windows 平台。

zlmediakit 已上架 vcpkg，便捷安装请参考[vcpkg 安装 zlmediakit](/zh/guide/install/install_zlmediakit_using_vcpkg)

## 3、编译器

### 3.1、编译器版本要求

ZLMediaKit 采用了 C++11 的语法和库，要求编译器支持完整的 C++11 标准，亦即：

- linux 上要求 gcc 版本 >= 4.8
- macOS 上使用 Xcode 自带的 clang
- windows 上建议使用 Visual Studio 2022

官方 CI 使用的编译环境为：CentOS 7（x86_64）、Debian 11（arm64）、最新的 macOS、Windows Server 2022。

### 3.2、安装编译器

- 如果你是 debian 系操作系统(包括 ubuntu 系用户)，一般自带的 gcc 版本够新，你可以这样安装 gcc 编译器：

  ```bash
  sudo apt-get install build-essential
  ```

- 如果你是 centos7 或以上用户，你可以这样安装 gcc 编译器：

  ```cpp
  sudo yum -y install gcc
  sudo yum -y install gcc-c++
  ```

- 如果你是 centos6.\*用户(该系统已停止维护，官方软件源已下线，需自行配置软件源)，你可以这样安装 gcc 编译器：

  ```bash
  sudo yum install centos-release-scl -y
  sudo yum install devtoolset-4-toolchain -y
  #切换到高版本gcc
  scl enable devtoolset-4 bash
  ```

- 如果你是 macOS 用户，你直接安装 xcode 即可。

- 如果你是 windows 用户，推荐安装 vs2022。

## 4、cmake

ZLMediaKit 采用 cmake 来构建项目，通过 cmake 才能生成 Makefile(或 Xcode/VS 工程)，所以必须先安装 cmake（版本不低于 3.1.3）才能完成后续步骤。

- 如果你是 debian 系操作系统(包括 ubuntu 系用户)，一般自带的 cmake 版本够新，你可以这样安装 cmake

  ```bash
  sudo apt-get install cmake
  ```

- 如果你是 centos8 或以上用户，你可以这样安装 cmake（centos7 软件源中的 cmake 版本为 2.8，低于要求，请按下面 centos6 的方法从源码安装）:

  ```bash
  sudo yum -y install cmake
  ```

- 如果你是 centos6.\*用户，那么你需要下载新版本的 cmake 源码然后编译安装 cmake

  ```bash
  wget https://github.com/Kitware/CMake/releases/download/v3.17.0-rc3/cmake-3.17.0-rc3.tar.gz
  tar -xvf cmake-3.17.0-rc3.tar.gz
  cd cmake-3.17.0-rc3
  ./configure
  make -j4
  sudo make install
  ```

- 如果你是 macOS 用户，你可以这样安装 cmake:

  ```bash
  brew install cmake
  ```

- 如果你是 windows 用户，并且 vs 版本为 2017 及以上，你不用单独安装 cmake，否则你需要安装 cmake-gui:

  请从 [cmake 官网](https://cmake.org/download/) 下载 Windows 安装包。

## 5、依赖库

### 5.1、依赖库列表

ZLMediaKit 可选依赖一些第三方库，这些库都不是必选的；在构建 ZLMediaKit 时，cmake 能查找系统路径中的这些库，并根据安装情况选择是否开启相关特性，你可以选择安装这些依赖并启用相关特性：

- openssl

  - flash player 在播放 rtmp 时，采用的是复杂握手模式，如果不安装该库，flash player 将播放不了 zlmediakit 提供的 rtmp url.

  - 同时 ZLMediaKit 的 https/rtsps/rtmps/wss/webrtc 相关功能需要使用 openssl 才能开启。

- libsrtp、usrsctp

  WebRTC 需要 libsrtp 2.x（官方 CI 与 Dockerfile 使用源码编译的 2.3.0，配置时带 `--enable-openssl`）；WebRTC DataChannel 还需要 usrsctp。

- ffmpeg

  zlmediakit 可以通过 fork ffmpeg 进程的方式实现多种协议的拉流，编译时不需要安装 FFmpeg。只有开启 `ENABLE_FFMPEG`（默认关闭）时才需要 FFmpeg 开发库 avutil、avcodec、swscale、swresample、avfilter，缺少任意一个该选项都会被关闭。

- sdl、avcodec、avutil

  这些库供 ZLMediaKit 的 test_player 测试程序使用（需要 SDL2，并开启 `ENABLE_FFMPEG`），你通常不需要安装。

### 5.2、安装依赖库

- Debian 系（包括 ubuntu）系统下安装依赖的方法：

  除了 openssl，其他都是可选的:

  ```sh
  sudo apt install libssl-dev
  # WebRTC 需要 libsrtp 2.x，DataChannel 还需要 usrsctp
  sudo apt install libsrtp2-dev libusrsctp-dev
  # 可选: 开启 ENABLE_FFMPEG 时需要
  sudo apt install libavcodec-dev libavutil-dev libswscale-dev libswresample-dev libavfilter-dev
  # 可选: test_player 需要 (同时需要开启 ENABLE_FFMPEG)
  sudo apt install libsdl2-dev
  # 可选: 运行时通过 ffmpeg 进程拉流、截图
  sudo apt install ffmpeg
  ```

- centos6.\*的用户可以参考该[文章](https://blog.51cto.com/mengix/2452395)

- macOS/centos 下安装依赖库：

  centos:

  ```sh
  sudo yum install openssl-devel
  # 可选, 需要先启用 EPEL / RPM Fusion 等第三方软件源
  sudo yum install SDL2-devel ffmpeg ffmpeg-devel
  ```

  WebRTC 所需的 libsrtp 建议从源码编译安装：

  ```sh
  wget https://github.com/cisco/libsrtp/archive/v2.3.0.tar.gz -O libsrtp-2.3.0.tar.gz
  tar -xf libsrtp-2.3.0.tar.gz
  cd libsrtp-2.3.0
  CFLAGS="-fcommon" ./configure --enable-openssl
  make -j4
  sudo make install
  ```

  CentOS 7 软件源中的 OpenSSL 版本较老，使用 WebRTC 时建议改用 OpenSSL 1.1.1 或更高版本，并通过 `-DOPENSSL_ROOT_DIR` 指定路径。

  macOS(不要使用 `sudo` 运行 Homebrew):

  ```sh
  brew install openssl@3 srtp
  # 可选
  brew install ffmpeg sdl2
  ```

  如需 DataChannel，请自行编译安装 usrsctp。

- windows 下安装依赖库

  - 安装 openssl

    请从[网站](https://slproweb.com/products/Win32OpenSSL.html)中下载。

  - 或者使用 vcpkg 安装全部依赖（官方 CI 采用此方式）

    ```powershell
    .\vcpkg\vcpkg.exe install --triplet=x64-windows-static openssl "libsrtp[openssl]" usrsctp
    ```

## 6、构建和编译项目

WebRTC 默认开启编译，但需要 OpenSSL 和 libsrtp，缺少时 CMake 会给出警告并关闭该功能。使用方法请参考[这里](/zh/guide/protocol/webrtc/webrtc_compilation_and_use)

默认编译类型为 `Debug`，生产环境请使用 `cmake .. -DCMAKE_BUILD_TYPE=Release`。

- 在 linux 或 macOS 系统下,你应该这样操作：

  ```bash
  cd ZLMediaKit
  mkdir build
  cd build
  #macOS下可能需要这样指定openssl路径：cmake .. -DOPENSSL_ROOT_DIR=$(brew --prefix openssl@3)
  cmake ..
  make -j4
  ```

- 在 windows 系统下

  - 如果你是 vs2017 或以上，可以在 vs 菜单栏中直接打开项目文件夹：

    ```bash
    [文件] -> [打开] -> [文件夹] -> [选择ZLMediaKit代码根目录并打开]
    ```

  ![image](/images/vs_code_zh.png)

  - 如果你是 vs2017 以下版本，你需要使用 cmake-gui 生成 vs 工程然后编译：

    1. 进入 ZLMediaKit 目录执行 git submodule update --init 以下载 ZLToolKit 的代码
    2. 使用 cmake-gui 打开工程并生成 vs 工程文件.
    3. 找到工程文件(ZLMediaKit.sln),双击用 vs2017 打开.
    4. 选择编译 Release 版本.
    5. 找到目标文件并运行测试用例.

  - 同时，Windows 编译也可以参考[这里](/zh/guide/install/compilation_instructions_for_windows_version)

- 如果你要编译 Android 版本，你可以自己在 Android Studio 中打开 Android 目录（需要安装 NDK），或在 `Android` 目录执行 `./gradlew build`（JDK 11）。默认只编译 `arm64-v8a`，且不包含 OpenSSL，因此没有 https、WebRTC 等功能。

- 如果你要编译 ios 版本，可以生成 xcode 工程然后编译 c api 的静态库;另外，你可以参考此[文档](https://www.jianshu.com/p/44c21296add5)

  ```sh
  cd ZLMediaKit
  mkdir -p build
  cd build
  # 生成Xcode工程，工程文件在build目录下 (OS64COMBINED 需要 CMake 3.14 及以上)
  cmake .. -G Xcode -DCMAKE_TOOLCHAIN_FILE=../cmake/ios.toolchain.cmake  -DPLATFORM=OS64COMBINED
  ```

### 6.1、CMake 编译选项

通过 `cmake .. -D选项名=ON/OFF` 设置。修改依赖库后建议删除 `build` 目录重新配置。

| 选项                     | 默认值 | 作用                                       | 依赖与说明                                                           |
| ------------------------ | :----: | ------------------------------------------ | -------------------------------------------------------------------- |
| `ENABLE_OPENSSL`         |   ON   | https、rtsps、rtmps、wss、WebRTC 等        | OpenSSL；找不到时给出警告，并同时关闭 WebRTC                         |
| `ENABLE_WEBRTC`          |   ON   | WebRTC                                     | OpenSSL、libsrtp 2.x；缺少时给出警告并关闭                           |
| `ENABLE_SCTP`            |   ON   | WebRTC DataChannel                         | usrsctp；找不到时不编译该功能                                        |
| `ENABLE_SRT`             |   ON   | SRT 协议                                   | SRT 加密需要 OpenSSL                                                 |
| `ENABLE_RTPPROXY`        |   ON   | RTP 推流、GB28181                          | 子模块 media-server                                                  |
| `ENABLE_HLS`             |   ON   | HLS                                        | 子模块 media-server                                                  |
| `ENABLE_MP4`             |   ON   | MP4 录制与点播                             | 子模块 media-server                                                  |
| `ENABLE_FFMPEG`          |  OFF   | 链接 FFmpeg 库（转码等）                   | avutil、avcodec、swscale、swresample、avfilter；缺少时给出警告并关闭 |
| `ENABLE_X264`            |  OFF   | YUV 编码为 H264                            | libx264                                                              |
| `ENABLE_FAAC`            |  OFF   | PCM 编码为 AAC                             | libfaac                                                              |
| `ENABLE_VIDEOSTACK`      |  OFF   | 视频拼接（拼接屏）                         | 需要同时开启 `ENABLE_FFMPEG` 和 `ENABLE_X264`                        |
| `ENABLE_PYTHON`          |  OFF   | Python 插件                                | Python 开发库、子模块 pybind11                                       |
| `ENABLE_MYSQL`           |  OFF   | MySQL 支持                                 | MySQL 客户端开发库                                                   |
| `ENABLE_SERVER`          |   ON   | 编译 MediaServer                           |                                                                      |
| `ENABLE_SERVER_LIB`      |  OFF   | 把 MediaServer 编译为静态库                | Android 工程使用                                                     |
| `ENABLE_API`             |   ON   | 编译 C API（`mk_api`）                     |                                                                      |
| `ENABLE_API_STATIC_LIB`  |  OFF   | `mk_api` 编译为静态库                      |                                                                      |
| `ENABLE_CXX_API`         |  OFF   | 安装 C++ 头文件和静态库                    |                                                                      |
| `ENABLE_PLAYER`          |   ON   | 编译 test_player                           | 仅在 `ENABLE_FFMPEG` 开启时生效，还需要 SDL2                         |
| `ENABLE_TESTS`           |   ON   | 编译 `tests` 目录下的测试程序              |                                                                      |
| `BUILD_SHARED_LIBS`      |  OFF   | ZLToolKit 编译为动态库                     |                                                                      |
| `ENABLE_TCMALLOC`        |  OFF   | 链接 tcmalloc                              | tcmalloc；找不到时给出警告并关闭                                     |
| `ENABLE_JEMALLOC_STATIC` |  OFF   | 下载 jemalloc 并静态链接                   | 需要联网                                                             |
| `ENABLE_JEMALLOC_DUMP`   |  OFF   | 程序退出时保存 jemalloc 内存统计           | 需要 jemalloc                                                        |
| `ENABLE_ASAN`            |  OFF   | 开启 AddressSanitizer                      | 编译器支持                                                           |
| `ENABLE_MEM_DEBUG`       |  OFF   | 内存调试（包装 malloc/free）               | 链接器支持 `-wrap`                                                   |
| `ENABLE_OBJCOPY`         |   ON   | Release 编译时分离调试符号到 `.debug` 文件 | objcopy                                                              |
| `ENABLE_MSVC_MT`         |   ON   | MSVC 使用 `/MT`、`/MTd` 运行库             | 仅 MSVC                                                              |
| `USE_SOLUTION_FOLDERS`   |   ON   | 生成的 VS 解决方案按目录分组               |                                                                      |
| `DISABLE_REPORT`         |  OFF   | 关闭向 `report.zlmediakit.com` 的上报      |                                                                      |

另外，如果系统中装有 jemalloc，会被自动链接（用于减少内存碎片），没有对应的开关。

## 7、运行

ZLMediaKit 工程主要生成 3 种二进制目标文件，他们的生成的路径在 `release/<系统>/<编译类型>` 目录下，系统名为 `linux`、`darwin`（macOS）或 `windows`。使用 Visual Studio、Xcode 这类多配置生成器时，可执行文件位于再下一层以配置名命名的子目录中，而 `config.ini`、`default.pem`、`www` 仍在上一层，需要复制过去或用 `-c`、`-s` 指定。这些目标文件主要分为：

- MediaServer 进程

  这是 ZLMediaKit 作为服务器的主进程，该进程可以在免去开发的情况下直接作为测试流媒体服务器使用，如果你需要更复杂的业务逻辑，可以通过[Web HOOK](/zh/guide/media_server/web_hook_api)和[RESTful API](/zh/guide/media_server/restful_api)实现,同时你可以通过[配置文件](/zh/guide/media_server/config_file)控制其参数。

  - 在 linux 下启动：

    ```sh
    cd ZLMediaKit/release/linux/Debug
    #通过-h可以了解启动参数
    ./MediaServer -h
    #以守护进程模式在后台启动
    nohup ./MediaServer -d &
    ```

    默认端口 80、443、554 小于 1024，普通用户需要 `sudo` 或修改 `config.ini` 中的端口。首次启动时，如果 `api.secret` 仍是默认值，会被替换为随机字符串并写回 `config.ini`。启动参数、重载配置与关闭方法见[服务器的启动与关闭](/zh/guide/media_server/start_server)。

  - 在 macos 下启动：

    目标文件目录在 `ZLMediaKit/release/darwin/Debug`,其他操作完全一致。

  - 在 window 下启动：

    ```sh
    1 进入ZLMediaKit/release/windows/Debug目录
    2 双击MediaServer启动
    3 你也可以在cmd或powershell中启动，通过MediaServer -h了解启动参数(Windows 不支持 -d 参数)
    ```

- c api 的 SDK

  ZLMediaKit 也提供 c 的 api 二次开发 sdk 库，头文件在`ZLMediaKit/api/include`,库文件为：

  - linux 下：

    ```sh
    ZLMediaKit/release/linux/Debug/libmk_api.so
    ```

  - macOS 下:

    ```sh
    ZLMediaKit/release/darwin/Debug/libmk_api.dylib
    ```

  - windows 下:

    ```sh
    ZLMediaKit/release/windows/Debug/mk_api.dll
    ZLMediaKit/release/windows/Debug/mk_api.lib
    ```

    SDK 头文件有详细的注释，一般足够二次开发使用。

- 以`test_`开头的测试程序

  相关代码在`ZLMediaKit/tests`目录下，你可以对照代码启动测试进程。

## 8、测试

请参考[此文章](/zh/guide/media_server/push_test)完成推流播放测试

## 9、使用 Docker 运行

不想自行编译时，可以直接使用 Docker Hub 上的镜像 [zlmediakit/zlmediakit](https://hub.docker.com/r/zlmediakit/zlmediakit/tags)。镜像由持续集成根据 master 分支自动构建，支持 `linux/amd64` 与 `linux/arm64`：

- `master`：由源码根目录的 `dockerfile` 构建。
- `master_py`：由 `dockerfile_py` 构建，额外开启了 FFmpeg，并默认配置了 Python 插件与管理界面 [pymkui](https://github.com/ZLMediaKit/pymkui)。

```bash
docker run -id -p 1935:1935 -p 8080:80 -p 8443:443 -p 8554:554 -p 10000:10000 -p 10000:10000/udp -p 8000:8000 -p 8000:8000/udp -p 9000:9000/udp zlmediakit/zlmediakit:master
```

端口映射（宿主机 → 容器）：

|       宿主机        | 容器  | 用途                |
| :-----------------: | :---: | :------------------ |
|        1935         | 1935  | RTMP                |
|        8080         |  80   | HTTP（含 HTTP API） |
|        8443         |  443  | HTTPS               |
|        8554         |  554  | RTSP                |
| 10000（TCP 和 UDP） | 10000 | RTP 推流（GB28181） |
| 8000（TCP 和 UDP）  | 8000  | WebRTC              |
|     9000（UDP）     | 9000  | SRT                 |

- 容器内的配置文件为 `/opt/media/conf/config.ini`。首次启动时默认的 `api.secret` 会被替换为随机字符串，可以这样查看：`docker exec <容器ID> grep ^secret= /opt/media/conf/config.ini`。也可以在 `docker run` 时加上 `-e ZLM_API_SECRET=<你的密钥>` 自行指定。这时以环境变量为准，配置文件里仍会有一个随机值，但不生效。
- 使用 WebRTC 时，一般需要把配置项 `rtc.externIP` 设置为客户端可访问的宿主机 IP。
- 如需根据源码自行构建镜像，拉取子模块后在源码根目录执行 `bash build_docker_images.sh -t build -m Release`。

## 10、下载编译好的程序

master 分支更新后，持续集成会自动编译各平台的程序，下载地址发布在 [issue #483](https://github.com/ZLMediaKit/ZLMediaKit/issues/483) 的最新评论中(需要登录 GitHub 才能下载)：

| 名称                                                   | 说明                                                                               |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `Linux_master_日期`                                    | x64，在 CentOS 7 上编译，系统版本不能低于它                                        |
| `Linux_ARM64_master_日期`                              | arm64，要求 glibc 2.31 及以上                                                      |
| `macOS_master_日期`                                    | arm64                                                                              |
| `Windows_master_日期`                                  | x64                                                                                |
| `Android_master_日期`                                  | 不包含 OpenSSL、WebRTC                                                             |
| `Linux_Python_…`、`macOS_Python_…`、`Windows_Python_…` | 开启了 [Python 插件](/zh/guide/sdk/python_plugin)，需要安装评论中指定版本的 Python |

该 issue 中也有其他用户上传的文件，项目不对它们的安全负责，请只下载 `github-actions` 机器人发布的版本。
