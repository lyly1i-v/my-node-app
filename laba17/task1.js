#!/usr/bin/env node
const GROUP = '478';
const STUDENT = 'Волчёк Елизавета';
const args = process.argv.slice(2);
const command = args[0];

if (!command || command === '--help' || command === '-h') {
  console.log('Использование: node task1.js <команда> [аргументы]\nДоступные команды:\n  greet <имя>  - поприветствовать пользователя\n  info         - вывести информацию о группе');
  process.exit(0);
}

switch (command) {
  case 'greet':
    if (!args[1]) { console.error('Ошибка: укажите имя'); process.exit(1); }
    console.log(`Привет, ${args[1]}! Добро пожаловать в CLI-приложение группы ${GROUP}.`);
    process.exit(0);
  case 'info':
    console.log(`Группа: ${GROUP}\nСтудент: ${STUDENT}\nЛабораторная работа: №17\nДата: ${new Date().toISOString().split('T')[0]}`);
    process.exit(0);
  default:
    console.error(`Ошибка: неизвестная команда "${command}"\nДля справки используйте: node task1.js --help`);
    process.exit(1);
}
