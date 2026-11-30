const http = require('http');
const EventEmitter = require('events');
const logger = require('./logger');

// --- Задание 3: Вычисление числа Пи без сторонних библиотек (ряд Нилаканты) ---
function calculatePi() {
  let pi = 3;
  let sign = 1;
  for (let i = 2; i <= 2000; i += 2) {
    pi += sign * (4 / (i * (i + 1) * (i + 2)));
    sign = -sign;
  }
  // Отсекаем до 7 знаков после запятой (3.1415926)
  return Math.floor(pi * 1e7) / 1e7;
}

// --- Задание 3: Класс OrderHandler ---
class OrderHandler extends EventEmitter {
  processOrder(orderId) {
    this.emit('order:start', orderId);

    setTimeout(() => {
      this.emit('order:processing', orderId, 'Идёт обработка...');

      setTimeout(() => {
        const sum = Math.floor(Math.random() * (1000 - 100 + 1)) + 100;
        this.emit('order:complete', orderId, sum);
      }, 2000);
    }, 2000);
  }
}

const orderHandler = new OrderHandler();

orderHandler.on('order:start', (orderId) => {
  console.log(`[order:start] Заказ #${orderId} начат`);
});

orderHandler.on('order:processing', (orderId, message) => {
  console.log(`[order:processing] Заказ #${orderId}: ${message}`);
});

orderHandler.on('order:complete', (orderId, sum) => {
  const pi = calculatePi();
  console.log(`[order:complete] Заказ #${orderId} завершён на сумму ${sum} руб. PI=${pi}`);
});

// --- Задание 1: Класс AppServer ---
class AppServer extends EventEmitter {
  constructor() {
    super();
    this.server = null;
  }

  start(port) {
    this.server = http.createServer((req, res) => {
      this.emit('request:received', { url: req.url, method: req.method });

      // Эндпоинт для Задания 3: GET /order/<id>
      const orderMatch = req.method === 'GET' && req.url.match(/^\/order\/(\w+)$/);
      if (orderMatch) {
        const orderId = orderMatch[1];
        orderHandler.processOrder(orderId);
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Заказ #${orderId} принят в обработку`);
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Hello from Event-Driven Server!');
    });

    this.server.listen(port, () => {
      this.emit('server:started', port);
    });
  }

  stop() {
    if (this.server) {
      this.server.close(() => {
        this.emit('server:stopped');
      });
    }
  }
}

// --- Задание 5: Класс UserTracker ---
class UserTracker extends EventEmitter {
  trackAction(userId, action, metadata) {
    const eventData = {
      userId: userId,
      action: action,
      timestamp: new Date().toISOString(),
      metadata: metadata,
      id: Math.random().toString(36).substr(2, 9),
    };

    this.emit('user:action', eventData);
  }
}

const tracker = new UserTracker();

tracker.on('user:action', (data) => {
  console.log(`☑ Пользователь ${data.userId} совершил действие "${data.action}"`);
  console.log(`Время: ${data.timestamp}`);
  console.log(`ID события: ${data.id}`);
  console.log(`Доп. данные: ${JSON.stringify(data.metadata)}\n`);
});

// Тестовые вызовы UserTracker
tracker.trackAction(101, 'login', { ip: '192.168.1.10', device: 'Windows' });
tracker.trackAction(205, 'add_to_cart', { productId: 42, quantity: 2 });
tracker.trackAction(101, 'logout', { sessionDurationSec: 340 });

// --- Запуск сервера и подключение логгера ---
const app = new AppServer();

// Подключение логгера (Задание 2)
logger.setupLogger(app);

// Обработчики событий сервера (Задание 1)
app.on('server:started', (port) => {
  console.log(`Сервер запущен на порту ${port}`);
});

app.on('server:stopped', () => {
  console.log('Сервер остановлен');
});

app.on('request:received', ({ method, url }) => {
  console.log(`Получен запрос: ${method} ${url}`);
});

app.start(3000);

// Эмуляция остановки через 10 секунд
setTimeout(() => {
  app.stop();
}, 10000);