---
title: Generate SSL self-signed certificate and test
---

# 1. Generate Private Key

```bash
 openssl genrsa  -out server.key 2048
```

# 2. Create Certificate Signing Request (CSR) File

```bash
 openssl req -new -key server.key -out server.csr
```

Note that you need to enter the domain name (Common Name (e.g. server FQDN or YOUR name)):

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

# 3. Self-Sign the Certificate and Generate Public Key (Valid for 10 years)

Current browsers check the domain name against the SAN (Subject Alternative Name) of the certificate, so you also need to write the SAN. Its domain must match the Common Name of the previous step:

```bash
echo "subjectAltName=DNS:zlm.com" > san.ext
openssl x509 -req -days 3650 -in server.csr -signkey server.key -out server.crt -extfile san.ext
```

This command prints the following:

```bash
Signature ok
subject=C = cn, ST = gd, L = sz, O = company, OU = section, CN = zlm.com, emailAddress = xiachu@qq.com
Getting Private key
```

# 4. Merge Public Key and Private Key

```bash
cat server.key server.crt > ./ssl.pem
```

# 5. Load the Certificate

```bash
./MediaServer -s ./ssl.pem
```

![Image](/images/generate_ssl_self-signed_certificate_and_test.webp)

# 6. Check the Certificate File Format

If step 5 reports an error, check the format of `ssl.pem`. It must contain both the private key and the certificate:

```bash
$ cat ./ssl.pem
-----BEGIN RSA PRIVATE KEY-----
base64 content
-----END RSA PRIVATE KEY-----
-----BEGIN CERTIFICATE-----
base64 content
-----END CERTIFICATE-----
```

The first line of the private key can also be `-----BEGIN PRIVATE KEY-----`, which is valid too. If one of the two parts is missing, repeat step 4.

# 7. Use Several Domains or IP Addresses in One Certificate

Create a configuration file `server.cnf` and list all domains (`DNS.x`) and IP addresses (`IP.x`) in `alt_names`. Change them to your own:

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

Then run these commands in order:

```bash
openssl genrsa -out server.key 2048
openssl req -new -key server.key -out server.csr -config server.cnf
openssl x509 -req -days 3650 -in server.csr -signkey server.key -out server.crt -extensions req_ext -extfile server.cnf
cat server.key server.crt > ./ssl.pem
```

Show the domains and IP addresses in the certificate:

```bash
openssl x509 -in server.crt -noout -text | grep -A1 "Subject Alternative Name"
```
