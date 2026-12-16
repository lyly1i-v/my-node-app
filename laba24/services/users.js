const bcrypt = require('bcryptjs');
const Joi = require('joi');
const { id } = require('../models/user');
const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } });
const password = Joi.string().min(8).max(72, 'utf8');
const age = Joi.number().integer().min(16).max(100);
const fields = { name: Joi.string().trim().min(2).max(100), email, age, group_name: Joi.string().valid('478') };
const createSchema = Joi.object({ ...fields, name: fields.name.required(), email: email.required(), password: password.required() });
const updateSchema = Joi.object(fields).min(1);
const listSchema = Joi.object({
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  group_name: fields.group_name, role: Joi.string().valid('admin', 'user'),
  minAge: age, maxAge: age.min(Joi.ref('minAge', { adjust: value => value ?? 16 })),
  sort: Joi.string().valid('age', '-age', 'name', '-name', '-createdAt').default('-createdAt'),
  search: Joi.string().trim().max(100)
});
const projection = { passwordHash: 0 };
function validate(schema, input) {
  const { error, value } = schema.required().validate(input, { abortEarly: false });
  if (error) throw Object.assign(error, { status: 400 });
  return value;
}
function service(users) {
  return {
    async create(input, role = 'user') {
      const { password, ...user } = validate(createSchema, input);
      const data = { ...user, group_name: '478', age: user.age ?? 20, role, createdAt: new Date() };
      const result = await users.insertOne({ ...data, passwordHash: await bcrypt.hash(password, 10) });
      return { _id: result.insertedId, ...data };
    },
    get: value => users.findOne({ _id: id(value) }, { projection }),
    update: (value, input) => users.findOneAndUpdate({ _id: id(value) }, { $set: validate(updateSchema, input) }, { projection, returnDocument: 'after' }),
    async remove(value) { return (await users.deleteOne({ _id: id(value) })).deletedCount; },
    async list(input) {
      const { page, limit, group_name, role, sort, search, minAge, maxAge } = validate(listSchema, input);
      const filter = {};
      if (group_name) filter.group_name = group_name;
      if (role) filter.role = role;
      if (search) filter.$text = { $search: search };
      if (minAge !== undefined || maxAge !== undefined) {
        filter.age = { ...(minAge !== undefined && { $gte: minAge }), ...(maxAge !== undefined && { $lte: maxAge }) };
      }
      const [data, total] = await Promise.all([
        users.find(filter, { projection }).sort({ [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1, _id: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
        users.countDocuments(filter)
      ]);
      return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
    },
    stats: () => users.aggregate([{ $group: { _id: '$role', count: { $sum: 1 }, avgAge: { $avg: '$age' } } }]).toArray(),
    export: () => users.find({}, { projection }).sort({ _id: 1 })
  };
}
module.exports = { service, validate, email, password };
