---
title: Coding rules
sidebar:
  order: 2
---

## Which language features you can use

Use C++11 only. The code must compile with GCC 4.8, MSVC and Apple Clang, on x86 and ARM64. Do not use language features or standard library parts from C++14 or later, such as `std::make_unique` and generic lambdas. The code must also compile when feature switches such as `ENABLE_HLS`, `ENABLE_MP4` and `ENABLE_WEBRTC` are turned off.

## Formatting and naming

The `.clang-format` file in the repository defines the format. Format only the lines you change. Do not reformat whole files, or reviewers cannot see what you changed.

| Item                          | Style                        | Example                               |
| :---------------------------- | :--------------------------- | :------------------------------------ |
| Class                         | Starts with uppercase        | `RtmpSession`                         |
| Method                        | Starts with lowercase        | `getOwnerPoller()`                    |
| Member variable               | Starts with an underscore    | `_timer`                              |
| Local variable                | Lowercase with underscores   | `strong_self`                         |
| Config option, event constant | Starts with `k`              | `kPort`                               |
| Smart pointer                 | `Ptr` alias inside the class | `using Ptr = std::shared_ptr<Timer>;` |

Comments explain why. Do not repeat what the code says. Write the whole comment in Chinese first and the whole English translation below it, not line by line. If you are not used to writing one of the languages, an AI tool can translate for you by following `.agent/skills/translation` in the repository. If you do not know Chinese, English only is fine too.

## Look for existing tools first

Before writing new code, check whether ZLToolKit or the repository already has what you need:

| What you want to do                           | What to use                               |
| :-------------------------------------------- | :---------------------------------------- |
| Run something on a timer or after a delay     | `Timer`, `EventPoller::doDelayTask`       |
| Hand slow work to a background thread         | `WorkThreadPool`                          |
| Clean up when leaving a scope                 | `onceToken`                               |
| Broadcast and listen for events               | `NoticeCenter`                            |
| Send one piece of data to many viewers        | `RingBuffer`                              |
| Reuse objects to reduce memory allocation     | `ResourcePool`                            |
| Measure time                                  | `Ticker`                                  |
| Read the configuration and follow its updates | `GET_CONFIG`                              |
| Split and trim strings                        | `split`, `trim`, `start_with`, `end_with` |

## Threads

At any moment, a stream belongs to exactly one thread. Its data is read and written only on that thread, so most code needs no locks. The price is that other threads cannot touch it directly. The owning thread can change, so do not store it. Call `getOwnerPoller()` each time. It throws `std::runtime_error` while the stream is closing, so catch that.

For example, an HTTP request asks to close a stream. You are on the thread of the HTTP connection, and the stream may belong to another thread:

```cpp
// Wrong: operate on it directly from another thread
src->close(true);

// Right: hand it to the thread that owns the stream
try {
    src->getOwnerPoller()->async([src]() {
        src->close(true);
    });
} catch (std::exception &ex) {
    WarnL << ex.what(); // The stream is closing, nothing more to do
}
```

This task runs only once and is released when it is done, so it can capture `src` directly. Timers and event listeners are different: they keep the callback. If the callback also keeps the object itself, the object is never released. Use a `weak_ptr` in this case:

```cpp
std::weak_ptr<MySession> weak_self = std::static_pointer_cast<MySession>(shared_from_this());
_timer = std::make_shared<Timer>(1.0f, [weak_self]() {
    auto strong_self = weak_self.lock();
    if (!strong_self) {
        // The object is released, stop the timer
        return false;
    }
    strong_self->onTick();
    return true;
}, getPoller());
```

There are two more places where mistakes are easy to make:

- If you are already on the target thread, `async()` runs the task immediately and does not queue it. If the task must run after the current function returns, pass `false` as the second argument.
- `sync()` stops and waits until the other side finishes. If two threads wait for each other, both hang, and all streams on them stop.

For the full rules, see [Threads and asynchronous work](/reference/architecture/threads#checklist-for-developers).

## Do not trust external data

Network packets, files and API parameters can be broken, or even crafted on purpose.

- Check the remaining length before reading.
- Compare lengths before subtracting them. An unsigned number that goes below zero becomes a very large value.
- If parsing fails, return an error or disconnect. Do not let the program crash.

## Performance

One server may have tens of thousands of connections at the same time. Take special care with code that runs for every packet:

- Do not do blocking work on an event thread, such as reading large files, querying a database or `sleep`. It slows down all connections on that thread.
- Do not add memory allocations, copies, locks or logs for every packet or frame. If you really need to, include measurements from before and after the change in the PR. Measure the worst case too. Looking only at the average misses problems.

## Logs

Write new logs in English. Say clearly what happened, then add the key information as `key=value`. Do not print passwords, keys or full authentication parameters.

## Do not over-design

- If a few lines can solve it, do not add a class, a config option or an abstraction layer.
- For every new state, parameter and branch, you must be able to say what problem it solves.
- Do not write code yet that is only for possible future use.
