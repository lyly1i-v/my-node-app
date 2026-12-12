const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
class UpperCaseTransform extends Transform {
  _transform(chunk, encoding, done) { done(null, chunk.toString().toUpperCase()); }
}
class JsonParserTransform extends Transform {
  constructor() { super({ readableObjectMode: true }); }
  _transform(chunk, encoding, done) {
    try { done(null, JSON.parse(chunk.toString())); } catch (error) { done(error); }
  }
}
class FilterTransform extends Transform {
  constructor() { super({ objectMode: true }); }
  _transform(item, encoding, done) { done(null, item.group === '478' ? item : undefined); }
}
async function main() {
  await pipeline(Readable.from(['group 478']), new UpperCaseTransform(), async source => {
    for await (const chunk of source) console.log('UpperCaseTransform:', chunk.toString());
  });
  const data = ['{"name":"Alex","group":"478"}', '{"name":"Taylor","group":"479"}'];
  const parser = new JsonParserTransform();
  parser.on('data', item => console.log('JsonParserTransform:', item));
  await pipeline(Readable.from(data), parser, new FilterTransform(), async source => {
    for await (const item of source) console.log('FilterTransform / async iterator:', item);
  });
}
main().catch(error => { console.error(error); process.exitCode = 1; });
