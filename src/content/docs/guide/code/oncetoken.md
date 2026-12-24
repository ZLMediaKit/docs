---
title: onceToken
---

ZLMediaKit makes heavy use of an object named `onceToken`. Many users do not understand this utility class, so this page explains what it does.
onceToken mainly uses the RAII idea of C/C++ to run custom code when a variable is constructed and destructed. The main use cases are:

- 1. Used as a global variable, it runs specific code when the program is loaded, for example to generate the default configuration file:

```cpp
////////////HLS settings///////////
namespace Hls {
#define HLS_FIELD "hls."
//HLS segment duration, in seconds
const string kSegmentDuration = HLS_FIELD "segDur";
//Number of HLS segments
const string kSegmentNum = HLS_FIELD "segNum";
//Number of HLS segments that stay on disk after they are removed from the m3u8 file
const string kSegmentRetain = HLS_FIELD "segRetain";
//Write buffer size for HLS files
const string kFileBufSize = HLS_FIELD "fileBufSize";

static onceToken token([]() {
  mINI::Instance()[kSegmentDuration] = 2;
  mINI::Instance()[kSegmentNum] = 3;
  mINI::Instance()[kSegmentRetain] = 5;
  mINI::Instance()[kFileBufSize] = 64 * 1024;
});
} //namespace Hls
```

- 2. Used as a static variable, it makes sure that code runs only once:

```cpp
ssize_t HttpSession::onRecvHeader(const char *header, size_t len) {
  using func_type = void (HttpSession::*)();
  static unordered_map<string, func_type> s_func_map;
  static onceToken token([]() {
    s_func_map.emplace("GET", &HttpSession::onHttpRequest_GET);
    s_func_map.emplace("POST", &HttpSession::onHttpRequest_POST);
  });

  //The rest of the code is omitted
}
```

- 3. Used as a local variable, it makes sure that some cleanup or final work happens before a function exits, for example to trigger an event no matter which branch returns:

```cpp
bool MultiMediaSourceMuxer::setupRecord(MediaSource &sender, Recorder::type type, bool start, const string &custom_path, size_t max_second) {
  //Nothing happens at construction, the second callback runs when the function returns
  onceToken token(nullptr, [&]() {
    if (_option.mp4_as_player && type == Recorder::type_mp4) {
      // Turning mp4 recording on or off triggers the events related to viewer count changes
      onReaderChanged(sender, totalReaderCount());
    }
  });

  //The rest of the code is omitted
}
```

- 4. The name of this object comes from pthread_once and from dispatch_once on ios.
