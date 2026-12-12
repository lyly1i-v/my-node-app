require('dotenv').config({ quiet: true });
const fs = require('node:fs/promises');
const { join } = require('node:path');
const mysql = require('mysql2/promise');
const config = {
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'student',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'group_478',
  connectionLimit: 10,
  decimalNumbers: true
};
async function migrate(pool) {
  await pool.query('CREATE TABLE IF NOT EXISTS migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  for (const file of ['001-students.sql', '002-groups.sql']) {
    const [existing] = await pool.execute('SELECT name FROM migrations WHERE name = ?', [file]);
    if (!existing.length) {
      await pool.query(await fs.readFile(join(__dirname, 'migrations', file), 'utf8'));
      if (file === '002-groups.sql') await pool.execute('INSERT IGNORE INTO student_groups (id, name) VALUES (?, ?)', ['478', 'Group 478']);
      await pool.execute('INSERT IGNORE INTO migrations (name) VALUES (?)', [file]);
      console.log('Applied migration:', file);
    } else console.log('Existing migration:', file);
  }
}
async function transaction(pool, operation) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}
module.exports = { mysql, config, migrate, transaction };
