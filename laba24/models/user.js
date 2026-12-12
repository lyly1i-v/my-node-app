const { ObjectId } = require('mongodb');
function id(value) {
  if (!ObjectId.isValid(value)) throw Object.assign(Error('Invalid user ID'), { status: 400 });
  return new ObjectId(value);
}
async function model(db) {
  const users = db.collection('users');
  const sessions = db.collection('refresh_sessions');
  await users.createIndex({ email: 1 }, { unique: true });
  await users.createIndex({ name: 'text', email: 'text' });
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return { users, sessions };
}
module.exports = { id, model };
