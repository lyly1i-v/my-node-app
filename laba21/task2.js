const { Writable } = require('node:stream');
const { once } = require('node:events');
const target = new Writable({
  highWaterMark: 12,
  write(chunk, encoding, done) {
    setTimeout(() => { console.log('write:', chunk.toString()); done(); }, 25);
  }
});
async function main() {
  for (const value of ['Group: 478', 'Lab: 21 streams', 'Backpressure']) {
    const ready = target.write(value);
    console.log('write() returned', ready);
    if (!ready) {
      await once(target, 'drain');
      console.log('drain');
    }
  }
  target.end();
  await once(target, 'finish');
  console.log('finish');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
