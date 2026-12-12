require('dotenv').config({ quiet: true });
const { MongoClient } = require('mongodb');
const { model } = require('./models/user');
const { service } = require('./services/users');
async function main() {
  const client = new MongoClient(process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0');
  try {
    const { users } = await model(client.db(process.env.USERS_DB ?? 'users_478'));
    await service(users).create({ name: 'Lab Administrator', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }, 'admin');
    console.log('Admin created for group 478');
  } finally { await client.close(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
