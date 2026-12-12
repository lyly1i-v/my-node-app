const os = require('os');
const GROUP = 'ББМО-01-23';

const cpus = os.cpus();
const avgSpeed = Math.round(cpus.reduce((acc, c) => acc + c.speed, 0) / cpus.length);

console.log('=== Информация о процессоре ===');
console.log(`Количество логических ядер: ${cpus.length}`);
console.log(`Модель процессора: ${cpus[0].model}`);
console.log(`Средняя частота: ${avgSpeed} МГц`);

const totalMem = os.totalmem() / (1024 ** 3);
const freeMem = os.freemem() / (1024 ** 3);
const usedMem = totalMem - freeMem;
const usedPercent = ((usedMem / totalMem) * 100).toFixed(1);
const freePercent = ((freeMem / totalMem) * 100).toFixed(1);

console.log('\n=== Информация о памяти ===');
console.log(`Общий объём: ${totalMem.toFixed(2)} ГБ`);
console.log(`Свободно: ${freeMem.toFixed(2)} ГБ`);
console.log(`Использовано: ${usedMem.toFixed(2)} ГБ (${usedPercent}%)`);
console.log(`Группа: ${GROUP}`);
console.log(freePercent < 20 ? 'ВНИМАНИЕ: Свободной памяти меньше 20%!' : 'Память в норме');

const load = os.loadavg();
console.log('\n=== Средняя загрузка (1, 5, 15 мин) ===');
console.log(os.platform() === 'win32' ? `[${load.join(', ')}] (в Windows всегда [0, 0, 0])` : load.join(', '));
