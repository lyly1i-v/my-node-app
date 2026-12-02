const HybridFileManager = require('./fileOperationsHybrid');

const manager = new HybridFileManager('./test-data-hybrid');

async function runTests() {
  console.log('=== ТЕСТИРОВАНИЕ ГИБРИДНОГО МОДУЛЯ ===\n');

  // 1. Использование через Promise / async-await
  try {
    const p = await manager.createFile('hybrid.txt', 'Работает через Promise!');
    console.log('[Promise] Файл создан:', p);
    const text = await manager.readFile('hybrid.txt');
    console.log('[Promise] Прочитано:', text);
  } catch (err) {
    console.error('[Promise] Ошибка:', err.message);
  }

  // 2. Обработка ошибки через Promise
  try {
    await manager.readFile('missing.txt');
  } catch (err) {
    console.log('[Promise] Ожидаемая ошибка перехвачена:', err.message);
  }

  // 3. Использование через колбэк
  manager.readFile('hybrid.txt', (err, data) => {
    if (err) {
      console.error('[Callback] Ошибка:', err.message);
      return;
    }
    console.log('[Callback] Прочитано:', data);

    // 4. Обработка ошибки через колбэк
    manager.deleteFile('no_such_file.txt', (delErr) => {
      if (delErr) {
        console.log('[Callback] Ожидаемая ошибка перехвачена:', delErr.message);
      }
      // Очистка
      manager.deleteFile('hybrid.txt', () => {
        console.log('[Callback] Файл hybrid.txt удалён.');
      });
    });
  });
}

runTests();
