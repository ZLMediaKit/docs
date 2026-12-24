---
title: 生成SSL自签名证书并测试
---

## 1、创建私钥

```bash
 openssl genrsa  -out server.key 2048
```

## 2、 创建签名请求文件

```bash
 openssl req -new -key server.key -out server.csr
```

注意，需要输入域名(Common Name (e.g. server FQDN or YOUR name))：

```bash
Country Name (2 letter code) [AU]:cn
State or Province Name (full name) [Some-State]:gd
Locality Name (eg, city) []:sz
Organization Name (eg, company) [Internet Widgits Pty Ltd]:company
Organizational Unit Name (eg, section) []:section
Common Name (e.g. server FQDN or YOUR name) []:zlm.com
Email Address []:xiachu@qq.com

Please enter the following 'extra' attributes
to be sent with your certificate request
A challenge password []:
An optional company name []:zlm
```

## 3、自签名，生成公钥（10 年有效期）

现在的浏览器按证书的 SAN(Subject Alternative Name)校验域名，因此需要同时写入 SAN，其中的域名与上一步的 Common Name 保持一致：

```bash
echo "subjectAltName=DNS:zlm.com" > san.ext
openssl x509 -req -days 3650 -in server.csr -signkey server.key -out server.crt -extfile san.ext
```

执行该命令会打印以下信息：

```bash
Signature ok
subject=C = cn, ST = gd, L = sz, O = company, OU = section, CN = zlm.com, emailAddress = xiachu@qq.com
Getting Private key
```

## 4、合并公钥私钥

```bash
cat server.key server.crt > ./ssl.pem
```

## 5、加载证书

```bash
./MediaServer -s ./ssl.pem
```

![图片.png](/images/generate_ssl_self-signed_certificate_and_test.webp)

## 6、检查证书文件格式

如果第 5 步报错，请检查`ssl.pem`的格式。它应该同时包含私钥和证书：

```bash
$ cat ./ssl.pem
-----BEGIN RSA PRIVATE KEY-----
base64内容
-----END RSA PRIVATE KEY-----
-----BEGIN CERTIFICATE-----
base64内容
-----END CERTIFICATE-----
```

私钥的首行也可能是`-----BEGIN PRIVATE KEY-----`，这同样有效。如果缺少其中一部分，请重新执行第 4 步。

## 7、证书包含多个域名或 ip

创建配置文件`server.cnf`，在`alt_names`中列出所有域名(`DNS.x`)和 ip(`IP.x`)，请根据实际情况修改：

```ini
[ req ]
distinguished_name = req_distinguished_name
req_extensions = req_ext
prompt = no

[ req_distinguished_name ]
C = cn
ST = gd
L = sz
O = company
OU = section
CN = zlm.com

[ req_ext ]
subjectAltName = @alt_names

[ alt_names ]
DNS.1 = zlm.com
DNS.2 = *.zlm.com
DNS.3 = localhost
IP.1 = 192.168.1.10
IP.2 = 192.168.1.11
```

然后依次执行：

```bash
openssl genrsa -out server.key 2048
openssl req -new -key server.key -out server.csr -config server.cnf
openssl x509 -req -days 3650 -in server.csr -signkey server.key -out server.crt -extensions req_ext -extfile server.cnf
cat server.key server.crt > ./ssl.pem
```

查看证书包含的域名和 ip：

```bash
openssl x509 -in server.crt -noout -text | grep -A1 "Subject Alternative Name"
```
