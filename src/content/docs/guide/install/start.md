---
title: Start
sidebar:
  order: 1
---

## 1. Obtain the Source Code

**Do not download the source code as a zip package from GitHub**. You must use git to clone the ZLMediaKit code. ZLMediaKit depends on third-party code, and the zip package does not include the source of the third-party dependencies. Do it like this:

```bash
# Users in China are advised to download from the mirror site Gitee
git clone --depth 1 https://gitee.com/xia-chu/ZLMediaKit
cd ZLMediaKit
# Do not forget to run this command
git submodule update --init
```

## 2. Strongly Recommended

If you are a beginner, we strongly recommend that you compile ZLMediaKit on Ubuntu 16 or later. macOS is the second choice. The least recommended platforms are CentOS 6.\* and Windows.

ZLMediaKit is available on vcpkg. For an easy installation, see [install ZLMediaKit using vcpkg](/guide/install/install_zlmediakit_using_vcpkg).

## 3. Compiler

### 3.1. Compiler Version Requirements

ZLMediaKit uses C++11 syntax and libraries. Your compiler must support the full C++11 standard, which means:

- On Linux, gcc version >= 4.8
- On macOS, use the clang that comes with Xcode
- On Windows, Visual Studio 2022 is recommended

The official CI compiles with: CentOS 7 (x86_64), Debian 11 (arm64), the latest macOS, and Windows Server 2022.

### 3.2. Installing the Compiler

- If you use a Debian-based operating system (including Ubuntu), the gcc version that comes with it is usually new enough. Install the gcc compiler like this:

  ```bash
  sudo apt-get install build-essential
  ```

- If you use CentOS 7 or later, install the gcc compiler like this:

  ```cpp
  sudo yum -y install gcc
  sudo yum -y install gcc-c++
  ```

- If you use CentOS 6.\* (this system is no longer maintained and its official package repositories are offline, so you need to configure a repository yourself), install the gcc compiler like this:

  ```bash
  sudo yum install centos-release-scl -y
  sudo yum install devtoolset-4-toolchain -y
  # Switch to a newer version of gcc
  scl enable devtoolset-4 bash
  ```

- If you use macOS, just install Xcode.

- If you use Windows, we recommend VS2022.

## 4. CMake

ZLMediaKit uses CMake to build the project. CMake generates the Makefile (or the Xcode/VS project), so you must install CMake (version 3.1.3 or later) before the next steps.

- If you use a Debian-based operating system (including Ubuntu), the CMake version that comes with it is usually new enough. Install CMake like this:

  ```bash
  sudo apt-get install cmake
  ```

- If you use CentOS 8 or later, install CMake like this (the CMake version in the CentOS 7 repositories is 2.8, which is too old. Install it from source with the CentOS 6 method below):

  ```bash
  sudo yum -y install cmake
  ```

- If you use CentOS 6.\*, you need to download the source code of a newer CMake, then compile and install it:

  ```bash
  wget https://github.com/Kitware/CMake/releases/download/v3.17.0-rc3/cmake-3.17.0-rc3.tar.gz
  tar -xvf cmake-3.17.0-rc3.tar.gz
  cd cmake-3.17.0-rc3
  ./configure
  make -j4
  sudo make install
  ```

- If you use macOS, install CMake like this:

  ```bash
  brew install cmake
  ```

- If you use Windows and your VS version is 2017 or later, you do not need to install CMake separately. Otherwise, you need to install cmake-gui:

  Download the Windows installer from the [CMake website](https://cmake.org/download/).

## 5. Dependencies

### 5.1 Dependency List

ZLMediaKit has optional dependencies on some third-party libraries. None of them is required. During the build, CMake searches the system paths for these libraries and enables the related features based on what is installed. You can install these dependencies to enable the related features:

- openssl

  - Flash Player uses the complex handshake mode when it plays rtmp. Without this library, Flash Player cannot play the rtmp URLs that ZLMediaKit provides.

  - The https/rtsps/rtmps/wss/webrtc features of ZLMediaKit also need openssl.

- libsrtp, usrsctp

  WebRTC requires libsrtp 2.x (the official CI and Dockerfile use 2.3.0 compiled from source, configured with `--enable-openssl`). WebRTC DataChannel also requires usrsctp.

- ffmpeg

  ZLMediaKit can pull streams of many protocols by forking an ffmpeg process. You do not need to install FFmpeg to compile. You need the FFmpeg development libraries avutil, avcodec, swscale, swresample and avfilter only if you turn on `ENABLE_FFMPEG` (off by default). If any of them is missing, the option is turned off.

- sdl, avcodec, avutil

  The test_player test program of ZLMediaKit uses these libraries (it requires SDL2 and `ENABLE_FFMPEG`). You usually do not need to install them.

### 5.2 Installing Dependencies

- To install the dependencies on Debian-based systems (including Ubuntu):

  Everything except openssl is optional:

  ```sh
  sudo apt install libssl-dev
  # WebRTC requires libsrtp 2.x, DataChannel also requires usrsctp
  sudo apt install libsrtp2-dev libusrsctp-dev
  # Optional: required when ENABLE_FFMPEG is on
  sudo apt install libavcodec-dev libavutil-dev libswscale-dev libswresample-dev libavfilter-dev
  # Optional: required by test_player (ENABLE_FFMPEG must also be on)
  sudo apt install libsdl2-dev
  # Optional: pull streams and take snapshots with an ffmpeg process at runtime
  sudo apt install ffmpeg
  ```

- Users of CentOS 6.\* can see this [article](https://blog.51cto.com/mengix/2452395).

- To install the dependencies on macOS/CentOS:

  CentOS:

  ```sh
  sudo yum install openssl-devel
  # Optional, enable third-party repositories such as EPEL / RPM Fusion first
  sudo yum install SDL2-devel ffmpeg ffmpeg-devel
  ```

  We recommend that you build and install the libsrtp required by WebRTC from source:

  ```sh
  wget https://github.com/cisco/libsrtp/archive/v2.3.0.tar.gz -O libsrtp-2.3.0.tar.gz
  tar -xf libsrtp-2.3.0.tar.gz
  cd libsrtp-2.3.0
  CFLAGS="-fcommon" ./configure --enable-openssl
  make -j4
  sudo make install
  ```

  The OpenSSL version in the CentOS 7 repositories is old. If you use WebRTC, we recommend OpenSSL 1.1.1 or later, and set its path with `-DOPENSSL_ROOT_DIR`.

  macOS (do not run Homebrew with `sudo`):

  ```sh
  brew install openssl@3 srtp
  # Optional
  brew install ffmpeg sdl2
  ```

  If you need DataChannel, build and install usrsctp yourself.

- To install the dependencies on Windows:

  - Install openssl

    Download it from this [website](https://slproweb.com/products/Win32OpenSSL.html).

  - Or install all dependencies with vcpkg (the official CI does this)

    ```powershell
    .\vcpkg\vcpkg.exe install --triplet=x64-windows-static openssl "libsrtp[openssl]" usrsctp
    ```

## 6. Building and Compiling the Project

WebRTC is compiled by default, but it requires OpenSSL and libsrtp. If they are missing, CMake prints a warning and turns the feature off. To use it, see [here](/guide/protocol/webrtc/webrtc_compilation_and_use).

The default build type is `Debug`. For production, use `cmake .. -DCMAKE_BUILD_TYPE=Release`.

- On Linux or macOS, do this:

  ```bash
  cd ZLMediaKit
  mkdir build
  cd build
  # On macOS you may need to set the openssl path like this: cmake .. -DOPENSSL_ROOT_DIR=$(brew --prefix openssl@3)
  cmake ..
  make -j4
  ```

- On Windows

  - If you use VS2017 or later, you can open the project folder directly from the VS menu bar:

    ```bash
    [File] -> [Open] -> [Folder] -> [Select the ZLMediaKit code root directory and open]
    ```

  ![image](/images/vs_code_zh.png)

  - If you use a version earlier than VS2017, you need to use cmake-gui to generate the VS project and then compile:

    1. Enter the ZLMediaKit directory and run git submodule update --init to download the ZLToolKit code
    2. Use cmake-gui to open the project and generate the VS project files.
    3. Find the solution file (ZLMediaKit.sln) and double-click it to open it with VS2017.
    4. Choose to compile the Release version.
    5. Find the target file and run the test case.

  - For compiling on Windows, you can also see [here](/guide/install/compilation_instructions_for_windows_version).

- To compile the Android version, open the Android directory in Android Studio (the NDK is required), or run `./gradlew build` (JDK 11) in the `Android` directory. By default only `arm64-v8a` is compiled, and OpenSSL is not included. Features such as https and WebRTC are therefore not available.

- To compile the iOS version, you can generate an Xcode project and then compile the C API static library. You can also see this [document](https://www.jianshu.com/p/44c21296add5).

  ```sh
  cd ZLMediaKit
  mkdir -p build
  cd build
  # Generate the Xcode project, the project file is in the build directory (OS64COMBINED requires CMake 3.14 or later)
  cmake .. -G Xcode -DCMAKE_TOOLCHAIN_FILE=../cmake/ios.toolchain.cmake  -DPLATFORM=OS64COMBINED
  ```

### 6.1. CMake Build Options

Set an option with `cmake .. -D<option>=ON/OFF`. After you change dependency libraries, we recommend that you delete the `build` directory and configure again.

| Option                   | Default | Function                                                  | Dependencies and notes                                                                     |
| ------------------------ | :-----: | --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `ENABLE_OPENSSL`         |   ON    | https, rtsps, rtmps, wss, WebRTC and so on                | OpenSSL; if not found, prints a warning and also turns off WebRTC                          |
| `ENABLE_WEBRTC`          |   ON    | WebRTC                                                    | OpenSSL, libsrtp 2.x; if missing, prints a warning and turns off                           |
| `ENABLE_SCTP`            |   ON    | WebRTC DataChannel                                        | usrsctp; if not found, the feature is not compiled                                         |
| `ENABLE_SRT`             |   ON    | SRT protocol                                              | SRT encryption requires OpenSSL                                                            |
| `ENABLE_RTPPROXY`        |   ON    | RTP push, GB28181                                         | Submodule media-server                                                                     |
| `ENABLE_HLS`             |   ON    | HLS                                                       | Submodule media-server                                                                     |
| `ENABLE_MP4`             |   ON    | MP4 recording and VOD playback                            | Submodule media-server                                                                     |
| `ENABLE_FFMPEG`          |   OFF   | Link the FFmpeg libraries (transcoding and so on)         | avutil, avcodec, swscale, swresample, avfilter; if missing, prints a warning and turns off |
| `ENABLE_X264`            |   OFF   | Encode YUV to H264                                        | libx264                                                                                    |
| `ENABLE_FAAC`            |   OFF   | Encode PCM to AAC                                         | libfaac                                                                                    |
| `ENABLE_VIDEOSTACK`      |   OFF   | Video stitching (video wall)                              | `ENABLE_FFMPEG` and `ENABLE_X264` must also be on                                          |
| `ENABLE_PYTHON`          |   OFF   | Python plugin                                             | Python development libraries, submodule pybind11                                           |
| `ENABLE_MYSQL`           |   OFF   | MySQL support                                             | MySQL client development libraries                                                         |
| `ENABLE_SERVER`          |   ON    | Compile MediaServer                                       |                                                                                            |
| `ENABLE_SERVER_LIB`      |   OFF   | Compile MediaServer as a static library                   | Used by the Android project                                                                |
| `ENABLE_API`             |   ON    | Compile the C API (`mk_api`)                              |                                                                                            |
| `ENABLE_API_STATIC_LIB`  |   OFF   | Compile `mk_api` as a static library                      |                                                                                            |
| `ENABLE_CXX_API`         |   OFF   | Install the C++ headers and static libraries              |                                                                                            |
| `ENABLE_PLAYER`          |   ON    | Compile test_player                                       | Takes effect only when `ENABLE_FFMPEG` is on, also requires SDL2                           |
| `ENABLE_TESTS`           |   ON    | Compile the test programs in the `tests` directory        |                                                                                            |
| `BUILD_SHARED_LIBS`      |   OFF   | Compile ZLToolKit as a shared library                     |                                                                                            |
| `ENABLE_TCMALLOC`        |   OFF   | Link tcmalloc                                             | tcmalloc; if not found, prints a warning and turns off                                     |
| `ENABLE_JEMALLOC_STATIC` |   OFF   | Download jemalloc and link it statically                  | Requires network access                                                                    |
| `ENABLE_JEMALLOC_DUMP`   |   OFF   | Save jemalloc memory statistics when the program exits    | Requires jemalloc                                                                          |
| `ENABLE_ASAN`            |   OFF   | Turn on AddressSanitizer                                  | Compiler support                                                                           |
| `ENABLE_MEM_DEBUG`       |   OFF   | Memory debugging (wraps malloc/free)                      | Linker supports `-wrap`                                                                    |
| `ENABLE_OBJCOPY`         |   ON    | Split debug symbols into `.debug` files in Release builds | objcopy                                                                                    |
| `ENABLE_MSVC_MT`         |   ON    | MSVC uses the `/MT`, `/MTd` runtime libraries             | MSVC only                                                                                  |
| `USE_SOLUTION_FOLDERS`   |   ON    | Group the generated VS solution by folder                 |                                                                                            |
| `DISABLE_REPORT`         |   OFF   | Turn off [usage reporting](/more/usage_report)            |                                                                                            |

Also, if jemalloc is installed on the system, it is linked automatically (to reduce memory fragmentation). There is no switch for this.

## 7. Execution

The ZLMediaKit project mainly generates three types of binary files. They are in the `release/<system>/<build type>` directory, where the system name is `linux`, `darwin` (macOS) or `windows`. With multi-configuration generators such as Visual Studio and Xcode, the executables are one level deeper, in a subdirectory named after the configuration. `config.ini`, `default.pem` and `www` stay in the parent directory. Copy them there, or set them with `-c` and `-s`. These files are mainly:

- MediaServer Process

  This is the main process of ZLMediaKit as a server. You can use it directly as a test streaming media server without any development. If you need more complex business logic, you can implement it with [Web HOOK](/guide/media_server/web_hook_api) and [RESTful API](/guide/media_server/restful_api). You can also control its parameters with the [configuration file](/guide/media_server/config_file).

  - Start on Linux:

    ```sh
    cd ZLMediaKit/release/linux/Debug
    # Use -h to see the startup parameters
    ./MediaServer -h
    # Start in the background in daemon mode
    nohup ./MediaServer -d &
    ```

    The default ports 80, 443 and 554 are below 1024. A normal user needs `sudo` or has to change the ports in `config.ini`. On the first start, if `api.secret` still has the default value, it is replaced with a random string and written back to `config.ini`. For startup parameters, reloading the configuration and stopping the server, see [Starting and Stopping the Server](/guide/media_server/start_server).

  - Start on macOS:

    The files are in the `ZLMediaKit/release/darwin/Debug` directory. Everything else is the same.

  - Start on Windows:

    ```sh
    1 Go to the ZLMediaKit/release/windows/Debug directory
    2 Double-click MediaServer to start it
    3 You can also start it in cmd or PowerShell, and see the startup parameters with MediaServer -h (Windows does not support the -d parameter)
    ```

- C API SDK

  ZLMediaKit also provides a C API SDK library for your own development. The header files are in `ZLMediaKit/api/include`. The library files are:

  - On Linux:

    ```sh
    ZLMediaKit/release/linux/Debug/libmk_api.so
    ```

  - On macOS:

    ```sh
    ZLMediaKit/release/darwin/Debug/libmk_api.dylib
    ```

  - On Windows:

    ```sh
    ZLMediaKit/release/windows/Debug/mk_api.dll
    ZLMediaKit/release/windows/Debug/mk_api.lib
    ```

    The SDK header files have detailed comments, which are usually enough for your own development.

- Test programs starting with `test_`

  The related code is in the `ZLMediaKit/tests` directory. You can start the test processes by following the code.

## 8. Testing

See [this article](/guide/media_server/push_test) to test pushing and playing a stream.

## 9. Run with Docker

If you do not want to compile it yourself, you can use the image [zlmediakit/zlmediakit](https://hub.docker.com/r/zlmediakit/zlmediakit/tags) on Docker Hub. Continuous integration builds the image automatically from the master branch. It supports `linux/amd64` and `linux/arm64`:

- `master`: built from the `dockerfile` in the source root directory.
- `master_py`: built from `dockerfile_py`. It also has FFmpeg turned on, and the Python plugin and the management UI [pymkui](https://github.com/ZLMediaKit/pymkui) are configured by default.

```bash
docker run -id -p 1935:1935 -p 8080:80 -p 8443:443 -p 8554:554 -p 10000:10000 -p 10000:10000/udp -p 8000:8000 -p 8000:8000/udp -p 9000:9000/udp zlmediakit/zlmediakit:master
```

Port mapping (host → container):

|        Host         | Container | Purpose                  |
| :-----------------: | :-------: | :----------------------- |
|        1935         |   1935    | RTMP                     |
|        8080         |    80     | HTTP (includes HTTP API) |
|        8443         |    443    | HTTPS                    |
|        8554         |    554    | RTSP                     |
| 10000 (TCP and UDP) |   10000   | RTP push (GB28181)       |
| 8000 (TCP and UDP)  |   8000    | WebRTC                   |
|     9000 (UDP)      |   9000    | SRT                      |

- The configuration file in the container is `/opt/media/conf/config.ini`. On the first start, the default `api.secret` is replaced with a random string. You can read it with `docker exec <container ID> grep ^secret= /opt/media/conf/config.ini`. You can also set your own by adding `-e ZLM_API_SECRET=<your secret>` to `docker run`. The environment variable then takes priority. The configuration file still contains a random value, but it is not used.
- If you use WebRTC, you usually need to set `rtc.externIP` to a host IP that clients can reach.
- To build the image from source yourself, pull the submodules and then run `bash build_docker_images.sh -t build -m Release` in the source root directory.

## 10. Download Prebuilt Binaries

After each update of the master branch, continuous integration builds the programs for all platforms. The download addresses are in the latest comments of [issue #483](https://github.com/ZLMediaKit/ZLMediaKit/issues/483) (you must log in to GitHub to download):

| Name                                                   | Description                                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `Linux_master_date`                                    | x64, built on CentOS 7; your system must not be older                                               |
| `Linux_ARM64_master_date`                              | arm64, needs glibc 2.31 or later                                                                    |
| `macOS_master_date`                                    | arm64                                                                                               |
| `Windows_master_date`                                  | x64                                                                                                 |
| `Android_master_date`                                  | Without OpenSSL and WebRTC                                                                          |
| `Linux_Python_…`, `macOS_Python_…`, `Windows_Python_…` | With the [Python plugin](/guide/sdk/python_plugin); install the Python version named in the comment |

Other users also upload files to this issue. The project is not responsible for their safety, so download only the versions posted by the `github-actions` bot.
