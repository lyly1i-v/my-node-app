const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes, randomUUID } = require('node:crypto');
const { MongoClient } = require('mongodb');
const { WebSocket } = require('ws');
const { start } = require('../server');

test('Group 478 API handles CRUD, search, authentication and notifications', async () => {
  const uri = process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0';
  process.env.USERS_DB = 'test_users_478_' + randomUUID().replaceAll('-', '');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  const api = await start({ port: 0, uri, secret: randomBytes(32).toString('hex') });
  if (!api.server.listening) await once(api.server, 'listening');
  const port = api.server.address().port;
  const socket = new WebSocket('ws://127.0.0.1:' + port + '/ws');
  async function check(path, status, method = 'GET', data, token) {
    const response = await fetch('http://127.0.0.1:' + port + path, {
      method,
      headers: { ...(data && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
      body: data && JSON.stringify(data)
    });
    const text = await response.text();
    assert.equal(response.status, status, path + ' ' + text);
    assert.equal(response.headers.get('x-group'), '478');
    return response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : text;
  }
  try {
    await once(socket, 'open');
    const notification = once(socket, 'message', { signal: AbortSignal.timeout(5000) });
    await check('/health', 200);
    await check('/ready', 200);
    await check('/docs', 200);
    await check('/openapi.json', 200);
    await check('/missing', 404);
    await check('/api/users', 400, 'POST', { name: '' });
    const account = { name: 'Lab User', email: 'lab@example.test', password: 'LocalTestPassword478', age: 22 };
    const register = await check('/api/auth/register', 201, 'POST', account);
    assert.equal(JSON.parse((await notification)[0]).operation, 'insert');
    console.log('WebSocket insert notification received');
    const id = register.data._id;
    const record = await client.db(process.env.USERS_DB).collection('users').findOne({ email: account.email });
    assert.match(record.passwordHash, /^\$2[ab]\$/);
    assert.ok(!register.data.passwordHash);
    console.log('MongoDB stores a bcrypt hash and the API omits it');
    await check('/api/users', 409, 'POST', account);
    await check('/api/users/' + id, 200);
    const list = await check('/api/users?group_name=478&search=Lab&sort=-age&page=1&limit=1&maxAge=25', 200);
    assert.equal(list.pagination.total, 1);
    await check('/api/users?limit=0', 400);
    await check('/api/users/stats', 200);
    await check('/api/admin/users', 401);
    await check('/api/admin/users', 403, 'GET', undefined, register.accessToken);
    const login = await check('/api/auth/login', 200, 'POST', { email: account.email, password: account.password });
    const refreshed = await check('/api/auth/refresh', 200, 'POST', { refreshToken: login.refreshToken });
    await check('/api/auth/refresh', 401, 'POST', { refreshToken: login.refreshToken });
    await check('/api/auth/logout', 204, 'POST', { refreshToken: refreshed.refreshToken });
    await check('/api/auth/refresh', 401, 'POST', { refreshToken: refreshed.refreshToken });
    await check('/api/users/' + id, 200, 'PUT', { age: 23 }, refreshed.accessToken);
    const { service } = require('../services/users');
    await service(client.db(process.env.USERS_DB).collection('users')).create({ ...account, email: 'admin@example.test' }, 'admin');
    const admin = await check('/api/auth/login', 200, 'POST', { email: 'admin@example.test', password: account.password });
    assert.match(await check('/api/users/export', 200, 'GET', undefined, admin.accessToken), /lab@example.test/);
    await check('/api/admin/users', 200, 'GET', undefined, admin.accessToken);
    await check('/api/users/' + id, 204, 'DELETE', undefined, refreshed.accessToken);
    await check('/api/users/' + id, 404);
    for (let i = 0; i < 8; i++) await check('/api/auth/login', 401, 'POST', { email: account.email, password: account.password });
    await check('/api/auth/login', 429, 'POST', { email: account.email, password: account.password });
    assert.ok((await check('/metrics', 200)).errors > 0);
  } finally {
    socket.terminate();
    await api.close();
    await client.db(process.env.USERS_DB).dropDatabase();
    await client.close();
  }
});
