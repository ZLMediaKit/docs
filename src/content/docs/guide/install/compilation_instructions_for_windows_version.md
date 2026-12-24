---
title: Building Instructions for Windows
---

# Building on Windows with scoop + vcpkg

This is one way to build `ZLMediaKit` on Windows with [scoop](https://github.com/lukesampson/scoop) + [vcpkg](https://github.com/microsoft/vcpkg).

- `scoop`: a package installation manager for the Windows command line.
- `vcpkg`: a C++ library manager started by Microsoft. It has many common open-source libraries.

Both work on the command line, so automation is very easy. We recommend that you try them.

**The following steps are tested only on Windows 10. No other Windows version is tested, and we do not guarantee that they work on other versions.**

**Unless stated otherwise, do all of the following in the PowerShell command line.**

## Installing Build Dependencies using scoop and vcpkg

### Download and Install scoop, and use scoop to install dependency tools

The following steps install the tools `cmake` and `ninja` (optional, but recommended). If you already have them, you can skip these steps.

For details, see the official website. Only the short steps are listed here.

1. Set the environment variable `SCOOP`. It sets the download and installation directory of `scoop` (including the packages that it manages):

   ```sh
   $env:SCOOP = 'C:\work\develop\scoop'
   ```

1. Allow the current user to run `powershell` scripts:

   ```sh
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
   ```

1. Install `scoop`:

   ```sh
   iwr -useb get.scoop.sh | iex
   ```

1. Add the `extras` software repository to `scoop`:

   ```sh
   scoop bucket add extras
   ```

1. Install `cmake` and `ninja`:

   ```sh
   scoop install cmake ninja
   ```

For later use, set the environment variable `SCOOP` to `C:\work\develop\scoop` and append `C:\work\develop\scoop\shims` to the environment variable `PATH`. Look up how to do this.

### Download and Configure vcpkg, and use vcpkg to install library dependencies

The following steps install the required libraries: `openssl`, `libsrtp` and `usrsctp` (optional, for WebRTC DataChannel). You should also be able to install other optional dependencies (such as `ffmpeg`), but this is not tested yet.

For how to use `vcpkg`, see the [official documentation](https://github.com/microsoft/vcpkg) and the [Chinese version of the official documentation](https://github.com/microsoft/vcpkg/blob/master/README_zh_CN.md).

1. Download `vcpkg`. It includes configuration scripts and build scripts for open-source libraries. Assume that the download path is `C:\work\develop`, and run:

   ```sh
   git clone https://github.com/microsoft/vcpkg
   ```

1. Download the precompiled `vcpkg` package manager:

   ```sh
   .\vcpkg\bootstrap-vcpkg.bat -disableMetrics
   ```

1. Build `openssl`:

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static openssl
   ```

1. Build `libsrtp`. You need to enable its `openssl` feature:

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static "libsrtp[openssl]"
   ```

1. Build `usrsctp` (optional):

   ```sh
   .\vcpkg\vcpkg.exe install --triplet=x64-windows-static usrsctp
   ```

## Building

First run `git submodule update --init` in the source directory to pull the submodules. Then open the developer command prompt of vs2019/2022 from the Start menu. The `powershell` version is not an x64 environment by default. Open the x64 `cmd` version first, and then run `powershell` in it to switch.

1. Build ZLMediaKit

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

The built programs are in the `release/windows/RelWithDebInfo` directory.

If you do not use Ninja, you can also build with the default Visual Studio generator (run in the source directory):

```powershell
cmake -B build -DCMAKE_TOOLCHAIN_FILE=C:\work\develop\vcpkg\scripts\buildsystems\vcpkg.cmake -DVCPKG_TARGET_TRIPLET=x64-windows-static -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
```

In this case the executables are in `release/windows/Release/Release`. `config.ini`, `default.pem` and `www` are one level up in `release/windows/Release`. Copy them next to the executables.

When you build a 64-bit program, linking `openssl` also requires `Crypt32.lib` and `ws2_32.lib`. Normally, `cmake .. @CMAKE_OPTIONS` prints output like this:

```
found library:C:/work/develop/vcpkg/installed/x64-windows-static/lib/libssl.lib;C:/work/develop/vcpkg/installed/x64-windows-static/lib/libcrypto.lib;Crypt32.lib;ws2_32.lib,ENABLE_OPENSSL defined
```

If `Crypt32` symbols are missing at link time, add `-DOPENSSL_USE_STATIC_LIBS=ON` when you run `cmake`. You do not need to change `CMakeLists.txt`.
