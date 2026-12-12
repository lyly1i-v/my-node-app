require('dotenv').config({ quiet: true });
const Koa = require('koa');
const Router = require('@koa/router');
const parse = require('koa-bodyparser');
const cors = require('@koa/cors');
const { MongoClient } = require('mongodb');
const { WebSocket, WebSocketServer } = require('ws');
const { model } = require('./models/user');
const { service } = require('./services/users');
const authService = require('./services/auth');
const routes = require('./controllers/users');
const openapi = require('./openapi.json');

async function start({ port = Number(process.env.PORT ?? 3024), uri = process.env.MONGO_URI, secret = process.env.JWT_SECRET } = {}) {
  if (!secret || Buffer.byteLength(secret) < 32) throw Error('Set JWT_SECRET to at least 32 bytes');
  const client = new MongoClient(uri ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0', { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(process.env.USERS_DB ?? 'users_478');
    const { users, sessions } = await model(db);
    const app = new Koa();
    const router = new Router();
    const attempts = new Map();
    const metrics = { group: '478', requests: 0, errors: 0, notifications: 0 };
    const cleanup = setInterval(() => {
      for (const [ip, record] of attempts) if (record.expires <= Date.now()) attempts.delete(ip);
    }, 60_000).unref();
    function onLogin(ctx) {
      const previous = attempts.get(ctx.ip);
      const record = previous?.expires > Date.now() ? previous : { count: 0, expires: Date.now() + 60_000 };
      attempts.set(ctx.ip, record);
      if (++record.count > 10) {
        ctx.set('Retry-After', String(Math.ceil((record.expires - Date.now()) / 1000)));
        ctx.throw(429, 'Too many login attempts');
      }
    }
    app.use(async (ctx, next) => {
      metrics.requests++;
      ctx.set('X-Group', '478');
      ctx.set('X-Content-Type-Options', 'nosniff');
      try {
        await next();
        if (ctx.status === 404 && !ctx.body) {
          ctx.body = { error: 'Route not found' };
          ctx.status = 404;
        }
      } catch (error) {
        const status = error.code === 11000 ? 409 : error.status ?? 500;
        ctx.status = status;
        ctx.body = { error: status === 409 ? 'Email already exists' : status < 500 ? error.message : 'Service unavailable' };
        if (status >= 500) console.error(error.message);
      }
      if (ctx.status >= 400) metrics.errors++;
      console.log(ctx.method, ctx.path, ctx.status);
    });
    app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:3024' }));
    router.get('/health', async ctx => {
      try { await db.command({ ping: 1 }); } catch { ctx.throw(503, 'Database unavailable'); }
      ctx.body = { status: 'ok', database: 'connected', uptime: process.uptime() };
    });
    router.get('/ready', async ctx => {
      try { await db.command({ ping: 1 }); } catch { ctx.throw(503, 'Database unavailable'); }
      ctx.body = { status: 'ready' };
    });
    router.get('/metrics', ctx => {
      if (ctx.accepts('json', 'text') === 'text') {
        ctx.type = 'text/plain';
        ctx.body = ['requests', 'errors', 'notifications'].map(key => 'lab24_' + key + '_total{group="478"} ' + metrics[key]).join('\n') + '\n';
      } else ctx.body = metrics;
    });
    router.get('/openapi.json', ctx => { ctx.body = openapi; });
    router.get(['/docs', '/api-docs'], ctx => {
      ctx.type = 'html';
      ctx.body = '<!doctype html><meta charset="utf-8"><title>Group 478 API</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:"/openapi.json",dom_id:"#swagger-ui"})</script>';
    });
    routes(router, service(users), authService(users, sessions, secret), onLogin);
    const stream = users.watch([], { maxAwaitTimeMS: 250 });
    await stream.tryNext();
    const server = app.use(parse({ jsonLimit: '128kb' })).use(router.routes()).use(router.allowedMethods()).listen(port, process.env.HOST ?? '127.0.0.1');
    const sockets = new WebSocketServer({ server, path: '/ws' });
    async function broadcast() {
      for await (const event of stream) {
      metrics.notifications++;
      const message = JSON.stringify({ operation: event.operationType, group: '478' });
      for (const socket of sockets.clients) if (socket.readyState === WebSocket.OPEN) socket.send(message);
      }
    }
    void broadcast().catch(error => { if (!stream.closed) console.error('Change Stream:', error.message); });
    async function close() {
      clearInterval(cleanup);
      for (const socket of sockets.clients) socket.terminate();
      await Promise.all([
        new Promise(resolve => sockets.close(resolve)),
        new Promise(resolve => server.close(resolve)),
        stream.close()
      ]);
      await client.close();
    }
    return { server, close };
  } catch (error) {
    await client.close();
    throw error;
  }
}
if (require.main === module) {
  start().then(({ server, close }) => {
    const log = () => console.log('Users API port', server.address().port);
    if (server.listening) log();
    else server.on('listening', log);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void close());
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { start };
