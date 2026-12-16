process.env.MONGO_HEARTBEAT = '1';
const { MongoClient } = require('mongodb');
const { connect, StudentDAO, ReadPreference } = require('./store');
const { randomUUID } = require('node:crypto');
async function main() {
  try { new MongoClient('invalid-uri'); } catch (error) { console.log('Invalid URI:', error.name); }
  const { client, db } = await connect();
  const dao = new StudentDAO(db);
  const records = dao.students;
  const marker = 'Demo ' + randomUUID();
  const student = suffix => ({ name: marker + ' ' + suffix, course: 2, grade: 4.5 });
  const session = client.startSession();
  let changes;
  try {
    console.log('Ping:', await db.command({ ping: 1 }));
    const hello = await db.command({ hello: 1 });
    console.log('Replica set:', hello.setName, 'primary:', hello.isWritablePrimary);
    console.log('Server version:', (await db.command({ buildInfo: 1 })).version);
    const inserted = await dao.create(student('Alex'));
    const second = await dao.create(student('Taylor'));
    console.log('Inserted IDs:', inserted._id, second._id);
    const filter = { _id: { $in: [inserted._id, second._id] }, group_name: '478' };
    const projection = { name: 1, grade: 1, _id: 0 };
    console.log('Projection / sort / pagination:', await records.find(filter, { projection }).sort({ name: 1 }).skip(1).limit(1).toArray());
    console.log('updateOne:', (await records.updateOne({ _id: inserted._id }, { $set: { grade: 4.8 } })).modifiedCount);
    console.log('updateMany:', (await records.updateMany(filter, { $inc: { grade: 0.1 } })).modifiedCount);
    for await (const row of records.find(filter, { projection }).batchSize(1)) console.log('for await:', row);
    try { await records.find(filter).maxTimeMS(1000).hint('missing_index').toArray(); }
    catch (error) { console.log('toArray error:', error.codeName); }
    const before = await records.find({ group_name: '478', course: 2 }).hint({ $natural: 1 }).explain('executionStats');
    await dao.indexes();
    const after = await records.find({ group_name: '478', course: 2 }).hint({ group_name: 1, course: 1, grade: -1 }).explain('executionStats');
    for (const [label, plan] of [['without index', before], ['with index', after]]) {
      console.log(label, { examined: plan.executionStats.totalDocsExamined, keys: plan.executionStats.totalKeysExamined, plan: plan.queryPlanner.winningPlan.stage });
    }
    await db.collection('courses').updateOne({ number: 2 }, { $set: { title: 'Second year' } }, { upsert: true });
    console.log('Aggregation:', await dao.stats());
    console.log('Lookup:', await records.aggregate([
      { $match: { _id: inserted._id } },
      { $lookup: { from: 'courses', localField: 'course', foreignField: 'number', as: 'courseInfo' } },
      { $project: { _id: 0, name: 1, 'courseInfo.title': 1 } }
    ]).toArray());
    console.log('Text search:', (await dao.list({ search: '"Alex"' })).total);
    changes = records.watch([{ $match: { operationType: 'insert', 'fullDocument.name': student('commit').name } }], { maxAwaitTimeMS: 300 });
    await changes.tryNext();
    const committed = await session.withTransaction(() => dao.create(student('commit'), session));
    console.log('Transaction committed:', committed._id);
    const event = await changes.next();
    console.log('Change Stream:', event.operationType, event.documentKey);
    try {
      await session.withTransaction(async () => {
        await dao.create(student('rollback'), session);
        throw Error('Rollback requested');
      });
    } catch (error) { console.log('Transaction rolled back:', error.message); }
    console.log('Rows after rollback:', await records.countDocuments({ name: student('rollback').name }));
    for (const readPreference of [ReadPreference.primary, ReadPreference.secondaryPreferred]) {
      console.log('Read preference:', readPreference.mode, await records.countDocuments({ _id: committed._id }, { readPreference }));
    }
    console.log('deleteOne:', (await records.deleteOne({ _id: inserted._id })).deletedCount);
    console.log('deleteMany:', (await records.deleteMany({ _id: { $in: [second._id, committed._id] } })).deletedCount);
  } finally {
    await changes?.close();
    await session.endSession();
    await client.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
