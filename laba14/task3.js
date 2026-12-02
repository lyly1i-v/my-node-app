const fs = require('fs').promises;
const path = require('path');

const VARIANT = 3;
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 МБ (условие вариантов 1-5)

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(2)} КБ`;
  return `${bytes} байт`;
}

async function scanDirectory(dirPath, rootPath, statsAcc) {
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch (err) {
    console.warn(`Нет доступа к ${dirPath}: ${err.message}`);
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      statsAcc.folderCount++;
      await scanDirectory(fullPath, rootPath, statsAcc);
    } else if (entry.isFile()) {
      try {
        const st = await fs.stat(fullPath);
        // Вариант 3 (1-5): игнорируем файлы > 10 МБ
        if (st.size > MAX_SIZE_BYTES) {
          statsAcc.ignoredLargeFiles++;
          continue;
        }
        const ext = path.extname(entry.name).toLowerCase() || '(без расширения)';
        const relPath = './' + path.relative(rootPath, fullPath).replace(/\\/g, '/');

        statsAcc.files.push({ name: entry.name, path: relPath, size: st.size, ext });
        statsAcc.totalSize += st.size;

        if (!statsAcc.byExt[ext]) {
          statsAcc.byExt[ext] = { count: 0, totalSize: 0 };
        }
        statsAcc.byExt[ext].count++;
        statsAcc.byExt[ext].totalSize += st.size;
      } catch (err) {
        console.warn(`Ошибка чтения stat для ${fullPath}: ${err.message}`);
      }
    }
  }
}

async function main() {
  const targetArg = process.argv[2] || '.';
  const targetDir = path.resolve(__dirname, targetArg);

  try {
    const acc = {
      folderCount: 0,
      totalSize: 0,
      ignoredLargeFiles: 0,
      files: [],
      byExt: {}
    };

    await scanDirectory(targetDir, targetDir, acc);

    const sortedDesc = [...acc.files].sort((a, b) => b.size - a.size);
    const sortedAsc = [...acc.files].sort((a, b) => a.size - b.size);
    const top5Largest = sortedDesc.slice(0, 5);
    const top5Smallest = sortedAsc.slice(0, 5);

    console.log(`Анализ директории: ${targetArg}`);
    console.log(`Общее количество папок: ${acc.folderCount}`);
    console.log(`Общее количество файлов: ${acc.files.length} (игнорировано > 10 МБ: ${acc.ignoredLargeFiles})`);
    console.log(`Общий размер: ${formatSize(acc.totalSize)} (${acc.totalSize} байт)`);

    console.log('\nРасширения файлов:');
    for (const [ext, info] of Object.entries(acc.byExt)) {
      console.log(`  ${ext}: ${info.count} файлов (${formatSize(info.totalSize)})`);
    }

    console.log('\nТоп-5 самых больших файлов:');
    top5Largest.forEach((f, idx) => console.log(`  ${idx + 1}. ${f.name} (${formatSize(f.size)}) - ${f.path}`));

    console.log('\nТоп-5 самых маленьких файлов:');
    top5Smallest.forEach((f, idx) => console.log(`  ${idx + 1}. ${f.name} (${formatSize(f.size)}) - ${f.path}`));

    const report = {
      variant: VARIANT,
      analyzedDirectory: targetArg,
      generatedAt: new Date().toISOString(),
      totalFolders: acc.folderCount,
      totalFiles: acc.files.length,
      ignoredFilesOver10MB: acc.ignoredLargeFiles,
      totalSizeBytes: acc.totalSize,
      totalSizeKB: Number((acc.totalSize / 1024).toFixed(2)),
      totalSizeMB: Number((acc.totalSize / (1024 * 1024)).toFixed(4)),
      extensions: acc.byExt,
      top5Largest,
      top5Smallest
    };

    const reportName = `report_${VARIANT}.json`;
    await fs.writeFile(path.join(__dirname, reportName), JSON.stringify(report, null, 2), 'utf8');
    console.log(`\nОтчет сохранен: ${reportName}`);
  } catch (err) {
    console.error('Ошибка анализа директории:', err.message);
  }
}

main();
