const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'bench-temp');
const COUNT = 100;
const CONTENT = 'Тестовые данные для замера производительности. '.repeat(20);

if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });

// 1. Синхронный тест
function benchSync() {
  const start = process.hrtime.bigint();
  for (let i = 0; i < COUNT; i++) {
    const fp = path.join(DIR, `sync_${i}.txt`);
    fs.writeFileSync(fp, CONTENT, 'utf8');
    fs.readFileSync(fp, 'utf8');
    fs.unlinkSync(fp);
  }
  const end = process.hrtime.bigint();
  return Number(end - start) / 1e6;
}

// 2. Тест на колбэках (параллельный запуск)
function benchCallbacks() {
  return new Promise((resolve, reject) => {
    const start = process.hrtime.bigint();
    let completed = 0;

    for (let i = 0; i < COUNT; i++) {
      const fp = path.join(DIR, `cb_${i}.txt`);
      fs.writeFile(fp, CONTENT, 'utf8', (err) => {
        if (err) return reject(err);
        fs.readFile(fp, 'utf8', (err2) => {
          if (err2) return reject(err2);
          fs.unlink(fp, (err3) => {
            if (err3) return reject(err3);
            completed++;
            if (completed === COUNT) {
              const end = process.hrtime.bigint();
              resolve(Number(end - start) / 1e6);
            }
          });
        });
      });
    }
  });
}

// 3. Тест на промисах (Promise.all)
async function benchPromises() {
  const start = process.hrtime.bigint();
  const tasks = [];
  for (let i = 0; i < COUNT; i++) {
    const fp = path.join(DIR, `pr_${i}.txt`);
    tasks.push(
      fs.promises
        .writeFile(fp, CONTENT, 'utf8')
        .then(() => fs.promises.readFile(fp, 'utf8'))
        .then(() => fs.promises.unlink(fp))
    );
  }
  await Promise.all(tasks);
  const end = process.hrtime.bigint();
  return Number(end - start) / 1e6;
}

async function run() {
  console.log(`=== БЕНЧМАРК (${COUNT} файлов: запись + чтение + удаление) ===\n`);
  const syncMs = benchSync();
  const cbMs = await benchCallbacks();
  const prMs = await benchPromises();

  console.table([
    { Метод: 'Синхронный (Sync)', 'Время (мс)': syncMs.toFixed(2) },
    { Метод: 'Асинхронный (Callbacks)', 'Время (мс)': cbMs.toFixed(2) },
    { Метод: 'Асинхронный (Promises / Promise.all)', 'Время (мс)': prMs.toFixed(2) }
  ]);

  fs.rmSync(DIR, { recursive: true, force: true });
}

run();
