const os = require('os');
const GROUP = 'ББМО-01-23';

const uptimeSec = Math.floor(os.uptime());
const h = Math.floor(uptimeSec / 3600);
const m = Math.floor((uptimeSec % 3600) / 60);
const s = uptimeSec % 60;

console.log(`=== Информация о системе (группа ${GROUP}) ===`);
console.log(`Платформа: ${os.platform()}`);
console.log(`Тип ОС: ${os.type()}`);
console.log(`Архитектура: ${os.arch()}`);
console.log(`Версия ОС: ${os.release()}`);
console.log(`Имя хоста: ${os.hostname()}`);
console.log(`Время работы: ${h} ч ${m} мин ${s} сек`);

const platformMap = {
  win32: 'Вы работаете в Windows',
  linux: 'Вы работаете в Linux',
  darwin: 'Вы работаете в macOS'
};
console.log(platformMap[os.platform()] || 'Неизвестная платформа');
