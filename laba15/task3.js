const Koa = require('koa');
const Router = require('@koa/router');

const app = new Koa();
const router = new Router();
const PORT = 3000;

function formatTimestamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// 1. Middleware обработки ошибок (вешаем первым, чтобы ловить ошибки всех нижестоящих)
app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const status = err.status || err.statusCode || 500;
    ctx.status = status;
    ctx.body = {
      error: err.expose ? err.message : 'Внутренняя ошибка сервера',
      details: err.message,
      status
    };
  }
});

// 2. Middleware логирования
app.use(async (ctx, next) => {
  const start = Date.now();
  const startTimeStr = formatTimestamp(new Date(start));
  await next();
  const ms = Date.now() - start;
  console.log(`[${startTimeStr}] ${ctx.method} ${ctx.url} ${ms}ms`);
});

// 3. Middleware авторизации (для защищённых маршрутов)
async function authMiddleware(ctx, next) {
  const authHeader = ctx.headers['authorization'];
  if (!authHeader) {
    ctx.status = 401;
    ctx.body = { error: 'Требуется заголовок Authorization', status: 401 };
    return;
  }
  await next();
}

router.get('/users', (ctx) => {
  ctx.body = [{ id: 1, name: 'Иванов Иван' }];
});

// Защищённый маршрут
router.get('/protected', authMiddleware, (ctx) => {
  ctx.body = {
    message: 'Доступ к защищённому ресурсу разрешён!',
    tokenUsed: ctx.headers['authorization']
  };
});

// Тестовый маршрут с ошибкой
router.get('/error', () => {
  throw new Error('Тестовое исключение для проверки middleware ошибок');
});

app.use(router.routes()).use(router.allowedMethods());

app.listen(PORT, () => {
  console.log(`Задание 3 (Middleware) запущено: http://localhost:${PORT}`);
});
