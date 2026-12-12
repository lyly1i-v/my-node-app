
const { Command } = require('commander');
const fs = require('fs');
process.on('uncaughtException', (err) => {
  console.error(`✗ Ошибка: ${err.message}`);
  if (process.env.NODE_ENV === 'development') console.error(err.stack);
  process.exit(1);
});
const program = new Command().name('my-cli').version('1.0.0');
program.command('init').requiredOption('-n, --name <name>').action(o => console.log(`✓ Проект "${o.name}" создан (478)`));
program.command('build').option('--dry-run').action(o => {
  if (!fs.existsSync('config.json')) throw new Error('файл config.json не найден');
  console.log(o.dryRun ? '[DRY-RUN] dist/my-app.js' : '✓ Сборка завершена за 2.3s');
});
program.command('test').action(() => console.log('✓ Пройдено: 15/15 тестов | Покрытие: 87%'));
program.command('deploy').option('--force').action(o => {
  if (!o.force) throw new Error('Требуется флаг --force');
  console.log('✓ Развёрнуто: https://my-app.example.com');
});
program.parse(process.argv);
