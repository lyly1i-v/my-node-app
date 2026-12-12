const Koa = require('koa');
const Router = require('@koa/router');
const parse = require('koa-bodyparser');
const { WebSocket, WebSocketServer } = require('ws');
const { connect, StudentDAO } = require('./store');
async function main() {
  const { client, db } = await connect();
  const dao = new StudentDAO(db);
  await dao.indexes();
  const app = new Koa();
  const router = new Router({ prefix: '/api' });
  const metrics = { group: '478', requests: 0, changes: 0, commits: 0, rollbacks: 0, cacheHits: 0, errors: 0, totalMs: 0 };
  let statsCache;
  let revision = 0;
  function invalidate() { statsCache = undefined; revision++; }
  app.use(async (ctx, next) => {
    const start = performance.now();
    metrics.requests++;
    ctx.set('X-Group', '478');
    try { await next(); } catch (error) {
      ctx.status = error.status ?? 500;
      ctx.body = { error: ctx.status < 500 ? error.message : 'Internal error' };
    }
    if (ctx.status >= 400) metrics.errors++;
    metrics.totalMs += performance.now() - start;
    console.log(ctx.method, ctx.path, ctx.status);
  });
  router.get('/students', async ctx => { ctx.body = { group: '478', ...await dao.list(ctx.query) }; });
  router.get('/students/search', async ctx => { ctx.body = await dao.list({ search: ctx.query.q }); });
  router.get('/students/stats', async ctx => {
    if (statsCache && statsCache.expires > Date.now()) {
      metrics.cacheHits++;
      ctx.set('X-Cache', 'HIT');
      ctx.body = statsCache.data;
      return;
    }
    const before = revision;
    const data = await dao.stats();
    if (before === revision) statsCache = { data, expires: Date.now() + 60_000 };
    ctx.set('X-Cache', 'MISS');
    ctx.body = data;
  });
  router.get('/metrics', ctx => { ctx.body = { ...metrics, averageMs: metrics.totalMs / metrics.requests }; });
  router.get('/students/:id', async ctx => {
    const value = await dao.get(ctx.params.id);
    if (!value) ctx.throw(404);
    ctx.body = value;
  });
  router.post('/students', async ctx => {
    ctx.body = await dao.create(ctx.request.body);
    invalidate();
    ctx.status = 201;
  });
  router.put('/students/:id', async ctx => {
    const value = await dao.update(ctx.params.id, ctx.request.body);
    if (value) invalidate();
    if (!value) ctx.throw(404);
    ctx.body = value;
  });
  router.delete('/students/:id', async ctx => {
    if (!(await dao.remove(ctx.params.id))) ctx.throw(404);
    invalidate();
    ctx.status = 204;
  });
  router.post('/students/batch', async ctx => {
    const batch = ctx.request.body;
    if (!Array.isArray(batch) || !batch.length || batch.length > 100) ctx.throw(400, 'Send 1 to 100 students');
    const session = client.startSession();
    try {
      const data = await session.withTransaction(async () => {
        const created = [];
        for (const item of batch) created.push(await dao.create(item, session));
        return created;
      });
      invalidate();
      metrics.commits++;
      ctx.body = { transaction: 'committed', data };
      ctx.status = 201;
    } catch (error) {
      metrics.rollbacks++;
      ctx.status = error.status ?? 500;
      ctx.body = { transaction: 'rolled_back', error: ctx.status < 500 ? error.message : 'Database request failed' };
    } finally { await session.endSession(); }
  });
  const changes = dao.students.watch([], { maxAwaitTimeMS: 250 });
  try { await changes.tryNext(); } catch (error) { await client.close(); throw error; }
  const server = app.use(parse()).use(router.routes()).use(router.allowedMethods()).listen(Number(process.env.PORT ?? 3023), '127.0.0.1');
  server.on('listening', () => console.log('MongoDB API port', server.address().port));
  const sockets = new WebSocketServer({ server, path: '/ws' });
  async function broadcast() {
    for await (const event of changes) {
    invalidate();
    metrics.changes++;
    const message = JSON.stringify({ operation: event.operationType, key: event.documentKey });
    console.log('Change Stream:', message);
    for (const socket of sockets.clients) if (socket.readyState === WebSocket.OPEN) socket.send(message);
    }
  }
  void broadcast().catch(error => { if (!changes.closed) console.error('Change Stream:', error.message); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
    server.close();
    await changes.close();
    await client.close();
  });
}
main().catch(error => { console.error(error); process.exitCode = 1; });
