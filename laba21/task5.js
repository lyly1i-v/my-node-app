const fs = require('node:fs');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { performance } = require('node:perf_hooks');
const count = 10_000;
async function* students(signal) {
  for (let id = 1; id <= count; id++) {
    signal.throwIfAborted();
    if (id % 100 === 0) await delay(1, undefined, { signal });
    yield { id, name: id % 500 === 0 ? '' : 'Student_' + id, grade: 2 + (id % 301) / 100 };
  }
}
async function main() {
  const signal = AbortSignal.timeout(Number(process.env.TIMEOUT_MS ?? 10000));
  const stats = { processed: 0, invalid: 0, exported: 0, drains: 0 };
  const errorFile = fs.createWriteStream('errors.log');
  const output = fs.createWriteStream('students.csv', { highWaterMark: 128 });
  output.on('drain', () => stats.drains++);
  const start = performance.now();
  output.write('id,name,group,grade\n');
  const transform = new Transform({
    writableObjectMode: true,
    transform(student, encoding, done) {
      const current = ++stats.processed;
      if (current % 1000 === 0) {
        const filled = current / 1000;
        console.log('[' + '#'.repeat(filled) + '.'.repeat(10 - filled) + '] ' + current + '/' + count);
      }
      if (!student.name) {
        stats.invalid++;
        errorFile.write('Group 478: missing name for id=' + student.id + '\n', done);
      } else if (student.grade > 3) {
        stats.exported++;
        done(null, [student.id, student.name, '478', student.grade.toFixed(2)].join(',') + '\n');
      } else done();
    }
  });
  try {
    await pipeline(Readable.from(students(signal)), transform, output, { signal });
    console.log('Pipeline:', stats, Math.round(performance.now() - start), 'ms');
  } finally {
    errorFile.end();
    await once(errorFile, 'finish');
  }
  const before = performance.now();
  let exported = 0;
  for await (const student of students(new AbortController().signal)) {
    if (student.name && student.grade > 3) exported++;
  }
  console.log('Async iterator (without file writes):', exported, Math.round(performance.now() - before), 'ms');
}
main().catch(error => { console.error(error.name + ': ' + error.message); process.exitCode = 1; });
