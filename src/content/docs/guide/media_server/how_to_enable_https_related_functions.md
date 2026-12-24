---
title: How to Enable HTTPS Related Functions
---

### I. Enable OpenSSL Feature during Compilation

The https feature of ZLMediaKit (and also rtmps/rtsps/webrtc/wss) depends on the openssl library (build option `ENABLE_OPENSSL`, on by default). Install the openssl library in the default system environment before you compile ZLMediaKit. On Ubuntu, install it with this command:

```bash
sudo apt-get install libssl-dev
```

If the default openssl version of your system is too old, you can compile openssl yourself and install it in a custom path. Then give the custom openssl installation path when you compile ZLMediaKit:

```bash
cd ZLMediaKit
mkdir build
cd build
cmake .. -DOPENSSL_ROOT_DIR=/path/to/your/new/openssl/install/root/dir
make -j$(nproc)
```

## II. Create Certificates

- If you have not bought a domain name yet, you can test with a [self-signed certificate](/guide/media_server/generate_ssl_self-signed_certificate_and_test) or with the default certificate `default.pem` that comes with ZLMediaKit. Note that the bundled certificate (domain `default.zlmediakit.com`) expired in September 2024. Clients report that the certificate is invalid. It is only suitable for connectivity tests that skip certificate verification.

- **If you have already bought a domain name, you can apply for a free certificate for your domain (Alibaba Cloud is the example here):**

![Image](/images/how_to_enable_https_related_functions_zh_1.png)

- **After you apply for the free certificate quota, click the `创建证书` (Create Certificate) button and enter your domain name in the pop-up page:**

![Image](/images/how_to_enable_https_related_functions_zh_2.png)

- **Click Next and submit for review:**

![Image](/images/how_to_enable_https_related_functions_zh_3.png)

## III. Download and Merge Certificates into the Supported Format by zlmediakit:

- **Download the certificate:**

![Image](/images/how_to_enable_https_related_functions_zh_4.png)

- **Download the nginx type or another type (both have the same certificate format):**

![Image](/images/how_to_enable_https_related_functions_zh_5.png)

- **After you extract the downloaded archive, you get these files**:

<img src="https://user-images.githubusercontent.com/11495632/191884186-3c09f0ed-0042-417c-a8dc-ad87c4c0c1ed.png" alt="Image" width="760" />

- The file with the key suffix is the private key, and the file with the pem suffix is the public key. You can open both with a text editor. Both are base64 encoded strings. When you join the two strings, you get the certificate file format that ZLMediaKit supports:

```bash
# Enter the folder
cd 8516590_test.zlmediakit.com_nginx
# Merge the public key and the private key
cat 8516590_test.zlmediakit.com.key 8516590_test.zlmediakit.com.pem > default.pem
```

## IV. Load Certificates in zlmediakit

```bash
# Go to the directory of the compiled ZLMediaKit binaries (the path differs between platforms)
cd ~/git/ZLMediaKit/release/darwin/Debug/

# Copy the merged certificate here
cp ~/Downloads/8516590_test.zlmediakit.com_nginx/default.pem ./

# Start the process
./MediaServer -s default.pem
```

- Without `-s`, the `default.pem` in the program directory is loaded by default.
- `-s` can also be a folder. All certificates in it are loaded. The domain that the client requests is matched against the Common Name of the certificates. If none matches, the default certificate is used.
- After you replace the certificate file, send the SIGHUP signal to the process to reload it (see [Starting and Stopping the Server](/guide/media_server/start_server)).

Set the TLS ports in the configuration file. Only https is on by default:

| Setting                | Value in config.ini | Purpose                              |
| ---------------------- | :-----------------: | ------------------------------------ |
| `http.sslport`         |         443         | https, wss                           |
| `rtsp.sslport`         |       0 (off)       | rtsps, for example 322               |
| `rtmp.sslport`         |       0 (off)       | rtmps, for example 19350             |
| `rtc.signalingSslPort` |       0 (off)       | The wss port of the WebRTC signaling |

![Image](/images/how_to_enable_https_related_functions_zh_6.png)

## V. Testing

- If the IP of your development machine is not the IP that the certificate domain resolves to, you can test by changing the hosts file. Example for Linux/Mac:

```bash
# Open the hosts file
sudo vi /etc/hosts
# Add this line (your machine IP + a space + your domain)
127.0.0.1  test.zlmediakit.com
# Save and quit vi
```

- **Open a browser and enter the https address to test:**

![Image](/images/how_to_enable_https_related_functions_zh_7.png)

- **View the certificate:**

![Image](/images/how_to_enable_https_related_functions_zh_8.png)

## VI. Deploying in a Production Environment

- When all 5 steps above are done and verified, you can deploy to production. You only need to point the certificate domain to the real public IP of your cloud host:

![Image](/images/how_to_enable_https_related_functions_zh_9.png)

![Image](/images/how_to_enable_https_related_functions_zh_10.png)
