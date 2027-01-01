---
title: Writing tests
sidebar:
  order: 3
---

A bug fix must come with a regression test, and please add tests for new features too where you can. Without a test, the same problem may come back the next time someone changes this code.

For the existing tests and manual tools, see [Testing your changes](/reference/architecture/extend#testing-your-changes).

## Start from a bug

Write the test first, then fix the code:

1. Write a test that reproduces the bug.
2. Run it on the code without the fix, and confirm that it **fails**. Do not skip this step, or you do not know whether the test really detects the problem.
3. Fix the code, and confirm that the test passes.
4. Run all tests, and confirm that nothing else is affected.

## Add a new test

Create `test_<name>.cpp` under `tests/`. Run `cmake ..` again and it is included in the build. The return value of `main` gives the result: 0 means passed, any other value means failed.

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

The first line of `main` sets the log writer, and every test needs it. Without it, several threads writing logs at the same time may crash the test, or be reported as a memory leak.

Then add the program name to `GATING_TESTS` in `tests/CMakeLists.txt`, so that CI runs it. A test that depends on WebRTC or SRT must also be added to the matching filter list in the same file, or the build fails when these features are turned off.

Tests in CI must meet these conditions:

- They need no internet access, command line arguments or external files.
- They finish by themselves, usually within a few seconds. More than 120 seconds counts as a failure.
- The system assigns the ports. Do not hard-code them, to avoid conflicts with other tests.
- They are stable on slow machines too. Do not wait for results by calling `sleep` for a fixed time. If a test passes sometimes and fails sometimes, find the reason. Do not get it to pass by waiting longer, rerunning it or skipping a platform.
- If only other threads use OpenSSL, call `SSL_Initor::Instance()` in `main` first, or a false memory leak is reported.

## Check for memory problems

If you changed parsing, callbacks or object lifetimes, run the tests again with AddressSanitizer. It finds out-of-bounds access, use after free and memory leaks. CI also runs all tests this way, so checking on your own machine first saves a round of waiting. Commit your changes first, go back to the source root, and then run:

```bash
git worktree add --detach ../ZLMediaKit-asan
cd ../ZLMediaKit-asan
git submodule update --init
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Debug -DENABLE_ASAN=ON
cmake --build . -- -j4
ctest --output-on-failure
```

This uses a second copy of the source, because all programs are written to `release/<system>/<build type>` in the source folder, and another Debug build in the same copy would overwrite the programs you usually build. The copy takes several GB of disk space. Afterwards, go back to the original source folder and delete it like this:

```bash
git worktree remove --force ../ZLMediaKit-asan
```

If libsrtp is not installed, the WebRTC tests are skipped without an error, so check the output of CMake.

## Try it with a real player

Unit tests cannot find every problem. If you changed publishing, playback or protocol conversion, start `MediaServer`, push a stream with FFmpeg, and play it with the related protocols. Also try abnormal cases: disconnect in the middle, publish again immediately, and close the stream during playback.

Say in the PR which cases you tried and which tools you used.

## Measure performance

If you changed code that runs for every packet, compare the results before and after the change. Build with `-DCMAKE_BUILD_TYPE=Release`, then use tools such as `test_bench_pull` and `test_bench_push`, on the same machine and with the same parameters, several times for each. You can refer to [Performance testing](/reference/test/performance_testing).

Include the machine configuration, the commands and both sets of results in the PR.
