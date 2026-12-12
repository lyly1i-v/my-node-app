const Koa = require('koa');
const Router = require('@koa/router');
const parse = require('koa-bodyparser');
const Joi = require('joi');
const { mysql, config, migrate, transaction } = require('./db');
const StudentDAO = require('./student-dao');
async function main() {
  const pool = mysql.createPool(config);
  try { await migrate(pool); } catch (error) { await pool.end(); throw error; }
  const dao = new StudentDAO(pool);
  const app = new Koa();
  const router = new Router({ prefix: '/api' });
  const metrics = { group: '478', requests: 0, hits: 0, commits: 0, rollbacks: 0 };
  const ttl = 60_000;
  let cache;
  app.use(async (ctx, next) => {
    const start = performance.now();
    metrics.requests++;
    ctx.db = pool;
    ctx.set('X-Group', '478');
    try { await next(); } catch (error) {
      ctx.status = error.status ?? ({ ER_DUP_ENTRY: 409, ER_NO_REFERENCED_ROW: 400, ECONNREFUSED: 503 }[error.code] ?? 500);
      ctx.body = { error: ctx.status < 500 ? error.message : 'Database request failed' };
    }
    if (ctx.status >= 400) metrics.errors = (metrics.errors ?? 0) + 1;
    metrics.totalMs = (metrics.totalMs ?? 0) + performance.now() - start;
    console.log(ctx.method, ctx.path, ctx.status);
  });
  router.get('/students', async ctx => { ctx.body = { group: '478', data: await dao.list(ctx.query) }; });
  router.get('/students/stats', async ctx => {
    if (cache && cache.expires > Date.now()) {
      metrics.hits++;
      ctx.set('X-Cache', 'HIT');
    } else {
      cache = { data: await dao.stats(), expires: Date.now() + ttl };
      ctx.set('X-Cache', 'MISS');
    }
    ctx.body = cache.data;
  });
  router.get('/metrics', ctx => { ctx.body = { ...metrics, averageMs: (metrics.totalMs ?? 0) / metrics.requests }; });
  router.get('/cache/stats', ctx => { ctx.body = { hits: metrics.hits, cached: Boolean(cache && cache.expires > Date.now()), ttl }; });
  router.get('/groups', async ctx => { ctx.body = await dao.query('SELECT id, name FROM student_groups ORDER BY id', [], ctx.db); });
  router.post('/groups', async ctx => {
    const { error, value } = Joi.object({ id: Joi.string().pattern(/^\d{1,20}$/).required(), name: Joi.string().trim().min(2).max(100).required() }).required().validate(ctx.request.body);
    if (error) ctx.throw(400, error.message);
    await dao.query('INSERT INTO student_groups (id, name) VALUES (?, ?)', [value.id, value.name], ctx.db);
    ctx.body = value;
    ctx.status = 201;
  });
  router.get('/groups/:id/students', async ctx => {
    const [group] = await dao.query('SELECT id FROM student_groups WHERE id = ?', [ctx.params.id], ctx.db);
    if (!group) ctx.throw(404, 'Group not found');
    ctx.body = await dao.query('SELECT * FROM students WHERE group_name = ? ORDER BY id', [group.id], ctx.db);
  });
  router.get('/students/:id', async ctx => {
    const student = await dao.find(Number(ctx.params.id));
    if (!student) ctx.throw(404);
    ctx.body = student;
  });
  router.post('/students', async ctx => {
    ctx.body = await dao.create(ctx.request.body);
    cache = undefined;
    ctx.status = 201;
  });
  router.put('/students/:id', async ctx => {
    const student = await dao.update(Number(ctx.params.id), ctx.request.body);
    if (!student) ctx.throw(404);
    cache = undefined;
    ctx.body = student;
  });
  router.delete('/students/:id', async ctx => {
    if (!(await dao.remove(Number(ctx.params.id)))) ctx.throw(404);
    cache = undefined;
    ctx.status = 204;
  });
  router.post('/students/batch', async ctx => {
    const batch = ctx.request.body;
    if (!Array.isArray(batch) || !batch.length || batch.length > 100) ctx.throw(400, 'Send 1 to 100 students');
    try {
      const created = await transaction(pool, async connection => {
        const students = [];
        for (const student of batch) students.push(await dao.create(student, connection));
        return students;
      });
      cache = undefined;
      metrics.commits++;
      ctx.body = { transaction: 'committed', data: created };
      ctx.status = 201;
    } catch (error) {
      metrics.rollbacks++;
      ctx.status = error.status ?? ({ ER_DUP_ENTRY: 409, ER_NO_REFERENCED_ROW: 400, ECONNREFUSED: 503 }[error.code] ?? 500);
      ctx.body = { transaction: 'rolled_back', error: ctx.status < 500 ? error.message : 'Database request failed' };
    }
  });
  const server = app.use(parse({ jsonLimit: '128kb' })).use(router.routes()).use(router.allowedMethods()).listen(Number(process.env.PORT ?? 3022), '127.0.0.1');
  server.on('listening', () => console.log('MySQL API port', server.address().port));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => void pool.end()));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
