const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/api/users' });
const PORT = 3000;

let nextId = 3;
let users = [
  { id: 1, name: 'Иванов Иван', group: 'ББМО-01-23' },
  { id: 2, name: 'Петрова Мария', group: 'ББМО-01-23' }
];

// GET /api/users — список всех пользователей
router.get('/', (ctx) => {
  ctx.body = users;
});

// GET /api/users/:id — один пользователь
router.get('/:id', (ctx) => {
  const id = Number(ctx.params.id);
  const user = users.find((u) => u.id === id);
  if (!user) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден' };
    return;
  }
  ctx.body = user;
});

// POST /api/users — добавление пользователя
router.post('/', (ctx) => {
  const { name, group } = ctx.request.body || {};
  if (!name || typeof name !== 'string' || !group || typeof group !== 'string') {
    ctx.status = 400;
    ctx.body = { error: 'Невалидные данные: требуются строковые поля name и group' };
    return;
  }
  const newUser = { id: nextId++, name: name.trim(), group: group.trim() };
  users.push(newUser);
  ctx.status = 201;
  ctx.body = newUser;
});

// PUT /api/users/:id — обновление пользователя
router.put('/:id', (ctx) => {
  const id = Number(ctx.params.id);
  const user = users.find((u) => u.id === id);
  if (!user) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден' };
    return;
  }
  const { name, group } = ctx.request.body || {};
  if ((!name && !group) || (name && typeof name !== 'string') || (group && typeof group !== 'string')) {
    ctx.status = 400;
    ctx.body = { error: 'Невалидные данные для обновления' };
    return;
  }
  if (name) user.name = name.trim();
  if (group) user.group = group.trim();
  ctx.body = user;
});

// DELETE /api/users/:id — удаление пользователя
router.delete('/:id', (ctx) => {
  const id = Number(ctx.params.id);
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) {
    ctx.status = 404;
    ctx.body = { error: 'Пользователь не найден' };
    return;
  }
  const [deleted] = users.splice(idx, 1);
  ctx.body = { message: 'Пользователь успешно удалён', user: deleted };
});

app.use(bodyParser());
app.use(router.routes()).use(router.allowedMethods());

app.listen(PORT, () => {
  console.log(`Задание 2 (Users API) запущено: http://localhost:${PORT}/api/users`);
});
