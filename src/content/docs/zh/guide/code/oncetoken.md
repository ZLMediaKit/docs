---
title: 代码篇之onceToken
---

ZLMediaKit 里面大量用到了一个名叫`onceToken`对象, 很多小伙伴对这个工具类不明就里，下面我在此解释下其作用：
onceToken 主要使用 C/C++的 RAII 思想，确保在变量构造和析构时执行自定义代码；主要应用场景有如下：

- 1、作为全局变量用，在程序加载时执行特定代码，例如生成默认配置文件：

```cpp
////////////HLS相关配置///////////
namespace Hls {
#define HLS_FIELD "hls."
//HLS切片时长,单位秒
const string kSegmentDuration = HLS_FIELD "segDur";
//HLS切片个数
const string kSegmentNum = HLS_FIELD "segNum";
//HLS切片从m3u8文件中移除后，继续保留在磁盘上的个数
const string kSegmentRetain = HLS_FIELD "segRetain";
//HLS文件写缓存大小
const string kFileBufSize = HLS_FIELD "fileBufSize";

static onceToken token([]() {
  mINI::Instance()[kSegmentDuration] = 2;
  mINI::Instance()[kSegmentNum] = 3;
  mINI::Instance()[kSegmentRetain] = 5;
  mINI::Instance()[kFileBufSize] = 64 * 1024;
});
} //namespace Hls
```

- 2、作为 static 变量，确保代码只执行一次：

```cpp
ssize_t HttpSession::onRecvHeader(const char *header, size_t len) {
  using func_type = void (HttpSession::*)();
  static unordered_map<string, func_type> s_func_map;
  static onceToken token([]() {
    s_func_map.emplace("GET", &HttpSession::onHttpRequest_GET);
    s_func_map.emplace("POST", &HttpSession::onHttpRequest_POST);
  });

  //后续代码省略
}
```

- 3、作为局部变量，确保函数退出前做一些清理或收尾工作，例如无论从哪个分支返回都触发事件：

```cpp
bool MultiMediaSourceMuxer::setupRecord(MediaSource &sender, Recorder::type type, bool start, const string &custom_path, size_t max_second) {
  //构造时无操作，函数返回时执行第二个回调
  onceToken token(nullptr, [&]() {
    if (_option.mp4_as_player && type == Recorder::type_mp4) {
      // 开启关闭mp4录制，触发观看人数变化相关事件
      onReaderChanged(sender, totalReaderCount());
    }
  });

  //后续代码省略
}
```

- 4、这个对象取名源自 pthread_once 以及 ios 下的 dispatch_once。
