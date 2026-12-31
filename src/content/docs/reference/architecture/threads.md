---
title: Threads and asynchronous work
sidebar:
  order: 10
---

ZLMediaKit handles all connections with a small number of threads. This page explains which threads exist, which thread a connection and a stream belong to, and how data moves between threads. It ends with a checklist for developers who build on ZLMediaKit: what you can and cannot do on which thread.

This page matches the master branch as of 2026-12-29 (commit `8f3293b`). All config items are described with their default values. The base code for threads and networking is in `3rdpart/ZLToolKit`, which is a separate repository.

For why a single process with multiple threads was chosen, see [Overall architecture](/reference/architecture/overview#why-it-is-designed-this-way) and the [notes on the high-concurrency implementation](/reference/documents/high_concurrency_implementation_principle) that the author wrote in the early days. Some details in the latter differ from the current code. Where they differ, this page is correct.

## Two groups of threads

The program starts two groups of threads. By default, the number of threads in each group equals the number of CPU cores:

|                 |                          Event threads                          |                                    Background threads                                    |
| :-------------- | :-------------------------------------------------------------: | :--------------------------------------------------------------------------------------: |
| Thread pool     |                        `EventPollerPool`                        |                                     `WorkThreadPool`                                     |
| Thread names    |              `event poller 0`, `1`, `2` and so on               |                           `work poller 0`, `1`, `2` and so on                            |
| Priority        |                             Highest                             |                                          Lowest                                          |
| What they do    | Network send and receive, protocol conversion, timers, HTTP API | Slow work: reading VOD files, closing recording files, resolving domain names, snapshots |
| Can they block? |                               No                                |                                     For a short time                                     |

Both groups run `EventPoller`. The code is exactly the same. They differ only in priority and purpose. On Linux, setting the priority needs the matching permission. Without it, the setting has no effect and no error is reported.

The work currently given to background threads is mainly:

- **Resolving domain names**: when the server connects out to another server and the address is a domain name, it resolves the name on a background thread and then returns to the original thread to continue connecting. SRT pull and push out are currently the exception: they resolve directly on the event thread.
- **MP4 VOD**: after playback starts, a background thread reads the file on a timer.
- **Finishing an MP4 recording**: close the file, rename it to its final name, send `on_record_mp4`. When an event recording finishes recording forward, the file is also closed on a background thread.
- **Snapshots**: by default, the `getSnap` API starts an FFmpeg process and waits for it to end. If FFmpeg was enabled at build time and you use `async=1` to snapshot a local stream, decoding happens directly on a background thread.

The startup options of `MediaServer` adjust these two groups of threads. They apply to both groups:

- `-t` or `--threads`: the number of threads. The default is the number of CPU cores.
- `--affinity`: whether to bind threads to CPU cores. The default is 1. The Nth thread is bound to the Nth core. It works only on Linux. A code comment suggests that you can turn it off when you need the `getSnap` and `addFFmpegSource` APIs.

When you embed ZLMediaKit in your own program, the functions for event threads are `EventPollerPool::setPoolSize` and `enableCpuAffinity`. For background threads, use the functions of the same names in `WorkThreadPool`. You must call them all before the thread pool is used for the first time. Calls made after that have no effect.

## What a thread does in its loop

```mermaid
flowchart TB
    A["Run timer tasks<br/>that are due"] --> B["Wait for events<br/>until there is data, a task,<br/>or the next timer is due"]
    B --> C["One by one:<br/>call the callback of each<br/>connection that has data"]
    B --> D["One by one:<br/>tasks handed over<br/>by other threads"]
    C --> A
    D --> A
```

All callbacks and tasks on one thread run one after another in a queue. If any callback runs for 1 second, every other connection and timer task on that thread has to wait for 1 second.

The system API used to "wait for events" depends on the platform: epoll on Linux, kqueue on macOS and BSD, wepoll by default on Windows, and select on other platforms. io_uring is currently not used.

When a callback or task throws an exception, the thread writes an error log and then goes on to the next one.

## Handing work to another thread

`EventPoller` provides these methods:

|         Method          | Behavior                                                                                                                                                                 |
| :---------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|      `async(task)`      | Puts the task in that thread's queue and returns immediately. **If you are already on that thread, it runs at once**, without queuing                                    |
|  `async(task, false)`   | Queues the task even if you are already on that thread. It runs after the current callback ends                                                                          |
|   `async_first(task)`   | Same as `async`, but puts the task at the front of the queue                                                                                                             |
|      `sync(task)`       | Returns only after the task has run. The current thread can do nothing while it waits                                                                                    |
| `doDelayTask(ms, task)` | Runs the task after a delay. A task that returns 0 is finished. Any other return value means run it again after that many ms. You can cancel it with the returned object |

`Timer` wraps `doDelayTask`: it repeats while the callback returns `true`, stops when it returns `false`, and is canceled automatically when the `Timer` object is destroyed. If you do not specify a thread when you create it, `EventPollerPool::getPoller()` picks one.

The rule of `EventPollerPool::getPoller()` is: called on an event thread, it returns the current thread. Called on any other thread, it returns the event thread with the lowest load. To choose by load even when you are on an event thread, use `getPoller(false)`.

## How connections are assigned to threads

A connection is represented by a `Session` object, for example `RtmpSession`. It stays on the same thread from creation to disconnect: receiving data (`onRecv`), disconnect (`onError`), and the check every 2 seconds (`onManager`) are all called on this thread. So data inside a `Session` needs no lock.

### TCP

Ports such as RTMP, RTSP and HTTP are listened on by `TcpServer`:

1. All event threads listen on the same port together. When a new connection arrives, one of them accepts it.
2. The accepting thread picks the event thread **with the lowest current load** and hands the connection to it.
3. That thread creates the `Session` and handles it from then on.

Load is the share of time the thread was busy over a recent short period (at most 2 seconds). After a connection is assigned, it usually does not move again, even if that thread becomes very busy later. WebRTC over TCP is the exception: it moves once when it finds that it is on the wrong thread.

### UDP

`UdpServer` opens one socket on each event thread, all bound to the same port. When a packet arrives from a new address, a thread is picked by the same rule, and a separate socket and `Session` are created for that address. If packets from the same address are received by another thread, that thread passes the buffer to the owning thread without copying the content.

WebRTC is the exception: the thread is already decided when the SDP is processed. For the first packet from each new address, the server uses the identifier in the packet to find this thread and creates the socket there. If it cannot find it, it drops the packet. So after the client switches networks, it is still on the original thread. See [WebRTC input](/reference/architecture/webrtc#ports-and-threads). SRT currently does not support continuing after an address change.

### Outgoing connections

- Pull proxies and pusher proxies added through the API are started on the event thread with the lowest load and stay on that thread.
- Clients created directly in code use the current event thread by default.

## Which thread a stream belongs to

Each stream has an **owner thread**, which you get with `MediaSource::getOwnerPoller()`. Demuxing, protocol conversion, writing HLS segments and writing MP4 recordings for this stream all run on the owner thread.

|  Source of the stream   | Owner thread                                              |
| :---------------------: | :-------------------------------------------------------- |
| RTMP, RTSP, WebRTC push | The thread of the publisher connection                    |
|       Pull proxy        | The thread of the `PlayerProxy`                           |
|      RTP, GB28181       | The thread of the socket that currently receives the data |
|        SRT push         | The thread of the publisher connection                    |
|         MP4 VOD         | A background thread                                       |
|   C API, `DevChannel`   | The event thread chosen at creation                       |

The owner thread **can change along the way**. These are the current cases:

- After RTMP or RTSP disconnects, the stream is pushed again within `protocol.continue_push_ms` (15 seconds). The new connection may be assigned to another thread, and the stream moves there with it.
- When MP4 VOD is first created, it opens the file on the player's thread. After audio and video are ready, it switches to a background thread.
- An RTP stream starts to receive data on another socket.

When a change happens, `OwnerPoller changed` appears in the log. So do not save the result of `getOwnerPoller()` to use later. Get it again before each use. If the source of the stream has already been destroyed, this function throws an exception that you need to catch.

## How data reaches players on other threads

A player and the stream it watches are usually not on the same thread. Data is passed through a `RingBuffer`.

1. The owner thread calls `write()`, which posts a task to each **thread that has players**.
2. That thread hands the data to its own players one by one and keeps a GOP cache. The caches of all threads reference the same data without copying the content.
3. Each player sends on its own thread.

A player starts reading with `attach(poller)` and gets a `RingReader`. `attach` must be called on the thread of `poller` itself, otherwise it throws an exception. All later operations on the `RingReader` must also be done on this thread.

When the number of viewers changes, the `RingBuffer` notifies the media source. The media source then switches to the owner thread to handle it, for example to start counting the time with no viewers.

## Which thread broadcasts events

Broadcasts from `NoticeCenter` are **synchronous**: all listeners run one after another on the thread of whoever sends the event, and the sender continues only after all of them finish.

|                       Event                        | Thread                                                                              |
| :------------------------------------------------: | :---------------------------------------------------------------------------------- |
| `kBroadcastMediaPublish`, `kBroadcastMediaPlayed`  | The thread of the push or playback connection                                       |
|              `kBroadcastHttpRequest`               | The thread of the HTTP connection                                                   |
| `kBroadcastRecordTs`, `kBroadcastStreamNoneReader` | The owner thread of the stream                                                      |
|               `kBroadcastRecordMP4`                | A background thread                                                                 |
|              `kBroadcastMediaChanged`              | The thread that registers or unregisters the media source, usually the owner thread |

This leads to a few conclusions:

- **Listener functions must return quickly.** When you need to query a database or wait for another service, hand the work to another thread first.
- **Authentication can be answered asynchronously.** Push and playback events carry an `invoker`. You can save it and call it later on any thread. The `Session` switches back to its own thread by itself. Web Hook works this way: it sends the HTTP request asynchronously and calls the `invoker` after it gets the reply. No thread is occupied while it waits.
- **Python plugins also run on these threads.** Each call must first acquire Python's global lock (GIL). So a very slow function holds up the current thread, and also holds up other threads that are waiting for this lock.

HTTP API handlers run on the thread of the HTTP connection. APIs that operate on a stream, such as starting a recording or closing a stream (`close_stream`), first switch to the owner thread with `getOwnerPoller()->async` and reply after the work is done.

## How to check whether threads are busy

The `getThreadsLoad` API returns the state of all event threads, and `getWorkThreadsLoad` returns the state of all background threads. For usage, see [HTTP API](/guide/media_server/restful_api).

|   Field    | Meaning                                                                                                         |
| :--------: | :-------------------------------------------------------------------------------------------------------------- |
|   `name`   | Thread name. On Linux, you can find the thread with the same name in `top -H`                                   |
|   `load`   | Over a recent short period (at most 2 seconds), the share of time not spent "waiting for events", from 0 to 100 |
|  `delay`   | How many ms passed before a task handed to this thread was run                                                  |
| `fd_count` | How many sockets and other descriptors are on this thread                                                       |

`load` is calculated by time and is not the same as CPU usage: time spent waiting for disk or network inside a callback also counts as busy. So you can compare it with the CPU usage of the thread with the same name in `top -H`:

- Both are high: the thread has too much computation.
- `load` is high and CPU usage is low: a callback may be doing a blocking operation on this thread.
- Only one thread is very busy: it may have a stream with a very high bitrate and many protocol conversions. The protocol conversion of one stream runs on only one thread, so adding threads does not help.

## Checklist for developers

### What you can do

| Practice                                                             | Basis                                                                                                                              |
| :------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| Call `MediaSource::find` and `for_each_media` on any thread          | They are locked internally, and callbacks run outside the lock                                                                     |
| Call `EventPoller::async` and `doDelayTask` on any thread            | The task queue is locked, and the target thread is woken after the write                                                           |
| Call the `invoker` of an authentication event on any thread          | `RtmpSession`, `RtspSession`, `HttpSession` and others switch back to their own thread with `async` inside the `invoker`           |
| Disconnect a connection on any thread with `safeShutdown`            | `SocketHelper::safeShutdown` switches threads first and then disconnects. The `kick_session` API uses it                           |
| Input frames to a `DevChannel` or a C API media object on any thread | `DevChannel::inputFrame` switches to the owner thread by itself. See [Create a live stream](/guide/sdk/how_to_create_a_live_steam) |
| Do short blocking operations on a background thread                  | Comment in `api/include/mk_thread.h`: "short blocking tasks can be run"                                                            |

### What you must not do

| Practice                                                                                                 | Consequence and basis                                                                                                                                                                                    |
| :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wait or compute for a long time on an event thread: `sleep`, synchronous HTTP requests, database queries | All connections of a thread run in a queue and stall together. The `getSnap` code also puts decoding on a background thread, with a comment that says it is to avoid blocking the network thread         |
| Use `sync` from one event thread to another event thread                                                 | `TaskExecutorInterface::sync` waits on a semaphore until the other side has finished, and the connections of this thread stall meanwhile. If two threads wait for each other this way, they hang forever |
| Operate on a stream directly from another thread, for example start recording or read frames             | Switch first with `getOwnerPoller()->async`. `setupRecord`, `getFrameReader` and `addProbe` of `MultiMediaSourceMuxer` check the thread and throw an exception if it is wrong                            |
| Save the result of `getOwnerPoller()` and use it for a long time                                         | The owner thread may change. A comment in `MultiMediaSourceMuxer::startSendRtp` also says that the owner thread may have changed, and it gets it again every time                                        |
| Call `send` or `shutdown` of a `Session` from another thread                                             | Server-side sockets are created with the mutex turned off. See the `enable_mutex` parameter of `Socket::createSocket`. Switch over with `session->async`                                                 |
| Call `attach` or operate on a `RingReader` from another thread                                           | `attach` throws an exception. Comment in `RingBuffer.h`: "all operations on this object should run on the poller thread"                                                                                 |
| Hand the `Buffer` received in `onRecv` directly to another thread                                        | The receive buffer is shared by all sockets on the same thread and is overwritten on the next receive. Copy it first. The basis is the comment on `onRecv` in `Socket.h`: "must not be cached"           |

## Related classes

|              Class               | Location                        | Role                                                                        |
| :------------------------------: | :------------------------------ | :-------------------------------------------------------------------------- |
| `EventPoller`, `EventPollerPool` | `3rdpart/ZLToolKit/src/Poller`  | Event loop, event thread pool                                               |
|             `Timer`              | `3rdpart/ZLToolKit/src/Poller`  | Timer                                                                       |
|         `WorkThreadPool`         | `3rdpart/ZLToolKit/src/Thread`  | Background thread pool                                                      |
|     `TcpServer`, `UdpServer`     | `3rdpart/ZLToolKit/src/Network` | Listen on ports and assign connections to threads                           |
|       `Socket`, `Session`        | `3rdpart/ZLToolKit/src/Network` | Base classes for sockets and server-side connections                        |
|           `RingBuffer`           | `3rdpart/ZLToolKit/src/Util`    | Ring buffer, distribution across threads                                    |
|          `NoticeCenter`          | `3rdpart/ZLToolKit/src/Util`    | Event broadcast                                                             |
|     `MultiMediaSourceMuxer`      | `src/Common`                    | Stores the owner thread and checks that the caller is on the correct thread |
