const Koa = require('koa');

const app = new Koa();
const PORT = 3000;
const GROUP = 'ББМО-01-23'; 

app.use(async (ctx) => {
  if (ctx.path === '/') {
    const now = new Date().toLocaleString('ru-RU');
    ctx.type = 'text/html; charset=utf-8';
    ctx.body = `
      <!DOCTYPE html>
      <html lang="ru">
      <head>
        <meta charset="UTF-8" />
        <title>Лабораторная работа №15</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 640px; margin: 40px auto; padding: 20px; background: #f4f6f8; }
          .card { background: #fff; padding: 24px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
          h1 { color: #2c3e50; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Лабораторная работа №15</h1>
          <p><strong>Группа:</strong> ${GROUP}</p>
          <p><strong>Текущая дата и время:</strong> ${now}</p>
          <p>Добро пожаловать на веб-сервер, созданный с помощью Koa.js!</p>
        </div>
      </body>
      </html>
    `;
  } else {
    ctx.status = 404;
    ctx.body = 'Страница не найдена';
  }
});

app.listen(PORT, () => {
  console.log(`Сервер Koa.js запущен: http://localhost:${PORT}`);
});
