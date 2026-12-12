const { mysql, config, migrate, transaction } = require('./db');
const StudentDAO = require('./student-dao');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
async function showError(name, operation) {
  try { await operation(); } catch (error) { console.log(name, error.code ?? error.message); }
}
async function main() {
  const direct = await mysql.createConnection(config);
  try { console.log('Direct connection:', (await direct.query('SELECT VERSION() version, DATABASE() db'))[0]); }
  finally { await direct.end(); }
  await showError('Wrong password:', async () => {
    const rejected = await mysql.createConnection({ ...config, password: randomUUID() });
    await rejected.end();
  });
  const pool = mysql.createPool(config);
  const dao = new StudentDAO(pool);
  const name = 'Lab 22 ' + randomUUID();
  try {
    console.log('Pool connection:', (await pool.query('SELECT 1 AS ready'))[0]);
    await migrate(pool);
    const [insert] = await pool.execute('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', [name, '478', 2, 4.5]);
    console.log('INSERT', { insertId: insert.insertId, affectedRows: insert.affectedRows });
    console.log('SELECT', await dao.list({ course: 2, search: name, limit: 1, offset: 0 }));
    for (let i = 0; i < 2; i++) {
      const [result] = await pool.execute('UPDATE students SET grade = ? WHERE id = ?', [4.8, insert.insertId]);
      console.log('UPDATE:', { affectedRows: result.affectedRows, changedRows: result.changedRows });
    }
    const [literal] = await pool.execute('SELECT ? AS bound_value', ["O'Connor"]);
    console.log('Parameter treated as data:', literal);
    await showError('Syntax error:', () => pool.query('SELECT FROM'));
    await showError('Missing table:', () => pool.query('SELECT * FROM lab_missing_table'));
    await showError('Duplicate value:', () => dao.create({ name, course: 2, grade: 4.5 }));
    await showError('DAO validation:', () => dao.create({ name: '', course: 0, grade: 7 }));
    await showError('Rollback:', () => transaction(pool, async connection => {
      await dao.create({ name: name + ' rollback', course: 2, grade: 4.5 }, connection);
      await dao.create({ name, course: 2, grade: 4.5 }, connection);
    }));
    console.log('Rows after rollback:', await dao.list({ search: name + ' rollback' }));
    const committed = await transaction(pool, connection => dao.create({ name: name + ' commit', course: 2, grade: 4.5 }, connection));
    console.log('Committed:', committed);
    const query = 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1000) SELECT i, REPEAT(?, 512) AS sample FROM n';
    let baseline = process.memoryUsage().heapUsed;
    const [buffered] = await pool.execute(query, ['x']);
    console.log('Buffered rows / heap delta:', buffered.length, process.memoryUsage().heapUsed - baseline);
    baseline = process.memoryUsage().heapUsed;
    const stream = pool.pool.query(query, ['x']).stream({ highWaterMark: 16 });
    let count = 0;
    for await (const row of stream) count += Number(row.i > 0);
    console.log('Streamed rows / heap delta:', count, process.memoryUsage().heapUsed - baseline);
    console.log('DAO stats:', await dao.stats());
    console.log('DELETE:', await dao.remove(insert.insertId), await dao.remove(committed.id));
  } finally {
    await pool.end();
    await showError('Closed pool:', () => pool.query('SELECT 1'));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
