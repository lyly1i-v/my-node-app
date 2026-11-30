const fs = require('fs');
const path = require('path');

const logFilePath = path.join(__dirname, 'logs.txt');

function writeLog(eventName, data) {
  const timestamp = new Date().toISOString();
  const formattedData = typeof data === 'object' ? JSON.stringify(data) : data;
  const logLine = `[${timestamp}] ${eventName}: ${formattedData}\n`;

  fs.appendFile(logFilePath, logLine, (err) => {
    if (err) {
      console.error('Ошибка записи в лог:', err);
    }
  });
}

function setupLogger(app) {
  app.on('server:started', (port) => {
    writeLog('server:started', `Порт ${port}`);
  });

  app.on('server:stopped', () => {
    writeLog('server:stopped', 'Сервер остановлен');
  });

  app.on('request:received', (reqData) => {
    writeLog('request:received', reqData);
  });
}

module.exports = { setupLogger };