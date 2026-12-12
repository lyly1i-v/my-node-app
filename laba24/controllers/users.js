const { Readable } = require('node:stream');
function admin(ctx, next) {
  if (ctx.state.user.role !== 'admin') ctx.throw(403, 'Admin role required');
  return next();
}
function owner(ctx, next) {
  if (ctx.state.user.role !== 'admin' && ctx.state.user.sub !== ctx.params.id) ctx.throw(403, 'Access denied');
  return next();
}
function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+@\-\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
module.exports = function routes(router, service, auth, onLogin) {
  router.get('/api/users', async ctx => { ctx.body = await service.list(ctx.query); });
  router.post('/api/users', async ctx => {
    ctx.body = { data: await service.create(ctx.request.body) };
    ctx.status = 201;
  });
  router.get('/api/users/stats', async ctx => { ctx.body = await service.stats(); });
  router.get('/api/users/export', auth.authenticate, admin, ctx => {
    const fields = ['name', 'email', 'group_name', 'age', 'role'];
    ctx.type = 'text/csv';
    ctx.attachment('users.csv');
    ctx.body = Readable.from((async function* () {
      yield fields.join(',') + '\n';
      for await (const user of service.export()) yield fields.map(key => csvCell(user[key])).join(',') + '\n';
    })());
  });
  router.get('/api/users/:id', async ctx => {
    const data = await service.get(ctx.params.id);
    if (!data) ctx.throw(404, 'User not found');
    ctx.body = { data };
  });
  router.put('/api/users/:id', auth.authenticate, owner, async ctx => {
    const data = await service.update(ctx.params.id, ctx.request.body);
    if (!data) ctx.throw(404, 'User not found');
    ctx.body = { data };
  });
  router.delete('/api/users/:id', auth.authenticate, owner, async ctx => {
    if (!(await service.remove(ctx.params.id))) ctx.throw(404, 'User not found');
    ctx.status = 204;
  });
  router.post('/api/auth/register', async ctx => {
    const data = await service.create(ctx.request.body);
    ctx.body = { data, ...await auth.issue(data) };
    ctx.status = 201;
  });
  router.post('/api/auth/login', async ctx => {
    onLogin(ctx);
    const tokens = await auth.login(ctx.request.body);
    console.log('Login attempt', tokens ? 'accepted' : 'rejected');
    if (!tokens) ctx.throw(401, 'Invalid credentials');
    ctx.body = tokens;
  });
  router.post('/api/auth/refresh', async ctx => {
    const tokens = await auth.refresh(ctx.request.body);
    if (!tokens) ctx.throw(401, 'Invalid refresh token');
    ctx.body = tokens;
  });
  router.post('/api/auth/logout', async ctx => {
    await auth.logout(ctx.request.body);
    ctx.status = 204;
  });
  router.get('/api/admin/users', auth.authenticate, admin, async ctx => { ctx.body = await service.list(ctx.query); });
};
