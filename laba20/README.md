# Lab 20 for group 478

See the [screenshots](screenshots) for captured local verification output.

From `laba20`, run `node server.js` and send requests to port 3020. Use `curl -i` to see headers, `curl -N http://localhost:3020/stream` for streamed chunks and `curl --path-as-is` if checking traversal rejection. Static output is available at `/static/index.html`.

For HTTPS on port 3443, create a local development certificate and pass it to the server.

```bash
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -subj '/CN=localhost' \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout tls-key.pem -out tls-cert.pem
TLS_KEY=tls-key.pem TLS_CERT=tls-cert.pem node server.js
```

From another terminal, run `curl --cacert tls-cert.pem https://localhost:3443/about`. Press Ctrl+C to stop the servers.
