const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const VARIANT = 3;
const TOTAL_LINES = 100000;
const DATA_FILE = path.join(__dirname, `data_${VARIANT}.txt`);
const OUTPUT_FILE = path.join(__dirname, `processed_${VARIANT}.txt`);

// Генерация большого файла через поток записи
async function generateDataFile() {
  try {
    await fsp.access(DATA_FILE);
    console.log(`Файл data_${VARIANT}.txt уже существует, генерация пропущена.`);
    return;
  } catch {
    // Файла нет — создаём
  }

  console.log(`Генерация data_${VARIANT}.txt (${TOTAL_LINES} строк)...`);
  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(DATA_FILE, { encoding: 'utf8' });
    let i = 1;

    function writeChunk() {
      let ok = true;
      while (i <= TOTAL_LINES && ok) {
        const randNum = Math.floor(Math.random() * 1000) + 1;
        const line = `${i}, ${randNum}, Вариант ${VARIANT}\n`;
        ok = ws.write(line);
        i++;
      }
      if (i <= TOTAL_LINES) {
        ws.once('drain', writeChunk);
      } else {
        ws.end();
      }
    }

    ws.on('finish', resolve);
    ws.on('error', reject);
    writeChunk();
  });
}

// Потоковая обработка файла с буфером 64 КБ без загрузки в память
async function processFileStream() {
  const startTime = Date.now();
  const stat = await fsp.stat(DATA_FILE);
  const totalBytes = stat.size;

  console.log(`\nОбработка файла: data_${VARIANT}.txt`);
  console.log(`Размер файла: ${(totalBytes / (1024 * 1024)).toFixed(2)} МБ`);

  let bytesRead = 0;
  let lastLoggedPercent = 0;
  let leftover = '';

  let count = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  let evenCount = 0;
  let oddCount = 0;

  await new Promise((resolve, reject) => {
    const rs = fs.createReadStream(DATA_FILE, {
      encoding: 'utf8',
      highWaterMark: 64 * 1024 // буфер 64 КБ
    });

    rs.on('data', (chunk) => {
      bytesRead += Buffer.byteLength(chunk, 'utf8');
      const lines = (leftover + chunk).split('\n');
      leftover = lines.pop(); // неполная строка остаётся на следующий чанк

      for (const line of lines) {
        if (!line.trim()) continue;
        const parts = line.split(',');
        const num = Number(parts[1]);
        if (!Number.isNaN(num)) {
          count++;
          sum += num;
          if (num < min) min = num;
          if (num > max) max = num;
          if (num % 2 === 0) evenCount++;
          else oddCount++;
        }
      }

      const percent = Math.floor((bytesRead / totalBytes) * 100);
      while (percent >= lastLoggedPercent + 10 && lastLoggedPercent < 100) {
        lastLoggedPercent += 10;
        console.log(`Прогресс: ${lastLoggedPercent}% (${count.toLocaleString('ru-RU')} строк обработано)`);
      }
    });

    rs.on('end', () => {
      if (leftover.trim()) {
        const num = Number(leftover.split(',')[1]);
        if (!Number.isNaN(num)) {
          count++;
          sum += num;
          if (num < min) min = num;
          if (num > max) max = num;
          if (num % 2 === 0) evenCount++;
          else oddCount++;
        }
      }
      resolve();
    });

    rs.on('error', reject);
  });

  const avg = count > 0 ? sum / count : 0;
  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);

  const reportText = [
    `Результаты обработки data_${VARIANT}.txt (Вариант ${VARIANT}):`,
    `Всего строк: ${count}`,
    `Сумма чисел: ${sum}`,
    `Среднее значение: ${avg.toFixed(2)}`,
    `Максимальное число: ${max}`,
    `Минимальное число: ${min}`,
    `Чётных чисел: ${evenCount}`,
    `Нечётных чисел: ${oddCount}`,
    `Время выполнения: ${elapsedSec} сек`
  ].join('\n') + '\n';

  await fsp.writeFile(OUTPUT_FILE, reportText, 'utf8');

  console.log('\nОбработка завершена!');
  console.log(reportText);
  console.log(`Результаты сохранены в: processed_${VARIANT}.txt`);
}

async function main() {
  try {
    await generateDataFile();
    await processFileStream();
  } catch (err) {
    console.error('Ошибка потоковой обработки:', err.message);
  }
}

main();
