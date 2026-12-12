#!/usr/bin/env node
const { Command } = require('commander');
const fs = require('fs'); // <-- Добавили модуль для работы с файлами
const program = new Command();
const ALLOWED = ['html', 'pdf', 'json', 'csv'];

program.name('my-cli').description('CLI ЛР17 (478)').version('1.0.0').option('-v, --verbose', 'подробный вывод');

program.command('generate')
  .description('сгенерировать отчёт')
  .option('-t, --type <type>', 'тип отчёта', 'html')
  .option('-o, --output <path>', 'путь сохранения', './output.html')
  .option('-f, --force', 'перезаписать')
  .option('--dry-run', 'тестовый прогон')
  .action((opts) => {
    if (!ALLOWED.includes(opts.type)) {
      console.error(`Ошибка: недопустимый тип "${opts.type}". Допустимые: ${ALLOWED.join(', ')}`);
      process.exit(1);
    }
    if (opts.dryRun) {
      console.log(`[DRY-RUN] Тип: ${opts.type}, Файл: ${opts.output}\n[DRY-RUN] Действия не выполнены`);
      return;
    }
    if (program.opts().verbose) console.log(`[VERBOSE] Генерация ${opts.type} -> ${opts.output}`);
    
    // --- ДОБАВЬТЕ ЭТОТ БЛОК ---
    // Простейший пример создания HTML-файла
    const content = `<html><body><h1>Отчёт (${opts.type})</h1><p>Сгенерировано успешно</p></body></html>`;
    fs.writeFileSync(opts.output, content); 
    // --------------------------

    console.log(`Отчёт успешно сгенерирован: ${opts.output}`);
  });

program.parse(process.argv);