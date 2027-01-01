---
title: 代码规范
sidebar:
  order: 2
---

## 能用哪些语法

代码只能用 C++11，并且要能用 GCC 4.8、MSVC 和 Apple Clang 在 x86 和 ARM64 上编译。C++14 以后的语法和标准库不能用，例如 `std::make_unique` 和泛型 lambda。关掉 `ENABLE_HLS`、`ENABLE_MP4`、`ENABLE_WEBRTC` 等功能开关时，也要能编译。

## 格式和命名

格式以仓库里的 `.clang-format` 为准。只格式化你改的那几行，不要整个文件重排，否则审查的人看不出改了什么。

| 对象             | 写法              | 例子                                  |
| :--------------- | :---------------- | :------------------------------------ |
| 类               | 大写开头          | `RtmpSession`                         |
| 方法             | 小写开头          | `getOwnerPoller()`                    |
| 成员变量         | 下划线开头        | `_timer`                              |
| 局部变量         | 小写加下划线      | `strong_self`                         |
| 配置项、事件常量 | `k` 开头          | `kPort`                               |
| 智能指针         | 类里的 `Ptr` 别名 | `using Ptr = std::shared_ptr<Timer>;` |

注释写原因，不要复述代码。先写整段中文，再在下面写整段英文，不要逐行交错。不熟悉其中一种语言时，可以让 AI 按仓库里的 `.agent/skills/translation` 翻译。不会中文的话，只写英文也可以。

## 先找现成的工具

写新代码之前，先看 ZLToolKit 和仓库里有没有现成的：

| 要做什么                   | 用什么                                    |
| :------------------------- | :---------------------------------------- |
| 定时执行                   | `Timer`、`EventPoller::doDelayTask`       |
| 把耗时的工作交给后台线程   | `WorkThreadPool`                          |
| 离开作用域时清理           | `onceToken`                               |
| 广播和监听事件             | `NoticeCenter`                            |
| 一份数据发给很多观众       | `RingBuffer`                              |
| 重复使用对象，减少内存分配 | `ResourcePool`                            |
| 计时                       | `Ticker`                                  |
| 读取配置，并跟随配置更新   | `GET_CONFIG`                              |
| 拆分和修整字符串           | `split`、`trim`、`start_with`、`end_with` |

## 线程

每一路流同一时间只属于一个线程，它的数据只在这个线程里读写，所以大部分代码不用加锁。代价是别的线程不能直接动它。所属的线程可能会变，所以不要保存下来，每次都用 `getOwnerPoller()` 取。流正在关闭时，它会抛出 `std::runtime_error`，要接住。

例如收到 HTTP 请求要关闭一路流，这时你在 HTTP 连接的线程，流可能属于另一个线程：

```cpp
// 错误：在别的线程里直接操作
src->close(true);

// 正确：交给流所属的线程去做
try {
    src->getOwnerPoller()->async([src]() {
        src->close(true);
    });
} catch (std::exception &ex) {
    WarnL << ex.what(); // 流正在关闭，不用再处理
}
```

这个任务只执行一次，做完就释放，所以可以直接捕获 `src`。定时器和事件监听不一样，它们会一直保存着回调。回调里又保存着对象自己的话，对象就永远释放不了，这时要用 `weak_ptr`：

```cpp
std::weak_ptr<MySession> weak_self = std::static_pointer_cast<MySession>(shared_from_this());
_timer = std::make_shared<Timer>(1.0f, [weak_self]() {
    auto strong_self = weak_self.lock();
    if (!strong_self) {
        // 对象已经释放，停止定时器
        return false;
    }
    strong_self->onTick();
    return true;
}, getPoller());
```

还有两个容易出错的地方：

- 已经在目标线程时，`async()` 会立即执行，不会排队。一定要等当前函数结束再执行，第二个参数就传 `false`。
- `sync()` 会停下来等对方做完。两个线程互相等，就会一起卡死，上面的流也全部停住。

完整的规则见[线程和异步](/zh/reference/architecture/threads#二次开发清单)。

## 不要相信外来的数据

网络包、文件和 API 参数都可能是坏的，甚至是故意构造的。

- 读取之前先检查剩余长度。
- 长度相减之前先比较大小。无符号数减成负数，会变成一个很大的值。
- 解析失败就返回错误或断开连接，不要让程序崩溃。

## 性能

一台服务器可能同时有上万个连接，每个包都会执行的代码要特别小心：

- 不要在事件线程里做会卡住的事，例如读大文件、查数据库、`sleep`。它会拖慢这个线程上的所有连接。
- 不要给每个包、每一帧增加内存分配、拷贝、加锁或日志。确实需要的，在 PR 里附上修改前后的测量结果，也要测最坏的情况，只看平均值会漏掉问题。

## 日志

新的日志用英文，写清楚发生了什么，再用 `key=value` 附上关键信息。不要打印密码、密钥和完整的鉴权参数。

## 不要过度设计

- 用几行能解决的，就不要新增类、配置项或抽象层。
- 每个新增的状态、参数和分支，都要说得出它解决什么问题。
- 只为将来可能用到而写的代码，先不要写。
