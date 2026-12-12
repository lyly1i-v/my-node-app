const express = require('express');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = 3000;

app.use(express.json());

// 1. Middleware логирования
app.use((req, res, next) => {
  const start = Date.now();
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date(start);
  const ts = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`[${ts}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });
  next();
});

// 2. Middleware сжатия (gzip / deflate по Accept-Encoding)
app.use(compression());

// 3. Middleware ограничения скорости (не более 100 запросов/мин с одного IP)
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много запросов, попробуйте позже', status: 429 }
});
app.use(limiter);

// Тестовые маршруты
app.get('/books', (req, res) => {
  res.json([{ id: 1, title: 'Война и мир', author: 'Толстой', year: 1869 }]);
});

// Синхронная ошибка
app.get('/error', (req, res, next) => {
  const err = new Error('Тестовая синхронная ошибка');
  err.status = 500;
  next(err);
});

// Асинхронная ошибка
app.get('/async-error', async (req, res, next) => {
  try {
    await new Promise((_, reject) => {
      setTimeout(() => {
        const err = new Error('Книга не найдена (асинхронная ошибка)');
        err.status = 404;
        reject(err);
      }, 100);
    });
  } catch (err) {
    next(err);
  }
});

// 4. Централизованный обработчик ошибок
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Внутренняя ошибка сервера',
    status
  });
});

app.listen(PORT, () => {
  console.log(`Задание 3 (Express Middleware) запущено: http://localhost:${PORT}`);
});
