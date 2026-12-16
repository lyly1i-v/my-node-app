const http = require('node:http');
const os = require('node:os');
const EventBus = require('./event-bus');
const bus = new EventBus();
bus.onAny((data, name) => console.log('Wildcard', name, data));
bus.on('system.ready', () => console.log('High priority'), { priority: 10 });
bus.once('system.ready', () => console.log('Once only'));
bus.on('system.ready', () => { throw Error('Demonstration error'); }, { once: true });
async function main() {
  await bus.emit('system.ready', { group: '478', platform: os.platform() });
  bus.on('system.ready', data => console.log('From cache', data), { once: true, replay: true });
  await bus.emit('system.ready', { group: '478', uptime: os.uptime() });
  const server = http.createServer(async (req, res) => {
    await bus.emit('request', { method: req.method, path: req.url });
    res.writeHead(req.url === '/metrics' ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(req.url === '/metrics' ? { group: '478', ...bus.getMetrics() } : { error: 'Not found' }));
  });
  server.listen(Number(process.env.PORT ?? 3019), '127.0.0.1', () => console.log('GET /metrics on port', server.address().port));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
