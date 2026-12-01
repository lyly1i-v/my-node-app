const fs = require('fs').promises;
const path = require('path');

const VARIANT = 3;
const ROOT_DIR = path.join(__dirname, `project_${VARIANT}`);

const DIRS_INFO = {
  '': 'Корневая папка проекта варианта 3',
  'src': 'Исходный код проекта',
  'src/modules': 'Бизнес-модули приложения',
  'src/components': 'Переиспользуемые компоненты',
  'src/components/1': 'Вложенный компонент 1 (нечётный вариант)',
  'src/components/2': 'Вложенный компонент 2 (нечётный вариант)',
  'src/components/3': 'Вложенный компонент 3 (нечётный вариант)',
  'src/utils': 'Вспомогательные утилиты',
  'data': 'Файлы данных',
  'data/input': 'Входные данные',
  'data/output': 'Выходные данные',
  'temp': 'Временные файлы'
};

// Рекурсивный вывод дерева каталогов
async function printTree(dirPath, prefix = '') {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  entries.sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const isLast = i === entries.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    console.log(`${prefix}${connector}${entry.name}${entry.isDirectory() ? '/' : ''}`);

    if (entry.isDirectory()) {
      const nextPrefix = prefix + (isLast ? '    ' : '│   ');
      await printTree(path.join(dirPath, entry.name), nextPrefix);
    }
  }
}

async function main() {
  try {
    // Очистим папку, если скрипт запускается повторно
    await fs.rm(ROOT_DIR, { recursive: true, force: true });

    // 1–2. Создание структуры каталогов и файлов info.txt
    for (const [relPath, description] of Object.entries(DIRS_INFO)) {
      const fullDir = path.join(ROOT_DIR, relPath);
      await fs.mkdir(fullDir, { recursive: true });
      await fs.writeFile(path.join(fullDir, 'info.txt'), `${description}\n`, 'utf8');
    }

    // 3. Вывод исходного дерева
    console.log(`=== ИСХОДНОЕ ДЕРЕВО (project_${VARIANT}) ===`);
    console.log(`project_${VARIANT}/`);
    await printTree(ROOT_DIR);

    // 4. Перемещение temp внутрь data
    const oldTemp = path.join(ROOT_DIR, 'temp');
    const newTemp = path.join(ROOT_DIR, 'data', 'temp');
    await fs.rename(oldTemp, newTemp);

    // 5. Переименование data/output -> data/results
    await fs.rename(
      path.join(ROOT_DIR, 'data', 'output'),
      path.join(ROOT_DIR, 'data', 'results')
    );

    // 6. Удаление папки data/temp со всем содержимым
    await fs.rm(newTemp, { recursive: true, force: true });

    // 7. Вывод обновлённого дерева
    console.log(`\n=== ОБНОВЛЁННОЕ ДЕРЕВО (project_${VARIANT}) ===`);
    console.log(`project_${VARIANT}/`);
    await printTree(ROOT_DIR);
  } catch (err) {
    console.error('Ошибка при работе с каталогами:', err.message);
  }
}

main();
