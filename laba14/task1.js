const fs = require('fs').promises;
const path = require('path');

const VARIANT = 3;
const STUDENT_NAME = 'Волчёк Елизавета'; 
const GROUP = '478';

const FAVORITES = [
  '1. "Бойцовский клуб" (Дэвид Финчер)',
  '2. "Довод" (Кристофер Нолан)',
  '3. "Мастер и Маргарита" М. Булгаков',
  '4. "1984" Дж. Оруэлл',
  '5. "Гарри Поттер" Дж. Роулинг'
];

function formatDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
         `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function main() {
  const fileName = `student_${VARIANT}.txt`;
  const filePath = path.join(__dirname, fileName);

  try {
    const lines = [
      `Студент: ${STUDENT_NAME}`,
      `Группа: ${GROUP}`,
      `Вариант: ${VARIANT}`,
      `Дата: ${formatDate(new Date())}`,
      'Любимые книги/фильмы:',
      ...FAVORITES
    ];

    // 1–2. Создание и запись данных
    await fs.writeFile(filePath, lines.join('\n') + '\n', 'utf8');

    // 3. Подсчёт строк и добавление итоговой строки в конец
    const currentContent = await fs.readFile(filePath, 'utf8');
    const lineCount = currentContent.trim().split('\n').length;
    await fs.appendFile(filePath, `Количество записей: ${lineCount}\n`, 'utf8');

    // 4. Чтение и отформатированный вывод
    const finalContent = await fs.readFile(filePath, 'utf8');
    console.log(`Создан файл: ${fileName}`);
    console.log('Содержимое файла:');
    console.log('----------------------------------------');
    console.log(finalContent.trim());
    console.log('----------------------------------------');
  } catch (err) {
    console.error('Ошибка при работе с файлом:', err.message);
  }
}

main();
