#!/usr/bin/env node
const { Command } = require('commander');
const chalk = require('chalk');
const ora = require('ora');
const { SingleBar } = require('cli-progress');
const fs = require('node:fs/promises');
const { setTimeout: delay } = require('node:timers/promises');
const cli = new Command().name('my-cli');
cli.command('process').requiredOption('-f, --files <paths...>').action(async ({ files }) => {
  const tty = process.stdout.isTTY && process.stderr.isTTY;
  const color = new chalk.Instance({ level: tty ? 1 : 0 });
  const spinner = tty && ora('Checking input files').start();
  if (tty) await delay(350);
  const results = [];
  const failures = [];
  for (const file of files) {
    try {
      const stats = await fs.stat(file);
      if (!stats.isFile()) throw Error('Expected a file');
      results.push({ file, size: stats.size });
    } catch (error) { failures.push(file + ': ' + (error.code || error.message)); }
  }
  if (tty) {
    if (failures.length) spinner.fail('Some files are unavailable');
    else spinner.succeed(color.green('Found ' + results.length + ' files'));
    const bar = new SingleBar({ stream: process.stderr, format: '{bar} {percentage}% | {value}/{total} | ETA {eta}s' });
    if (results.length) {
      bar.start(results.length, 0);
      try {
        for (const row of results) {
          await delay(150);
          row.lines = (await fs.readFile(row.file, 'utf8')).split(/\r?\n/).length;
          bar.increment();
        }
      } finally { bar.stop(); }
    }
  } else {
    for (const row of results) row.lines = (await fs.readFile(row.file, 'utf8')).split(/\r?\n/).length;
  }
  const output = JSON.stringify({ group: '478', files: results }, null, 2);
  if (tty) {
    await fs.writeFile('output.json', output);
    console.error(color.blue('Saved output.json'));
  } else console.log(output);
  if (failures.length) {
    for (const message of failures) console.error(color.red(message));
    console.error(color.yellow('Skipped ' + failures.length + ' files'));
    process.exitCode = 1;
  }
});
cli.parseAsync().catch(error => { console.error(error.message); process.exitCode = 1; });
