const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const { join, extname } = require('node:path');
const { pipeline } = require('node:stream/promises');
const group = '478';
const records = new Map([[1, { id: 1, name: 'Alex', group }]]);
let nextId = 2;
const metrics = { requests: 0, errors: 0, methods: {}, statuses: {} };
const mime = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const cache = new Map();
function json(res, status, value, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(value));
}
function fail(status, message) {
  throw Object.assign(Error(message), { status });
}
async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= 1024 * 1024) chunks.push(chunk);
  }
  console.log('Request body bytes:', size);
  if (size > 1024 * 1024) fail(413, 'Request exceeds 1 MiB');
  const text = Buffer.concat(chunks).toString();
  switch (req.headers['content-type']?.split(';')[0]) {
    case 'application/json':
      try { return JSON.parse(text); } catch { fail(400, 'Invalid JSON'); }
      break;
    case 'application/x-www-form-urlencoded':
      return Object.fromEntries(new URLSearchParams(text));
    case 'text/plain':
      return text;
    default:
      fail(415, 'Unsupported media type');
  }
}
async function students(req, res, url, id) {
  if (req.method === 'GET') {
    if (id !== undefined) {
      if (!records.has(id)) fail(404, 'Student not found');
      return json(res, 200, records.get(id));
    }
    const filter = url.searchParams.get('group');
    return json(res, 200, [...records.values()].filter(student => !filter || student.group === filter));
  }
  if ((id === undefined && req.method === 'POST') || (id !== undefined && req.method === 'PUT')) {
    if (id !== undefined && !records.has(id)) fail(404, 'Student not found');
    const data = await body(req);
    if (typeof data?.name !== 'string' || !data.name.trim()) fail(400, 'Name is required');
    const student = { id: id ?? nextId++, name: data.name.trim(), group };
    records.set(student.id, student);
    return json(res, id === undefined ? 201 : 200, student);
  }
  if (id !== undefined && req.method === 'DELETE') {
    if (!records.delete(id)) fail(404, 'Student not found');
    res.writeHead(204).end();
    return;
  }
  return json(res, 405, { error: 'Method not allowed' }, { Allow: id === undefined ? 'GET, POST' : 'GET, PUT, DELETE' });
}
async function route(req, res) {
  const rawPath = decodeURIComponent(req.url.split('?')[0]);
  if (rawPath.includes('\\') || rawPath.includes('\0') || rawPath.split('/').includes('..')) fail(403, 'Invalid path');
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  const match = /^\/api\/students(?:\/(\d+))?\/?$/.exec(path);
  if (match) return students(req, res, url, match[1] === undefined ? undefined : Number(match[1]));
  if (req.method === 'POST' && ['/echo', '/form'].includes(path)) return json(res, 200, { data: await body(req) });
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' }, { Allow: 'GET' });
  if (path === '/') return json(res, 200, { message: 'Welcome', group });
  if (path === '/about') return json(res, 200, { lab: 20, group });
  if (path === '/headers') return json(res, 200, req.headers);
  if (path === '/headers/set') return json(res, 200, { group }, { 'Cache-Control': 'no-store', 'X-Lab': '20' });
  if (path === '/headers/check') return json(res, 200, { 'user-agent': req.headers['user-agent'] ?? null, 'x-group': req.headers['x-group'] ?? null });
  if (path === '/metrics') return json(res, 200, { group, ...metrics });
  if (path.startsWith('/static/')) {
    const relative = rawPath.slice('/static/'.length);
    if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(relative)) fail(404, 'Asset not found');
    const file = join(__dirname, 'public', relative);
    const cached = cache.get(file);
    const stat = await fs.stat(file).catch(error => {
      if (error.code === 'ENOENT') fail(404, 'Asset not found');
      throw error;
    });
    if (!stat.isFile()) fail(404, 'Asset not found');
    const etag = '"' + stat.size + '-' + Math.trunc(stat.mtimeMs) + '"';
    const modified = stat.mtime.toUTCString();
    const headers = { ETag: etag, 'Last-Modified': modified, 'Cache-Control': 'public, max-age=60' };
    const match = req.headers['if-none-match'];
    if (match === etag || (!match && Date.parse(req.headers['if-modified-since']) >= Date.parse(modified))) return res.writeHead(304, headers).end();
    const canCache = stat.size <= 256 * 1024;
    if (canCache) {
      const valid = cached?.etag === etag && cached.expires > Date.now();
      const content = valid ? cached.content : await fs.readFile(file);
      if (!valid) cache.set(file, { content, etag, expires: Date.now() + 60_000 });
      res.writeHead(200, { ...headers, 'X-Cache': valid ? 'HIT' : 'MISS', 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': content.length });
      return res.end(content);
    }
    res.writeHead(200, { ...headers, 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
    return pipeline(createReadStream(file), res);
  }
  if (path === '/stream') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return pipeline((async function* () {
      for (let i = 1; i <= 5; i++) {
        yield 'Group 478 chunk ' + i + '\n';
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    })(), res);
  }
  fail(404, 'Not found');
}
function logger(req, res, next) {
  const start = performance.now();
  res.setHeader('X-Group', group);
  metrics.requests++;
  res.on('finish', () => {
    if (res.statusCode >= 400) metrics.errors++;
    metrics.statuses[res.statusCode] = (metrics.statuses[res.statusCode] ?? 0) + 1;
    const line = [req.method, req.url, res.statusCode, (performance.now() - start).toFixed(1) + ' ms'].join(' ');
    console.log(line);
    fs.appendFile(join(__dirname, 'access.log'), line + '\n').catch(error => console.error(error.message));
  });
  metrics.methods[req.method] = (metrics.methods[req.method] ?? 0) + 1;
  return next();
}
const middleware = [logger, route];
function handle(req, res) {
  async function dispatch(index) {
    return middleware[index](req, res, () => dispatch(index + 1));
  }
  dispatch(0).catch(error => {
    if (res.headersSent) return res.destroy(error);
    const status = error.status ?? (error instanceof URIError ? 400 : 500);
    json(res, status, { error: status === 500 ? 'Internal server error' : error.message });
  });
}
function observe(server) {
  server.on('clientError', (error, socket) => {
    console.error('Client:', error.code ?? error.message);
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  });
  server.on('error', error => { console.error('Server:', error.message); process.exit(1); });
  return server;
}
async function main() {
  const servers = [observe(http.createServer(handle))];
  servers[0].listen(Number(process.env.PORT ?? 3020), '127.0.0.1', () => console.log('HTTP port', servers[0].address().port));
  if (process.env.TLS_KEY && process.env.TLS_CERT) {
    const [key, cert] = await Promise.all([fs.readFile(process.env.TLS_KEY), fs.readFile(process.env.TLS_CERT)]);
    const tls = observe(https.createServer({ key, cert }, handle));
    servers.push(tls);
    tls.listen(Number(process.env.HTTPS_PORT ?? 3443), '127.0.0.1', () => console.log('HTTPS port', tls.address().port));
  }
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      for (const server of servers) server.close(() => console.log(signal, 'server closed'));
    });
  }
}
main().catch(error => { console.error(error); process.exit(1); });
