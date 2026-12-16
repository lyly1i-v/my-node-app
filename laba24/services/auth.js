const { createHash, randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const { validate, email, password } = require('./users');
const loginSchema = Joi.object({ email: email.required(), password: password.required() });
const refreshSchema = Joi.object({ refreshToken: Joi.string().hex().length(64).required() });
const hash = token => createHash('sha256').update(token).digest('hex');
function authService(users, sessions, secret) {
  async function issue(user) {
    const refreshToken = randomBytes(32).toString('hex');
    await sessions.insertOne({ _id: hash(refreshToken), userId: user._id, expiresAt: new Date(Date.now() + 604800000) });
    return { accessToken: jwt.sign({ role: user.role }, secret, { subject: String(user._id), expiresIn: '15m', algorithm: 'HS256', issuer: 'group-478' }), refreshToken, expiresIn: 900 };
  }
  return {
    issue,
    async login(input) {
      const data = validate(loginSchema, input);
      const user = await users.findOne({ email: data.email });
      return user && await bcrypt.compare(data.password, user.passwordHash) ? issue(user) : null;
    },
    async refresh(input) {
      const { refreshToken } = validate(refreshSchema, input);
      const session = await sessions.findOneAndDelete({ _id: hash(refreshToken), expiresAt: { $gt: new Date() } });
      if (!session) return null;
      const user = await users.findOne({ _id: session.userId });
      return user ? issue(user) : null;
    },
    async logout(input) {
      const { refreshToken } = validate(refreshSchema, input);
      await sessions.deleteOne({ _id: hash(refreshToken) });
    },
    authenticate(ctx, next) {
      const match = /^Bearer (\S+)$/i.exec(ctx.get('Authorization'));
      if (!match) ctx.throw(401, 'Bearer token required');
      try { ctx.state.user = jwt.verify(match[1], secret, { algorithms: ['HS256'], issuer: 'group-478' }); }
      catch { ctx.throw(401, 'Invalid or expired token'); }
      return next();
    }
  };
}
module.exports = authService;
