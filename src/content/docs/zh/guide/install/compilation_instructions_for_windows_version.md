---
title: Windows 版编译说明
---

# 基于 scoop + vcpkg 的 Windows 版编译说明

以下为基于 [scoop](https://github.com/lukesampson/scoop) + [vcpkg](https://github.com/microsoft/vcpkg) 编译 `ZLMediaKit` 的一种方式.

- `scoop`: Windows 命令行下使用的软件包安装管理工具;
- `vcpkg`: 微软发起的 C++ 库管理器, 其中有大量常用开源库;

由于可以在命令行下使用, 可以非常方便的进行自动化集成. 推荐大家试用.

**以下步骤仅在 Windows 10 下测试, 未使用其他 Windows 版本进行测试, 不保证其他 Windows 版本的可用性.**

**以下所有操作如无特殊说明均需在 PowerShell 命令行下进行.**

## 基于 scoop 及 vcpkg 安装编译依赖

### 下载安装 scoop 并使用 scoop 安装依赖工具

以下是为了安装依赖工具 `cmake` 和 `ninja`(可选, 但建议安装), 如已安装, 可跳过.

具体可参考其官网说明, 以下仅列出相关简要步骤.

1. 设置环境变量 `SCOOP`, 用于配置 `scoop` 的下载安装目录(包括其管理的软件包):

   ```sh
   $env:SCOOP = 'C:\work\develop\scoop'
   ```

1. 为当前用户设置允许执行 `powershell` 脚本:

   ```sh
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```

1. 安装 `scoop`:

   ```sh
   iwr -useb get.scoop.sh | iex
   ```

1. 为 `scoop` 添加 `extras` 软件仓库:

   ```sh
   scoop bucket add extras
   ```

1. 安装 `cmake` 及 `ninja`:

   ```sh
   scoop install cmake ninja
   ```

为方便后续使用, 需将 `C:\work\develop\scoop` 设置到环境变量 `SCOOP` 中, 将 `C:\work\develop\scoop\shims` 追加到环境变量 `PATH` 中, 方法可自行查询.

### 下载配置 vcpkg 并使用 vcpkg 安装依赖库

以下是为了安装相关依赖库, 具体包括: `openssl`、`libsrtp` 以及 `usrsctp`(可选, 用于 WebRTC DataChannel), 其他可选依赖(如: `ffmpeg`)也应可安装, 暂未测试.

`vcpkg` 具体使用可参考[官方说明](https://github.com/microsoft/vcpkg), [官方说明中文版](https://github.com/microsoft/vcpkg/blob/master/README_zh_CN.md).

1. 下载 `vcpkg`, 其中包括各种配置脚本以及开源库的编译脚本, 下载路径假设为: `C:\work\develop`, 执行:

   ```sh
   git clone https://github.com/microsoft/vcpkg
   ```

1. 下载预编译的 `vcpkg` 包管理工具:

   ```sh
   .\vcpkg\bootstrap-vcpkg.bat -disableMetrics
   ```

1. 编译 `openssl`:

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static openssl
   ```

1. 编译 `libsrtp`, 需要启用它的 `openssl` 特性:

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static "libsrtp[openssl]"
   ```

1. 编译 `usrsctp`(可选):

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static usrsctp
   ```

## 编译

请先在源码目录执行 `git submodule update --init` 拉取子模块. 然后从开始菜单中打开 vs2019/2022 的开发者命令行模式, 默认未找到基于 `powershell` 的 x64 位版本, 可先使用 `cmd` 版本, 然后执行 `powershell` 切换到 `powershell`.

1. 编译 ZLMediaKit

   ```powershell
   mkdir build
   cd build
   $VCPKG_CMAKE = 'C:\work\develop\vcpkg\scripts\buildsystems\vcpkg.cmake'
   $VCPKG_INSTALL_PATH = 'C:\work\develop\vcpkg\installed\x64-windows-static'

   $CMAKE_OPTIONS = @(
       "-GNinja"
       "-DCMAKE_BUILD_TYPE:STRING=RelWithDebInfo"
       "-DCMAKE_C_COMPILER:STRING=cl.exe"
       "-DCMAKE_CXX_COMPILER:STRING=cl.exe"
       "-DCMAKE_TOOLCHAIN_FILE:FILEPATH=$VCPKG_CMAKE"
       "-DCMAKE_PREFIX_PATH:FILEPATH=$VCPKG_INSTALL_PATH"
       "-DVCPKG_TARGET_TRIPLET:STRING=x64-windows-static"
   )
   cmake .. @CMAKE_OPTIONS
   cmake --build . --target all
   ```

生成的程序位于 `release/windows/RelWithDebInfo` 目录.

不使用 Ninja 时, 也可以用默认的 Visual Studio 生成器编译 (在源码目录执行):

```powershell
cmake -B build -DCMAKE_TOOLCHAIN_FILE=C:\work\develop\vcpkg\scripts\buildsystems\vcpkg.cmake -DVCPKG_TARGET_TRIPLET=x64-windows-static -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
```

此时可执行文件位于 `release/windows/Release/Release`, `config.ini`、`default.pem`、`www` 位于上一层 `release/windows/Release`, 需要复制到可执行文件旁.

编译 64 位程序在链接 `openssl` 时还需要链接 `Crypt32.lib` 和 `ws2_32.lib`, 正常在执行 `cmake .. @CMAKE_OPTIONS` 时有类似输出:

```
found library:C:/work/develop/vcpkg/installed/x64-windows-static/lib/libssl.lib;C:/work/develop/vcpkg/installed/x64-windows-static/lib/libcrypto.lib;Crypt32.lib;ws2_32.lib,ENABLE_OPENSSL defined
```

如果链接时缺少 `Crypt32` 相关符号, 可在执行 `cmake` 时增加 `-DOPENSSL_USE_STATIC_LIBS=ON`, 无需修改 `CMakeLists.txt`.
