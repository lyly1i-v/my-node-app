const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');

const VARIANT = 3;
const SOURCE_DIR = path.join(__dirname, `source_${VARIANT}`);
const BACKUP_DIR = path.join(__dirname, `backup_${VARIANT}`);
const SYNC_REPORT = path.join(__dirname, `sync_report_${VARIANT}.txt`);

const STREAM_EXTS = new Set(['.txt', '.js', '.json']);
const TEXT_COMPRESS_EXTS = new Set(['.txt', '.js', '.json']); // Вариант 3 (1-5): удаление лишних пробелов
const ONE_MB = 1024 * 1024;
const CHUNK_512KB = 512 * 1024;

// Transform-поток для сжатия текстовых файлов (удаление лишних пробелов)
function createWhitespaceCompressor() {
  return new Transform({
    transform(chunk, encoding, callback) {
      const cleaned = chunk.toString('utf8').replace(/[ \t]{2,}/g, ' ');
      callback(null, Buffer.from(cleaned, 'utf8'));
    }
  });
}

// 1. Создание тестовой структуры source_3
async function createTestStructure() {
  await fsp.rm(SOURCE_DIR, { recursive: true, force: true });
  await fsp.mkdir(SOURCE_DIR, { recursive: true });

  const manifest = [];
  const extensions = ['.txt', '.js', '.json', '.jpg', '.png', '.gif'];

  // 20 файлов в корне source_3
  for (let i = 1; i <= 20; i++) {
    const ext = extensions[(i - 1) % extensions.length];
    const name = `file_${i}${ext}`;
    const fp = path.join(SOURCE_DIR, name);

    let data;
    if (i === 1) {
      // Файл > 1 МБ для демонстрации чанков по 512 КБ
      data = Buffer.from(('Строка   с   лишними   пробелами   для   теста.\n').repeat(30000));
    } else if (ext === '.json') {
      data = Buffer.from(JSON.stringify({ id: i, variant: VARIANT, note: 'test    spaces' }, null, 2));
    } else if (ext === '.txt' || ext === '.js') {
      data = Buffer.from(`// Файл   номер   ${i}   (Вариант   ${VARIANT})\nconst x = ${i};\n`);
    } else {
      // Имитация бинарного файла (изображения)
      data = Buffer.alloc(1024 * (i + 5), i);
    }

    await fsp.writeFile(fp, data);
    manifest.push({ path: name, size: data.length, ext });
  }

  // 3 подпапки с файлами внутри
  for (let d = 1; d <= 3; d++) {
    const subDir = path.join(SOURCE_DIR, `subfolder_${d}`);
    await fsp.mkdir(subDir, { recursive: true });
    for (let f = 1; f <= 3; f++) {
      const ext = f === 1 ? '.txt' : f === 2 ? '.js' : '.png';
      const rel = path.join(`subfolder_${d}`, `sub_${d}_${f}${ext}`);
      const fp = path.join(SOURCE_DIR, rel);
      const content = ext === '.png'
        ? Buffer.alloc(2048, d + f)
        : Buffer.from(`Подпапка   ${d},   файл   ${f}   текст.\n`);
      await fsp.writeFile(fp, content);
      manifest.push({ path: rel.replace(/\\/g, '/'), size: content.length, ext });
    }
  }

  await fsp.writeFile(
    path.join(SOURCE_DIR, 'manifest.json'),
    JSON.stringify({ variant: VARIANT, totalFiles: manifest.length, files: manifest }, null, 2),
    'utf8'
  );
}

// Рекурсивный сбор списка файлов
async function collectFiles(dir, baseDir = dir) {
  const result = [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...(await collectFiles(full, baseDir)));
    } else if (entry.isFile()) {
      const st = await fsp.stat(full);
      result.push({
        fullPath: full,
        relPath: path.relative(baseDir, full).replace(/\\/g, '/'),
        size: st.size,
        mtimeMs: st.mtimeMs,
        ext: path.extname(entry.name).toLowerCase()
      });
    }
  }
  return result;
}

// 2. Копирование с фильтрацией и сжатием текста (Вариант 3)
async function copyWithFiltering() {
  const startTime = Date.now();
  await fsp.rm(BACKUP_DIR, { recursive: true, force: true });
  await fsp.mkdir(BACKUP_DIR, { recursive: true });

  const files = await collectFiles(SOURCE_DIR);
  let streamCount = 0;
  let normalCount = 0;
  let totalBytes = 0;

  console.log(`Исходная директория: source_${VARIANT}`);
  console.log(`Директория назначения: backup_${VARIANT}`);
  console.log(`Обнаружено файлов: ${files.length}`);

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const destPath = path.join(BACKUP_DIR, file.relPath);
    await fsp.mkdir(path.dirname(destPath), { recursive: true });
    totalBytes += file.size;

    const useStream = STREAM_EXTS.has(file.ext) || file.size > ONE_MB;
    if (useStream) {
      const highWaterMark = file.size > ONE_MB ? CHUNK_512KB : 64 * 1024;
      const rs = fs.createReadStream(file.fullPath, { highWaterMark });
      const ws = fs.createWriteStream(destPath);

      if (TEXT_COMPRESS_EXTS.has(file.ext)) {
        await pipeline(rs, createWhitespaceCompressor(), ws);
      } else {
        await pipeline(rs, ws);
      }
      streamCount++;
    } else {
      await fsp.copyFile(file.fullPath, destPath);
      normalCount++;
    }

    if ((i + 1) % 5 === 0 || i + 1 === files.length) {
      console.log(`Прогресс копирования: ${i + 1}/${files.length} файлов`);
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\nКопирование завершено!');
  console.log(`  Потоковое копирование: ${streamCount} файлов`);
  console.log(`  Обычное копирование: ${normalCount} файлов`);
  console.log(`  Общий размер: ${(totalBytes / (1024 * 1024)).toFixed(2)} МБ`);
  console.log(`  Время выполнения: ${elapsed} сек`);
}

// 3. Сравнение и синхронизация source_3 и backup_3
async function compareDirectories() {
  const srcFiles = await collectFiles(SOURCE_DIR);
  const dstFiles = await collectFiles(BACKUP_DIR);

  const srcMap = new Map(srcFiles.map((f) => [f.relPath, f]));
  const dstMap = new Map(dstFiles.map((f) => [f.relPath, f]));

  const matched = [];
  const modified = [];
  const added = [];
  const deleted = [];

  for (const [rel, srcFile] of srcMap.entries()) {
    if (!dstMap.has(rel)) {
      added.push(rel);
    } else {
      const dstFile = dstMap.get(rel);
      if (srcFile.size !== dstFile.size) {
        modified.push(`${rel} (source: ${srcFile.size} байт, backup: ${dstFile.size} байт)`);
      } else {
        matched.push(rel);
      }
    }
  }

  for (const rel of dstMap.keys()) {
    if (!srcMap.has(rel)) {
      deleted.push(rel);
    }
  }

  const lines = [
    `Отчет синхронизации source_${VARIANT} <-> backup_${VARIANT}`,
    `Дата: ${new Date().toISOString()}`,
    `Совпадают по размеру: ${matched.length}`,
    `Изменены (в т.ч. из-за сжатия пробелов): ${modified.length}`,
    ...modified.map((m) => `  ~ ${m}`),
    `Добавлены (нет в backup): ${added.length}`,
    ...added.map((a) => `  + ${a}`),
    `Удалены (лишние в backup): ${deleted.length}`,
    ...deleted.map((d) => `  - ${d}`)
  ];

  await fsp.writeFile(SYNC_REPORT, lines.join('\n') + '\n', 'utf8');
  console.log(`\nСравнение директорий завершено:`);
  console.log(`  Совпадают: ${matched.length}, Изменены: ${modified.length}, Добавлены: ${added.length}, Удалены: ${deleted.length}`);
  console.log(`Отчет сохранен: sync_report_${VARIANT}.txt`);
}

async function main() {
  try {
    await createTestStructure();
    await copyWithFiltering();
    await compareDirectories();
  } catch (err) {
    console.error('Ошибка резервного копирования:', err.message);
  }
}

main();
