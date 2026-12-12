const { mysql, config, migrate } = require('./db');
async function main() {
  const pool = mysql.createPool(config);
  try {
    if (process.argv.includes('--rollback')) {
      const [migrations] = await pool.query('SELECT name FROM migrations ORDER BY name DESC LIMIT 1');
      const migration = migrations[0]?.name;
      if (!migration) return;
      const tables = { '001-students.sql': 'students', '002-groups.sql': 'student_groups' };
      if (!Object.hasOwn(tables, migration)) throw Error('Unknown migration');
      await pool.query('DROP TABLE IF EXISTS ??', [tables[migration]]);
      await pool.execute('DELETE FROM migrations WHERE name = ?', [migration]);
      console.log('Reverted', migration);
    } else await migrate(pool);
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
