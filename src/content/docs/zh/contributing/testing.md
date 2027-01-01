---
title: 怎么写测试
sidebar:
  order: 3
---

修 bug 要附回归测试，加功能也请尽量附上。没有测试，下次别人改到这里，同样的问题可能又回来。

有哪些现成的测试和手动工具，见[自测](/zh/reference/architecture/extend#自测)。

## 从一个 bug 开始

先写测试，再修代码：

1. 写一个测试，重现这个 bug。
2. 在没修之前的代码上运行，确认它**失败**。这一步不能省，否则你不知道测试有没有真的测到问题。
3. 修好代码，确认它通过。
4. 运行全部测试，确认没有影响别的地方。

## 新增一个测试

在 `tests/` 下新建 `test_<名字>.cpp`，重新运行 `cmake ..` 后就会编译它。用 `main` 的返回值表示结果，0 是通过，其他值是失败：

```cpp
#include <iostream>
#include <memory>
#include <stdexcept>
#include "Util/logger.h"
#include "Util/util.h"

using namespace std;
using namespace toolkit;

static void expect(bool cond, const string &message) {
    if (!cond) {
        throw runtime_error(message);
    }
}

int main() {
    Logger::Instance().setWriter(std::make_shared<AsyncLogWriter>());
    try {
        auto parts = split("live/test", "/");
        expect(parts.size() == 2, "should have two parts");
        expect(parts[1] == "test", "the second part should be test");
    } catch (exception &ex) {
        cerr << "failed: " << ex.what() << endl;
        return 1;
    }
    cout << "passed" << endl;
    return 0;
}
```

`main` 的第一行设置日志写入器，每个测试都要有。没有它，几个线程同时写日志可能会让测试崩溃，或者被报告成内存泄漏。

然后把程序名加进 `tests/CMakeLists.txt` 的 `GATING_TESTS`，CI 才会运行它。依赖 WebRTC 或 SRT 的测试，还要加进同一个文件里对应的过滤列表，否则关闭这些功能时会编译失败。

CI 里的测试要满足这些条件：

- 不需要外网、命令行参数和外部文件。
- 自己结束，通常几秒内跑完，超过 120 秒算失败。
- 端口由系统分配，不要写死，免得和其他测试冲突。
- 在慢的机器上也稳定，不要靠 `sleep` 固定的时间来等结果。测试时好时坏，要找出原因，不要靠加长等待、重跑或跳过某个平台来通过。
- 如果只有别的线程用到 OpenSSL，先在 `main` 里调用 `SSL_Initor::Instance()`，否则会误报内存泄漏。

## 检查内存问题

改了解析、回调或对象的生命周期，用 AddressSanitizer 再跑一遍，它能查出越界、释放后使用和内存泄漏。CI 也会这样运行一遍全部测试，先在本机查可以少等一轮。先提交你的修改，回到源码根目录，再执行：

```bash
git worktree add --detach ../ZLMediaKit-asan
cd ../ZLMediaKit-asan
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Debug -DENABLE_ASAN=ON
cmake --build . -- -j4
ctest --output-on-failure
```

这里另开一份源码，是因为编译出的程序都放在源码的 `release/<系统>/<编译类型>` 下面，在同一份源码里再编译一次 Debug，会覆盖平时编译的程序。副本要占几 GB 磁盘空间，跑完后回到原来的源码目录，这样删掉它：

```bash
git worktree remove --force ../ZLMediaKit-asan
```

没装 libsrtp 时，WebRTC 的测试会直接跳过，不会报错，请留意 CMake 的输出。

## 用真实的播放器试

单元测试查不出所有问题。改了推流、播放或协议转换，请启动 `MediaServer`，用 FFmpeg 推流，再用相关的协议播放一遍。也要试一试不正常的情况：中途断开、马上重新推流、播放时关闭流。

在 PR 里写明试了哪些情况、用什么工具。

## 测性能

改了每个包都会执行的代码，要比较修改前后的结果。用 `-DCMAKE_BUILD_TYPE=Release` 编译，再用 `test_bench_pull`、`test_bench_push` 等工具，在同一台机器上，用相同的参数各测几次。可以参考[性能测试](/zh/reference/test/performance_testing)。

在 PR 里附上机器配置、命令和两组结果。
