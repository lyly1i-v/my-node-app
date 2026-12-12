const { EventEmitter } = require('node:events');
class DatabaseConnection extends EventEmitter {
  connected = false;
  connect() {
    this.connected = true;
    this.emit('connect', 'Group 478 connected');
  }
  query(sql) {
    if (!this.connected) return this.error('Connection is closed');
    this.emit('query', sql, [{ group: '478' }]);
  }
  close() {
    this.connected = false;
    this.emit('close', 'Connection closed');
  }
  error(message) {
    this.emit('error', Error(message));
  }
}
const db = new DatabaseConnection();
if (process.argv.includes('--unhandled')) db.error('Unhandled error for group 478');
for (const name of ['connect', 'query', 'close', 'error']) {
  db.on(name, (...args) => console.log(name, ...args.map(arg => arg instanceof Error ? arg.message : arg)));
}
db.connect();
db.query('SELECT group_name FROM students');
db.close();
db.query('SELECT group_name FROM students');
