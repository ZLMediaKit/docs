---
title: The zlmediakit HLS high-performance journey
---

## How it started

On the eve of the Beijing Winter Olympics, a zlmediakit user finished migrating an iptv system. zlmediakit has fairly complete hls support, including exclusive features such as authentication, statistics and origin pull, so he moved all of his old systems to zlmediakit.

Unfortunately, on the day of the Winter Olympics opening ceremony, zlmediakit did not pass the test. When the number of concurrent hls clients reached about 3000, the zlmediakit thread load was close to 100%, the latency was very high, and the whole server was basically unusable:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-8d6b45ad1518b2b2.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/320)

## Thinking it over

zlmediakit is positioned as a general-purpose streaming media server. Its main effort goes into protocols such as rtsp/rtmp, and hls optimization did not get enough attention. The way hls used to be implemented in zlmediakit was basically the same as an http file server: it served downloads by reading files directly. So when there were many hls players, the file had to be read from disk again for every user. This put pressure on file IO, and because disks are slow, it could not carry a very high concurrency.

Some of you may ask whether a RAM disk would improve performance. The answer is yes, but memory copy bandwidth also has a limit. Even if all the hls files are in a memory directory, every file read still involves several memcopy calls, so performance cannot improve dramatically. In the Winter Olympics live streaming incident above, the hls files were in a memory directory, and it still could only carry 2000+ concurrent clients.

## The wrong turn: sendfile

To solve the hls concurrency bottleneck, the first thing I thought of was `sendfile`. As we know, `nginx`, the benchmark for http servers, supports the sendfile feature. Long ago I had heard how great `sendfile` is: it can send a file directly to a `socket fd`, without copying memory back and forth between user space and kernel space, which can greatly improve file sending performance.

Looking up sendfile, we find this description:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-74226856ef85a257.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

So on the day the incident was reported, late one night during the 2022 Spring Festival, shirtless in the bitter cold, I implemented the sendfile feature in zlmediakit:
![image.png](https://upload-images.jianshu.io/upload_images/8409177-512ca5a1ebd6c0dc.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

The implementation is as follows:

```cpp
//HttpFileBody.cpp
int HttpFileBody::sendFile(int fd) {
#if  defined(__linux__) || defined(__linux)
    off_t off = _file_offset;
    return sendfile(fd, fileno(_fp.get()), &off, _max_size);
#else
    return -1;
#endif

//HttpSession.cpp
void HttpSession::sendResponse(int code,
                               bool bClose,
                               const char *pcContentType,
                               const HttpSession::KeyValue &header,
                               const HttpBody::Ptr &body,
                               bool no_content_length ){
    //A lot of code is omitted
    if (typeid(*this) == typeid(HttpSession) && !body->sendFile(getSock()->rawFD())) {
        //sendfile optimization is supported for http
        return;
    }
    GET_CONFIG(uint32_t, sendBufSize, Http::kSendBufSize);
    if (body->remainSize() > sendBufSize) {
        //For non-https, sendfile is used to optimize file sending performance
        setSocketFlags();
    }

    //Send the http body
    AsyncSenderData::Ptr data = std::make_shared<AsyncSenderData>(shared_from_this(), body, bClose);
    getSock()->setOnFlush([data]() {
        return AsyncSender::onSocketFlushed(data);
    });
    AsyncSender::onSocketFlushed(data);
}
```

sendfile can only send the plain content of a file directly, so it does not fit https, where the file has to be encrypted. This optimization cannot be enabled for https. Unfortunately, in this hls incident, the user was using exactly https-hls. So this optimization had no real effect (disabling sendfile for https was only added after the user reported tls parsing errors).

## Optimization journey 1: shared mmap

zlmediakit had supported sending files with mmap for a long time, but it did not help much in this hls live streaming incident, for these reasons:

- 1. The ts files accessed by each hls player are independent. Every access needs a new mmap mapping, so the file is actually loaded from disk into memory every time, and the disk IO pressure is not reduced.

- 2. Too many mmap mappings exhaust memory. When an mmap mapping fails, it falls back to fread.

- 3. The hls m3u8 index file is overwritten all the time, and mmap raises a SIGBUS error when the file length changes. To fix this bug, zlmediakit had been forcing fread when an m3u8 file was accessed.

So when the sendfile optimization failed, I thought of a shared mmap solution. The idea is as follows:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-7f703110baa254c5.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

The shared mmap solution mainly solves these problems:

- It prevents a file from being loaded into memory several times when it is mapped several times, which reduces file IO pressure.

- It prevents too many mmap mappings, which would make mmap fail and fall back to fread.

- When http sends in plain text, mmap mapped memory can be written to the socket without copying between kernel space and user space, which reduces memory bandwidth pressure.

So a few days later, I added this feature:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-4c1c70521321a923.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

The implementation logic is actually fairly simple, and also fairly neat: mmap instances are recorded globally through weak pointers, and an mmap is released automatically when nothing accesses it. The code is as follows:

```cpp
static std::shared_ptr<char> getSharedMmap(const string &file_path, int64_t &file_size) {
    {
        lock_guard<mutex> lck(s_mtx);
        auto it = s_shared_mmap.find(file_path);
        if (it != s_shared_mmap.end()) {
            auto ret = std::get<2>(it->second).lock();
            if (ret) {
                //mmap cache hit
                file_size = std::get<1>(it->second);
                return ret;
            }
        }
    }

    //Open the file
    std::shared_ptr<FILE> fp(fopen(file_path.data(), "rb"), [](FILE *fp) {
        if (fp) {
            fclose(fp);
        }
    });
    if (!fp) {
        //The file does not exist
        file_size = -1;
        return nullptr;
    }
    //Get the file size
    file_size = File::fileSize(fp.get());

    int fd = fileno(fp.get());
    if (fd < 0) {
        WarnL << "fileno failed:" << get_uv_errmsg(false);
        return nullptr;
    }
    auto ptr = (char *)mmap(NULL, file_size, PROT_READ, MAP_SHARED, fd, 0);
    if (ptr == MAP_FAILED) {
        WarnL << "mmap " << file_path << " failed:" << get_uv_errmsg(false);
        return nullptr;
    }
    std::shared_ptr<char> ret(ptr, [file_size, fp, file_path](char *ptr) {
        munmap(ptr, file_size);
        delSharedMmap(file_path, ptr);
    });
    {
        lock_guard<mutex> lck(s_mtx);
        s_shared_mmap[file_path] = std::make_tuple(ret.get(), file_size, ret);
    }
    return ret;
}
```

With this optimization, the performance of the zlmediakit hls service improved considerably, and the limit rose to about 6K (during the load test I also found a performance bottleneck in the pull load testing client caused by the mktime function, which I will not go into here), but it was still some way short of what I expected:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-9c7e706f317ea4c2.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/400)

> A side story: the mktime function limited the performance of the pull load testing tool

![image.png](https://upload-images.jianshu.io/upload_images/8409177-d509266a091d97a0.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

## Optimization journey 2: removing the http cookie mutex

After enabling shared mmap, I found that performance still would not go up past 6K concurrent clients. So I logged in to the server, debugged the process with `gdb -p`, and checked the threads with `info threads`. I found that a large number of threads were blocked. This is why zlmediakit did not use much cpu but the concurrency would not go up:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-9b9db29311c8440a.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

Why were so many threads blocked on a mutex? zlmediakit does take care to keep critical sections small when it uses mutexes, and complex, slow operations are generally placed outside them. After some thought it finally dawned on me. The reason was:

> **The load testing client is a single process that shares one hls cookie. When it accesses zlmediakit, the requests spread over different threads all carry the same cookie, so all threads operate on the same cookie on a large scale at the same time. Operating on a cookie requires a lock, so these threads frantically compete for the lock at the same time. There is no deadlock, but a lot of time is spent waiting for the lock, which lowers overall performance.**

In real use, users do not share a cookie, so thousands of users accessing the same cookie at the same time does not happen. But so that it would not affect hls load tests, and to remove every hidden risk, I changed the cookie mechanism of http/hls so that it no longer locks when operating on a cookie:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-ee5230a889b3891b.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)
![image.png](https://upload-images.jianshu.io/upload_images/8409177-348df864460eaefd.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

Locking the cookie before was over-engineering. The main purpose at the time was to be able to attach arbitrary data to a cookie.

## Optimization journey 3: keeping hls m3u8 files in memory

After the two optimizations above, zlmediakit could reach 8K concurrent hls clients. But when the number of hls players reached about 8K, ts segment downloads from zlmediakit started to time out, so the system still had a performance bottleneck. I remembered that while optimizing the cookie mutex, some threads were in this state:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-4c4cb2dd76e913ac.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/700)

So I strongly suspected a file IO bottleneck caused by m3u8 files not being able to use the mmap optimization (they were read with fread instead). Later I checked the function call stack, and that was indeed the reason.

m3u8 files change often. With an mmap mapping, a change in file length raises the SIGBUS signal, and after reading many sources I found no solution to this. The only option left was to keep m3u8 files in memory. So I changed the http download of m3u8 files to read them directly from memory:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-175e50e0c1dbc104.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/700)

## The result: performance explodes

With these 3 major optimizations, when we load tested the hls performance of zlmediakit and raised the concurrency bit by bit, we found that zlmediakit always ran very healthily. Raising the concurrency slowly from 10K to 30K did not affect the smoothness or quality of ffplay playback. Here is the load test data:

> Load testing 16K http-hls players, the traffic was about 7.5Gb/s:
> (This needs about 32K ports. My test machine did not have enough ports, so this was the most I could test.)

![image.png](https://upload-images.jianshu.io/upload_images/8409177-e4e50b03f39fb67a.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)
![image.png](https://upload-images.jianshu.io/upload_images/8409177-ac97bc4b78986289.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)
![image.png](https://upload-images.jianshu.io/upload_images/8409177-2c64d8cd201ecd20.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

> Later the user load tested 30k https-hls players:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-4f0ca1cb2f5df91c.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)
![image.png](https://upload-images.jianshu.io/upload_images/8409177-1569e4c146dd47b8.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/400)

## Epilogue: the user switches the production environment

After the hls performance optimization was finished, the user switched the hls traffic of all North American nodes to zlmediakit,

![image.png](https://upload-images.jianshu.io/upload_images/8409177-10a6d17e6236fa48.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/400)
![image.png](https://upload-images.jianshu.io/upload_images/8409177-e6d38eda398a2b16.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/400)

## Trouble again:

Today the user told me that the memory usage of zlmediakit was very high: with 30K concurrent hls clients, it used 30+GB:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-577fd6cd88b3f0f3.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/700)

But checking with the `getThreadsLoad` API of zlmediakit, the load turned out to be very low:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-9b200e5fb718781b.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/300)

At the same time, the `getStatistic` API of zlmediakit showed a very high number of `BufferList` objects. My first guess was that insufficient network bandwidth caused send congestion and memory to surge. On asking, I learned that ts file downloads were indeed slow for hls access over the public network:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-0259d17384210378.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

I also asked him to test ts downloads over the LAN, and they were very fast:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-368e718cc2870cc8.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

Later, by calculating, I found that because of the network bandwidth bottleneck, each user did have one Buffer packet backed up, and the user had set each Buffer packet to 1MB. So with 30K users, 30GB of send buffers would indeed back up:

![image.png](https://upload-images.jianshu.io/upload_images/8409177-10264ff3561e6ddc.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

![image.png](https://upload-images.jianshu.io/upload_images/8409177-ff0d783f7941a9da.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

![image.png](https://upload-images.jianshu.io/upload_images/8409177-d305041f6b99e04a.png?imageMogr2/auto-orient/strip%7CimageView2/2/w/600)

## Conclusion

This experience shows that zlmediakit can already support https-hls concurrency at the level of 30K/50Gb. In theory, http-hls has 1 memory copy and 1 encryption less than https-hls, so it should perform much better. So where is the performance limit of zlmediakit? Heaven knows! After all, I no longer have such a luxurious setup to load test with. For now, let us plant a conservative flag:

**100K/100Gb level of hls concurrency on a single machine.**

What about the other protocols? I think they should be no worse than hls.
