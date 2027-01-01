---
title: 参与贡献
sidebar:
  label: 第一次贡献
  order: 1
---

欢迎提交代码、改文档、报告问题。这一页带你从下载源码走到第一个 PR。

## 从哪里开始

- **报告 bug、建议功能**：先搜一下有没有相同的 [issue](https://github.com/ZLMediaKit/ZLMediaKit/issues)，没有再新建。
- **动手写代码之前**：也搜一下开放中的 [PR](https://github.com/ZLMediaKit/ZLMediaKit/pulls)，免得和别人做同一件事。
- **修 bug、小修改**：直接提交 PR。
- **新功能，或者要改很多文件**：先开 issue 写明想解决什么、打算怎么做，得到同意再写代码，免得白做。
- **改文档**：每页底部都有编辑链接。中文和英文要一起改，不熟悉另一种语言时可以用 AI 翻译。
- **安全漏洞**：[私下提交](https://github.com/ZLMediaKit/ZLMediaKit/security/advisories/new)，不要开公开的 issue 或 PR。

想先了解代码结构，可以看[整体架构](/zh/reference/architecture/overview)。要新增协议、编码或接口，看[新增协议和编码](/zh/reference/architecture/extend)。

## 编译和测试

先在 GitHub 上 fork [ZLMediaKit](https://github.com/ZLMediaKit/ZLMediaKit)，再下载你自己的 fork：

```bash
git clone https://github.com/<你的用户名>/ZLMediaKit.git
cd ZLMediaKit
git submodule update --init
```

依赖的安装方法见[教程](/zh/tutorial)。然后编译，并运行自动测试：

```bash
mkdir build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Debug
cmake --build . -- -j4
ctest --output-on-failure
```

在 Windows 上，最后两行改成 `cmake --build . --config Debug` 和 `ctest -C Debug --output-on-failure`。

## 提交第一个 PR

1. 从最新的 `master` 建一个分支，例如 `git switch -c fix/rtmp-timeout`。
2. 修改代码，并写一个能证明它有效的[测试](/zh/contributing/testing)。
3. 对照下面的清单检查一遍。
4. 推送到你的 fork，向 `master` 提交 PR。

第一次提交时，机器人会请你签署贡献者协议（CLA），点开链接用 GitHub 账号同意就行，没签不能合并。

## 提交前检查

- 说得出问题的根本原因，改的是造成问题的地方，[不是打补丁](/zh/contributing/pull_request)。
- 只解决了一个根因，它影响的其他地方也一起改了，没有混进别的修改。
- 修 bug 附了回归测试，`ctest` 全部通过。
- 没有改动 API、配置和 C++ 公开方法的原有行为。必须改的话，在 PR 里写明。
- 改过的 `.c`、`.cc`、`.cpp`、`.h` 文件是带 BOM 的 UTF-8 编码，否则 CI 不通过。
- 逐个看过要提交的文件，没有编译产物、AI 生成的计划和报告、个人设置。不要用 `git add .`。
- 日志、代码和测试里没有密码、密钥和客户的地址。

## 用 AI 写代码

可以用，请遵守这几条：

- 在 PR 里说明哪些部分用了 AI。
- 你自己要看得懂每一行，并能回答审查时的问题。看不懂的代码请不要提交。
- AI 找到的漏洞，先自己重现，再私下报告。
- 仓库根目录的 `AGENTS.md` 是写给 AI 的规则，常用的 AI 编程工具会自动读取。
