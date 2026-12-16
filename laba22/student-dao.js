const Joi = require('joi');
const group = '478';
const studentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  course: Joi.number().integer().min(1).max(6).required(),
  grade: Joi.number().min(0).max(5).precision(2).required(),
  group_name: Joi.string().valid(group).default(group)
});
const listSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(10),
  offset: Joi.number().integer().min(0).max(100000).default(0),
  course: Joi.number().integer().min(1).max(6),
  group_name: Joi.string().valid(group),
  search: Joi.string().trim().max(100)
});
function validate(schema, input) {
  const { error, value } = schema.validate(input);
  if (error) throw Object.assign(error, { status: 400 });
  return value;
}
class StudentDAO {
  constructor(pool) { this.pool = pool; }
  async query(sql, values = [], connection = this.pool) {
    console.log('SQL:', sql);
    return (await connection.execute(sql, values))[0];
  }
  async create(input, connection) {
    const { name, course, grade, group_name } = validate(studentSchema, input);
    const result = await this.query('INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)', [name, group_name, course, grade], connection);
    return { id: result.insertId, name, group_name, course, grade };
  }
  async find(id) {
    return (await this.query('SELECT * FROM students WHERE id = ?', [id]))[0];
  }
  async update(id, input) {
    const { name, course, grade, group_name } = validate(studentSchema, input);
    const result = await this.query('UPDATE students SET name = ?, group_name = ?, course = ?, grade = ? WHERE id = ?', [name, group_name, course, grade, id]);
    return result.affectedRows ? this.find(id) : null;
  }
  async remove(id) {
    return (await this.query('DELETE FROM students WHERE id = ?', [id])).affectedRows;
  }
  async list(input = {}) {
    const options = validate(listSchema, input);
    const filters = ['group_name = ?'];
    const values = [group];
    if (options.course) { filters.push('course = ?'); values.push(options.course); }
    if (options.search) { filters.push('LOCATE(?, name) > 0'); values.push(options.search); }
    return this.query('SELECT * FROM students WHERE ' + filters.join(' AND ') + ' ORDER BY grade DESC, id LIMIT ? OFFSET ?', [...values, options.limit, options.offset]);
  }
  stats() {
    return this.query('SELECT course, COUNT(*) AS students, AVG(grade) AS average FROM students WHERE group_name = ? GROUP BY course ORDER BY course', [group]);
  }
}
module.exports = StudentDAO;
