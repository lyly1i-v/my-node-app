const { EventEmitter, once } = require('node:events');
async function demo() {
  const events = new EventEmitter({ captureRejections: true });
  const plugin = value => console.log('Plugin:', value);
  events.on('newListener', name => console.log('newListener:', name));
  events.on('removeListener', name => console.log('removeListener:', name));
  events.on('data', plugin);
  events.emit('data', 'Group 478');
  events.removeListener('data', plugin);
  const warning = once(process, 'warning');
  for (let i = 0; i < 11; i++) events.on('leak-demo', () => i);
  console.log('Warning:', (await warning)[0].name, events.listenerCount('leak-demo'));
  events.removeAllListeners('leak-demo');
  console.log('Cleanup:', events.listenerCount('leak-demo'));
  const failure = once(events, 'error');
  events.on('async-work', async () => { throw Error('Async rejection captured'); });
  events.emit('async-work');
  console.log((await failure)[0].message);
}
demo().catch(error => { console.error(error); process.exitCode = 1; });
