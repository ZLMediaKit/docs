---
title: Contributing
sidebar:
  label: Your first contribution
  order: 1
---

You are welcome to submit code, improve the documentation and report problems. This page takes you from downloading the source code to your first PR.

## Where to start

- **Report a bug or suggest a feature**: first search for a similar [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues). Open a new one only if there is none.
- **Before you start writing code**: also search the open [PRs](https://github.com/ZLMediaKit/ZLMediaKit/pulls), so that you do not do the same work as someone else.
- **Bug fixes and small changes**: open a PR directly.
- **New features, or changes to many files**: first open an issue. Describe what you want to solve and how you plan to do it. Write the code after it is agreed, so that your work is not wasted.
- **Documentation changes**: every page has an edit link at the bottom. Change the Chinese and the English page together. If you do not know the other language well, you can use AI to translate.
- **Security vulnerabilities**: [report them privately](https://github.com/ZLMediaKit/ZLMediaKit/security/advisories/new). Do not open a public issue or PR.

If you want to understand the code structure first, read [Overall architecture](/reference/architecture/overview). To add a protocol, codec or API, read [Adding protocols and codecs](/reference/architecture/extend).

## Build and test

First fork [ZLMediaKit](https://github.com/ZLMediaKit/ZLMediaKit) on GitHub, then download your own fork:

```bash
git clone https://github.com/<your-username>/ZLMediaKit.git
cd ZLMediaKit
git submodule update --init
```

See the [Tutorial](/tutorial) for how to install the dependencies. Then build and run the automated tests:

```bash
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Debug
cmake --build . -- -j4
ctest --output-on-failure
```

On Windows, use `cmake --build . --config Debug` and `ctest -C Debug --output-on-failure` for the last two lines.

## Submit your first PR

1. Create a branch from the latest `master`, for example `git switch -c fix/rtmp-timeout`.
2. Change the code, and write a [test](/contributing/testing) that proves the change works.
3. Check your work against the list below.
4. Push to your fork and open a PR against `master`.

On your first submission, a bot asks you to sign the Contributor License Agreement (CLA). Open the link and agree with your GitHub account. The PR cannot be merged until you sign.

## Check before you submit

- You can state the root cause of the problem, and you changed the place that causes it, [not patched over the symptom](/contributing/pull_request).
- The PR solves only one root cause, the other places affected by that cause are changed too, and no other changes are mixed in.
- A bug fix comes with a regression test, and all of `ctest` passes.
- The existing behavior of APIs, config options and public C++ methods is unchanged. If you have to change it, say so in the PR.
- The `.c`, `.cc`, `.cpp` and `.h` files you changed are encoded as UTF-8 with BOM. Otherwise CI fails.
- You have looked at each file you are committing, and there are no build outputs, AI-generated plans or reports, or personal settings. Do not use `git add .`.
- Logs, code and tests contain no passwords, keys or customer addresses.

## Writing code with AI

You may use AI. Please follow these rules:

- Say in the PR which parts used AI.
- You must understand every line yourself and be able to answer questions during review. Do not submit code you do not understand.
- If AI finds a vulnerability, reproduce it yourself first, then report it privately.
- `AGENTS.md` in the repository root contains rules written for AI. Common AI coding tools read it automatically.
