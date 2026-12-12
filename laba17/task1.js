#!/usr/bin/env node
const { group, student, lab } = require('./student');
const [command, name] = process.argv.slice(2);
if (!command || ['-h', '--help'].includes(command)) {
  console.log('Usage: my-cli <command>\n  greet <name>  Greet a student\n  info          Show student details');
} else if (command === 'info') {
  console.log('Group:', group);
  console.log('Student:', student);
  console.log('Lab:', lab);
  console.log('Date:', new Date().toLocaleDateString('sv-SE'));
} else if (command === 'greet' && name?.trim()) {
  console.log('Hello, %s! Welcome to group %s.', name, group);
} else {
  console.error(command === 'greet' ? 'Name required' : 'Unknown command: ' + command);
  console.error('Use --help for usage.');
  process.exitCode = 1;
}
