---
title: RESTful API
sidebar:
  order: 3
---

## Download postman configuration file (to test RESTful API)

[Postman configuration file](https://github.com/xia-chu/ZLMediaKit/tree/master/postman)

The API changes often. While you read this document, also use Postman to check and test the endpoints. This document may miss some endpoints. You can also read the [code](https://github.com/xia-chu/ZLMediaKit/blob/master/server/WebApi.cpp).

## API Preview

MediaServer is the main process of ZLMediaKit. It provides the HTTP APIs below. All addresses start with `/index/api/`. All endpoints support both GET and POST, except a few (see the description of each endpoint). Some endpoints require the matching build option. The list returned by `getApiList` shows the endpoints that are actually available.

**Server and login**

| Endpoint                                                    | Description                            |
| :---------------------------------------------------------- | :------------------------------------- |
| [`getApiList`](#_0-index-api-getapilist)                    | List the available endpoints           |
| [`version`](#_32-index-api-version-get-version-information) | Get version information                |
| [`getServerConfig`](#_3-index-api-getserverconfig)          | Get the server configuration           |
| [`setServerConfig`](#_4-index-api-setserverconfig)          | Change the server configuration        |
| [`restartServer`](#_5-index-api-restartserver)              | Restart the server                     |
| [`getThreadsLoad`](#_1-index-api-getthreadsload)            | Get the load of the event threads      |
| [`getWorkThreadsLoad`](#_2-index-api-getworkthreadsload)    | Get the load of the background threads |
| [`getStatistic`](#_29-index-api-getstatistic)               | Get the number of main objects         |
| [`login`](#_69-index-api-login)                             | Log in and use a cookie afterwards     |
| [`logout`](#_70-index-api-logout)                           | Log out                                |
| [`downloadFile`](#_49-index-api-downloadfile)               | Download a file from the server        |
| [`downloadBin`](#_50-index-api-downloadbin)                 | Download the MediaServer executable    |

**Streams and sessions**

| Endpoint                                                                                         | Description                                   |
| :----------------------------------------------------------------------------------------------- | :-------------------------------------------- |
| [`getMediaList`](#_6-index-api-getmedialist)                                                     | List streams                                  |
| [`getMediaInfo`](#_17-index-api-getmediainfo-deprecated-please-use-getmedialist-api-instead)     | Get information about one stream (deprecated) |
| [`isMediaOnline`](#_16-index-api-ismediaonline-deprecated-please-use-getmedialist-api-instead)   | Check whether a stream is online (deprecated) |
| [`getMediaPlayerList`](#_33-index-api-getmediaplayerlist)                                        | List the players of a stream                  |
| [`close_streams`](#_8-index-api-close-streams)                                                   | Close streams                                 |
| [`close_stream`](#_7-index-api-close-stream-deprecated-please-use-the-close-streams-api-instead) | Close one stream (deprecated)                 |
| [`addProbe`](#_74-index-api-addprobe)                                                            | Probe the frames of a stream                  |
| [`broadcastMessage`](#_39-index-api-broadcastmessage)                                            | Broadcast a message to WebRTC players         |
| [`getAllSession`](#_9-index-api-getallsession)                                                   | List all connections                          |
| [`kick_session`](#_10-index-api-kick-session)                                                    | Close one connection                          |
| [`kick_sessions`](#_11-index-api-kick-sessions)                                                  | Close several connections                     |

**Pull and push proxies**

| Endpoint                                                                                                                                       | Description                                     |
| :--------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| [`addStreamProxy`](#_12-index-api-addstreamproxy)                                                                                              | Add a pull proxy                                |
| [`delStreamProxy`](#_13-index-api-delstreamproxy-can-also-be-replaced-with-the-close-streams-interface-after-successful-stream-registration)   | Delete a pull proxy                             |
| [`listStreamProxy`](#_34-index-api-liststreamproxy)                                                                                            | List the pull proxies                           |
| [`getProxyInfo`](#_35-index-api-getproxyinfo)                                                                                                  | Get information about one pull proxy            |
| [`setStreamSpeed`](#_40-index-api-setstreamspeed)                                                                                              | Set the upstream playback speed of a pull proxy |
| [`pauseStream`](#_41-index-api-pausestream)                                                                                                    | Pause or resume a pull proxy                    |
| [`seekStream`](#_42-index-api-seekstream)                                                                                                      | Seek in a pull proxy                            |
| [`addStreamPusherProxy`](#_30-index-api-addstreampusherproxy)                                                                                  | Add a push proxy                                |
| [`delStreamPusherProxy`](#_31-index-api-delstreampusherproxy-closing-the-source-stream-with-close-streams-also-stops-the-push)                 | Delete a push proxy                             |
| [`listStreamPusherProxy`](#_36-index-api-liststreampusherproxy)                                                                                | List the push proxies                           |
| [`getProxyPusherInfo`](#_37-index-api-getproxypusherinfo)                                                                                      | Get information about one push proxy            |
| [`addFFmpegSource`](#_14-index-api-addffmpegsource)                                                                                            | Pull a stream with FFmpeg                       |
| [`delFFmpegSource`](#_15-index-api-delffmpegsource-can-also-be-replaced-with-the-close-streams-interface-after-successful-stream-registration) | Stop pulling with FFmpeg                        |
| [`listFFmpegSource`](#_38-index-api-listffmpegsource)                                                                                          | List the FFmpeg pulls                           |

**Recording, playback and snapshots**

| Endpoint                                                        | Description                                   |
| :-------------------------------------------------------------- | :-------------------------------------------- |
| [`startRecord`](#_20-index-api-startrecord)                     | Start recording                               |
| [`stopRecord`](#_21-index-api-stoprecord)                       | Stop recording                                |
| [`isRecording`](#_22-index-api-isrecording)                     | Get the recording state                       |
| [`startRecordTask`](#_44-index-api-startrecordtask)             | Record an event, including the time before it |
| [`getMp4RecordFile`](#_19-index-api-getmp4recordfile)           | List the recorded files                       |
| [`deleteRecordDirectory`](#_47-index-api-deleterecorddirectory) | Delete recorded files or folders              |
| [`loadMP4File`](#_43-index-api-loadmp4file)                     | Load an MP4 file as a stream                  |
| [`setRecordSpeed`](#_45-index-api-setrecordspeed)               | Set the playback speed of a recording         |
| [`seekRecordStamp`](#_46-index-api-seekrecordstamp)             | Seek in a recording                           |
| [`getSnap`](#_23-index-api-getsnap)                             | Get a snapshot                                |
| [`deleteSnapDirectory`](#_48-index-api-deletesnapdirectory)     | Delete a snapshot folder                      |

**RTP and GB28181**

| Endpoint                                                          | Description                               |
| :---------------------------------------------------------------- | :---------------------------------------- |
| [`openRtpServer`](#_24-index-api-openrtpserver)                   | Open a port that receives RTP             |
| [`openRtpServerMultiplex`](#_51-index-api-openrtpservermultiplex) | Open a multiplexed port that receives RTP |
| [`connectRtpServer`](#_52-index-api-connectrtpserver)             | Connect to the peer in TCP active mode    |
| [`closeRtpServer`](#_25-index-api-closertpserver)                 | Close an RTP port                         |
| [`listRtpServer`](#_26-index-api-listrtpserver)                   | List the RTP ports                        |
| [`updateRtpServerSSRC`](#_53-index-api-updatertpserverssrc)       | Change the ssrc an RTP port accepts       |
| [`getRtpInfo`](#_18-index-api-getrtpinfo)                         | Get information about an RTP stream       |
| [`pauseRtpCheck`](#_56-index-api-pausertpcheck)                   | Pause the RTP timeout check               |
| [`resumeRtpCheck`](#_57-index-api-resumertpcheck)                 | Resume the RTP timeout check              |
| [`startSendRtp`](#_27-index-api-startsendrtp)                     | Start sending RTP                         |
| [`startSendRtpPassive`](#_27-1-index-api-startsendrtppassive)     | Start sending RTP (passive mode)          |
| [`startSendRtpTalk`](#_54-index-api-startsendrtptalk)             | Two-way voice talk                        |
| [`listRtpSender`](#_55-index-api-listrtpsender)                   | List the RTP senders of a stream          |
| [`stopSendRtp`](#_28-index-api-stopsendrtp)                       | Stop sending RTP                          |

**WebRTC**

| Endpoint                                                              | Description                                   |
| :-------------------------------------------------------------------- | :-------------------------------------------- |
| [`webrtc`](#_58-index-api-webrtc)                                     | Push, play or talk over WebRTC                |
| [`whip`](#_59-index-api-whip)                                         | Push with WHIP                                |
| [`whep`](#_60-index-api-whep)                                         | Play with WHEP                                |
| [`delete_webrtc`](#_61-index-api-delete-webrtc)                       | Close a WHIP or WHEP connection               |
| [`getWebrtcProxyPlayerInfo`](#_62-index-api-getwebrtcproxyplayerinfo) | Get connection details of a WebRTC pull proxy |
| [`addWebrtcRoomKeeper`](#_63-index-api-addwebrtcroomkeeper)           | Register with a P2P signaling server          |
| [`delWebrtcRoomKeeper`](#_64-index-api-delwebrtcroomkeeper)           | Unregister from a P2P signaling server        |
| [`listWebrtcRoomKeepers`](#_65-index-api-listwebrtcroomkeepers)       | List this server's registrations              |
| [`listWebrtcRooms`](#_66-index-api-listwebrtcrooms)                   | List the registered rooms                     |

**ONVIF and video wall**

| Endpoint                                                | Description                           |
| :------------------------------------------------------ | :------------------------------------ |
| [`searchOnvifDevice`](#_67-index-api-searchonvifdevice) | Search for ONVIF devices              |
| [`getStreamUrl`](#_68-index-api-getstreamurl)           | Get the stream URL of an ONVIF device |
| [`stack/start`](#_71-index-api-stack-start)             | Start a video wall                    |
| [`stack/reset`](#_72-index-api-stack-reset)             | Change a video wall                   |
| [`stack/stop`](#_73-index-api-stack-stop)               | Stop a video wall                     |

With POST, you can send the parameters as urlencoded or as JSON. A few endpoints (for example `setStreamSpeed` and `stack/start`) only accept requests with `Content-Type: application/json`, see the description of each endpoint. Endpoint names are matched without regard to case.

These APIs require authentication (except a few endpoints such as `webrtc`, `whip` and `whep`). There are two ways:

- Pass the `secret` parameter. Its value is the setting `api.secret`.
- Cookie login: when you are not logged in, the endpoint returns `code` -100 with a `cookie` field. Call `/index/api/login` with `digest=MD5("zlmediakit:" + secret + ":" + cookie)` (the request must carry this cookie). After a successful login, you can omit `secret` for 24 hours if your requests carry the cookie. Call `/index/api/logout` to log out.

Requests from the local machine (127.0.0.1) require authentication too. In addition, the client IP must be in the range of the setting `http.allow_ip_range` (there is no restriction when this setting is empty).

## API Response Conventions

- The HTTP status code is always 200, and the body is always JSON (except for endpoints that return an image, a file or SDP. An endpoint that does not exist returns 404).
- The body generally looks like this:

```json
{
  "code": -1,
  "msg": "failure message"
}
```

- The `code` value is the result of the call. These values exist:

```cpp
typedef enum {
    NotFound = -500,//not found
    Exception = -400,//the code threw an exception
    InvalidArgs = -300,//invalid arguments
    SqlFailed = -200,//SQL execution failed
    AuthFailed = -100,//authentication failed
    OtherFailed = -1,//the business logic failed
    Success = 0//success
} ApiErr;
```

- If the call succeeds, `code == 0`, and there is usually no `msg` field.

- `code == -1` means that the business logic failed. Some endpoints give a more detailed reason in the `result` field, for example:

```json
{
    "code" : -1, # -1 means that the business logic failed
    "msg" : "close failed", # failure message
    "result" : -1 # detailed reason of the failure
}
```

- Usually you only need to check the `code` and `msg` fields. If `code != 0`, print the `msg` field.

- `code == 0` means complete success. If there is data to return, it is usually in the `data` field.

## API Details

### 0. `/index/api/getApiList`

- Function: Get the API list (visiting `/index/` has the same effect)

- Example: [http://127.0.0.1/index/api/getApiList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getApiList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      "/index/",
      "/index/api/addFFmpegSource",
      "/index/api/addStreamProxy",
      "/index/api/addStreamPusherProxy",
      "/index/api/close_stream",
      "/index/api/close_streams",
      "/index/api/getMediaList"
      # ... other endpoints omitted, the actual list depends on the build options
    ]
  }
  ```

### 1. `/index/api/getThreadsLoad`

- Function: Get the load and delay of each epoll (or select) thread

- Example: [http://127.0.0.1/index/api/getThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "delay": 0, # delay of this thread, in ms
        "fd_count": 14, # number of fds this thread watches
        "load": 1, # load of this thread, 0 ~ 100
        "name": "event poller 0" # thread name
      },
      {
        "delay": 0,
        "fd_count": 14,
        "load": 9,
        "name": "event poller 1"
      }
    ]
  }
  ```

### 2. `/index/api/getWorkThreadsLoad`

- Function: Get the load and delay of each background epoll (or select) thread

- Example: [http://127.0.0.1/index/api/getWorkThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getWorkThreadsLoad?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "delay": 0, # delay of this thread, in ms
        "fd_count": 1, # number of fds this thread watches
        "load": 0, # load of this thread, 0 ~ 100
        "name": "work poller 0" # thread name
      },
      {
        "delay": 0,
        "fd_count": 1,
        "load": 0,
        "name": "work poller 1"
      }
    ]
  }
  ```

### 3. `/index/api/getServerConfig`

- Function: Get the server configuration (the result does not include `api.secret`)

- Example: [http://127.0.0.1/index/api/getServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "api.apiDebug": "1",
        "api.snapRoot": "./www/snap/",
        "ffmpeg.bin": "/usr/bin/ffmpeg",
        "general.enableVhost": "0",
        "general.mediaServerId": "your_server_id",
        "hls.segDur": "2",
        "hook.enable": "0",
        "http.allow_ip_range": "::1,127.0.0.1,172.16.0.0-172.31.255.255,192.168.0.0-192.168.255.255,10.0.0.0-10.255.255.255",
        "http.port": "80",
        "protocol.enable_hls": "1",
        "protocol.modify_stamp": "2",
        "rtp_proxy.port_range": "30000-35000",
        "rtsp.port": "554"
        # ... other settings omitted, each key is `section.name`
      }
    ]
  }
  ```

### 4. `/index/api/setServerConfig`

- Function: Set the server configuration. Each parameter name is `section.name`, and you can set several at once. If anything changes, it is written back to the configuration file

- Example: [http://127.0.0.1/index/api/setServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&api.apiDebug=0](http://127.0.0.1/index/api/setServerConfig?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&api.apiDebug=0)

- Parameters:

  |  Parameter   | Required |                                                  Description                                                  |
  | :----------: | :------: | :-----------------------------------------------------------------------------------------------------------: |
  |    secret    |    Y     |                                  API secret (set in the configuration file)                                   |
  | section.name |    N     | The setting to change and its new value, for example `api.apiDebug=0`. Settings that do not exist are ignored |

- Response:

  ```json
  {
    "changed": 1, # number of changed settings
    "code": 0     # 0 means success
  }
  ```

  You cannot change `ffmpeg.bin`, `ffmpeg.snap` or `api.downloadRoot` through this endpoint (they are ignored).

### 5. `/index/api/restartServer`

- Function: Restart the server. It only restarts when it runs as a daemon, otherwise it just shuts down!

- Example: [http://127.0.0.1/index/api/restartServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/restartServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "msg": "MediaServer will reboot in on 1 second" # the message is in Chinese on Windows
  }
  ```

### 6. `/index/api/getMediaList`

- Function: Get the stream list, with optional filter parameters. Each protocol of the same stream is a separate item

- Example: [http://127.0.0.1/index/api/getMediaList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getMediaList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                      Description                       |
  | :-------: | :------: | :----------------------------------------------------: |
  |  secret   |    Y     |       API secret (set in the configuration file)       |
  |  schema   |    N     |      Filter by protocol, for example rtsp or rtmp      |
  |   vhost   |    N     | Filter by virtual host, for example `__defaultVhost__` |
  |    app    |    N     |          Filter by app name, for example live          |
  |  stream   |    N     |         Filter by stream ID, for example test          |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "aliveSecond": 8, # time alive, in seconds
        "app": "live", # app name
        "bytesSpeed": 13193, # data rate, in byte/s
        "createStamp": 1798137097, # GMT Unix timestamp, in seconds
        "isRecordingHLS": true, # whether HLS is being recorded
        "isRecordingMP4": false, # whether MP4 is being recorded
        "originSock": { # network information of the origin, may be null
          "identifier": "2-26",
          "local_ip": "127.0.0.1",
          "local_port": 1935,
          "peer_ip": "127.0.0.1",
          "peer_port": 59720
        },
        "originType": 1, # origin type, unknown = 0,rtmp_push=1,rtsp_push=2,rtp_push=3,pull=4,ffmpeg_pull=5,mp4_vod=6,device_chn=7,rtc_push=8,srt_push=9
        "originTypeStr": "rtmp_push",
        "originUrl": "rtmp://__defaultVhost__/live/test", # URL of the origin
        "params": "", # parameters in the origin URL
        "readerCount": 0, # viewer count of this protocol
        "schema": "rtsp", # protocol
        "stream": "test", # stream ID
        "totalBytes": 109175, # total amount of data, in bytes
        "totalReaderCount": 0, # total viewer count, including hls/rtsp/rtmp/http-flv/ws-flv
        "tracks": [ # audio and video tracks
          {
            "channels": 1, # number of audio channels
            "codec_id": 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4, Opus = 5 and so on
            "codec_id_name": "mpeg4-generic", # codec name
            "codec_type": 1, # Video = 0, Audio = 1
            "duration": 8127, # total duration, in ms
            "frames": 352, # total number of received frames
            "loss": -1.0, # packet loss rate, -1 when there are no loss statistics
            "ready": true, # whether the track is ready
            "sample_bit": 16, # audio sample bits
            "sample_rate": 44100 # audio sample rate
          },
          {
            "codec_id": 0,
            "codec_id_name": "H264",
            "codec_type": 0,
            "duration": 8121,
            "fps": 25.0, # video fps
            "frames": 207,
            "gop_interval_ms": 2001, # GOP interval, in ms
            "gop_size": 50, # GOP size, in frames
            "height": 240, # video height
            "key_frames": 6, # total number of received key frames
            "loss": -1.0,
            "ready": true,
            "width": 320 # video width
          }
        ],
        "vhost": "__defaultVhost__" # virtual host name
      }
    ]
  }
  ```

  When no stream matches, the response has no `data` field. When several streams match, the `tracks` of some items have no `loss` field. If you need the packet loss rate, filter down to a single stream.

### 7. `/index/api/close_stream`(Deprecated, please use the `close_streams` API instead)

- Function: Close a stream (all types of streams can be closed now)

- Example: [http://127.0.0.1/index/api/close_stream?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=0&force=1](http://127.0.0.1/index/api/close_stream?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=0&force=1)

- Parameters:

  | Parameter | Required |                           Description                           |
  | :-------: | :------: | :-------------------------------------------------------------: |
  |  secret   |    Y     |           API secret (set in the configuration file)            |
  |  schema   |    Y     |               Protocol, for example rtsp or rtmp                |
  |   vhost   |    Y     |          Virtual host, for example `__defaultVhost__`           |
  |    app    |    Y     |                   App name, for example live                    |
  |  stream   |    Y     |                   Stream ID, for example test                   |
  |   force   |    N     | Whether to force the close (close even if somebody is watching) |

- Response:

  ```json
  {
    "code": 0, # -1 when the close fails
    "result": 0, # 0: success, -1: close failed
    "msg": "success" # "close failed" when the close fails
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 8. `/index/api/close_streams`

- Function: Close streams (all types of streams can be closed now)

- Example: [http://127.0.0.1/index/api/close_streams?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=0&force=1](http://127.0.0.1/index/api/close_streams?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=0&force=1)

- Parameters:

  | Parameter | Required |                           Description                           |
  | :-------: | :------: | :-------------------------------------------------------------: |
  |  secret   |    Y     |           API secret (set in the configuration file)            |
  |  schema   |    N     |               Protocol, for example rtsp or rtmp                |
  |   vhost   |    N     |          Virtual host, for example `__defaultVhost__`           |
  |    app    |    N     |                   App name, for example live                    |
  |  stream   |    N     |                   Stream ID, for example test                   |
  |   force   |    N     | Whether to force the close (close even if somebody is watching) |

- Response:

  ```json
  {
    "code": 0,
    "count_hit": 1,  # number of streams that match the filter
    "count_closed": 1 # number of streams for which a close was started
  }
  ```

  The close runs asynchronously, and `count_closed` is the same as `count_hit`. With `force=0`, streams that somebody is watching are not actually closed. If you omit all filter parameters, the call applies to all streams.

### 9. `/index/api/getAllSession`

- Function: Get the list of all sessions (information about all client connections, both TCP and UDP)

- Example: [http://127.0.0.1/index/api/getAllSession?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getAllSession?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter  | Required |                           Description                            |
  | :--------: | :------: | :--------------------------------------------------------------: |
  |   secret   |    Y     |            API secret (set in the configuration file)            |
  | local_port |    N     | Filter by local port, for example 554 to filter RTSP connections |
  |  peer_ip   |    N     |                       Filter by client IP                        |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "id": "2-26",  # unique ID of this connection
        "identifier": "2-26",
        "local_ip": "127.0.0.1",  # IP of the local network card
        "local_port": 1935, # local port (this is an RTMP player or publisher)
        "peer_ip": "127.0.0.1",   # client IP
        "peer_port": 59720, # client port
        "type": "tcp", # tcp or udp
        "typeid": "mediakit::RtmpSession"  # client session type
      }
    ]
  }
  ```

### 10. `/index/api/kick_session`

- Function: Close a connection, for example an RTSP or RTMP player

- Example: [http://127.0.0.1/index/api/kick_session?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=2-26](http://127.0.0.1/index/api/kick_session?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=2-26)

- Parameters:

  | Parameter | Required |                               Description                               |
  | :-------: | :------: | :---------------------------------------------------------------------: |
  |  secret   |    Y     |               API secret (set in the configuration file)                |
  |    id     |    Y     | Unique ID of the client, you can get it with the getAllSession endpoint |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  If the target does not exist, it returns `{"code": -1, "msg": "can not find the target"}`.

### 11. `/index/api/kick_sessions`

- Function: Close connections in a batch, for example RTSP or RTMP players

- Example: [http://127.0.0.1/index/api/kick_sessions?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&local_port=554](http://127.0.0.1/index/api/kick_sessions?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&local_port=554)

- Parameters:

  | Parameter  | Required |                           Description                            |
  | :--------: | :------: | :--------------------------------------------------------------: |
  |   secret   |    Y     |            API secret (set in the configuration file)            |
  | local_port |    N     | Filter by local port, for example 554 to filter RTSP connections |
  |  peer_ip   |    N     |                       Filter by client IP                        |

- Response:

  ```json
  {
    "code": 0,
    "count_hit": 1 # number of clients that match the filter
  }
  ```

  If you omit both filter parameters, all connections are closed except the one of this HTTP request.

### 12. `/index/api/addStreamProxy`

- Function: Add a pull proxy at runtime. It supports rtsp/rtmp/hls/http-ts/http-flv, plus srt (requires `ENABLE_SRT`) and webrtc (requires `ENABLE_WEBRTC`)

- Example: [http://127.0.0.1/index/api/addStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=proxy&stream=0&url=rtmp://127.0.0.1/live/test](http://127.0.0.1/index/api/addStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=proxy&stream=0&url=rtmp://127.0.0.1/live/test)

- Parameters:

  |     Parameter      |   Type   |                                                           Description                                                           | Required |
  | :----------------: | :------: | :-----------------------------------------------------------------------------------------------------------------------------: | :------: |
  |       secret       | `string` |                                           API secret (set in the configuration file)                                            |    Y     |
  |       vhost        | `string` |                                 Virtual host of the new stream, for example `__defaultVhost__`                                  |    Y     |
  |        app         | `string` |                                          App name of the new stream, for example live                                           |    Y     |
  |       stream       | `string` |                                          Stream ID of the new stream, for example test                                          |    Y     |
  |        url         | `string` |                                      URL to pull, for example `rtmp://127.0.0.1/live/test`                                      |    Y     |
  |    retry_count     |  `int`   |                                 Number of pull retries, the default -1 means unlimited retries                                  |    N     |
  |       force        |  `bool`  | If 1, the proxy is kept and success is returned even when the first pull fails. It then keeps retrying according to retry_count |    N     |
  |      rtp_type      |  `int`   |                                 Transport for RTSP pull, 0: tcp (default), 1: udp, 2: multicast                                 |    N     |
  |    timeout_sec     | `float`  |                                      Timeout of the pull handshake, in seconds, default 10                                      |    N     |
  |    `enable_hls`    |  `bool`  |                                                Whether to convert to hls-mpegts                                                 |    N     |
  | `enable_hls_fmp4`  |  `bool`  |                                                 Whether to convert to hls-fmp4                                                  |    N     |
  |    `enable_mp4`    |  `bool`  |                                                 Whether to allow MP4 recording                                                  |    N     |
  |   `enable_rtsp`    |  `bool`  |                                                Whether to convert to rtsp/webrtc                                                |    N     |
  |   `enable_rtmp`    |  `bool`  |                                                 Whether to convert to rtmp/flv                                                  |    N     |
  |    `enable_ts`     |  `bool`  |                                               Whether to convert to http-ts/ws-ts                                               |    N     |
  |   `enable_fmp4`    |  `bool`  |                                             Whether to convert to http-fmp4/ws-fmp4                                             |    N     |
  |    `hls_demand`    |  `bool`  |                                     Whether to generate hls only when somebody is watching                                      |    N     |
  |   `rtsp_demand`    |  `bool`  |                                     Whether to generate rtsp only when somebody is watching                                     |    N     |
  |   `rtmp_demand`    |  `bool`  |                                     Whether to generate rtmp only when somebody is watching                                     |    N     |
  |    `ts_demand`     |  `bool`  |                                      Whether to generate ts only when somebody is watching                                      |    N     |
  |   `fmp4_demand`    |  `bool`  |                                     Whether to generate fmp4 only when somebody is watching                                     |    N     |
  |   `enable_audio`   |  `bool`  |                                         Whether to enable audio in protocol conversion                                          |    N     |
  |  `add_mute_audio`  |  `bool`  |                         Whether to add a silent AAC track in protocol conversion when there is no audio                         |    N     |
  |  `mp4_save_path`   | `string` |                                   Root directory for MP4 recordings, empty means the default                                    |    N     |
  |  `mp4_max_second`  |  `int`   |                                          Length of each recorded MP4 file, in seconds                                           |    N     |
  |  `mp4_as_player`   |  `bool`  |                                  Whether MP4 recording counts as a viewer in the viewer count                                   |    N     |
  |  `hls_save_path`   | `string` |                                      Root directory for HLS files, empty means the default                                      |    N     |
  |   `modify_stamp`   |  `int`   |                      Timestamp type (0: absolute timestamp / 1: system timestamp / 2: relative timestamp)                       |    N     |
  |    `auto_close`    |  `bool`  |             Whether to close the stream automatically when nobody is watching (the no-viewer hook is not triggered)             |    N     |
  | `continue_push_ms` |  `int`   |                                     Delay for continuing to push after a disconnect, in ms                                      |    N     |
  | `paced_sender_ms`  |  `int`   |                                      Timer interval of paced sending, in ms, 0 disables it                                      |    N     |
  |  `stream_replace`  | `string` |                                  Replace the stream ID of the generated stream with this value                                  |    N     |
  |       schema       | `string` |          Protocol for an http(s) pull: `hls`, `ts` or `flv`, for cases where the URL suffix does not tell the protocol          |    N     |
  |     rtsp_user      | `string` |                              RTSP authentication user name (a user name in the URL takes priority)                              |    N     |
  |      rtsp_pwd      | `string` |                                                  RTSP authentication password                                                   |    N     |
  |    rtsp_pwd_md5    |  `bool`  |                                       Whether rtsp_pwd is `md5(username:realm:password)`                                        |    N     |
  |   rtsp_beat_type   |  `int`   |                          RTSP heartbeat mode, 0: send both, 1: RTCP heartbeat, 2: signaling heartbeat                           |    N     |
  |     rtsp_speed     | `float`  |                                                 Playback speed of the RTSP pull                                                 |    N     |
  |     play_track     |  `int`   |                                  Track to pull over RTSP, 0: not specified, 1: video, 2: audio                                  |    N     |
  |  beat_interval_ms  |  `int`   |                                        RTSP/RTMP heartbeat interval, in ms, default 5000                                        |    N     |
  |  media_timeout_ms  |  `int`   |                                      Timeout for receiving media data, in ms, default 5000                                      |    N     |
  |    net_adapter     | `string` |                                         IP of the local network card used for the pull                                          |    N     |
  |     proxy_url      | `string` |                                     HTTP proxy address, used for hls/http-ts/http-flv pulls                                     |    N     |
  |   custom_header    | `string` |                 Custom rtsp/http request headers, format `k1=v1&k2=v2` (URL-encode it when you put it in a URL)                 |    N     |
  |      latency       |  `int`   |                                                     SRT pull latency, in ms                                                     |    N     |
  |     passPhrase     | `string` |                                   SRT pull passphrase (the parameter name is case-sensitive)                                    |    N     |
  |  wait_track_ready  |  `bool`  |                        Whether the pull only counts as successful after all tracks are ready, default 0                         |    N     |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "key": "__defaultVhost__/proxy/0"  # unique identifier of the stream
    }
  }
  ```

  When you omit the protocol conversion parameters (`modify_stamp`, `enable_*`, `*_demand`, `mp4_*`, `hls_save_path`, `auto_close` and so on), the values of the `[protocol]` section in the configuration file apply.

  If the stream already exists, it returns `{"code": -1, "msg": "This stream already exists"}`. If the pull fails, it returns `code` -1, and `msg` is the reason.

### 13. `/index/api/delStreamProxy (Can also be replaced with the close_streams interface after successful stream registration)`

- Function: Close a pull proxy

- Example: [http://127.0.0.1/index/api/delStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/proxy/0](http://127.0.0.1/index/api/delStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/proxy/0)

- Parameters:

  | Parameter | Required |                   Description                   |
  | :-------: | :------: | :---------------------------------------------: |
  |  secret   |    Y     |   API secret (set in the configuration file)    |
  |    key    |    Y     | The key returned by the addStreamProxy endpoint |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # whether it succeeded
    }
  }
  ```

### 14. `/index/api/addFFmpegSource`

- Function: Add a pull proxy that forks an FFmpeg process. It supports any protocol

- Example: [http://127.0.0.1/index/api/addFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&src_url=rtmp://127.0.0.1/live/test&dst_url=rtmp://127.0.0.1/live/ff&timeout_ms=10000&ffmpeg_cmd_key=ffmpeg.cmd](http://127.0.0.1/index/api/addFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&src_url=rtmp://127.0.0.1/live/test&dst_url=rtmp://127.0.0.1/live/ff&timeout_ms=10000&ffmpeg_cmd_key=ffmpeg.cmd)

- Parameters:

  |   Parameter    | Required |                                                                              Description                                                                               |
  | :------------: | :------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |     secret     |    Y     |                                                               API secret (set in the configuration file)                                                               |
  |    src_url     |    Y     |                                           URL that FFmpeg pulls from, any protocol or format (as long as FFmpeg supports it)                                           |
  |    dst_url     |    Y     | URL that FFmpeg pushes to, usually this server itself, for example `rtmp://127.0.0.1/live/stream_from_ffmpeg`. A push to the local machine only supports rtmp/rtsp/srt |
  |   timeout_ms   |    Y     |                                                             Timeout for the FFmpeg push to succeed, in ms                                                              |
  |   enable_hls   |    N     |                                                               Whether to enable HLS recording, default 0                                                               |
  |   enable_mp4   |    N     |                                                               Whether to enable MP4 recording, default 0                                                               |
  | ffmpeg_cmd_key |    N     |                 Key of the FFmpeg command template in the configuration file (not the template itself). Empty means the default template: `ffmpeg.cmd`                 |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "key": "e687150402f46ef0d2b1b015e674279d"  # unique key (MD5 of dst_url)
    }
  }
  ```

  If you add the same `dst_url` again, the existing key is returned.

### 15. `/index/api/delFFmpegSource (Can also be replaced with the close_streams interface after successful stream registration)`

- Function: Close an FFmpeg pull proxy

- Example: [http://127.0.0.1/index/api/delFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=e687150402f46ef0d2b1b015e674279d](http://127.0.0.1/index/api/delFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=e687150402f46ef0d2b1b015e674279d)

- Parameters:

  | Parameter | Required |                   Description                    |
  | :-------: | :------: | :----------------------------------------------: |
  |  secret   |    Y     |    API secret (set in the configuration file)    |
  |    key    |    Y     | The key returned by the addFFmpegSource endpoint |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # whether it succeeded
    }
  }
  ```

### 16. `/index/api/isMediaOnline (Deprecated, please use getMediaList API instead)`

- Function: Check whether a live stream is online

- Example: [http://127.0.0.1/index/api/isMediaOnline?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/isMediaOnline?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                 Description                  |
  | :-------: | :------: | :------------------------------------------: |
  |  secret   |    Y     |  API secret (set in the configuration file)  |
  |  schema   |    Y     |      Protocol, for example rtsp or rtmp      |
  |   vhost   |    Y     | Virtual host, for example `__defaultVhost__` |
  |    app    |    Y     |          App name, for example live          |
  |  stream   |    Y     |         Stream ID, for example test          |

- Response:

  ```json
  {
    "code": 0,
    "online": true # whether the stream is online
  }
  ```

### 17. `/index/api/getMediaInfo (Deprecated, please use getMediaList API instead)`

- Function: Get information about a stream. The fields are the same as those of one item in the getMediaList list

- Example: [http://127.0.0.1/index/api/getMediaInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/getMediaInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                 Description                  |
  | :-------: | :------: | :------------------------------------------: |
  |  secret   |    Y     |  API secret (set in the configuration file)  |
  |  schema   |    Y     |      Protocol, for example rtsp or rtmp      |
  |   vhost   |    Y     | Virtual host, for example `__defaultVhost__` |
  |    app    |    Y     |          App name, for example live          |
  |  stream   |    Y     |         Stream ID, for example test          |

- Response:

  ```json
  {
    "aliveSecond": 8, # time alive, in seconds
    "app": "live", # app name
    "bytesSpeed": 13193, # data rate, in byte/s
    "code": 0,
    "createStamp": 1798137097, # GMT Unix timestamp, in seconds
    "isRecordingHLS": true, # whether HLS is being recorded
    "isRecordingMP4": false, # whether MP4 is being recorded
    "originSock": { # network information of the origin, may be null
      "identifier": "2-26",
      "local_ip": "127.0.0.1",
      "local_port": 1935,
      "peer_ip": "127.0.0.1",
      "peer_port": 59720
    },
    "originType": 1, # origin type, unknown = 0,rtmp_push=1,rtsp_push=2,rtp_push=3,pull=4,ffmpeg_pull=5,mp4_vod=6,device_chn=7,rtc_push=8,srt_push=9
    "originTypeStr": "rtmp_push",
    "originUrl": "rtmp://__defaultVhost__/live/test", # URL of the origin
    "params": "", # parameters in the origin URL
    "readerCount": 0, # viewer count of this protocol
    "schema": "rtsp", # protocol
    "stream": "test", # stream ID
    "totalBytes": 109175, # total amount of data, in bytes
    "totalReaderCount": 0, # total viewer count, including hls/rtsp/rtmp/http-flv/ws-flv
    "tracks": [ # audio and video tracks
      {
        "channels": 1, # number of audio channels
        "codec_id": 2, # H264 = 0, H265 = 1, AAC = 2, G711A = 3, G711U = 4, Opus = 5 and so on
        "codec_id_name": "mpeg4-generic", # codec name
        "codec_type": 1, # Video = 0, Audio = 1
        "duration": 8127, # total duration, in ms
        "frames": 352, # total number of received frames
        "loss": -1.0, # packet loss rate, -1 when there are no loss statistics
        "ready": true, # whether the track is ready
        "sample_bit": 16, # audio sample bits
        "sample_rate": 44100 # audio sample rate
      },
      {
        "codec_id": 0,
        "codec_id_name": "H264",
        "codec_type": 0,
        "duration": 8121,
        "fps": 25.0, # video fps
        "frames": 207,
        "gop_interval_ms": 2001, # GOP interval, in ms
        "gop_size": 50, # GOP size, in frames
        "height": 240, # video height
        "key_frames": 6, # total number of received key frames
        "loss": -1.0,
        "ready": true,
        "width": 320 # video width
      }
    ],
    "vhost": "__defaultVhost__" # virtual host name
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 18. `/index/api/getRtpInfo`

- Function: Get information about the RTP publisher of a stream in the RTP proxy. Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).

- Example: [http://127.0.0.1/index/api/getRtpInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=1A2B3C4D](http://127.0.0.1/index/api/getRtpInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=1A2B3C4D)

- Parameters:

  | Parameter | Required |                                         Description                                          |
  | :-------: | :------: | :------------------------------------------------------------------------------------------: |
  |  secret   |    Y     |                          API secret (set in the configuration file)                          |
  | stream_id |    Y     | The RTP ssrc as a hexadecimal string, or the stream ID (given to the openRtpServer endpoint) |
  |   vhost   |    N     |                           Virtual host, default `__defaultVhost__`                           |
  |    app    |    N     |                                    App name, default rtp                                     |

- Response:

  ```json
  {
    "code": 0,
    "exist": true, # whether it exists. If false, the fields below are absent
    "identifier": "1A2B3C4D", # unique identifier of the connection
    "local_ip": "127.0.0.1", # IP of the local network card that listens
    "local_port": 10000,
    "peer_ip": "127.0.0.1", # IP of the publisher
    "peer_port": 54000 # client port
  }
  ```

### 19. `/index/api/getMp4RecordFile`

- Function: Search the file system and get the list of recording files or date folders of a stream. The endpoint is actually registered as `getMP4RecordFile` (endpoint names are matched without regard to case)

- Example: [http://127.0.0.1/index/api/getMp4RecordFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=ss&period=2020-01](http://127.0.0.1/index/api/getMp4RecordFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=ss&period=2020-01)

- Parameters:

  |    Parameter    | Required |                                                                                                      Description                                                                                                       |
  | :-------------: | :------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |     secret      |    Y     |                                                                                       API secret (set in the configuration file)                                                                                       |
  |      vhost      |    Y     |                                                                                            Virtual host name of the stream                                                                                             |
  |       app       |    Y     |                                                                                                 App name of the stream                                                                                                 |
  |     stream      |    Y     |                                                                                                       Stream ID                                                                                                        |
  |     period      |    N     | Recording date of the stream, in the format 2020-02-01. If it is not a full date, the recording folders are searched by prefix. Otherwise the files of that date are listed. If omitted, all date folders are returned |
  | customized_path |    N     |                                              Custom root directory to search, the same as customized_path of startRecord, default is the setting `protocol.mp4_save_path`                                              |

- Response:

  ```json
  # search the folder list (prefix match): period = 2020-01
  {
    "code": 0,
    "data": {
      "paths": [ "2020-01-25", "2020-01-24" ],
      "rootPath": "/path/to/mp4_root/record/live/ss/"
    }
  }

  # search the MP4 file list: period = 2020-01-24
  {
    "code": 0,
    "data": {
      "paths": [
        "2020-01-24-22-20-30-0.mp4",
        "2020-01-24-22-13-12-0.mp4"
      ],
      "rootPath": "/path/to/mp4_root/record/live/ss/2020-01-24/"
    }
  }
  ```

  When virtual hosts are enabled (`general.enableVhost=1`), `rootPath` also contains the vhost directory.

### 20. `/index/api/startRecord`

- Function: Start recording HLS or MP4 (with `type` 3 or 4, it enables the http-fmp4 or http-ts live muxer and creates no recording files)

- Example: [http://127.0.0.1/index/api/startRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/startRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  |    Parameter    | Required |                              Description                               |  Type  |
  | :-------------: | :------: | :--------------------------------------------------------------------: | :----: |
  |     secret      |    Y     |               API secret (set in the configuration file)               | string |
  |      type       |    Y     |         0 is hls, 1 is mp4, 2 is hls-fmp4, 3 is fmp4, 4 is ts          |  int   |
  |      vhost      |    Y     |              Virtual host, for example `__defaultVhost__`              | string |
  |       app       |    Y     |                       App name, for example live                       | string |
  |     stream      |    Y     |                      Stream ID, for example test                       | string |
  | customized_path |    N     |  Root directory for the recording, empty means the default directory   | string |
  |   max_second    |    N     | Length of each MP4 recording file, in seconds, 0 means use the setting |  int   |

- Response:

  ```json
  {
    "code": 0, # -1 on failure
    "msg": "success", # "start record failed" on failure
    "result": true # whether it succeeded
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 21. `/index/api/stopRecord`

- Function: Stop recording a stream

- Example: [http://127.0.0.1/index/api/stopRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/stopRecord?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                      Description                      |
  | :-------: | :------: | :---------------------------------------------------: |
  |  secret   |    Y     |      API secret (set in the configuration file)       |
  |   type    |    Y     | 0 is hls, 1 is mp4, 2 is hls-fmp4, 3 is fmp4, 4 is ts |
  |   vhost   |    Y     |     Virtual host, for example `__defaultVhost__`      |
  |    app    |    Y     |              App name, for example live               |
  |  stream   |    Y     |              Stream ID, for example test              |

- Response:

  ```json
  {
    "code": 0, # -1 on failure
    "msg": "success", # "stop record failed" on failure
    "result": true # whether it succeeded
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 22. `/index/api/isRecording`

- Function: Get the recording status of a stream

- Example: [http://127.0.0.1/index/api/isRecording?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/isRecording?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&type=1&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                      Description                      |
  | :-------: | :------: | :---------------------------------------------------: |
  |  secret   |    Y     |      API secret (set in the configuration file)       |
  |   type    |    Y     | 0 is hls, 1 is mp4, 2 is hls-fmp4, 3 is fmp4, 4 is ts |
  |   vhost   |    Y     |     Virtual host, for example `__defaultVhost__`      |
  |    app    |    Y     |              App name, for example live               |
  |  stream   |    Y     |              Stream ID, for example test              |

- Response:

  ```json
  {
    "code": 0,
    "status": true # false: not recording, true: recording
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 23. `/index/api/getSnap`

- Function: Get a snapshot, or take a new one and return it

- Example: [http://127.0.0.1/index/api/getSnap?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&url=rtmp://127.0.0.1/live/test&timeout_sec=10&expire_sec=30](http://127.0.0.1/index/api/getSnap?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&url=rtmp://127.0.0.1/live/test&timeout_sec=10&expire_sec=30)

- Parameters:

  |  Parameter  | Required |                                                                                                                                             Description                                                                                                                                             |
  | :---------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                                                                                                             API secret (set in the configuration file)                                                                                                                              |
  |     url     |    Y     |                                                                                                               URL to take the snapshot from, on the local machine or on a remote host                                                                                                               |
  | timeout_sec |    Y     |                                                                                                  Timeout for a failing snapshot, in seconds, so that FFmpeg does not wait for the snapshot forever                                                                                                  |
  | expire_sec  |    Y     |                                                                                                 Expiry time of a snapshot, in seconds. A snapshot taken within this time is returned from the cache                                                                                                 |
  |    async    |    N     | Default 0 is off, 1 is on. Takes the snapshot asynchronously with the built-in decoder of zlm (requires `ENABLE_FFMPEG`). It only works for local streams (the URL host is `127.0.0.1` or `localhost`, or the URL has the parameter `self=1`). Otherwise an FFmpeg process still takes the snapshot |
  |    force    |    N     |                                                               Default 0 is off, 1 is on. Skips the cache, takes a new snapshot and returns it, and does not update the cache. `expire_sec` has no effect then, but is still required                                                                |

- Response:

  ```json
  A JPEG image, you can open it directly in a browser
  ```

  Without `force=1`, if the snapshot fails, the endpoint returns the expired old snapshot, or the default image set by `api.defaultSnap`. If no snapshot has succeeded since the server started (or no default image is configured), it returns the FFmpeg error text.

  With `force=1`, a failed snapshot returns an error message in JSON format. It does not return the old snapshot or the default image:

  ```json
  {
    "code": -1,
    "msg": "make snap failed"
  }
  ```

### 24. `/index/api/openRtpServer`

- Function: Create a GB28181 RTP receiving port. If receiving data on this port times out, the port is released automatically (you do not need to call closeRtpServer). Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).

- Example: [http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=test](http://127.0.0.1/index/api/openRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=1&stream_id=test)

- Parameters:

  |  Parameter  | Required |                                                             Description                                                             |
  | :---------: | :------: | :---------------------------------------------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                             API secret (set in the configuration file)                                              |
  |    port     |    Y     |            Receiving port, 0 means a random port (taken from `rtp_proxy.port_range`, the range needs at least 36 ports)             |
  |  stream_id  |    Y     |             Stream ID bound to this port. The port can only create this one stream (instead of several streams by ssrc)             |
  |  tcp_mode   |    N     | 0 udp mode (default), 1 tcp passive mode, 2 tcp active mode (you must then call connectRtpServer). (enable_tcp with 0/1 also works) |
  |    vhost    |    N     |                                              Virtual host, default `__defaultVhost__`                                               |
  |     app     |    N     |                                                        App name, default rtp                                                        |
  | only_track  |    N     |                          0 no restriction (default), 1 audio only, 2 video only (only_audio=1 also works)                           |
  |  local_ip   |    N     |                                  Local IP to listen on, default is the setting `general.listen_ip`                                  |
  | re_use_port |    N     |                                                Whether to reuse the port, default 0                                                 |
  |    ssrc     |    N     |                                    Decimal number. If not 0, only RTP with this ssrc is received                                    |

- Response:

  ```json
  {
    "code": 0,
    "port": 30000 # receiving port, so that you know the random port
  }
  ```

  If the same vhost/app/stream_id was already created, it returns `{"code": -300, "msg": "This stream already exists"}`.

### 25. `/index/api/closeRtpServer`

- Function: Close a GB28181 RTP receiving port. Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).

- Example: [http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test](http://127.0.0.1/index/api/closeRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |
  | stream_id |    Y     |  The stream ID you gave to openRtpServer   |
  |   vhost   |    N     |  Virtual host, default `__defaultVhost__`  |
  |    app    |    N     |           App name, default rtp            |

- Response:

  ```json
  {
    "code": 0,
    "hit": 1 # whether a record was found and closed
  }
  ```

### 26. `/index/api/listRtpServer`

- Function: Get all RTP servers created by the openRtpServer endpoint. Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).

- Example: [http://127.0.0.1/index/api/listRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "app": "rtp",
        "only_track": 0, # 0 no restriction, 1 audio only, 2 video only
        "port": 10000, # bound port
        "ssrc": 0, # ssrc filter, 0 means no filter
        "stream_id": "test", # bound stream ID
        "tcp_mode": 1, # 0 udp, 1 tcp passive, 2 tcp active
        "vhost": "__defaultVhost__"
      }
    ]
  }
  ```

  When there is no RTP server, the response has no `data` field.

### 27. `/index/api/startSendRtp`

- Function: Start an RTP push as a GB28181 client (PS payload by default), over udp or tcp. This endpoint can push rtsp/rtmp and other protocols as ps-rtp. A failed push returns an error. If the push is interrupted later, it is not restarted automatically (the `on_send_rtp_stopped` hook is triggered). Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).
- Example: [http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&ssrc=1&dst_url=127.0.0.1&dst_port=10000&is_udp=0](http://127.0.0.1/index/api/startSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&ssrc=1&dst_url=127.0.0.1&dst_port=10000&is_udp=0)

- Parameters:

  |        Parameter         | Required |                                                                                             Description                                                                                              |
  | :----------------------: | :------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |          secret          |    Y     |                                                                              API secret (set in the configuration file)                                                                              |
  |          vhost           |    Y     |                                                                             Virtual host, for example `__defaultVhost__`                                                                             |
  |           app            |    Y     |                                                                                      App name, for example live                                                                                      |
  |          stream          |    Y     |                                                                                     Stream ID, for example test                                                                                      |
  |           ssrc           |    Y     |                                         ssrc of the pushed RTP (decimal number). With different ssrc values you can push to several servers at the same time                                         |
  |         dst_url          |    Y     |                                                                                       Target IP or domain name                                                                                       |
  |         dst_port         |    Y     |                                                                                             Target port                                                                                              |
  |          is_udp          |    Y     |                                                                                     1 is udp mode, 0 is tcp mode                                                                                     |
  |         src_port         |    N     |                                                                     Local port to use. If 0 or not given, a random port is used                                                                      |
  |            pt            |    N     |                                                                               pt of the sent RTP (uint8_t), default 96                                                                               |
  |           type           |    N     |                                                                        RTP payload type, 0 is es, 1 is ps (default), 2 is ts                                                                         |
  |          use_ps          |    N     |                                                                    Old parameter, when given it overrides type: 1 is ps, 0 is es                                                                     |
  |        only_audio        |    N     |                                           If 1, only audio is sent. If 0 (default), an es payload sends only video, a ps/ts payload sends audio and video                                            |
  |         from_mp4         |    N     |                                                               If 1, the stream lookup may load it from MP4 recordings for VOD playback                                                               |
  |     ssrc_multi_send      |    N     |                                                            Whether the same ssrc may push to several servers at the same time, default 0                                                             |
  |      recv_stream_id      |    N     | If not empty, RTP from the other side is received while sending (two-way talk). The received stream uses this value as its stream ID, with the same vhost and app as the parameters of this endpoint |
  | enable_origin_recv_limit |    N     |                                                         Whether to pause receiving from the source when tcp sending is congested, default 0                                                          |
  |     udp_rtcp_timeout     |    N     |                                              If 1 in udp mode, the push stops when no RTCP RR arrives from the other side for more than 30 s, default 0                                              |
  |      close_delay_ms      |    N     |                                                                          Timeout of the tcp connection, in ms, default 5000                                                                          |

- Response:

  ```json
  {
    "code": 0, # success
    "local_port": 57152 # local port in use
  }
  ```

  On failure, `code` is -1 and `local_port` is 0. If the source stream does not exist, `code` is -500.

#### 27.1. `/index/api/startSendRtpPassive`

- Function: Act as a GB28181 passive TCP server. This endpoint can push rtsp/rtmp and other protocols as ps-rtp in passive mode. When you call it, zlm starts a tcp server and waits for a connection. If nobody connects before the timeout (5 s by default), the server is closed. After a connection is made, zlm pushes to the client. It does not listen again after the connection is closed. With `is_udp=1` it is udp passive mode: zlm waits for the other side to send a packet first, then pushes to the source address of that packet. Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).
- Example: [http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&ssrc=1](http://127.0.0.1/index/api/startSendRtpPassive?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&ssrc=1)

- Parameters:

  |        Parameter         | Required |                                                                                             Description                                                                                              |
  | :----------------------: | :------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |          secret          |    Y     |                                                                              API secret (set in the configuration file)                                                                              |
  |          vhost           |    Y     |                                                                             Virtual host, for example `__defaultVhost__`                                                                             |
  |           app            |    Y     |                                                                                      App name, for example live                                                                                      |
  |          stream          |    Y     |                                                                                     Stream ID, for example test                                                                                      |
  |           ssrc           |    Y     |                                         ssrc of the pushed RTP (decimal number). With different ssrc values you can push to several servers at the same time                                         |
  |          is_udp          |    N     |                                                                        0 is tcp passive mode (default), 1 is udp passive mode                                                                        |
  |         src_port         |    N     |                                                                     Local port to use. If 0 or not given, a random port is used                                                                      |
  |            pt            |    N     |                                                                               pt of the sent RTP (uint8_t), default 96                                                                               |
  |           type           |    N     |                                                                        RTP payload type, 0 is es, 1 is ps (default), 2 is ts                                                                         |
  |          use_ps          |    N     |                                                                    Old parameter, when given it overrides type: 1 is ps, 0 is es                                                                     |
  |        only_audio        |    N     |                                           If 1, only audio is sent. If 0 (default), an es payload sends only video, a ps/ts payload sends audio and video                                            |
  |         from_mp4         |    N     |                                                               If 1, the stream lookup may load it from MP4 recordings for VOD playback                                                               |
  |     ssrc_multi_send      |    N     |                                                            Whether the same ssrc may push to several servers at the same time, default 0                                                             |
  |      recv_stream_id      |    N     | If not empty, RTP from the other side is received while sending (two-way talk). The received stream uses this value as its stream ID, with the same vhost and app as the parameters of this endpoint |
  | enable_origin_recv_limit |    N     |                                                         Whether to pause receiving from the source when tcp sending is congested, default 0                                                          |
  |      close_delay_ms      |    N     |                                                      Timeout for waiting for the other side to connect (or send a packet), in ms, default 5000                                                       |
  |     udp_rtcp_timeout     |    N     |                                              If 1 in udp mode, the push stops when no RTCP RR arrives from the other side for more than 30 s, default 0                                              |

- Response:

  ```json
  {
    "code": 0, # success
    "local_port": 57152 # local port in use
  }
  ```

### 28. `/index/api/stopSendRtp`

- Function: Stop a GB28181 ps-rtp push. Requires the CMake option `ENABLE_RTPPROXY` (enabled by default).
- Example: [http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/stopSendRtp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                           Description                            |
  | :-------: | :------: | :--------------------------------------------------------------: |
  |  secret   |    Y     |            API secret (set in the configuration file)            |
  |   vhost   |    Y     |           Virtual host, for example `__defaultVhost__`           |
  |    app    |    Y     |                    App name, for example live                    |
  |  stream   |    Y     |                   Stream ID, for example test                    |
  |   ssrc    |    N     | Stop one RTP push by its ssrc. If empty, all of them are stopped |

- Response:

  ```json
  {
    "code": 0 # success
  }
  ```

  If there is no push to stop, it returns `{"code": -1, "msg": "stopSendRtp failed"}`.

### 29. `/index/api/getStatistic`

- Function: Get the counts of the main objects, mainly used to analyze memory performance
- Example: [http://127.0.0.1/index/api/getStatistic?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/getStatistic?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "Buffer": 262,
      "BufferLikeString": 37,
      "BufferList": 0,
      "BufferRaw": 148,
      "Frame": 34,
      "FrameImp": 16,
      "MediaSource": 7,
      "MultiMediaSourceMuxer": 1,
      "RtmpPacket": 19,
      "RtpPacket": 16,
      "Socket": 26,
      "TcpClient": 0,
      "TcpServer": 21,
      "TcpSession": 2,
      "UdpServer": 7,
      "UdpSession": 0
    }
  }
  ```

### 30. `/index/api/addStreamPusherProxy`

- Function: Add an active push (push a live stream of this server to another server). It supports rtsp/rtmp, plus srt (requires `ENABLE_SRT`) and webrtc (requires `ENABLE_WEBRTC`)

- Example: [http://127.0.0.1/index/api/addStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=`__defaultVhost__`&app=live&stream=test&dst_url=rtmp://127.0.0.1/live/test2](http://127.0.0.1/index/api/addStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtmp&vhost=__defaultVhost__&app=live&stream=test&dst_url=rtmp://127.0.0.1/live/test2)

- Parameters:

  |  Parameter  | Required |                                                                Description                                                                 |
  | :---------: | :------: | :----------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret    |    Y     |                                                 API secret (set in the configuration file)                                                 |
  |   schema    |    Y     | Protocol of the local source stream, it must match dst_url: use rtsp for an rtsp or webrtc push, rtmp for an rtmp push, ts for an srt push |
  |    vhost    |    Y     |                                     Virtual host of the source stream, for example `__defaultVhost__`                                      |
  |     app     |    Y     |                                              App name of the source stream, for example live                                               |
  |   stream    |    Y     |                                                   Stream ID of the stream to relay push                                                    |
  |   dst_url   |    Y     |                                 Target URL of the relay push. If it has parameters, you must URL-escape it                                 |
  | retry_count |    N     |                                     Number of retries when the relay push fails, unlimited by default                                      |
  |  rtp_type   |    N     |                                            Transport for an rtsp push, 0: tcp (default), 1: udp                                            |
  | timeout_sec |    N     |                                              Timeout of the push handshake, in seconds, float                                              |
  |  rtsp_user  |    N     |                                                       RTSP authentication user name                                                        |
  |  rtsp_pwd   |    N     |                                                        RTSP authentication password                                                        |
  | net_adapter |    N     |                                          IP of the local network card used for an rtsp/rtmp push                                           |
  |   latency   |    N     |                                                          SRT push latency, in ms                                                           |
  | passPhrase  |    N     |                                         SRT push passphrase (the parameter name is case-sensitive)                                         |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "key": "rtmp/__defaultVhost__/live/test/b2a58860a8637611d82288ad402b0995"  # unique identifier of the stream
    }
  }
  ```

  If the source stream does not exist or the push fails, `code` is -1. If you add the same source stream and `dst_url` again, the existing key is returned.

### 31. `/index/api/delStreamPusherProxy` (closing the source stream with close_streams also stops the push)

- Function: Close a push

- Example: [http://127.0.0.1/index/api/delStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/`__defaultVhost__`/live/test/b2a58860a8637611d82288ad402b0995](http://127.0.0.1/index/api/delStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/__defaultVhost__/live/test/b2a58860a8637611d82288ad402b0995)

- Parameters:

  | Parameter | Required |                      Description                      |
  | :-------: | :------: | :---------------------------------------------------: |
  |  secret   |    Y     |      API secret (set in the configuration file)       |
  |    key    |    Y     | The key returned by the addStreamPusherProxy endpoint |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "flag": true # whether it succeeded
    }
  }
  ```

### 32. `/index/api/version` (get version information)

- Function: Get version information, such as branch, commit ID and build time

- Example: [http://127.0.0.1/index/api/version?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/version?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter | Required |                Description                 |
  | :-------: | :------: | :----------------------------------------: |
  |  secret   |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "branchName": "master",
      "buildTime": "2026-12-24T10:25:28",
      "commitHash": "0629d2a"
    }
  }
  ```

### 33. `/index/api/getMediaPlayerList`

- Function: Get the list of viewers of a stream

- Example: [http://127.0.0.1/index/api/getMediaPlayerList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/getMediaPlayerList?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter | Required |                 Description                  |
  | :-------: | :------: | :------------------------------------------: |
  |  secret   |    Y     |  API secret (set in the configuration file)  |
  |  schema   |    Y     |      Protocol, for example rtsp or rtmp      |
  |   vhost   |    Y     | Virtual host, for example `__defaultVhost__` |
  |    app    |    Y     |          App name, for example live          |
  |  stream   |    Y     |         Stream ID, for example test          |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "identifier": "20-34",
        "local_ip": "127.0.0.1",
        "local_port": 554,
        "peer_ip": "127.0.0.1",
        "peer_port": 40428,
        "typeid": "mediakit::RtspSession"
      }
    ]
  }
  ```

  If the stream does not exist, it returns `{"code": -500, "msg": "can not find the stream"}`.

### 34. `/index/api/listStreamProxy`

- Function: Get the list of pull proxies (added by `addStreamProxy`)

- Example: [http://127.0.0.1/index/api/listStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listStreamProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                                                      Description                                                      |
  | :-------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |                                      API secret (set in the configuration file)                                       |
  |    key    | `string` |    N     | Return only the proxy with this key. The key is the return value of `addStreamProxy`, e.g. `__defaultVhost__/proxy/0` |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "__defaultVhost__/proxy/0", # Key of the proxy
        "url": "rtmp://127.0.0.1/vod/test", # Pull URL
        "status": 0, # 0: has pulled successfully before; 1: has not succeeded yet
        "status_str": "playing", # Description of the current state
        "liveSecs": 12, # Accumulated duration, in seconds
        "rePullCount": 0, # Number of re-pulls
        "totalReaderCount": 0, # Viewer count
        "bytesSpeed": 12571, # Receive rate, in bytes per second
        "totalBytes": 75670, # Number of bytes received
        "src": {
          "vhost": "__defaultVhost__",
          "app": "proxy",
          "stream": "0",
          "params": ""
        },
        "tracks": [
          {
            "codec_id": 0,
            "codec_id_name": "H264",
            "codec_type": 0, # 0: video, 1: audio
            "ready": true,
            "frames": 301,
            "duration": 11960,
            "width": 320,
            "height": 240,
            "fps": 25.0,
            "key_frames": 7,
            "gop_size": 50,
            "gop_interval_ms": 2004
          }
        ]
      }
    ]
  }
  ```

  - `bytesSpeed` and `totalBytes` are counted only after the first query (the first query returns 0). They reset after a re-pull.
  - After the first successful pull, `status` stays `0`. It does not go back to `1` while reconnecting. To check the current state, look at `status_str` (for example `connecting`, `playing`, `play failed: ...`, `play shutdown: ...`).
  - When there is no proxy, the response has no `data` field. When the given `key` does not exist, `code` is `-400`.

### 35. `/index/api/getProxyInfo`

- Function: Get the information of one pull proxy

- Example: [http://127.0.0.1/index/api/getProxyInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/proxy/0](http://127.0.0.1/index/api/getProxyInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/proxy/0)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  |    key    | `string` |    Y     |   The `key` returned by `addStreamProxy`   |

- Response:

  `data` is a single object. Its fields have the same meaning as in `listStreamProxy`, but it has no `key` field.

  ```json
  {
    "code": 0,
    "data": {
      "url": "rtmp://127.0.0.1/vod/test",
      "status": 0,
      "status_str": "playing",
      "liveSecs": 12,
      "rePullCount": 0,
      "totalReaderCount": 0,
      "bytesSpeed": 12571,
      "totalBytes": 75670,
      "src": {
        "vhost": "__defaultVhost__",
        "app": "proxy",
        "stream": "0",
        "params": ""
      },
      "tracks": [] # Same as listStreamProxy, omitted here
    }
  }
  ```

  When the proxy does not exist, `code` is `-500`.

### 36. `/index/api/listStreamPusherProxy`

- Function: Get the list of push proxies (added by `addStreamPusherProxy`)

- Example: [http://127.0.0.1/index/api/listStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listStreamPusherProxy?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                                        Description                                         |
  | :-------: | :------: | :------: | :----------------------------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |                         API secret (set in the configuration file)                         |
  |    key    | `string` |    N     | Return only the proxy with this key. The key is the return value of `addStreamPusherProxy` |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "rtmp/__defaultVhost__/proxy/test/24876da722a580aa7cf7c9b58ddcf63a",
        "url": "rtmp://127.0.0.1/push/test", # Destination push URL
        "status": 0, # 0: has pushed successfully before; 1: has not pushed successfully yet, or a re-push failed and it is retrying
        "liveSecs": 3, # Accumulated duration, in seconds
        "rePublishCount": 0, # Number of re-pushes
        "bytesSpeed": 14065, # Send rate, in bytes per second
        "totalBytes": 25951, # Number of bytes sent
        "src": {
          "vhost": "__defaultVhost__",
          "app": "proxy",
          "stream": "test",
          "params": ""
        }
      }
    ]
  }
  ```

  `bytesSpeed` and `totalBytes` are counted only after the first query (the first query returns 0). They reset after a re-push.

  When there is no proxy, the response has no `data` field. When the given `key` does not exist, `code` is `-400`.

### 37. `/index/api/getProxyPusherInfo`

- Function: Get the information of one push proxy

- Example: [http://127.0.0.1/index/api/getProxyPusherInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/`__defaultVhost__`/proxy/test/24876da722a580aa7cf7c9b58ddcf63a](http://127.0.0.1/index/api/getProxyPusherInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=rtmp/__defaultVhost__/proxy/test/24876da722a580aa7cf7c9b58ddcf63a)

- Parameters:

  | Parameter |   Type   | Required |                 Description                  |
  | :-------: | :------: | :------: | :------------------------------------------: |
  |  secret   | `string` |    Y     |  API secret (set in the configuration file)  |
  |    key    | `string` |    Y     | The `key` returned by `addStreamPusherProxy` |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "url": "rtmp://127.0.0.1/push/test",
      "status": 0,
      "liveSecs": 3,
      "rePublishCount": 0,
      "bytesSpeed": 14065,
      "totalBytes": 25951,
      "src": {
        "vhost": "__defaultVhost__",
        "app": "proxy",
        "stream": "test",
        "params": ""
      }
    }
  }
  ```

  When the proxy does not exist, `code` is `-500`.

### 38. `/index/api/listFFmpegSource`

- Function: Get the list of FFmpeg pull proxies (added by `addFFmpegSource`)

- Example: [http://127.0.0.1/index/api/listFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listFFmpegSource?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "key": "138ab9b640250174d7efb21bdad4339b", # Can be used with delFFmpegSource
        "src_url": "rtmp://127.0.0.1/vod/test",
        "dst_url": "rtmp://127.0.0.1/ff/test",
        "ffmpeg_cmd_key": "", # Empty means the default template ffmpeg.cmd is used
        "cmd": "/usr/bin/ffmpeg -re -i rtmp://127.0.0.1/vod/test -c:a aac -strict -2 -ar 44100 -ab 48k -c:v libx264 -f flv rtmp://127.0.0.1/ff/test" # The command actually executed
      }
    ]
  }
  ```

  When there is no proxy, the response has no `data` field.

### 39. `/index/api/broadcastMessage`

- Function: Broadcast a text message to the WebRTC players that are watching the given stream (sent over DataChannel). Requires the cmake options `ENABLE_WEBRTC` and `ENABLE_SCTP`

- Example: [http://127.0.0.1/index/api/broadcastMessage?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=live&stream=test&msg=hello](http://127.0.0.1/index/api/broadcastMessage?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=live&stream=test&msg=hello)

- Parameters:

  | Parameter |   Type   | Required |                                             Description                                              |
  | :-------: | :------: | :------: | :--------------------------------------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |                              API secret (set in the configuration file)                              |
  |  schema   | `string` |    Y     | Always set it to `rtsp` (WebRTC playback reads from the rtsp source). Other protocols have no effect |
  |   vhost   | `string` |    Y     |                                Virtual host, e.g. `__defaultVhost__`                                 |
  |    app    | `string` |    Y     |                                        App name, e.g. `live`                                         |
  |  stream   | `string` |    Y     |                                        Stream ID, e.g. `test`                                        |
  |    msg    | `string` |    Y     |                                           Message content                                            |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When the stream does not exist, `code` is `-500`. A successful return does not mean that any player received the message. A player must set up a DataChannel to receive it.

### 40. `/index/api/setStreamSpeed`

- Function: Set the upstream playback speed of a pull proxy. It only works for **rtsp** pull proxies added by `addStreamProxy` (it sends a `PLAY` request with a `Scale` header to the source). For the speed of MP4 VOD playback, use `setRecordSpeed`

- Example: The request header must be `Content-Type: application/json`, and the parameters go in the json body (they can also go in the url)

  ```bash
  curl -X POST http://127.0.0.1/index/api/setStreamSpeed \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","speed":2.0}'
  ```

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  |   vhost   | `string` |    Y     |   Virtual host, e.g. `__defaultVhost__`    |
  |    app    | `string` |    Y     |        App name of the proxy stream        |
  |  stream   | `string` |    Y     |           ID of the proxy stream           |
  |   speed   | `float`  |    Y     |              Speed, e.g. 2.0               |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  When the pull proxy is not found, `code` is `-500`. When the request is not a json request, it returns `-300`. `success` only means that the request was handed to the proxy, not that the source executed it. Calling this API on an rtmp proxy also returns success, but has no effect.

### 41. `/index/api/pauseStream`

- Function: Pause or resume the upstream playback of a pull proxy. It only works for **rtsp and rtmp** pull proxies added by `addStreamProxy`

- Example: The request header must be `Content-Type: application/json`

  ```bash
  curl -X POST http://127.0.0.1/index/api/pauseStream \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","pause":true}'
  ```

- Parameters:

  | Parameter |   Type   | Required |                    Description                    |
  | :-------: | :------: | :------: | :-----------------------------------------------: |
  |  secret   | `string` |    Y     |    API secret (set in the configuration file)     |
  |   vhost   | `string` |    Y     |       Virtual host, e.g. `__defaultVhost__`       |
  |    app    | `string` |    Y     |           App name of the proxy stream            |
  |  stream   | `string` |    Y     |              ID of the proxy stream               |
  |   pause   |  `bool`  |    N     | `true` pauses (default), `false` resumes playback |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  When the pull proxy is not found, `code` is `-500`. `success` only means that the request was handed to the proxy, not that the source executed it.

### 42. `/index/api/seekStream`

- Function: Seek the upstream playback position of a pull proxy. It only works for **rtsp and rtmp** pull proxies added by `addStreamProxy`, and the source must be a VOD stream

- Example: The request header must be `Content-Type: application/json`

  ```bash
  curl -X POST http://127.0.0.1/index/api/seekStream \
    -H 'Content-Type: application/json' \
    -d '{"secret":"035c73f7-bb6b-4889-a715-d9eb2d1925cc","vhost":"__defaultVhost__","app":"proxy","stream":"0","position":10}'
  ```

- Parameters:

  | Parameter |   Type   | Required |                               Description                               |
  | :-------: | :------: | :------: | :---------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |               API secret (set in the configuration file)                |
  |   vhost   | `string` |    Y     |                  Virtual host, e.g. `__defaultVhost__`                  |
  |    app    | `string` |    Y     |                      App name of the proxy stream                       |
  |  stream   | `string` |    Y     |                         ID of the proxy stream                          |
  | position  |  `int`   |    N     | Target position, in **seconds**, default 0 (that is, jump to the start) |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  When the pull proxy is not found, `code` is `-500`. `success` only means that the request was handed to the proxy, not that the source executed it. A position beyond the total duration is limited to the total duration. When an rtmp source has no duration information, it always jumps to 0.

### 43. `/index/api/loadMP4File`

- Function: Load an MP4 file on the server as a VOD stream. Requires the cmake option `ENABLE_MP4`. The stream closes automatically when nobody is watching it for longer than `general.streamNoneReaderDelayMS` (it does not trigger `on_stream_none_reader`). When it does not loop, it is unregistered after it reaches the end of the file

- Example: [http://127.0.0.1/index/api/loadMP4File?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=vod&stream=test&file_path=/path/to/test.mp4](http://127.0.0.1/index/api/loadMP4File?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=vod&stream=test&file_path=/path/to/test.mp4)

- Parameters:

  |  Parameter  |   Type   | Required |                                                                Description                                                                 |
  | :---------: | :------: | :------: | :----------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret    | `string` |    Y     |                                                 API secret (set in the configuration file)                                                 |
  |    vhost    | `string` |    Y     |                                       Virtual host of the generated stream, e.g. `__defaultVhost__`                                        |
  |     app     | `string` |    Y     |                                                      App name of the generated stream                                                      |
  |   stream    | `string` |    Y     |                                                         ID of the generated stream                                                         |
  |  file_path  | `string` |    Y     | Absolute path of the MP4 file. It can also be a directory (the mp4 files in it play in file name order), or several files separated by `;` |
  | file_repeat |  `bool`  |    N     |                        Whether to loop (0/1), default 0. It always loops when the setting `record.fileRepeat` is on                        |
  |   seek_ms   |  `int`   |    N     |                                                      Start position, in milliseconds                                                       |
  |    speed    | `float`  |    N     |                                                    Playback speed, valid range 0.1 ~ 20                                                    |

  The protocol conversion parameters are also supported (`modify_stamp`, `enable_*`, `*_demand`, `mp4_*`, `hls_save_path` and so on, same meaning as in `addStreamProxy`). If you omit them, the values in the `[protocol]` section of the configuration file are used. The differences are that `enable_mp4` defaults to 0, `max_track` defaults to 16, and `auto_close` is always on.

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "duration_ms": 20000 # Total duration, in milliseconds
    }
  }
  ```

  When the file cannot be opened or a stream with the same name already exists, `code` is `-400`.

### 44. `/index/api/startRecordTask`

- Function: Event recording. It goes back over a part of the GOP cache in memory, continues to record for a while, and produces a single MP4 file. Requires the cmake option `ENABLE_MP4`

- Example: [http://127.0.0.1/index/api/startRecordTask?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&path=event.mp4&back_ms=5000&forward_ms=3000](http://127.0.0.1/index/api/startRecordTask?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&path=event.mp4&back_ms=5000&forward_ms=3000)

- Parameters:

  | Parameter  |   Type   | Required |                                                                          Description                                                                          |
  | :--------: | :------: | :------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret   | `string` |    Y     |                                                          API secret (set in the configuration file)                                                           |
  |   vhost    | `string` |    Y     |                                                             Virtual host, e.g. `__defaultVhost__`                                                             |
  |    app     | `string` |    Y     |                                                                           App name                                                                            |
  |   stream   | `string` |    Y     |                                                                           Stream ID                                                                           |
  |    path    | `string` |    Y     | Save path (including the file name). A relative path is under the MP4 recording directory of the stream. A path starting with `/` is used as an absolute path |
  |  back_ms   |  `int`   |    Y     |                                                                  See below, in milliseconds                                                                   |
  | forward_ms |  `int`   |    Y     |                                                                  See below, in milliseconds                                                                   |

  `back_ms`:

  - Greater than 0: go back about `back_ms` milliseconds in the cache. The start point is aligned to a key frame. When the cache is not long enough, the whole cache is used.
  - Equal to 0: record from the most recent key frame in the cache.
  - Less than 0: start recording after a delay of `-back_ms` milliseconds. The start point is the most recent key frame in the cache at that time.

  `forward_ms`:

  - Greater than 0: continue to record for `forward_ms` milliseconds after the start. When `back_ms` is less than or equal to 0, the time counts from the cached key frame.
  - Equal to 0: save only the part taken from the cache.
  - Less than 0: when `back_ms` is greater than 0, cut `-forward_ms` milliseconds from the end of the part taken from the cache (nothing is cut when this exceeds the cached range).
  - When both `back_ms` and `forward_ms` are less than or equal to 0, only an empty file is produced.

  The GOP cache limits how far back you can go: by default only 1 GOP is cached (setting `rtp_proxy.gop_cache`), with at most 1024 frames. To go further back, increase `gop_cache`.

  :::caution
  When `path` is an absolute path, the directory is not restricted. Do not use untrusted input directly as `path`.
  :::

- Response:

  The API returns immediately. The file is complete only after the recording duration has passed. This recording does not trigger `on_record_mp4`.

  ```json
  {
    "code": 0,
    "msg": "",
    "data": {
      "path": "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/event.mp4"
    }
  }
  ```

  When the stream does not exist, `code` is `-500`. When the file cannot be created, it returns `-1`.

### 45. `/index/api/setRecordSpeed`

- Function: Set the playback speed of an MP4 VOD stream. It applies to streams loaded by `loadMP4File` and to recording VOD streams (the app name is `record.appName`, default `record`). It does not apply to live streams or pull proxies. A paused VOD stream also resumes playback

- Example: [http://127.0.0.1/index/api/setRecordSpeed?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=vod&stream=test&speed=2](http://127.0.0.1/index/api/setRecordSpeed?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=vod&stream=test&speed=2)

- Parameters:

  | Parameter |   Type   | Required |                             Description                              |
  | :-------: | :------: | :------: | :------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |              API secret (set in the configuration file)              |
  |  schema   | `string` |    Y     | Any protocol that the stream is registered with, e.g. `rtsp`, `rtmp` |
  |   vhost   | `string` |    Y     |                Virtual host, e.g. `__defaultVhost__`                 |
  |    app    | `string` |    Y     |                               App name                               |
  |  stream   | `string` |    Y     |                              Stream ID                               |
  |   speed   | `float`  |    Y     |                        Speed, range 0.1 ~ 20                         |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  When the stream does not exist, `code` is `-500`. When the speed is out of range or the stream does not support it, `code` is `-1` (`msg` is `set failed`).

### 46. `/index/api/seekRecordStamp`

- Function: Seek the playback position of an MP4 VOD stream. It applies to the same streams as `setRecordSpeed`. A paused VOD stream also resumes playback

- Example: [http://127.0.0.1/index/api/seekRecordStamp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=`__defaultVhost__`&app=vod&stream=test&stamp=5000](http://127.0.0.1/index/api/seekRecordStamp?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&schema=rtsp&vhost=__defaultVhost__&app=vod&stream=test&stamp=5000)

- Parameters:

  | Parameter |   Type   | Required |                             Description                              |
  | :-------: | :------: | :------: | :------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |              API secret (set in the configuration file)              |
  |  schema   | `string` |    Y     | Any protocol that the stream is registered with, e.g. `rtsp`, `rtmp` |
  |   vhost   | `string` |    Y     |                Virtual host, e.g. `__defaultVhost__`                 |
  |    app    | `string` |    Y     |                               App name                               |
  |  stream   | `string` |    Y     |                              Stream ID                               |
  |   stamp   |  `int`   |    Y     |      Target position, time from the start, in **milliseconds**       |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "result": 0
  }
  ```

  When the stream does not exist, `code` is `-500`. When the position exceeds the total duration or the stream does not support it, `code` is `-1` (`msg` is `seek failed`).

### 47. `/index/api/deleteRecordDirectory`

- Function: Delete MP4 recording files or directories of the given stream

- Example: [http://127.0.0.1/index/api/deleteRecordDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&period=2020-01-01](http://127.0.0.1/index/api/deleteRecordDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&period=2020-01-01)

- Parameters:

  |    Parameter    |   Type   | Required |                                                                   Description                                                                    |
  | :-------------: | :------: | :------: | :----------------------------------------------------------------------------------------------------------------------------------------------: |
  |     secret      | `string` |    Y     |                                                    API secret (set in the configuration file)                                                    |
  |      vhost      | `string` |    Y     |                                                      Virtual host, e.g. `__defaultVhost__`                                                       |
  |       app       | `string` |    Y     |                                                                     App name                                                                     |
  |     stream      | `string` |    Y     |                                                                    Stream ID                                                                     |
  |     period      | `string` |    N     |                                                      Date directory name, e.g. `2020-01-01`                                                      |
  |      name       | `string` |    N     | Delete only the given file. The path is relative to the `period` directory (without `period`, relative to the recording directory of the stream) |
  | customized_path | `string` |    N     |                               Root directory where recordings are saved. Leave empty to use the default directory                                |

  :::caution
  When you pass neither `period` nor `name`, the whole recording directory of the stream is deleted. Deleted data cannot be recovered. Validate the parameters first, and do not pass end user input directly to this API.
  :::

- Response:

  ```json
  {
    "code": 0,
    "path": "/path/to/ZLMediaKit/release/linux/Debug/mp4_root/record/live/test/2020-01-01/" # The deleted path
  }
  ```

  When the deletion fails (for example the path does not exist), `code` is `-1`. When you do not pass `name` and the stream is recording MP4, only the finished files are deleted. The directory and the temporary file being written are kept.

### 48. `/index/api/deleteSnapDirectory`

- Function: Delete the `vhost/app/stream/` directory, or a file in it, under the snapshot root directory (`api.snapRoot`). Note that snapshots made by `getSnap` are saved in a directory named after the MD5 of the url, which is not part of this directory structure

- Example: [http://127.0.0.1/index/api/deleteSnapDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/deleteSnapDirectory?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter |   Type   | Required |                           Description                           |
  | :-------: | :------: | :------: | :-------------------------------------------------------------: |
  |  secret   | `string` |    Y     |           API secret (set in the configuration file)            |
  |   vhost   | `string` |    Y     |              Virtual host, e.g. `__defaultVhost__`              |
  |    app    | `string` |    Y     |                            App name                             |
  |  stream   | `string` |    Y     |                            Stream ID                            |
  |   file    | `string` |    N     | File name. If not passed, the whole stream directory is deleted |

  :::caution
  Deleted data cannot be recovered. Validate the parameters first, and do not pass end user input directly to this API.
  :::

- Response:

  ```json
  {
    "code": 0 # Also returns 0 when the target does not exist
  }
  ```

### 49. `/index/api/downloadFile`

- Function: Download a file from the server. Only files under `api.downloadRoot` can be downloaded (default `./www`, relative to the directory of the executable, separate several directories with `;`). `Range` requests are supported. This setting cannot be changed with `setServerConfig`

- Example: [http://127.0.0.1/index/api/downloadFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&file_path=/path/to/ZLMediaKit/release/linux/Debug/www/test.mp4&save_name=test.mp4](http://127.0.0.1/index/api/downloadFile?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&file_path=/path/to/ZLMediaKit/release/linux/Debug/www/test.mp4&save_name=test.mp4)

- Parameters:

  | Parameter |   Type   | Required |                                                   Description                                                    |
  | :-------: | :------: | :------: | :--------------------------------------------------------------------------------------------------------------: |
  |  secret   | `string` |    N     | API secret. When it is correct, the file is downloaded directly. Otherwise authentication follows the rule below |
  | file_path | `string` |    Y     |       Absolute file path. It must start with one of the `downloadRoot` directories and cannot contain `..`       |
  | save_name | `string` |    N     |                                      File name used when the browser saves                                       |

  When a correct `secret` is not provided, authentication is done by the `on_http_access` hook.

  :::caution
  If hooks are not enabled (or `hook.on_http_access` is empty), requests without `secret` can also download. They are limited only by `http.allow_ip_range`. Do not put sensitive files under `downloadRoot`. When you expose the service to others, configure `on_http_access` authentication.
  :::

- Response:

  On success, it returns the file content, with a `Content-Disposition` header if you passed `save_name`. When the path is not valid or authentication fails, it returns HTTP `401`. When the file does not exist, it returns `404`. The response body is not json. Without `file_path`, it returns json with `code` `-300`.

### 50. `/index/api/downloadBin`

- Function: Download the running MediaServer executable

- Example: [http://127.0.0.1/index/api/downloadBin?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/downloadBin?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |

- Response:

  On success, it returns the binary content of the executable. When `secret` is wrong, it returns json:

  ```json
  {
    "code": -100,
    "msg": "Please login first",
    "cookie": "5b1a6429c50170596300154f90e0ef5b"
  }
  ```

### 51. `/index/api/openRtpServerMultiplex`

- Function: Create a multiplexed RTP receive port. One port can receive several RTP streams (requires the build option `ENABLE_RTPPROXY`, which is on by default). It differs from `openRtpServer` as follows:
  - Over UDP, streams are told apart by ssrc. The stream ID is the ssrc as 8 uppercase hexadecimal digits (for example, when the ssrc is `111`, the stream ID is `0000006F`). `stream_id` is only used to manage the port (APIs such as `closeRtpServer`).
  - Over TCP, the stream ID is `stream_id`. There can be only one TCP stream at a time. A later connection is closed because the stream already exists. So multiplexing only makes sense for UDP.
  - The port is not reclaimed automatically on timeout. When you no longer use it, you must call `closeRtpServer`.
  - The `re_use_port` and `ssrc` parameters are not supported, and TCP active mode is not supported.

- Example: [http://127.0.0.1/index/api/openRtpServerMultiplex?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=0&stream_id=mux](http://127.0.0.1/index/api/openRtpServerMultiplex?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&port=0&tcp_mode=0&stream_id=mux)

- Parameters:

  | Parameter  |   Type   | Required |                                                                       Description                                                                       |
  | :--------: | :------: | :------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------: |
  |   secret   | `string` |    Y     |                                                       API secret (set in the configuration file)                                                        |
  |    port    |  `int`   |    Y     |                                                           Receive port, 0 means a random port                                                           |
  | stream_id  | `string` |    Y     |                                                         Identifier of the port, must be unique                                                          |
  |  tcp_mode  |  `int`   |    N     | 0: listen on udp only (default); 1: also listen on tcp (tcp passive mode); this API does not support 2. The old parameter `enable_tcp` is also accepted |
  |   vhost    | `string` |    N     |                                                    Virtual host, default is the default virtual host                                                    |
  |    app     | `string` |    N     |                                                                 App name, default `rtp`                                                                 |
  | only_track |  `int`   |    N     |                       0: audio and video (default); 1: audio only; 2: video only. The old parameter `only_audio` is also accepted                       |
  |  local_ip  | `string` |    N     |                                                           Local ip to listen on, default `::`                                                           |

- Response:

  ```json
  {
    "code": 0,
    "port": 30000 # Receive port
  }
  ```

  When `stream_id` already exists, `code` is `-300` and `msg` is `This stream already exists`.

### 52. `/index/api/connectRtpServer`

- Function: In TCP active mode, make ZLMediaKit connect to the TCP server of the peer to receive the RTP stream. First create the receiver with `openRtpServer` and `tcp_mode=2` (requires the build option `ENABLE_RTPPROXY`). The connection timeout is 5 s.

- Example: [http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=30000](http://127.0.0.1/index/api/connectRtpServer?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&dst_url=192.168.1.100&dst_port=30000)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  | stream_id | `string` |    Y     |   The stream_id given to `openRtpServer`   |
  |  dst_url  | `string` |    Y     |       ip or domain name of the peer        |
  | dst_port  |  `int`   |    Y     |              Port of the peer              |
  |   vhost   | `string` |    N     |  Virtual host, must match `openRtpServer`  |
  |    app    | `string` |    N     |   App name, default `rtp`, same as above   |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When the receiver does not exist or the connection fails, `code` is `-1` and `msg` is the reason, for example `can not find the stream`, `connection refused`.

### 53. `/index/api/updateRtpServerSSRC`

- Function: Change the ssrc that the RTP receiver filters on. After the change, RTP packets with other ssrc values are dropped (requires the build option `ENABLE_RTPPROXY`). Use it on a single stream port created by `openRtpServer`. Over TCP, it only applies to connections made afterwards.

- Example: [http://127.0.0.1/index/api/updateRtpServerSSRC?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&ssrc=123456](http://127.0.0.1/index/api/updateRtpServerSSRC?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&ssrc=123456)

- Parameters:

  | Parameter |    Type    | Required |                    Description                    |
  | :-------: | :--------: | :------: | :-----------------------------------------------: |
  |  secret   |  `string`  |    Y     |    API secret (set in the configuration file)     |
  | stream_id |  `string`  |    Y     |      The stream_id given to `openRtpServer`       |
  |   ssrc    | `uint32_t` |    Y     |        Decimal ssrc, 0 means no filtering         |
  |   vhost   |  `string`  |    N     | Virtual host, default is the default virtual host |
  |    app    |  `string`  |    N     |              App name, default `rtp`              |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When the receiver does not exist, `code` is `-500` and `msg` is `RtpServer not found by stream_id`.

### 54. `/index/api/startSendRtpTalk`

- Function: Two-way voice talk. It packs a registered stream into RTP and sends it back to the peer over the same link that the peer pushes on (the same port or TCP connection) (requires the build option `ENABLE_RTPPROXY`). The receive stream must be a stream produced by an RTP push, and must have the same `vhost` and `app` as the source stream that you send. This API does not transcode. To stop sending, use `stopSendRtp`.

- Example: [http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=rtp&stream=talk&ssrc=1&recv_stream_id=test](http://127.0.0.1/index/api/startSendRtpTalk?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=rtp&stream=talk&ssrc=1&recv_stream_id=test)

- Parameters:

  |        Parameter         |   Type   | Required |                                                Description                                                 |
  | :----------------------: | :------: | :------: | :--------------------------------------------------------------------------------------------------------: |
  |          secret          | `string` |    Y     |                                 API secret (set in the configuration file)                                 |
  |          vhost           | `string` |    Y     |                                   Virtual host, e.g. `__defaultVhost__`                                    |
  |           app            | `string` |    Y     |                        App name, shared by the source stream and the receive stream                        |
  |          stream          | `string` |    Y     |                  ID of the source stream sent to the peer, e.g. a stream pushed by WebRTC                  |
  |           ssrc           | `string` |    Y     |                                   ssrc of the sent RTP (decimal number)                                    |
  |      recv_stream_id      | `string` |    Y     |                                   ID of the stream that the peer pushes                                    |
  |           type           |  `int`   |    N     |                                       0: ES; 1: PS (default); 2: TS                                        |
  |            pt            |  `int`   |    N     |                                             rtp pt, default 96                                             |
  |        only_audio        |  `bool`  |    N     | Whether to send audio only, default 0. When `type=0`, only one track is sent: 1 sends audio, 0 sends video |
  |         from_mp4         |  `int`   |    N     |     Whether to try to load from a local MP4 recording when the source stream does not exist, default 0     |
  | enable_origin_recv_limit |  `bool`  |    N     |      Over TCP, whether to limit the receive speed of the origin when sending is congested, default 0       |

- Response:

  ```json
  {
    "code": 0,
    "local_port": 30000 # Local port in use
  }
  ```

  When the source stream does not exist, `code` is `-500`. When the receive stream does not exist, `code` is `-1` and `msg` is `can not find the target stream`.

### 55. `/index/api/listRtpSender`

- Function: Get the list of ssrc values of the RTP sending in progress for a stream (`startSendRtp`, `startSendRtpPassive`, `startSendRtpTalk`) (requires the build option `ENABLE_RTPPROXY`).

- Example: [http://127.0.0.1/index/api/listRtpSender?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test](http://127.0.0.1/index/api/listRtpSender?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  |   vhost   | `string` |    Y     |   Virtual host, e.g. `__defaultVhost__`    |
  |    app    | `string` |    Y     |            App name, e.g. live             |
  |  stream   | `string` |    Y     |            Stream ID, e.g. test            |

- Response:

  ```json
  {
    "code": 0,
    "data": ["1"], # ssrc values being sent; this field is absent when nothing is being sent
    "bytesSpeed": 14717, # Send speed, in bytes per second
    "totalBytes": 73836 # Total number of bytes sent
  }
  ```

  `bytesSpeed` and `totalBytes` reflect only one of the sends in the list, not the sum. When the stream does not exist, `code` is `-500`.

### 56. `/index/api/pauseRtpCheck`

- Function: Pause the timeout check of an RTP receive stream, so that the stream is not closed when the peer pauses sending (for example when playback of a recording is paused) (requires the build option `ENABLE_RTPPROXY`). The timeout is the setting `rtp_proxy.timeoutSec`. The check resumes automatically when the pause time ends.

- Example: [http://127.0.0.1/index/api/pauseRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&pause_seconds=300](http://127.0.0.1/index/api/pauseRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test&pause_seconds=300)

- Parameters:

  |   Parameter   |   Type   | Required |                                                Description                                                |
  | :-----------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------: |
  |    secret     | `string` |    Y     |                                API secret (set in the configuration file)                                 |
  |   stream_id   | `string` |    Y     | Stream ID of a registered RTP stream (for a UDP stream on a multiplexed port, it is the hexadecimal ssrc) |
  |     vhost     | `string` |    N     |                             Virtual host, default is the default virtual host                             |
  |      app      | `string` |    N     |                                          App name, default `rtp`                                          |
  | pause_seconds |  `int`   |    N     |                         Longest pause time, in seconds. 300 when not passed or 0                          |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When the stream is not registered yet (no data received yet) or is not an RTP stream, `code` is `-500`.

### 57. `/index/api/resumeRtpCheck`

- Function: Resume the timeout check of an RTP receive stream. The timeout counts again from the time of the call (requires the build option `ENABLE_RTPPROXY`).

- Example: [http://127.0.0.1/index/api/resumeRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test](http://127.0.0.1/index/api/resumeRtpCheck?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&stream_id=test)

- Parameters:

  | Parameter |   Type   | Required |                    Description                    |
  | :-------: | :------: | :------: | :-----------------------------------------------: |
  |  secret   | `string` |    Y     |    API secret (set in the configuration file)     |
  | stream_id | `string` |    Y     |       Stream ID of a registered RTP stream        |
  |   vhost   | `string` |    N     | Virtual host, default is the default virtual host |
  |    app    | `string` |    N     |              App name, default `rtp`              |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When the stream does not exist, `code` is `-500`.

### 58. `/index/api/webrtc`

- Function: WebRTC SDP exchange (ZLMediaKit private signaling format), used for push, playback and voice talk. Requires `ENABLE_WEBRTC` at build time. This API does not check secret. Playback and voice talk are authenticated by the `on_play` hook, and push is authenticated by the `on_publish` hook. There is no authentication when the matching hook is not enabled. For the full format of the request and response, see [WebRTC signaling interaction format](/guide/protocol/webrtc/webrtc_signaling_interaction_format).

- Example:

  ```http
  POST /index/api/webrtc?app=live&stream=test&type=play HTTP/1.1
  Host: 127.0.0.1
  Content-Type: text/plain;charset=utf-8

  v=0
  o=- ...(webrtc offer sdp)
  ```

- Parameters (url parameters; the request body is the offer sdp):

  |   Parameter   |   Type   | Required |                                                                        Description                                                                        |
  | :-----------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |     type      | `string` |    Y     |                      `play` for playback, `push` for push, `talk` for voice talk; the `echo` test is supported only in Debug builds                       |
  |      app      | `string` |    Y     |                                                        App name (can be omitted when `type=echo`)                                                         |
  |    stream     | `string` |    Y     |                                                        Stream ID (can be omitted when `type=echo`)                                                        |
  |     vhost     | `string` |    N     | Virtual host, only used when `general.enableVhost=1`. By default it is the Host of the request (the default virtual host when it is an ip or `localhost`) |
  | preferred_tcp |  `bool`  |    N     |                                      `1` means prefer tcp transport. The default is the setting `rtc.preferred_tcp`                                       |
  |   cand_udp    | `string` |    N     |                                                The udp candidate to return to the client, format `ip:port`                                                |
  |   cand_tcp    | `string` |    N     |                                                The tcp candidate to return to the client, format `ip:port`                                                |
  | remb_bitrate  |  `int`   |    N     |                                                     Overrides the setting `rtc.rembBitRate`, in bit/s                                                     |
  |   data_type   |  `int`   |    N     |                                       `talk` only: packaging of the rtp sent back, `0` (default) ES, `1` PS, `2` TS                                       |
  |      pt       |  `int`   |    N     |                                                 `talk` only: payload type of the rtp sent back, default 0                                                 |
  |     ssrc      | `string` |    N     |                                      Used only for `talk`, where it is required: ssrc of the rtp sent back (decimal)                                      |

  `talk` only supports streams received from an RTP push (such as GB28181). The audio sent by the client goes back over that push link.

  Other parameters in the url are passed to the `on_play`/`on_publish` hook and can be used for authentication.

- Response:

  ```json
  {
    "code": 0,
    "id": "rBIAAU+4T7g/3", # Unique identifier of this connection
    "sdp": "v=0\r\no=...", # answer sdp
    "type": "answer"
  }
  ```

  On failure, the HTTP status code is still 200 and `code` is not 0, for example `stream not found`, `already publishing`, `the type can not supported` (`code` is -400). It is -300 when a parameter is missing. When the stream to play does not exist, it waits up to `general.maxStreamWaitMS` milliseconds.

### 59. `/index/api/whip`

- Function: WHIP push. Requires `ENABLE_WEBRTC` at build time. This API does not check secret. Push is authenticated by the `on_publish` hook. There is no authentication when that hook is not enabled.

- Example:

  ```http
  POST /index/api/whip?app=live&stream=test HTTP/1.1
  Host: 127.0.0.1
  Content-Type: application/sdp

  v=0
  o=- ...(webrtc offer sdp)
  ```

- Parameters (url parameters; the request body is the offer sdp):

  |   Parameter   |   Type   | Required |                                                                        Description                                                                        |
  | :-----------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------: |
  |      app      | `string` |    Y     |                                                                         App name                                                                          |
  |    stream     | `string` |    Y     |                                                                         Stream ID                                                                         |
  |     vhost     | `string` |    N     | Virtual host, only used when `general.enableVhost=1`. By default it is the Host of the request (the default virtual host when it is an ip or `localhost`) |
  | preferred_tcp |  `bool`  |    N     |                                      `1` means prefer tcp transport. The default is the setting `rtc.preferred_tcp`                                       |
  |   cand_udp    | `string` |    N     |                                                The udp candidate to return to the client, format `ip:port`                                                |
  |   cand_tcp    | `string` |    N     |                                                The tcp candidate to return to the client, format `ip:port`                                                |
  | remb_bitrate  |  `int`   |    N     |                                                     Overrides the setting `rtc.rembBitRate`, in bit/s                                                     |

  Put authentication parameters directly in the url. They are passed to the `on_publish` hook. The API does not parse the `Authorization` request header.

- Response:

  On success, the HTTP status code is 201, the body is the answer sdp, and the `Location` header is the address for deleting the connection (see `/index/api/delete_webrtc`).

  ```http
  HTTP/1.1 201 Created
  Content-Type: application/sdp
  Location: http://127.0.0.1/index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F6&token=TAcSyt7DBOKiPy4XML0Y791GovT4TByn

  v=0
  o=- ...(webrtc answer sdp)
  ```

  When negotiation fails (for example the stream is already being pushed), it returns 406, and the body is a plain text error message, for example `already publishing`. When the request has no body or lacks a parameter, it returns 200 and a json error message (`code` is not 0).

### 60. `/index/api/whep`

- Function: WHEP playback. Requires `ENABLE_WEBRTC` at build time. This API does not check secret. Playback is authenticated by the `on_play` hook. There is no authentication when that hook is not enabled.

- Example:

  ```http
  POST /index/api/whep?app=live&stream=test HTTP/1.1
  Host: 127.0.0.1
  Content-Type: application/sdp

  v=0
  o=- ...(webrtc offer sdp)
  ```

- Parameters: Same as `/index/api/whip`.

- Response:

  ```http
  HTTP/1.1 201 Created
  Content-Type: application/sdp
  Location: http://127.0.0.1/index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F1&token=mA0r1UFFunAW1A1mVc9jKBf7DHHyZ928

  v=0
  o=- ...(webrtc answer sdp)
  ```

  When the stream does not exist, it waits up to `general.maxStreamWaitMS` milliseconds, then returns 406 with the body `stream not found`.

### 61. `/index/api/delete_webrtc`

- Function: Delete a WebRTC connection created by WHIP/WHEP. Requires `ENABLE_WEBRTC` at build time. You must use the HTTP `DELETE` method. This API does not check secret. It checks permission with `token`.

- Example (use the full address in the `Location` header of the whip/whep response directly):

  ```http
  DELETE /index/api/delete_webrtc?id=rBIAAU%2B4T7g%2F1&token=mA0r1UFFunAW1A1mVc9jKBf7DHHyZ928 HTTP/1.1
  Host: 127.0.0.1
  ```

- Parameters:

  | Parameter |   Type   | Required |                        Description                        |
  | :-------: | :------: | :------: | :-------------------------------------------------------: |
  |    id     | `string` |    Y     | Unique identifier of the connection (must be url encoded) |
  |   token   | `string` |    Y     |              Token for the delete operation               |

- Response:

  | HTTP status code |       Body        |            Meaning            |
  | :--------------: | :---------------: | :---------------------------: |
  |       200        |       empty       |     Deleted successfully      |
  |       401        | `token incorrect` |          Wrong token          |
  |       404        |  `id not found`   | The connection does not exist |

  When the method is not `DELETE` or a parameter is missing, it returns 200 and a json error message (`code` is not 0).

### 62. `/index/api/getWebrtcProxyPlayerInfo`

- Function: Query the connection information of a WebRTC pull proxy (the url of `addStreamProxy` is `webrtc://` or `webrtcs://`). Requires `ENABLE_WEBRTC` at build time.

- Example: [http://127.0.0.1/index/api/getWebrtcProxyPlayerInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=`__defaultVhost__`/live/test](http://127.0.0.1/index/api/getWebrtcProxyPlayerInfo?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&key=__defaultVhost__/live/test)

- Parameters:

  | Parameter |   Type   | Required |                     Description                      |
  | :-------: | :------: | :------: | :--------------------------------------------------: |
  |  secret   | `string` |    Y     |      API secret (set in the configuration file)      |
  |    key    | `string` |    Y     | The `key` field returned by the `addStreamProxy` API |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success",
    "data": {
      "stream_key": "__defaultVhost__/live/test",
      "transport_id": "rBIAAVOgU6A/1",
      "role": "client",
      "signaling_protocol": "whep_whip", # whep_whip or websocket
      "has_offer_sdp": true,
      "has_answer_sdp": true,
      "dtls_state": "connected", # It is connected as long as the DTLS object exists
      "srtp_send_ready": true,
      "srtp_recv_ready": true,
      "ice_checklists": {
        "ice_state": "Completed",
        "local_candidates": [
          {
            "type": "host",
            "host": "192.168.1.10",
            "port": 44966,
            "priority": 2113955071,
            "base_host": "192.168.1.10",
            "base_port": 44966
          }
        ],
        "local_candidates_count": 1,
        "remote_candidates": [
          {
            "type": "host",
            "host": "192.168.1.20",
            "port": 8000,
            "priority": 110,
            "base_host": "192.168.1.20",
            "base_port": 8000
          }
        ],
        "remote_candidates_count": 1,
        "checklists": [
          {
            "candidate_pair": "host 192.168.1.10:44966 <-> host 192.168.1.20:8000",
            "state": "succeeded",
            "priority": 476674312703,
            "nominated": true
          }
        ],
        "checklists_count": 1,
        "selected_pair": {
          # null when no pair is selected
          "local_addr": "192.168.1.10:44966",
          "remote_addr": "192.168.1.20:8000",
          "candidate_pair": "host 192.168.1.10:44966 <-> host 192.168.1.20:8000"
        }
      }
    }
  }
  ```

  When the proxy does not exist, `code` is -500 (`Stream proxy not found`). When the proxy is not of the WebRTC type, `code` is -1.

### 63. `/index/api/addWebrtcRoomKeeper`

- Function: Register on a WebRTC signaling server with the given room ID (P2P mode). After registration, other clients can call this server by that room ID. Requires `ENABLE_WEBRTC` at build time. See [WebRTC compilation and use](/guide/protocol/webrtc/webrtc_compilation_and_use).

- Example: [http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&server_host=127.0.0.1&server_port=3000&room_id=peer_a&ssl=0](http://127.0.0.1/index/api/addWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&server_host=127.0.0.1&server_port=3000&room_id=peer_a&ssl=0)

- Parameters:

  |  Parameter  |   Type   | Required |                                                Description                                                 |
  | :---------: | :------: | :------: | :--------------------------------------------------------------------------------------------------------: |
  |   secret    | `string` |    Y     |                                 API secret (set in the configuration file)                                 |
  | server_host | `string` |    Y     |                                      Address of the signaling server                                       |
  | server_port |  `int`   |    Y     | Port of the signaling server (`rtc.signalingPort` of the remote side, `rtc.signalingSslPort` when `ssl=1`) |
  |   room_id   | `string` |    Y     |                  Room ID registered by this side, must be unique on the signaling server                   |
  |     ssl     |  `bool`  |    Y     |                                         `1` uses wss, `0` uses ws                                          |

- Response:

  ```json
  {
    "code": 0,
    "data": {
      "room_key": "127.0.0.1:3000" # Signaling server address:port
    },
    "msg": "success"
  }
  ```

  - Each `server_host:server_port` can be registered only once. A repeated call returns the existing `room_key` directly, and the new `room_id` is ignored.
  - When the room ID is already taken, `code` is -1 and `msg` is `register refuses by server, reason: room id conflict`.
  - When the signaling server cannot be reached, the API returns nothing (the connection is eventually closed on timeout). The record still shows up in `listWebrtcRoomKeepers`, and you must delete it with `delWebrtcRoomKeeper` before you can register again.

### 64. `/index/api/delWebrtcRoomKeeper`

- Function: Unregister from the signaling server. Requires `ENABLE_WEBRTC` at build time.

- Example: [http://127.0.0.1/index/api/delWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&room_key=127.0.0.1:3000](http://127.0.0.1/index/api/delWebrtcRoomKeeper?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&room_key=127.0.0.1:3000)

- Parameters:

  | Parameter |   Type   | Required |                   Description                    |
  | :-------: | :------: | :------: | :----------------------------------------------: |
  |  secret   | `string` |    Y     |    API secret (set in the configuration file)    |
  | room_key  | `string` |    Y     | The `room_key` returned by `addWebrtcRoomKeeper` |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When `room_key` does not exist, `code` is -1 and `msg` is `room_key not exist`. When you delete a record that never connected successfully, the record is removed, but the API returns nothing.

### 65. `/index/api/listWebrtcRoomKeepers`

- Function: List the records of this server registered on signaling servers. Requires `ENABLE_WEBRTC` at build time.

- Example: [http://127.0.0.1/index/api/listWebrtcRoomKeepers?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listWebrtcRoomKeepers?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "room_id": "peer_a",
        "room_key": "127.0.0.1:3000",
        "guests": [
          # Clients calling this side
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3",
            "transport_identifier": "rBIAAU+4T7g/1"
          }
        ],
        "tours": [] # Rooms called by this side; the element fields are room_id, guest_id, transport_identifier
      }
    ]
  }
  ```

  When there is no record, the response has no `data` field.

### 66. `/index/api/listWebrtcRooms`

- Function: When this server acts as a signaling server, list the registered rooms. Requires `ENABLE_WEBRTC` at build time.

- Example: [http://127.0.0.1/index/api/listWebrtcRooms?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc](http://127.0.0.1/index/api/listWebrtcRooms?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "room_id": "ringing_yarBGMfSXuXnwvU8", # Room temporarily registered by the caller
        "guests": [],
        "tours": [
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3",
            "room_id": "peer_a"
          }
        ]
      },
      {
        "room_id": "peer_a",
        "guests": [
          {
            "guest_id": "ringing_yarBGMfSXuXnwvU8_4zcEjbIQm9DnkqL3"
          }
        ],
        "tours": []
      }
    ]
  }
  ```

  When there is no room, the response has no `data` field.

### 67. `/index/api/searchOnvifDevice`

- Function: Search for ONVIF devices on the local network. It sends a probe packet to the multicast address `239.255.255.250:3702`, waits for `timeout_ms`, then returns all devices that replied at once. The local port is set by the setting `onvif.port`.

- Example: [http://127.0.0.1/index/api/searchOnvifDevice?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&timeout_ms=5000&subnet_prefix=192.168.1](http://127.0.0.1/index/api/searchOnvifDevice?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&timeout_ms=5000&subnet_prefix=192.168.1)

- Parameters:

  |   Parameter   |   Type   | Required |                                                            Description                                                            |
  | :-----------: | :------: | :------: | :-------------------------------------------------------------------------------------------------------------------------------: |
  |    secret     | `string` |    Y     |                                            API secret (set in the configuration file)                                             |
  |  timeout_ms   |  `int`   |    Y     |                                                 Search duration, in milliseconds                                                  |
  | subnet_prefix | `string` |    N     | Subnet prefix, e.g. `192.168.1`. When passed, unicast probe packets are also sent one by one to `.1` through `.254` of the subnet |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "onvif_url": "http://192.168.1.64/onvif/device_service", # Device service address, used with getStreamUrl
        "name": "IPC", # name, location and hardware come from the device reply; a field is absent when the device does not provide it
        "location": "city",
        "hardware": "model"
      }
    ]
  }
  ```

  When no device is found, only `{"code": 0}` is returned.

### 68. `/index/api/getStreamUrl`

- Function: Get the playback URL of an ONVIF device (it takes the first media profile). When `user_name` is passed, it first sends the request without the account, and after a failure retries with the user name and password.

- Example: [http://127.0.0.1/index/api/getStreamUrl?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&onvif_url=http://192.168.1.64/onvif/device_service&user_name=admin&passwd=123456](http://127.0.0.1/index/api/getStreamUrl?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&onvif_url=http://192.168.1.64/onvif/device_service&user_name=admin&passwd=123456)

- Parameters:

  | Parameter |   Type   | Required |                   Description                   |
  | :-------: | :------: | :------: | :---------------------------------------------: |
  |  secret   | `string` |    Y     |   API secret (set in the configuration file)    |
  | onvif_url | `string` |    Y     | The `onvif_url` returned by `searchOnvifDevice` |
  | user_name | `string` |    N     |                Device user name                 |
  |  passwd   | `string` |    N     |                 Device password                 |

- Response:

  ```json
  {
    "code": 0,
    "url": "rtsp://admin:123456@192.168.1.64:554/stream1" # When the retry with user name and password succeeds, the URL contains them
  }
  ```

  On failure, `code` is `-1`, `http_code` is the HTTP status code returned by the device (0 on a network error), and `msg` is the reason.

### 69. `/index/api/login`

- Function: Log in with a cookie. After login, requests that carry the login cookie can call APIs that need `secret` without passing `secret` (the ip limit of `http.allow_ip_range` still applies). The steps are:
  1. Call any API that needs authentication without `secret` (or call `logout`). The `cookie` field in the response is a random string. At the same time, a `ZLM_UNLOGIN` cookie is issued with `Set-Cookie`, valid for 60 s.
  2. Compute `digest = MD5("zlmediakit:" + secret + ":" + cookie)`. The result is 32 lowercase hexadecimal characters.
  3. Call this API with the `ZLM_UNLOGIN` cookie. On success, a `ZLM_LOGINED` cookie is issued, valid for 24 hours. It is not renewed automatically in that period.

  When verification fails and the request carries a logged-in cookie, that login is cancelled.

- Example: [http://127.0.0.1/index/api/login?digest=d41d8cd98f00b204e9800998ecf8427e](http://127.0.0.1/index/api/login?digest=d41d8cd98f00b204e9800998ecf8427e)

  ```bash
  cookie=$(curl -s -c jar -b jar http://127.0.0.1/index/api/getApiList | grep '"cookie"' | cut -d'"' -f4)
  digest=$(printf 'zlmediakit:035c73f7-bb6b-4889-a715-d9eb2d1925cc:%s' "$cookie" | md5sum | cut -d' ' -f1)
  curl -s -c jar -b jar "http://127.0.0.1/index/api/login?digest=$digest"
  # After this, send the cookie to call APIs
  curl -s -b jar http://127.0.0.1/index/api/getMediaList
  ```

- Parameters:

  | Parameter |   Type   | Required |            Description            |
  | :-------: | :------: | :------: | :-------------------------------: |
  |  digest   | `string` |    Y     | Value computed as described above |

- Response:

  ```json
  {
    "code": 0
  }
  ```

  When verification fails, `code` is `-100`, and the `cookie` field gives the string to use to compute `digest` again:

  ```json
  {
    "code": -100,
    "cookie": "d05e316a39cc604cffe1b2e441c39833",
    "msg": "Digest does not match, incorrect secret?"
  }
  ```

### 70. `/index/api/logout`

- Function: Cancel the login created by `login`. `secret` is not needed.

- Example: [http://127.0.0.1/index/api/logout](http://127.0.0.1/index/api/logout)

- Parameters: None

- Response:

  ```json
  {
    "code": 0,
    "cookie": "4e6ea28c16d87cb3c8452a10f4857365" # Can be used for the next login
  }
  ```

  When you are not logged in, `code` is also 0, with `"msg": "You are not logined"` added.

### 71. `/index/api/stack/start`

- Function: Create a multi-screen mosaic (video wall). It pulls several streams and combines them in a grid into one picture. The output stream is `__defaultVhost__/live/<id>`, H264 video, 25 fps, no audio. The mosaic stops automatically when nobody is watching the stream. You must enable `ENABLE_VIDEOSTACK`, `ENABLE_X264` and `ENABLE_FFMPEG` at build time (all off by default). The request method is POST with a JSON body (`Content-Type` must be `application/json`).

- Example: `POST http://127.0.0.1/index/api/stack/start?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc`

  ```json
  {
    "id": "stack_test",
    "width": 1920,
    "height": 1080,
    "row": 4,
    "col": 4,
    "gapv": 0.002,
    "gaph": 0.001,
    "url": [
      [
        "rtsp://127.0.0.1/live/c1",
        "rtsp://127.0.0.1/live/c2",
        "rtsp://127.0.0.1/live/c3",
        "rtsp://127.0.0.1/live/c4"
      ],
      [
        "rtsp://127.0.0.1/live/c5",
        "rtsp://127.0.0.1/live/c6",
        "rtsp://127.0.0.1/live/c7",
        "rtsp://127.0.0.1/live/c8"
      ],
      [
        "rtsp://127.0.0.1/live/c9",
        "rtsp://127.0.0.1/live/c10",
        "rtsp://127.0.0.1/live/c11",
        "rtsp://127.0.0.1/live/c12"
      ],
      [
        "rtsp://127.0.0.1/live/c13",
        "rtsp://127.0.0.1/live/c14",
        "rtsp://127.0.0.1/live/c15",
        "rtsp://127.0.0.1/live/c16"
      ]
    ],
    "span": [
      [
        [0, 0],
        [1, 1]
      ],
      [
        [3, 2],
        [3, 3]
      ]
    ]
  }
  ```

  The lower half of the picture below shows the result of this example. Without `span`, all cells have the same size, as in the upper half:

  ![Layout of a multi-screen mosaic](/images/videostack.webp)

- Parameters:

  | Parameter |   Type   | Required |                                                                   Description                                                                    |
  | :-------: | :------: | :------: | :----------------------------------------------------------------------------------------------------------------------------------------------: |
  |  secret   | `string` |    Y     |                                                    API secret (set in the configuration file)                                                    |
  |    id     | `string` |    Y     |            Mosaic ID, also the output stream ID. For example, the playback URL of `stack_test` is `rtsp://127.0.0.1/live/stack_test`             |
  |   width   |  `int`   |    Y     |                                                           Width of the output picture                                                            |
  |  height   |  `int`   |    Y     |                                                           Height of the output picture                                                           |
  |    row    |  `int`   |    Y     |                                                               Number of grid rows                                                                |
  |    col    |  `int`   |    Y     |                                                              Number of grid columns                                                              |
  |    url    | `array`  |    Y     |                     2D array of pull URLs with `row` rows and `col` columns. Use an empty string for a cell without a stream                     |
  |   gaph    | `float`  |    N     |                                     Horizontal gap between cells, as a ratio of the picture width, default 0                                     |
  |   gapv    | `float`  |    N     |                                     Vertical gap between cells, as a ratio of the picture height, default 0                                      |
  |   span    | `array`  |    N     | Merged cells (focus screen). Each item is `[[start row, start column], [end row, end column]]`. Indexes start at 0, and the areas cannot overlap |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  When `id`, `width`, `height`, `row` or `col` is missing, or `span` is not valid, `code` is `-1` and `msg` is the reason.

  :::note

  - Turn off CPU affinity when you use this feature: start the server with `--affinity 0`.
  - A cell without a stream, or whose stream is interrupted, shows the default picture. MediaServer reads it at startup from the file `novideo.yuv` in the working directory (the build copies this file to the directory of the executable).

  :::

### 72. `/index/api/stack/reset`

- Function: Change the picture layout and the stream of each cell of an existing multi-screen mosaic. The output stream is not interrupted, so you can use this to switch pictures. The build requirements are the same as `stack/start`. The request method is POST with a JSON body (`Content-Type` must be `application/json`).

- Example: `POST http://127.0.0.1/index/api/stack/reset?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc`

  ```json
  {
    "id": "stack_test",
    "width": 1920,
    "height": 1080,
    "row": 1,
    "col": 2,
    "url": [["rtsp://127.0.0.1/live/c1", "rtsp://127.0.0.1/live/c2"]]
  }
  ```

- Parameters: Same as `stack/start`. You must pass the complete layout. The output picture size stays as set at creation, and `width` and `height` should be the same as at creation.

- Response:

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  When `id` does not exist, `code` is `-2`. On a parameter error, it returns `-1`.

### 73. `/index/api/stack/stop`

- Function: Close a multi-screen mosaic. The build requirements are the same as `stack/start`.

- Example: [http://127.0.0.1/index/api/stack/stop?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=stack_test](http://127.0.0.1/index/api/stack/stop?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&id=stack_test)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  |    id     | `string` |    Y     |                 Mosaic ID                  |

- Response:

  ```json
  {
    "code": 0,
    "msg": "success"
  }
  ```

  When `id` does not exist, `code` is `-1` and `msg` is `failed`.

### 74. `/index/api/addProbe`

- Function: Probe the given stream once. It collects information about the audio and video frames over a period of time, to check whether the stream is healthy. The result is returned only after the probe ends.

- Example: [http://127.0.0.1/index/api/addProbe?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=`__defaultVhost__`&app=live&stream=test&probe_ms=2000](http://127.0.0.1/index/api/addProbe?secret=035c73f7-bb6b-4889-a715-d9eb2d1925cc&vhost=__defaultVhost__&app=live&stream=test&probe_ms=2000)

- Parameters:

  | Parameter |   Type   | Required |                Description                 |
  | :-------: | :------: | :------: | :----------------------------------------: |
  |  secret   | `string` |    Y     | API secret (set in the configuration file) |
  |   vhost   | `string` |    Y     |   Virtual host, e.g. `__defaultVhost__`    |
  |    app    | `string` |    Y     |           App name, e.g. `live`            |
  |  stream   | `string` |    Y     |           Stream ID, e.g. `test`           |
  | probe_ms  |  `int`   |    Y     |      Probe duration, in milliseconds       |

- Response:

  ```json
  {
    "code": 0,
    "data": [
      {
        "codec": "H264", # Codec
        "track_type": "video", # video or audio
        "index": 0, # Track index
        "dts": 5080, # Decoding timestamp, in milliseconds
        "pts": 5080, # Presentation timestamp, in milliseconds
        "recv_stamp": 420, # Time the frame was received, relative to the start of the probe, in milliseconds
        "frame_size": 49, # Frame size, in bytes
        "key_frame": false, # Whether it is a key frame
        "config_frame": false # Whether it is a config frame (sps/pps and so on)
      }
    ]
  }
  ```

  When the stream does not exist, `code` is `-500`. When no frame is received during the probe, the response has no `data` field. Only one probe can run on a stream at a time. Concurrent calls give incomplete results.
