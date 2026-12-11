const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const LOG_FILE = path.join(__dirname, 'operations.log');

app.use(express.json());

function logOperation(action, details) {
  const line = `[${new Date().toISOString()}] ${action}: ${JSON.stringify(details)}\n`;
  fs.appendFile(LOG_FILE, line, () => {});
}

let nextId = 5;
let books = [
  { id: 1, title: 'Война и мир', author: 'Толстой', year: 1869, genre: 'роман' },
  { id: 2, title: 'Преступление и наказание', author: 'Достоевский', year: 1866, genre: 'роман' },
  { id: 3, title: 'Мастер и Маргарита', author: 'Булгаков', year: 1967, genre: 'фантастика' },
  { id: 4, title: 'Анна Каренина', author: 'Толстой', year: 1877, genre: 'роман' }
];

// GET /api/books/stats — статистика по книгам (ДО /:id)
app.get('/api/books/stats', (req, res) => {
  const byAuthor = {};
  const byGenre = {};
  let oldestYear = Infinity;
  let newestYear = -Infinity;

  for (const b of books) {
    byAuthor[b.author] = (byAuthor[b.author] || 0) + 1;
    byGenre[b.genre] = (byGenre[b.genre] || 0) + 1;
    if (b.year < oldestYear) oldestYear = b.year;
    if (b.year > newestYear) newestYear = b.year;
  }

  res.json({
    totalBooks: books.length,
    byAuthor,
    byGenre,
    oldestYear: books.length ? oldestYear : null,
    newestYear: books.length ? newestYear : null
  });
});

// GET /api/books — фильтрация, пагинация, сортировка, поиск
app.get('/api/books', (req, res) => {
  let result = [...books];
  const { author, year, yearFrom, yearTo, search, sort } = req.query;
  const limit = Math.max(1, Number(req.query.limit) || 10);
  const page = Math.max(1, Number(req.query.page) || 1);

  if (author) result = result.filter((b) => b.author.toLowerCase().includes(String(author).toLowerCase()));
  if (year) result = result.filter((b) => b.year === Number(year));
  if (yearFrom) result = result.filter((b) => b.year >= Number(yearFrom));
  if (yearTo) result = result.filter((b) => b.year <= Number(yearTo));
  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
  }

  if (sort) {
    const desc = String(sort).startsWith('-');
    const field = desc ? String(sort).slice(1) : String(sort);
    if (['title', 'author', 'year', 'id'].includes(field)) {
      result.sort((a, b) => {
        const cmp = typeof a[field] === 'string'
          ? a[field].localeCompare(b[field], 'ru')
          : a[field] - b[field];
        return desc ? -cmp : cmp;
      });
    }
  }

  const total = result.length;
  const start = (page - 1) * limit;
  const data = result.slice(start, start + limit);

  res.json({ total, page, limit, totalPages: Math.ceil(total / limit), data });
});

app.get('/api/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  res.json(book);
});

app.post('/api/books', (req, res) => {
  const { title, author, year, genre = 'другое' } = req.body || {};
  const currentYear = new Date().getFullYear();

  if (!title || !String(title).trim() || !author || !String(author).trim()) {
    return res.status(400).json({ error: 'Название и автор не должны быть пустыми' });
  }
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1000 || y > currentYear) {
    return res.status(400).json({ error: `Год издания должен быть от 1000 до ${currentYear}` });
  }

  const duplicate = books.find(
    (b) => b.title.toLowerCase() === String(title).trim().toLowerCase() &&
           b.author.toLowerCase() === String(author).trim().toLowerCase()
  );
  if (duplicate) {
    return res.status(409).json({ error: 'Такая книга этого автора уже существует' });
  }

  const created = { id: nextId++, title: String(title).trim(), author: String(author).trim(), year: y, genre: String(genre).trim() };
  books.push(created);
  logOperation('CREATE_BOOK', created);
  res.status(201).json(created);
});

app.put('/api/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  const { title, author, year, genre } = req.body || {};
  if (title !== undefined) {
    if (!String(title).trim()) return res.status(400).json({ error: 'Название не может быть пустым' });
    book.title = String(title).trim();
  }
  if (author !== undefined) book.author = String(author).trim();
  if (year !== undefined) {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1000 || y > new Date().getFullYear()) {
      return res.status(400).json({ error: 'Некорректный год издания' });
    }
    book.year = y;
  }
  if (genre !== undefined) book.genre = String(genre).trim();
  logOperation('UPDATE_BOOK', book);
  res.json(book);
});

app.delete('/api/books/:id', (req, res) => {
  const idx = books.findIndex((b) => b.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Книга не найдена' });
  const [removed] = books.splice(idx, 1);
  logOperation('DELETE_BOOK', removed);
  res.json({ message: 'Книга удалена', book: removed });
});

app.listen(PORT, () => {
  console.log(`Задание 4 (Library API) запущено: http://localhost:${PORT}/api/books`);
});
