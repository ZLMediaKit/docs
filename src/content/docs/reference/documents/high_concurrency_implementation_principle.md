---
title: How ZLMediaKit achieves high concurrency
---

## Project introduction

[ZLMediaKit](https://github.com/xiongziliang/ZLMediaKit) is a high-performance streaming media server framework. It currently supports the rtmp/rtsp/hls/http-flv streaming protocols. The project supports the linux, macos, windows, ios and android platforms. The supported codecs include H264, AAC and H265 (only rtsp supports H265). The model it uses is multi-threaded, non-blocking programming with IO multiplexing (epoll on linux, select on other platforms).

The framework is developed with C++11. It avoids raw pointers and reduces memory copies. The code is small and reliable, and the concurrency performance is excellent. On linux, a single process can make full use of a multi-core CPU, squeeze the most out of the CPU and the network card, and easily reach the limit of a 10 GbE network card. At the same time, it achieves very low latency and shows the first frame instantly while keeping high performance.

After many releases and several upgrades of the programming model, ZLMediaKit is now mature and stable, and has been proven in various production environments. This article mainly discusses how ZLMediaKit achieves high performance and what is special about the project.

## Comparison of network models

SRS uses a single thread with multiple coroutines, node.js/redis use a single thread, and NGINX uses multiple processes. ZLMediaKit uses a single process with multiple threads. So why does ZLMediaKit use this programming model?

I have worked as a C++ server backend engineer for many years. That experience tells me that a server program needs very high stability. A server may be a bit slow, but it must never core dump easily. For a project that is already in production, a service interruption, restart or crash is a disaster. So how do we make sure that a server is stable? There are currently these approaches:

- Single-threaded model
- Single thread + coroutines
- Single thread + multiple processes
- Multiple threads + locks
- Giving up C/C++

The advantage of the single-threaded model is that the server is simple and reliable. You do not need to think about resource contention and mutual exclusion, so high stability is fairly easy to achieve. Typical projects that use this model are redis and node.js. But because it is single-threaded, the drawback is also obvious: it cannot make full use of the computing power of a multi-core CPU, and the performance bottleneck is mainly the CPU (you have probably run keys \* in redis and waited and waited).

![img](https://ss1.bdstatic.com/70cFvXSh_Q1YnxGkpoWK1HF6hhy/it/u=3069000473,466332746&fm=26&gp=0.jpg)

The single thread + coroutines approach is essentially no different from the pure single-threaded model. The difference is mainly the programming style. The pure single-threaded model achieves high concurrency in a non-blocking way with callbacks everywhere. This leads to so-called callback hell, which makes programming troublesome. The single thread + coroutines approach simplifies programming: you write in a natural blocking style, and the coroutine library schedules the tasks internally. Essentially it is also non-blocking. But a coroutine library works at a fairly low level and is closely tied to the system, so it is not easy to make it cross-platform, and designing and implementing one is hard. SRS uses this programming model. Because of the limits of its coroutine library, SRS cannot run on windows.

To solve the problems of the single-threaded model described above, many servers use a programming model with multiple single-threaded processes. This model keeps the simplicity and reliability of the single-threaded model and also makes full use of the performance of a multi-core CPU. And if one process dies, the other processes are not affected. NGINX uses this programming model. But the model also has its limits. Sessions are isolated from each other, and two sessions may run in different processes, which makes communication between sessions difficult. For example, user A is connected to process A of the server and user B is connected to process B. If the two need to exchange some data, it is very hard: it must be done with inter-process communication. Inter-process communication is costly and also fairly hard to program. But if sessions do not need to exchange data (an http server, for example), this model is a very good fit, so NGINX is also very successful as an http server. For services that need communication between sessions, such as instant messaging, this model is not a good fit. However, more and more services now need to support distributed cluster deployment, so the drawback of the multi-process approach is becoming less and less noticeable.

C/C++ is a strongly typed static language with crude error handling: it core dumps at the slightest provocation. The design idea of C/C++ is to expose errors as early as possible. In a sense, a crash is a good thing, because it gets your attention and lets you find, locate and fix the problem early, instead of exposing it to you only when it can no longer be fixed. But this makes C/C++ not very friendly to ordinary people. Humans are not as rigorous as machines, some carelessness is unavoidable, and some small problems are harmless and do not need a destructive core dump as a response. The learning curve of C/C++ is also extremely hard. Many people still have not mastered it after several years, so many say they give up and switch to go / erlang / node.js and the like.

But because of its superior performance, and for historical reasons, C/C++ is the only choice in some scenarios, and C/C++ is a truly cross-platform language. Besides, with smart pointers, memory management is no longer a hard problem, and lambda syntax makes it easy to bind program context. With support for new C++ features and better compiler support for static reflection, modern C++ programming is getting simpler and faster. ZLMediaKit is a high-performance streaming media server framework built with the new C++11 standard and the ideas that come with it.

Unlike the other programming models above, ZLMediaKit uses a multi-threaded model. It differs from the traditional multi-threaded model: ZLMediaKit uses C++11 smart pointers for memory management, which handles the sharing and lifetime of memory across threads cleanly when switching threads. The granularity of the mutexes is also reduced to a minimum, so their cost is almost negligible. As a result, the multi-threaded ZLMediaKit has a very low performance overhead, the performance of each thread is close to that of the single-threaded model, and it can also use the full performance of every CPU core.

## The network model in detail

At startup, ZLMediaKit automatically creates several epoll instances according to the number of CPU cores (select on platforms other than linux). Each of these epoll instances has a thread that runs the `epoll_wait` function and waits for events.

Take the RTMP service of ZLMediaKit as an example. When a `TcpServer` is created, ZLMediaKit adds the listening socket of this TCP service to every epoll instance. When a new RTMP play request arrives, the kernel schedules the epoll instances so that a thread with a lighter load is automatically chosen to fire the accept event. Here is a code snippet:

```cpp
template <typename SessionType>
void start(uint16_t port, const std::string& host = "0.0.0.0", uint32_t backlog = 1024) {
   start_l<SessionType>(port,host,backlog);
   //Automatically add to all epoll threads for listening
   EventPollerPool::Instance().for_each([&](const TaskExecutor::Ptr &executor){
      EventPoller::Ptr poller = dynamic_pointer_cast<EventPoller>(executor);
      if(poller == _poller || !poller){
         return;
      }
      auto &serverRef = _clonedServer[poller.get()];
      if(!serverRef){
        //Bind the epoll instance
         serverRef = std::make_shared<TcpServer>(poller);
      }
      serverRef->cloneFrom(*this);
   });
}


void cloneFrom(const TcpServer &that){
    if(!that._socket){
      throw std::invalid_argument("TcpServer::cloneFrom other with null socket!");
    }
    _sessionMaker = that._sessionMaker;
    //Clone a Socket object with the same fd
    _socket->cloneFromListenSocket(*(that._socket));
    _timer = std::make_shared<Timer>(2, [this]()->bool {
      this->onManagerSession();
      return true;
    },_poller);
    this->mINI::operator=(that);
        _cloned = true;
  }
```

When the server receives an accept event, it creates a `TcpSession` object and binds it to that epoll instance (and also adds the corresponding `peer fd` to that epoll for monitoring). Every TCP connection has its own `TcpSession` object. In all later data exchange between the client and the server, this `TcpSession` object handles all the related business data, and all events during the rest of its lifetime are fired by that epoll thread. This way every epoll thread of the server gets a reasonably even share of clients. Here is a code snippet of the accept event handling logic of the server:

```cpp
 // A connection request from a client is received
    virtual void onAcceptConnection(const Socket::Ptr & sock) {
    weak_ptr<TcpServer> weakSelf = shared_from_this();
        //Create a TcpSession; this is where different kinds of service session instances are created
    auto sessionHelper = _sessionMaker(weakSelf,sock);
    auto &session = sessionHelper->session();
        //Pass the configuration of this server to the TcpSession
        session->attachServer(*this);

        //The unique identifier of the TcpSession, which can be something like a guid
        auto sessionId = session->getIdentifier();
        //Record the TcpSession
        if(!SessionMap::Instance().add(sessionId,session)){
            //A session with the same name exists, so the identifier generated by getIdentifier is wrong
            WarnL << "SessionMap::add failed:" << sessionId;
            return;
        }
        //There is no record in SessionMap, so _sessionMap cannot have one either;
        //therefore _sessionMap::emplace is sure to succeed
        auto success = _sessionMap.emplace(sessionId, sessionHelper).second;
        assert(success == true);

        weak_ptr<TcpSession> weakSession(session);
    //Event: the session receives data
    sock->setOnRead([weakSession](const Buffer::Ptr &buf, struct sockaddr *addr){
      //Get a strong reference to the session
      auto strongSession=weakSession.lock();
      if(!strongSession) {
        //The session object has been released
        return;
      }
            //TcpSession processes the business data
      strongSession->onRecv(buf);
    });


    //Event: the session receives an error
    sock->setOnErr([weakSelf,weakSession,sessionId](const SockException &err){
        //Remove the session object when the scope of this function ends
            //The purpose is to make sure that its onError function runs before the session is removed
            //and also to avoid leaving the session object in place when its onError function throws
        onceToken token(nullptr,[&](){
                //Remove the session
                SessionMap::Instance().remove(sessionId);
                auto strongSelf = weakSelf.lock();
                if(!strongSelf) {
                    return;
                }
                //Remove the map record in the thread of the TcpServer
                strongSelf->_poller->async([weakSelf,sessionId](){
                    auto strongSelf = weakSelf.lock();
                    if(!strongSelf){
                        return;
                    }
                    strongSelf->_sessionMap.erase(sessionId);
                });
        });
      //Get a strong reference to the session
      auto strongSession=weakSession.lock();
            if(strongSession) {
                //Fire the onError event callback
        strongSession->onError(err);
      }
    });
  }
```

From the description above, you should now have a rough idea of the network model of ZLMediaKit. With this model you can basically squeeze all the computing power out of the CPU. But if that computing power is used badly, it can also be wasted on useless work. So what other techniques does ZLMediaKit use to improve performance? We discuss them in the next sections.

## Disabling mutexes

From the previous section we know that `TcpSession` is a key element of ZLMediaKit, and most of the computation of the server happens inside TcpSession. The lifetime of a `TcpSession` is managed by one epoll instance, and other threads must not operate on that `TcpSession` object directly (they must switch to the corresponding epoll thread to do the operation). So in a sense `TcpSeesion` follows the single-threaded model. That is why ZLMediaKit does not protect the network IO operations of a `TcpSession` with a mutex. When ZLMediaKit runs in server mode, it is basically lock-free, and in this case the effect of locks on performance is almost negligible. Here is the code snippet where ZLMediaKit disables the mutex:

```cpp
virtual Socket::Ptr onBeforeAcceptConnection(const EventPoller::Ptr &poller){
      /**
       * The socket of the server model is thread-safe, so the mutex is disabled to improve performance
       * The second parameter of the Socket constructor controls whether the mutex is disabled
       */
    return std::make_shared<Socket>(poller,false);
  }

//The constructor of the Socket object; the second parameter controls whether the mutex is disabled
Socket::Socket(const EventPoller::Ptr &poller,bool enableMutex) :
    _mtx_sockFd(enableMutex),
    _mtx_bufferWaiting(enableMutex),
    _mtx_bufferSending(enableMutex) {
  _poller = poller;
  if(!_poller){
    _poller = EventPollerPool::Instance().getPoller();
  }

    _canSendSock = true;
  _readCB = [](const Buffer::Ptr &buf,struct sockaddr *) {
    WarnL << "Socket not set readCB";
  };
  _errCB = [](const SockException &err) {
    WarnL << "Socket not set errCB:" << err.what();
  };
  _acceptCB = [](Socket::Ptr &sock) {
    WarnL << "Socket not set acceptCB";
  };
  _flushCB = []() {return true;};

  _beforeAcceptCB = [](const EventPoller::Ptr &poller){
    return nullptr;
  };
}

//Definition of the MutexWrapper object; you can choose whether to disable the mutex
template <class Mtx = recursive_mutex>
class MutexWrapper {
public:
    MutexWrapper(bool enable){
        _enable = enable;
    }
    ~MutexWrapper(){}

    inline void lock(){
        if(_enable){
            _mtx.lock();
        }
    }
    inline void unlock(){
        if(_enable){
            _mtx.unlock();
        }
    }
private:
    bool _enable;
    Mtx _mtx;
};

```

## Avoiding memory copies

In the traditional multi-threaded model, forwarding data involves switching threads, and memory is usually copied to keep this thread-safe. Splitting data into packets is also hard to do without copying memory. But in streaming media, a huge number of users may be watching the same live stream. If memory is copied for every delivery, the cost is considerable and seriously drags down server performance.

ZLMediaKit does not copy memory when it forwards media data. This is hard to do in conventional C++ multi-threaded programming, but with the help of C++11 we use reference counting to solve the problem of managing memory lifetime across threads. Here is the code snippet with which the RTMP server distributes media data without copying memory:

```cpp
void RtmpProtocol::sendRtmp(uint8_t ui8Type, uint32_t ui32StreamId,
        const Buffer::Ptr &buf, uint32_t ui32TimeStamp, int iChunkId){
    if (iChunkId < 2 || iChunkId > 63) {
        auto strErr = StrPrinter << "不支持发送该类型的块流 ID:" << iChunkId << endl;
        throw std::runtime_error(strErr);
    }
  //Whether there is an extended timestamp
    bool bExtStamp = ui32TimeStamp >= 0xFFFFFF;

    //rtmp header
  BufferRaw::Ptr bufferHeader = obtainBuffer();
  bufferHeader->setCapacity(sizeof(RtmpHeader));
  bufferHeader->setSize(sizeof(RtmpHeader));
  //Assign the rtmp header; assigning it as integers may cause a bus error on arm android because of data alignment
  RtmpHeader *header = (RtmpHeader*) bufferHeader->data();
    header->flags = (iChunkId & 0x3f) | (0 << 6);
    header->typeId = ui8Type;
    set_be24(header->timeStamp, bExtStamp ? 0xFFFFFF : ui32TimeStamp);
    set_be24(header->bodySize, buf->size());
    set_le32(header->streamId, ui32StreamId);
    //Send the rtmp header
    onSendRawData(bufferHeader);

    //Extended timestamp field
  BufferRaw::Ptr bufferExtStamp;
    if (bExtStamp) {
        //Generate the extended timestamp
    bufferExtStamp = obtainBuffer();
    bufferExtStamp->setCapacity(4);
    bufferExtStamp->setSize(4);
    set_be32(bufferExtStamp->data(), ui32TimeStamp);
  }

  //Generate a one-byte flag that says which chunkId this is
  BufferRaw::Ptr bufferFlags = obtainBuffer();
  bufferFlags->setCapacity(1);
  bufferFlags->setSize(1);
  bufferFlags->data()[0] = (iChunkId & 0x3f) | (3 << 6);

    size_t offset = 0;
  uint32_t totalSize = sizeof(RtmpHeader);
    while (offset < buf->size()) {
        if (offset) {
            //Send the trunkId
            onSendRawData(bufferFlags);
            totalSize += 1;
        }
        if (bExtStamp) {
            //Extended timestamp
            onSendRawData(bufferExtStamp);
            totalSize += 4;
        }
        size_t chunk = min(_iChunkLenOut, buf->size() - offset);
        //Distribute the media data packet; memory copying is avoided here
        onSendRawData(std::make_shared<BufferPartial>(buf,offset,chunk));
        totalSize += chunk;
        offset += chunk;
    }
    _ui32ByteSent += totalSize;
    if (_ui32WinSize > 0 && _ui32ByteSent - _ui32LastSent >= _ui32WinSize) {
        _ui32LastSent = _ui32ByteSent;
        sendAcknowledgement(_ui32ByteSent);
    }
}

//The BufferPartial object splits rtmp packets into chunk-sized pieces without copying memory
class BufferPartial : public Buffer {
public:
    BufferPartial(const Buffer::Ptr &buffer,uint32_t offset,uint32_t size){
        _buffer = buffer;
        _data = buffer->data() + offset;
        _size = size;
    }

    ~BufferPartial(){}

    char *data() const override {
        return _data;
    }
    uint32_t size() const override{
        return _size;
    }
private:
    Buffer::Ptr _buffer;
    char *_data;
    uint32_t _size;
};

```

We use the same principle to avoid memory copies when sending RTP packets.

## Using circular object pools

Allocating and freeing memory is globally mutually exclusive. Too many new/delete calls not only reduce program performance but also cause memory fragmentation. ZLMediaKit uses circular pools as much as possible to avoid these problems. The following code snippet shows how the circular pool of RTP packets is used:

```cpp
RtpPacket::Ptr RtpInfo::makeRtp(TrackType type, const void* data, unsigned int len, bool mark, uint32_t uiStamp) {
    uint16_t ui16RtpLen = len + 12;
    uint32_t ts = htonl((_ui32SampleRate / 1000) * uiStamp);
    uint16_t sq = htons(_ui16Sequence);
    uint32_t sc = htonl(_ui32Ssrc);

     //Get an rtp object from the circular pool
    auto rtppkt = ResourcePoolHelper<RtpPacket>::obtainObj();
    unsigned char *pucRtp = rtppkt->payload;
    pucRtp[0] = '$';
    pucRtp[1] = _ui8Interleaved;
    pucRtp[2] = ui16RtpLen >> 8;
    pucRtp[3] = ui16RtpLen & 0x00FF;
    pucRtp[4] = 0x80;
    pucRtp[5] = (mark << 7) | _ui8PlayloadType;
    memcpy(&pucRtp[6], &sq, 2);
    memcpy(&pucRtp[8], &ts, 4);
    //ssrc
    memcpy(&pucRtp[12], &sc, 4);
    //playload
    memcpy(&pucRtp[16], data, len);

    rtppkt->PT = _ui8PlayloadType;
    rtppkt->interleaved = _ui8Interleaved;
    rtppkt->mark = mark;
    rtppkt->length = len + 16;
    rtppkt->sequence = _ui16Sequence;
    rtppkt->timeStamp = uiStamp;
    rtppkt->ssrc = _ui32Ssrc;
    rtppkt->type = type;
    rtppkt->offset = 16;
    _ui16Sequence++;
    _ui32TimeStamp = uiStamp;
    return rtppkt;
}
```

## Setting socket flags

Enabling TCP_NODELAY can make the server respond faster. For latency-sensitive services (such as the ssh service), enabling the TCP_NODELAY flag is important. But for a streaming media service, data keeps coming and there is a lot of it, so disabling TCP_NODELAY can reduce the number of ACK packets and make full use of the bandwidth.

MSG_MORE is another flag that improves network throughput. With this flag, the server buffers a certain amount of data when sending and then sends it all in one go. The MSG_MORE flag fits scenarios such as RTSP especially well, because RTP packets are usually very small (smaller than the MTU), and MSG_MORE can greatly reduce the number of packets.

When ZLMediaKit serves a player, it enables TCP_NODELAY and disables MSG_MORE during the handshake. The purpose is to improve the latency of the data exchange during the handshake, shorten the time needed to set up the connection, and open the video faster. After a successful handshake, ZLMediaKit disables TCP_NODELAY and enables MSG_MORE. This reduces the number of packets and improves network utilization.

## Batch data sending

You have probably all used the send/sendto/write functions in network programming, but probably not writev/sendmsg much. ZLMediaKit uses the sendmsg function to send data in batches. When the network is not very good or the server load is high, this clearly reduces the number of system calls (system calls are costly) and improves program performance. Here is a code snippet:

```cpp
int BufferList::send_l(int fd, int flags,bool udp) {
    int n;
    do {
        struct msghdr msg;
        msg.msg_name = NULL;
        msg.msg_namelen = 0;
        msg.msg_iov = &(_iovec[_iovec_off]);
        msg.msg_iovlen = _iovec.size() - _iovec_off;
        if(msg.msg_iovlen > IOV_MAX){
            msg.msg_iovlen = IOV_MAX;
        }
        msg.msg_control = NULL;
        msg.msg_controllen = 0;
        msg.msg_flags = flags;
        n = udp ? send_iovec(fd,&msg,flags) : sendmsg(fd,&msg,flags);
    } while (-1 == n && UV_EINTR == get_uv_error(true));

    if(n >= _remainSize){
        //Everything has been written
        _iovec_off = _iovec.size();
        _remainSize = 0;
        return n;
    }

    if(n > 0){
        //Partially sent
        reOffset(n);
        return n;
    }

    //Not a single byte was sent
    return n;
}
```

## Batch thread switching

In the multi-threaded model, a streaming media server has to switch threads when it distributes media data. The first purpose of switching threads is thread safety: it prevents several threads from operating on the same object or resource at the same time. The second is to make full use of the computing power of multiple cores and prevent a single thread from becoming the forwarding bottleneck. ZLMediaKit also uses thread switching to distribute data with multiple threads when it forwards media. But thread switching is costly, and too many switches seriously affect server performance.

Now let us assume a scenario: RTMP publisher client A pushes a live stream to the server. The stream is popular, and 10K users are watching it at the same time. When we distribute one RTMP packet, do we need to switch threads up to 10K times before sending the data? Thread switching in ZLMediaKit is fairly lightweight, but it cannot withstand switching this often.

To handle this kind of problem, ZLMediaKit switches threads in batches to keep the number of switches as low as possible. If the 10K users are spread over 32 CPU cores, ZLMediaKit switches threads at most 32 times. This greatly reduces the number of thread switches while still using multiple threads to distribute data, which greatly increases network throughput. Here is the code snippet for batch thread switching:

```cpp
void emitRead(const T &in){
        LOCK_GUARD(_mtx_map);
        for (auto &pr : _dispatcherMap) {
            auto second = pr.second;
            //Batch thread switching
            pr.first->async([second,in](){
                second->emitRead(in);
            },false);
        }
    }

//Iterate after switching threads
void emitRead(const T &in){
        for (auto it = _readerMap.begin() ; it != _readerMap.end() ;) {
            auto reader = it->second.lock();
            if(!reader){
                it = _readerMap.erase(it);
                --_readerSize;
                onSizeChanged();
                continue;
            }
            //Trigger the data distribution
            reader->onRead(in);
            ++it;
        }
  }
```

## Copying with rvalue references

ZLMediaKit also uses rvalue reference copies as much as possible to avoid memory copies. I will not go into detail here.

## Other features

### Improving the open rate for instant push

Some applications need the device to start pushing and the APP to watch immediately. Traditional rtmp servers do nothing to optimize this scenario. If the play request of the APP arrives before the push is established, playback in the APP fails. This lowers the success rate of opening video and gives a poor user experience.

ZLMediaKit has a special optimization for this scenario. It works as follows:

1. When a play request is received, immediately check whether the media source already exists. If it exists, return play success; otherwise go to step 2.

2. Listen for the registration event of the corresponding media source, add a play timeout timer, and return without replying to the player. The logic then goes to step 3 or step 4.

3. If the media source is registered successfully, immediately tell the player that playback succeeded, delete the play timeout timer, and remove the listener for the media registration event.

4. If the timeout timer fires, tell the player that playback failed, delete the play timeout timer, and remove the listener for the media registration event.

With ZLMediaKit as the streaming media server, the play request of the APP and the push from the device can happen at the same time.

## Performance test comparison

Some performance tests of ZLMediaKit have been done. See: [benchmark](/reference/test/benchmark)

During testing I found that when the load of ZLMediaKit is fairly low, its single-thread performance is about 50% of SRS, and one thread can support about 5K players. The main reason for this gap is that the test uses the local loopback network. The network conditions are ideal, so batch sending with sendmsg brings no optimization. SRS uses the merged write feature (it buffers about 300 ms of data and then sends it in one go), which reduces the number of system calls. When the load is high and in a real network environment, the single-thread performance gap between ZLMediaKit and SRS should be smaller. The test report also shows that the single-thread performance of ZLMediaKit improves considerably when there are many clients.

Because ZLMediaKit supports multiple threads, it can make full use of the performance of a multi-core CPU. On a multi-core server, the CPU is no longer the performance bottleneck. To reduce live latency, the merged write feature is currently disabled by default. You can enable it in the configuration file.
