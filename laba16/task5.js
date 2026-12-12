const express = require('express');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'super_secret_key_lab16';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 минут

app.use(express.json());
app.use(express.text({ type: 'text/csv' }));

// --- In-memory кэш (5 минут) ---
const cache = new Map();
function cacheMiddleware(req, res, next) {
  if (req.method !== 'GET') return next();
  const key = req.originalUrl;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(hit.data);
  }
  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) {
      cache.set(key, { data: body, ts: Date.now() });
    }
    res.setHeader('X-Cache', 'MISS');
    return origJson(body);
  };
  next();
}
function invalidateCache() {
  cache.clear();
}

// --- Генерация 100 книг (на основе группы ББМО-01-23) ---
const GENRES = ['роман', 'фантастика', 'детектив', 'история', 'научпоп'];
const AUTHORS = ['Толстой', 'Достоевский', 'Булгаков', 'Чехов', 'Пушкин', 'Стругацкие', 'Лем', 'Азимов'];

let books = Array.from({ length: 100 }, (_, i) => ({
  id: i + 1,
  title: `Книга #${i + 1} (ББМО-01-23)`,
  author: AUTHORS[i % AUTHORS.length],
  year: 1920 + (i % 105),
  genre: GENRES[i % GENRES.length],
  isbn: `978-5-${String(10000 + i).padStart(5, '0')}-${String(i % 90 + 10)}-${i % 10}`,
  available: i % 3 !== 0,
  reviews: []
}));
let nextBookId = 101;

// --- Пользователи (есть встроенный админ) ---
const users = [
  { id: 1, email: 'admin@lib.ru', password: 'admin123', name: 'Администратор', role: 'admin' }
];
let nextUserId = 2;

// --- Joi схемы валидации ---
const bookSchema = Joi.object({
  title: Joi.string().min(2).max(150).required(),
  author: Joi.string().min(2).max(100).required(),
  year: Joi.number().integer().min(1000).max(new Date().getFullYear()).required(),
  genre: Joi.string().valid(...GENRES).required(),
  isbn: Joi.string().pattern(/^978-\d-\d{5}-\d{2}-\d$/).required(),
  available: Joi.boolean().default(true)
});

// --- JWT Middleware ---
function authenticateJWT(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Требуется JWT токен' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(403).json({ error: 'Недействительный или просроченный токен' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ разрешён только администраторам' });
  }
  next();
}

// --- Swagger документация (/api-docs) ---
const swaggerDocument = {
  openapi: '3.0.0',
  info: { title: 'Library REST API (ЛР №16)', version: '1.0.0', description: 'Полноценное API библиотеки с JWT и кэшированием' },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } }
  },
  paths: {
    '/auth/register': { post: { summary: 'Регистрация пользователя', responses: { 201: { description: 'Создан' } } } },
    '/auth/login': { post: { summary: 'Вход (получение JWT)', responses: { 200: { description: 'JWT токен' } } } },
    '/api/books': {
      get: { summary: 'Список книг (фильтрация, пагинация, кэш)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { summary: 'Добавить книгу (Admin)', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Создано' } } }
    },
    '/api/books/available': { get: { summary: 'Доступные книги', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } } },
    '/api/books/recommendations': { get: { summary: 'Рекомендации по жанру', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } } },
    '/api/books/export': { get: { summary: 'Экспорт в JSON/CSV (?format=csv)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Файл' } } } }
  }
};
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// --- Аутентификация ---
app.post('/auth/register', (req, res) => {
  const { email, password, name, role = 'user' } = req.body || {};
  if (!email || !password || !name) return res.status(400).json({ error: 'Нужны email, password и name' });
  if (users.find((u) => u.email === email)) return res.status(409).json({ error: 'Email уже зарегистрирован' });
  const user = { id: nextUserId++, email, password, name, role: role === 'admin' ? 'admin' : 'user' };
  users.push(user);
  res.status(201).json({ message: 'Пользователь успешно зарегистрирован', id: user.id, email: user.email, role: user.role });
});

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.find((u) => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Неверный email или пароль' });
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '2h' });
  res.json({ token, role: user.role });
});

// --- Защита всех маршрутов /api/books и /api/admin ---
app.use('/api/books', authenticateJWT);
app.use('/api/admin', authenticateJWT, requireAdmin);

app.get('/api/admin/stats', (req, res) => {
  res.json({ totalUsers: users.length, totalBooks: books.length, cacheSize: cache.size });
});

// Расширенные маршруты (ДО /:id)
app.get('/api/books/available', cacheMiddleware, (req, res) => {
  res.json(books.filter((b) => b.available));
});

app.get('/api/books/recommendations', cacheMiddleware, (req, res) => {
  const genre = req.query.genre || 'фантастика';
  const recs = books.filter((b) => b.genre.toLowerCase() === String(genre).toLowerCase()).slice(0, 5);
  res.json({ genre, recommendations: recs });
});

app.get('/api/books/export', (req, res) => {
  if (req.query.format === 'csv') {
    const header = 'id,title,author,year,genre,isbn,available';
    const rows = books.map((b) => `${b.id},"${b.title}","${b.author}",${b.year},"${b.genre}","${b.isbn}",${b.available}`);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="books.csv"');
    return res.send([header, ...rows].join('\n'));
  }
  res.json(books);
});

app.post('/api/books/import', requireAdmin, (req, res) => {
  const csvText = typeof req.body === 'string' ? req.body : '';
  const lines = csvText.trim().split('\n').slice(1); // пропускаем заголовок
  let imported = 0;
  for (const line of lines) {
    const [title, author, year, genre, isbn] = line.split(',').map((s) => s.replace(/^"|"$/g, '').trim());
    if (title && author && year) {
      books.push({ id: nextBookId++, title, author, year: Number(year), genre: genre || 'роман', isbn: isbn || `978-5-99999-${imported}-0`, available: true, reviews: [] });
      imported++;
    }
  }
  invalidateCache();
  res.status(201).json({ message: `Импортировано книг: ${imported}` });
});

// CRUD с кэшированием на GET
app.get('/api/books', cacheMiddleware, (req, res) => {
  let result = [...books];
  const { author, genre, search, sort } = req.query;
  const limit = Math.max(1, Number(req.query.limit) || 10);
  const page = Math.max(1, Number(req.query.page) || 1);

  if (author) result = result.filter((b) => b.author.toLowerCase().includes(String(author).toLowerCase()));
  if (genre) result = result.filter((b) => b.genre.toLowerCase() === String(genre).toLowerCase());
  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
  }
  if (sort) {
    const desc = String(sort).startsWith('-');
    const field = desc ? String(sort).slice(1) : String(sort);
    if (['title', 'year', 'author', 'id'].includes(field)) {
      result.sort((a, b) => (typeof a[field] === 'string' ? a[field].localeCompare(b[field], 'ru') : a[field] - b[field]) * (desc ? -1 : 1));
    }
  }
  const total = result.length;
  res.json({ total, page, limit, data: result.slice((page - 1) * limit, page * limit) });
});

app.get('/api/books/:id', cacheMiddleware, (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  res.json(book);
});

app.post('/api/books', requireAdmin, (req, res) => {
  const { error, value } = bookSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  const created = { id: nextBookId++, ...value, reviews: [] };
  books.push(created);
  invalidateCache();
  res.status(201).json(created);
});

app.put('/api/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  Object.assign(book, req.body);
  invalidateCache();
  res.json(book);
});

app.delete('/api/books/:id', requireAdmin, (req, res) => {
  const idx = books.findIndex((b) => b.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Книга не найдена' });
  const [removed] = books.splice(idx, 1);
  invalidateCache();
  res.json({ message: 'Книга удалена', book: removed });
});

app.post('/api/books/:id/reviews', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  const { rating, comment } = req.body || {};
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Оценка rating должна быть от 1 до 5' });
  const review = { user: req.user.email, rating: Number(rating), comment: comment || '', date: new Date().toISOString() };
  book.reviews.push(review);
  invalidateCache();
  res.status(201).json(review);
});

app.listen(PORT, () => {
  console.log(`Задание 5 (Express Expert API) запущено: http://localhost:${PORT}`);
  console.log(`Swagger документация: http://localhost:${PORT}/api-docs`);
});
