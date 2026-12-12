const { Readable } = require('node:stream');
const lines = ['Group: 478', 'Lab: 21', 'Topic: Node.js streams'];
let index = 0;
let bytes = 0;
let chunks = 0;
const source = new Readable({
  read() { this.push(index < lines.length ? lines[index++] : null); }
});
source.on('data', chunk => {
  bytes += chunk.length;
  console.log('Chunk %d (%d bytes): %s', ++chunks, chunk.length, chunk);
});
source.on('end', () => console.log('end: %d chunks, %d bytes', chunks, bytes));
