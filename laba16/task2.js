const express = require('express');

const app = express();
const PORT = 3000;

app.use(express.json());

let nextId = 3;
let books = [
  { id: 1, title: 'Война и мир', author: 'Толстой', year: 1869 },
  { id: 2, title: 'Анна Каренина', author: 'Толстой', year: 1877 }
];

// GET /api/books — список всех книг
app.get('/api/books', (req, res) => {
  res.json(books);
});

// GET /api/books/search?author=Толстой — поиск по автору (строго ДО /:id!)
app.get('/api/books/search', (req, res) => {
  const { author } = req.query;
  if (!author) {
    return res.status(400).json({ error: 'Укажите параметр author' });
  }
  const q = String(author).toLowerCase();
  const found = books.filter((b) => b.author.toLowerCase().includes(q));
  res.json(found);
});

// GET /api/books/:id — конкретная книга
app.get('/api/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });
  res.json(book);
});

// POST /api/books — добавление книги
app.post('/api/books', (req, res) => {
  const { title, author, year } = req.body || {};
  if (!title || !author || !Number.isInteger(Number(year))) {
    return res.status(400).json({ error: 'Невалидные данные: нужны title, author и числовой year' });
  }
  const created = { id: nextId++, title: String(title).trim(), author: String(author).trim(), year: Number(year) };
  books.push(created);
  res.status(201).json(created);
});

// PUT /api/books/:id — обновление книги
app.put('/api/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) return res.status(404).json({ error: 'Книга не найдена' });

  const { title, author, year } = req.body || {};
  if (!title && !author && year === undefined) {
    return res.status(400).json({ error: 'Передайте хотя бы одно поле для обновления' });
  }
  if (year !== undefined && !Number.isInteger(Number(year))) {
    return res.status(400).json({ error: 'Поле year должно быть целым числом' });
  }
  if (title) book.title = String(title).trim();
  if (author) book.author = String(author).trim();
  if (year !== undefined) book.year = Number(year);

  res.json(book);
});

// DELETE /api/books/:id — удаление книги
app.delete('/api/books/:id', (req, res) => {
  const idx = books.findIndex((b) => b.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Книга не найдена' });
  const [removed] = books.splice(idx, 1);
  res.json({ message: 'Книга успешно удалена', book: removed });
});

app.get('/', (req, res) => {
  res.send('Сервер задания 3 работает! Перейдите по нужному эндпоинту.');
});

app.listen(PORT, () => {
  console.log(`Задание 2 (Books API) запущено: http://localhost:${PORT}/api/books`);
});
