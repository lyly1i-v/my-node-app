const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/students' });
const PORT = 3000;

let nextId = 4;
let students = [
  { id: 1, name: 'Анна Смирнова', group: 'ББМО-01-23', course: 2 },
  { id: 2, name: 'Дмитрий Волков', group: 'ББМО-02-23', course: 2 },
  { id: 3, name: 'Елена Кузнецова', group: 'ББМО-01-23', course: 3 }
];

// Вычисление года набора на основе номера группы (например, ББМО-01-23 -> 2023)
function extractAdmissionYear(groupStr) {
  const match = String(groupStr).match(/-(\d{2})$/);
  return match ? 2000 + Number(match[1]) : null;
}

// GET /students и GET /students?group=ББМО-01-23
router.get('/', (ctx) => {
  const { group } = ctx.query;
  const list = group
    ? students.filter((s) => s.group.toLowerCase() === String(group).toLowerCase())
    : students;
  ctx.body = list.map((s) => ({ ...s, admissionYear: extractAdmissionYear(s.group) }));
});

// GET /students/:id
router.get('/:id', (ctx) => {
  const student = students.find((s) => s.id === Number(ctx.params.id));
  if (!student) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден' };
    return;
  }
  ctx.body = { ...student, admissionYear: extractAdmissionYear(student.group) };
});

// POST /students
router.post('/', (ctx) => {
  const { name, group, course } = ctx.request.body || {};
  if (!name || !group || course === undefined) {
    ctx.status = 400;
    ctx.body = { error: 'Обязательные поля: name, group, course' };
    return;
  }
  const courseNum = Number(course);
  if (!Number.isInteger(courseNum) || courseNum < 1 || courseNum > 6) {
    ctx.status = 400;
    ctx.body = { error: 'Поле course должно быть целым числом от 1 до 6' };
    return;
  }
  const newStudent = {
    id: nextId++,
    name: String(name).trim(),
    group: String(group).trim(),
    course: courseNum
  };
  students.push(newStudent);
  ctx.status = 201;
  ctx.body = { ...newStudent, admissionYear: extractAdmissionYear(newStudent.group) };
});

// PUT /students/:id
router.put('/:id', (ctx) => {
  const student = students.find((s) => s.id === Number(ctx.params.id));
  if (!student) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден' };
    return;
  }
  const { name, group, course } = ctx.request.body || {};
  if (course !== undefined) {
    const c = Number(course);
    if (!Number.isInteger(c) || c < 1 || c > 6) {
      ctx.status = 400;
      ctx.body = { error: 'Некорректный курс' };
      return;
    }
    student.course = c;
  }
  if (name) student.name = String(name).trim();
  if (group) student.group = String(group).trim();
  ctx.body = { ...student, admissionYear: extractAdmissionYear(student.group) };
});

// DELETE /students/:id
router.delete('/:id', (ctx) => {
  const idx = students.findIndex((s) => s.id === Number(ctx.params.id));
  if (idx === -1) {
    ctx.status = 404;
    ctx.body = { error: 'Студент не найден' };
    return;
  }
  const [removed] = students.splice(idx, 1);
  ctx.body = { message: 'Студент удалён', student: removed };
});

app.use(bodyParser());
app.use(router.routes()).use(router.allowedMethods());

app.listen(PORT, () => {
  console.log(`Задание 4 (Students API) запущено: http://localhost:${PORT}/students`);
});
