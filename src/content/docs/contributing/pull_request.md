---
title: Opening a pull request
sidebar:
  order: 4
---

## One PR does only one thing

A PR that solves only one problem is quick to review, and easy to revert if something goes wrong.

- Fix several errors with the same cause together. For example, several protocols all miss the same check.
- Submit problems with different causes separately, even if they are in the same function.
- Fix the place that causes the problem. Do not only add a check where the error shows up. If you only block the symptom, it appears again in another scenario.

## Title

Write the title in English. It becomes the commit message after merging:

```text
fix(rtp): release the ports if RtpServer fails to start
```

- It starts with the type: `fix` for bug fixes, `feat` for new features, `perf` for performance, `refactor` for refactoring, `docs` for documentation, `test` for tests, `ci` for automation.
- The module is in the parentheses, such as `rtmp`, `webrtc`, `api`.
- Then say what was done, so that people who have not read the code can understand it.

## Description

You can write the description in Chinese or English. The template has five sections. The example below is rewritten from a [real PR](https://github.com/ZLMediaKit/ZLMediaKit/pull/4941):

```text
## What changed and why

When openRtpServer enables TCP mode and the TCP port is already in use, the API fails, but the UDP port is never released until the server is restarted.

Cause: the callback of the UDP socket references the socket itself. This reference is removed by a cleanup function that start() sets last. If the TCP listener fails first, nothing can release it.

Change: set the UDP callback after the TCP listener starts successfully.

## How it was tested

Added test_rtp_server_start_failure. It failed before the change and passes after it. All of ctest passes.

## Does it change the API, settings or C++ methods

No.

## Does it affect performance

No. It only changes the order of steps at startup.

## Where the code comes from

I wrote it myself. No third-party code is used.
```

If you used AI, or referred to or copied code from other projects, write it under "Where the code comes from", with a link to the original project and its license. Code that cannot be used together with MIT, such as GPL code, cannot be merged.

## What the review checks

| What is checked             | Why                                                                                                                                                 |
| :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| Memory safety               | The server faces the public internet directly. One out-of-bounds access can interrupt all streams at once                                           |
| Threads                     | Operating on an object from the wrong thread causes problems that are hard to reproduce and often appear only in production                         |
| Performance                 | A little extra cost per packet adds up to a lot with tens of thousands of connections                                                               |
| Over-design                 | Someone has to maintain every extra piece of code later                                                                                             |
| Effect on existing features | Live sources vary widely. Consider timestamp jumps, packet loss and frequent reconnection. What users did before must still work after they upgrade |
| Tests                       | Without tests, nobody knows whether it will break again                                                                                             |

Common reasons for requested changes:

- Only the symptom is blocked, and the cause is not found.
- There is no test, or the test also passes without the change.
- Unrelated changes are mixed in, or a whole file is reformatted.
- Language features from C++14 or later are used, and GCC 4.8 cannot compile them.

## After you submit

- CI builds and tests on Linux, macOS, Windows and other platforms. If it fails, open the log to see why.
- A bot may leave AI review comments. They are not always right. If you think one is wrong, reply with your reason.
- Maintainers look when they have time. There is no fixed schedule. If you hear nothing for a long time, you can leave a comment as a reminder.
- When you make changes based on feedback, add commits to the same branch. They are squashed into one when merged.
