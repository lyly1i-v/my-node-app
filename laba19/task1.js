const { EventEmitter } = require('node:events');
const events = new EventEmitter();
events.on('greet', name => console.log('Hello, %s!', name));
events.on('info', () => console.log('Group: 478'));
events.on('bye', () => console.log('Goodbye!'));
for (const event of ['greet', 'info', 'bye', 'unknown']) {
  console.log('emit(%s) => %s', event, events.emit(event, 'Alex'));
}
