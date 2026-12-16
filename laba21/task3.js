const fs = require('node:fs');
const { once } = require('node:events');
const { pipeline } = require('node:stream/promises');
const { Transform, Readable, Writable } = require('node:stream');
async function main() {
  fs.writeFileSync('input.txt', 'hello, group 478\n');
  const pipeFile = fs.createWriteStream('out-pipe.txt');
  fs.createReadStream('input.txt').pipe(pipeFile);
  await once(pipeFile, 'finish');
  console.log('pipe success:', fs.readFileSync('out-pipe.txt', 'utf8').trim());
  const source = new Readable({ read() { this.destroy(Error('Read failed')); } });
  const sink = new Writable({ write(chunk, encoding, done) { done(); } });
  source.pipe(sink);
  const [error] = await once(source, 'error');
  console.log('pipe failed:', error.message, 'destination destroyed:', sink.destroyed);
  sink.destroy();
  const failed = new Readable({ read() { this.destroy(Error('Read failed')); } });
  const closed = new Writable({ write(chunk, encoding, done) { done(); } });
  try { await pipeline(failed, closed); } catch (err) {
    console.log('pipeline failed:', err.message, 'destination destroyed:', closed.destroyed);
  }
  const upper = new Transform({ transform(chunk, encoding, done) { done(null, chunk.toString().toUpperCase()); } });
  await pipeline(fs.createReadStream('input.txt'), upper, fs.createWriteStream('output-chain.txt'));
  console.log('pipeline chain:', fs.readFileSync('output-chain.txt', 'utf8').trim());
}
main().catch(error => { console.error(error); process.exitCode = 1; });
