#!/usr/bin/env node
const { Command, Option } = require('commander');
const inquirer = require('inquirer');
const fs = require('node:fs/promises');
const types = ['web', 'cli', 'library', 'microservice'];
const features = ['TypeScript', 'ESLint', 'Prettier', 'Jest'];
const cli = new Command().name('my-cli');
const init = cli.command('init').option('-n, --name <name>')
  .addOption(new Option('-t, --type <type>').choices(types))
  .option('--git').option('--no-interactive');
for (const feature of features) init.option('--' + feature.toLowerCase());
init.action(async options => {
  if (!process.stdin.isTTY && !options.name) {
    let input = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
    options.name = input.trim();
  }
  const ask = process.stdin.isTTY && options.interactive && (!options.name || !options.type);
  const selected = features.filter(feature => options[feature.toLowerCase()]);
  const answers = ask ? await inquirer.prompt([
    { type: 'input', name: 'name', message: 'Project name', when: !options.name, validate: name => Boolean(name.trim()) },
    { type: 'list', name: 'type', message: 'Project type', choices: types, when: !options.type },
    { type: 'checkbox', name: 'features', message: 'Features', choices: features, default: selected },
    { type: 'confirm', name: 'git', message: 'Use Git?', default: true, when: !options.git },
    { type: 'password', name: 'demo', message: 'Demo value (discarded)', mask: '*' }
  ]) : {};
  const name = options.name || answers.name;
  const type = options.type || answers.type;
  if (!name || !type) throw Error('Provide --name and --type in non-interactive mode');
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(name)) throw Error('Invalid project name');
  const config = { name, type, features: answers.features ?? selected, git: options.git ?? answers.git ?? false, group: '478' };
  await fs.mkdir(name);
  await fs.writeFile(name + '/config.json', JSON.stringify(config, null, 2), { flag: 'wx' });
  console.log('Initialized', config);
});
cli.parseAsync().catch(error => { console.error(error.message); process.exitCode = 1; });
