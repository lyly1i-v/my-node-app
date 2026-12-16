require('dotenv').config({ quiet: true });
const { MongoClient, ObjectId, ReadPreference } = require('mongodb');
const Joi = require('joi');
const group = '478';
const uri = process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0';
const database = process.env.MONGO_DB ?? 'group_478';
const schema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  group_name: Joi.string().valid(group).default(group),
  course: Joi.number().integer().min(1).max(6).required(),
  grade: Joi.number().min(0).max(5).required()
});
const query = Joi.object({
  page: Joi.number().integer().min(1).max(10000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  course: Joi.number().integer().min(1).max(6),
  search: Joi.string().trim().max(100)
});
function verify(schema, input) {
  const { error, value } = schema.validate(input);
  if (error) throw Object.assign(error, { status: 400 });
  return value;
}
function id(value) {
  if (!ObjectId.isValid(value)) throw Object.assign(Error('Invalid student ID'), { status: 400 });
  return new ObjectId(value);
}
async function connect() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  client.on('serverHeartbeatSucceeded', event => {
    if (process.env.MONGO_HEARTBEAT === '1') console.log('Heartbeat succeeded:', event.connectionId);
  });
  try {
    await client.connect();
    return { client, db: client.db(database) };
  } catch (error) {
    await client.close();
    throw error;
  }
}
class StudentDAO {
  constructor(db) { this.students = db.collection('students'); }
  async indexes() {
    await this.students.createIndex({ group_name: 1, course: 1, grade: -1 });
    await this.students.createIndex({ name: 'text' });
  }
  async create(input, session) {
    const student = { ...verify(schema, input), created_at: new Date() };
    const result = await this.students.insertOne(student, { session });
    return { ...student, _id: result.insertedId };
  }
  get(value) { return this.students.findOne({ _id: id(value), group_name: group }); }
  update(value, input) {
    return this.students.findOneAndUpdate({ _id: id(value), group_name: group }, { $set: verify(schema, input) }, { returnDocument: 'after' });
  }
  async remove(value) {
    return (await this.students.deleteOne({ _id: id(value), group_name: group })).deletedCount;
  }
  async list(input) {
    const { page, limit, course, search } = verify(query, input);
    const filter = { group_name: group };
    if (course) filter.course = course;
    if (search) filter.$text = { $search: search };
    const [data, total] = await Promise.all([
      this.students.find(filter).sort({ grade: -1, _id: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
      this.students.countDocuments(filter)
    ]);
    return { data, page, limit, total };
  }
  stats() {
    return this.students.aggregate([
      { $match: { group_name: group } },
      { $group: { _id: '$course', avg: { $avg: '$grade' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]).toArray();
  }
}
module.exports = { connect, StudentDAO, ReadPreference };
