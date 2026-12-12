#!/usr/bin/env node
const { Command } = require('commander');
const inquirer = require('inquirer');
const program = new Command();

function readStdin() {
  return new Promise((res) => {
    if (process.stdin.isTTY) return res('');
    let d = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', c => d += c);
    process.stdin.on('end', () => res(d.trim()));
  });
}

program.command('init')
  .option('-n, --name <name>', 'имя проекта')
  .option('-t, --type <type>', 'тип проекта')
  .option('--typescript', 'TS').option('--prettier', 'Prettier').option('--git', 'Git')
  .option('--no-interactive', 'без интерактива')
  .action(async (opts) => {
    const stdinName = await readStdin();
    const name = opts.name || stdinName;
    if (!opts.interactive || !process.stdin.isTTY) {
      if (!name && !opts.type) { console.error('Ошибка: укажите --name и --type'); process.exit(1); }
      if (!opts.type) { console.error('Ошибка: недостаточно данных. Укажите --type'); process.exit(1); }
      console.log(`Проект "${name}" инициализирован! Тип: ${opts.type}, Git: ${opts.git ? 'да' : 'нет'}`);
      return;
    }
    const ans = await inquirer.prompt([
      { type: 'input', name: 'name', message: 'Введите название проекта:', default: name || 'my-project', when: !name },
      { type: 'list', name: 'type', message: 'Выберите тип проекта:', choices: ['Web-приложение', 'CLI-утилита', 'Библиотека', 'Микросервис'], when: !opts.type },
      { type: 'checkbox', name: 'features', message: 'Дополнительные опции:', choices: ['TypeScript', 'ESLint', 'Prettier', 'Jest'] },
      { type: 'confirm', name: 'git', message: 'Использовать Git?', default: true },
      { type: 'password', name: 'token', message: 'Токен доступа:', mask: '*' }
    ]);
    console.log(`Проект "${name || ans.name}" инициализирован! Тип: ${opts.type || ans.type}, Опции: ${ans.features.join(', ')}`);
  });
program.parse(process.argv);
