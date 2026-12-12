#!/usr/bin/env node
const fs = require('fs');
const { Command } = require('commander');
const chalk = require('chalk');
const ora = require('ora');
const cliProgress = require('cli-progress');
const program = new Command();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

['a.txt', 'b.txt', 'c.txt'].forEach(f => { if (!fs.existsSync(f)) fs.writeFileSync(f, `Контент ${f}`); });

program.command('process').requiredOption('-f, --files <files...>').action(async (opts) => {
  const silent = !process.stdout.isTTY;
  const found = opts.files.filter(f => fs.existsSync(f));
  const missing = opts.files.filter(f => !fs.existsSync(f));
  const spinner = !silent ? ora({ text: 'Проверка файлов...', stream: process.stderr }).start() : null;
  await sleep(400);
  if (spinner) missing.length ? spinner.warn(chalk.yellow(`Найдено ${found.length}, пропущено ${missing.length}`)) : spinner.succeed(chalk.green(`Файлы найдены (${found.length} шт.)`));

  const bar = !silent ? new cliProgress.SingleBar({ stream: process.stderr }) : null;
  if (bar && found.length) bar.start(found.length, 0);
  const res = [];
  for (let i = 0; i < found.length; i++) {
    await sleep(250);
    res.push({ file: found[i], size: fs.statSync(found[i]).size, group: '478' });
    if (bar) bar.update(i + 1);
  }
  if (bar && found.length) bar.stop();
  missing.forEach(f => console.error(chalk.red(`✗ Файл ${f} не найден`)));

  const json = JSON.stringify({ group: '478', files: res }, null, 2);
  if (silent) process.stdout.write(json + '\n');
  else { fs.writeFileSync('output.json', json); console.error(chalk.blue('Результат сохранён: output.json')); }
  if (missing.length) process.exit(1);
});
program.parse(process.argv);
