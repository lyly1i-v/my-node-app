const express = require('express');

const app = express();
const PORT = 3000;
const GROUP = 'ББМО-01-23';

app.get('/', (req, res) => {
  const now = new Date().toLocaleString('ru-RU');
  res.send(`
    <!DOCTYPE html>
    <html lang="ru">
    <head><meta charset="UTF-8"><title>Лабораторная работа №16</title></head>
    <body style="font-family: Arial, sans-serif; max-width: 650px; margin: 40px auto;">
      <h1>Лабораторная работа №16</h1>
      <p><strong>Группа:</strong> ${GROUP}</p>
      <p><strong>Текущая дата и время:</strong> ${now}</p>
      <p>Добро пожаловать на веб-сервер на базе Express.js!</p>
      <h3>Доступные маршруты:</h3>
      <ul>
        <li><a href="/">/ — Главная страница</a></li>
        <li><a href="/about">/about — О разработчике</a></li>
        <li><a href="/contacts">/contacts — Контакты</a></li>
      </ul>
    </body>
    </html>
  `);
});

app.get('/about', (req, res) => {
  res.send(`
    <h1>О разработчике</h1>
    <p>Студент группы ${GROUP}. Выполнение лабораторной работы №16 по Express.js.</p>
    <a href="/">На главную</a>
  `);
});

app.get('/contacts', (req, res) => {
  res.send(`
    <h1>Контактная информация</h1>
    <p>Email: student@university.ru</p>
    <p>Город: Барановичи</p>
    <a href="/">На главную</a>
  `);
});

app.listen(PORT, () => {
  console.log(`Express сервер запущен: http://localhost:${PORT}`);
});
