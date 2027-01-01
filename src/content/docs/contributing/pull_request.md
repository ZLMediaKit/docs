---
title: Opening a pull request
sidebar:
  order: 4
---

## Fix the root cause, not the symptom

This is the most important rule. Before you fix a bug, find out three things: how the problem is triggered, which component the root cause is in, and why it should be fixed there.

- Fix it in the component that causes the problem. Adding a null pointer check, a delay, a retry, ignoring an exception or adding a special case only keeps the error from showing up, and it comes back in another scenario. Checking external data where it enters is not patching over the symptom.
- If you have to keep adding states and special cases to make it pass, the cause or the approach is wrong. Stop and look again.
- If you really can only mitigate it for now, say in the PR that this is a mitigation, why, and how to fix it completely.
- It is fine if you have not found the cause yet. Opening an issue that clearly describes how to reproduce it also helps a lot.

## One pull request, one root cause

The boundary of a PR is set by the root cause, not by the number of lines or the number of files changed.

Fix these together in the same PR:

- Other errors with the same cause. For example, several protocols all miss the same check.
- Code that will break once the fix is in. For example, some callers rely on the old, wrong behavior.
- Problems introduced by this change, and old problems that this change makes more likely to occur.

Submit problems with different causes separately, even if they are in the same function.

When in doubt, ask yourself: if you do not change it, is this fix still complete and correct? If it is not, change it in the same PR. If it is, open another PR.

If the problem is in ZLToolKit or media-server, submit it to their own repositories. Do not change the submodules directly here, and do not update the submodule versions along the way. If several PRs have to go in a certain order, say so at the beginning of the description.

## Title

Write the title in English. It becomes the commit message after merging:

```text
fix(rtp): release the ports if RtpServer fails to start
```

- It starts with the type: `fix` for bug fixes, `feat` for new features, `perf` for performance, `refactor` for refactoring, `docs` for documentation, `test` for tests, `ci` for automation.
- The module is in the parentheses, such as `rtmp`, `webrtc`, `api`.
- Then say what was done, so that people who have not read the code can understand it.

## Description

You can write the description in Chinese or English. Keep it within one page. The template has five sections. The example below is rewritten from a [real PR](https://github.com/ZLMediaKit/ZLMediaKit/pull/4941):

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

For a bug fix, state the root cause, when the problem occurs, and whether it happens with the default configuration. Maintainers use these to decide which one to look at first. For platforms and scenarios that you have not tested, just write "not tested".

If you used AI, or referred to or copied code from other projects, write it under "Where the code comes from", with a link to the original project and its license. Code whose source cannot be traced, and code that cannot be used together with MIT, such as GPL code, cannot be merged, even if it has been rewritten.

When you fix a security vulnerability, first [report it privately](https://github.com/ZLMediaKit/ZLMediaKit/security/advisories/new). Do not describe how to attack it in the public title, description, commit messages or branch name.

## When you submit

- If it is not finished yet, open it as a draft pull request. Maintainers merge quickly, and a comment that only says "do not merge yet" is easy to miss.
- Keep "Allow edits by maintainers" checked, so that maintainers can help you resolve conflicts.

## What the review checks

| What is checked             | Why                                                                                                                                                                                  |
| :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fixed at the root cause     | Blocking only the symptom lets it appear again in another scenario, and the same problem may exist elsewhere                                                                         |
| Memory safety               | The server faces the public internet directly. One out-of-bounds access can interrupt all streams at once                                                                            |
| Threads                     | Operating on an object from the wrong thread causes problems that are hard to reproduce and often appear only in production                                                          |
| Performance                 | A little extra cost per packet adds up to a lot with tens of thousands of connections                                                                                                |
| Over-design                 | Someone has to maintain every extra piece of code later                                                                                                                              |
| Effect on existing features | Live sources vary widely. Consider timestamp jumps, packet loss, low frame rates, joining midway and frequent reconnection. What users did before must still work after they upgrade |
| Tests                       | Without tests, nobody knows whether it will break again                                                                                                                              |

Common reasons for requested changes:

- Only the symptom is blocked, and the root cause is not found.
- Only one place is fixed, and the same problem is still there in other places.
- There is no test, or the test also passes without the change.
- Changes for other causes are mixed in, or a whole file is reformatted.
- Language features from C++14 or later are used, and GCC 4.8 cannot compile them.

## After you submit

- CI builds and tests on Linux, macOS, Windows and other platforms. If it fails, open the log to see why. If the problem is in `master` itself, wait until it is fixed and then click "Update branch". Rerunning alone still uses the old code.
- A bot may leave AI review comments. Check them yourself first: if a comment is right, make the change; if it is wrong, reply with your reason.
- Maintainers look when they have time. There is no fixed schedule. If you hear nothing for a long time, you can leave a comment as a reminder.
- When you make changes based on feedback, try to make all of them in one go, then say what you changed. Add commits to the same branch. They are squashed into one when merged.
