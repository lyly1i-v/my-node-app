const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/students' });
const PORT = 3000;

// Генерация 50 реалистичных студентов на базе ББМО-01-23
function generateStudents(count = 50) {
  const firstNames = ['Александр', 'Алексей', 'Анна', 'Андрей', 'Антон', 'Мария', 'Дмитрий', 'Елена', 'Иван', 'Ольга', 'Сергей', 'Наталья'];
  const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Смирнов', 'Кузнецов', 'Волков', 'Морозов', 'Соколов', 'Новиков', 'Попов'];
  const groups = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23', 'ББМО-01-22', 'ББМО-02-24'];

  const list = [];
  for (let i = 1; i <= count; i++) {
    const fn = firstNames[(i * 7) % firstNames.length];
    const ln = lastNames[(i * 3) % lastNames.length] + (['Анна', 'Мария', 'Елена', 'Ольга', 'Наталья'].includes(fn) ? 'а' : '');
    list.push({
      id: i,
      name: `${fn} ${ln}`,
      group: groups[i % groups.length],
      course: (i % 4) + 1
    });
  }
  return list;
}

let students = generateStudents(50);
let nextId = 51;

// Централизованная обработка ошибок
app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    ctx.status = err.status || 500;
    ctx.body = { error: err.message || 'Внутренняя ошибка сервера' };
  }
});

// GET /students?limit=10&offset=0&sort=name&search=Ан
router.get('/', (ctx) => {
  let result = [...students];
  const { search, group, sort } = ctx.query;
  const limit = Math.max(1, Number(ctx.query.limit) || 10);
  const offset = Math.max(0, Number(ctx.query.offset) || 0);

  // Поиск по имени (регистронезависимый)
  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter((s) => s.name.toLowerCase().includes(q));
  }

  // Фильтр по группе
  if (group) {
    const g = String(group).toLowerCase();
    result = result.filter((s) => s.group.toLowerCase() === g);
  }

  // Сортировка (name, -name, course, -course, id)
  if (sort) {
    const desc = String(sort).startsWith('-');
    const field = desc ? String(sort).slice(1) : String(sort);
    if (['name', 'course', 'id', 'group'].includes(field)) {
      result.sort((a, b) => {
        const cmp = typeof a[field] === 'string'
          ? a[field].localeCompare(b[field], 'ru')
          : a[field] - b[field];
        return desc ? -cmp : cmp;
      });
    }
  }

  const total = result.length;
  const data = result.slice(offset, offset + limit);

  ctx.body = { total, limit, offset, count: data.length, data };
});

router.get('/:id', (ctx) => {
  const st = students.find((s) => s.id === Number(ctx.params.id));
  if (!st) ctx.throw(404, 'Студент не найден');
  ctx.body = st;
});

router.post('/', (ctx) => {
  const { name, group, course } = ctx.request.body || {};
  if (!name || !group || !course) ctx.throw(400, 'Требуются поля name, group и course');
  const c = Number(course);
  if (!Number.isInteger(c) || c < 1 || c > 4) ctx.throw(400, 'Курс должен быть от 1 до 4');
  const created = { id: nextId++, name: String(name).trim(), group: String(group).trim(), course: c };
  students.push(created);
  ctx.status = 201;
  ctx.body = created;
});

router.put('/:id', (ctx) => {
  const st = students.find((s) => s.id === Number(ctx.params.id));
  if (!st) ctx.throw(404, 'Студент не найден');
  const { name, group, course } = ctx.request.body || {};
  if (course !== undefined) {
    const c = Number(course);
    if (!Number.isInteger(c) || c < 1 || c > 4) ctx.throw(400, 'Курс должен быть от 1 до 4');
    st.course = c;
  }
  if (name) st.name = String(name).trim();
  if (group) st.group = String(group).trim();
  ctx.body = st;
});

router.delete('/:id', (ctx) => {
  const idx = students.findIndex((s) => s.id === Number(ctx.params.id));
  if (idx === -1) ctx.throw(404, 'Студент не найден');
  const [removed] = students.splice(idx, 1);
  ctx.body = { message: 'Студент удалён', student: removed };
});

app.use(bodyParser());
app.use(router.routes()).use(router.allowedMethods());

app.listen(PORT, () => {
  console.log(`Задание 5 (Koa Full API) запущено: http://localhost:${PORT}/students`);
});
