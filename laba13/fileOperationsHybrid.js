const fs = require('fs');
const path = require('path');

/**
 * Вспомогательная обёртка: если передан callback — вызывает его (err, result),
 * иначе возвращает Promise.
 */
function handleHybrid(promise, callback) {
  if (typeof callback === 'function') {
    promise
      .then((res) => callback(null, res))
      .catch((err) => callback(err, null));
    return undefined;
  }
  return promise;
}

class HybridFileManager {
  constructor(baseDir = './data-hybrid') {
    this.baseDir = baseDir;
    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  createFile(filename, content, callback) {
    const filePath = path.join(this.baseDir, filename);
    const promise = fs.promises
      .writeFile(filePath, content, 'utf8')
      .then(() => filePath);
    return handleHybrid(promise, callback);
  }

  readFile(filename, callback) {
    const filePath = path.join(this.baseDir, filename);
    const promise = fs.promises.readFile(filePath, 'utf8').catch((err) => {
      if (err.code === 'ENOENT') {
        throw new Error(`Файл "${filename}" не найден`);
      }
      throw err;
    });
    return handleHybrid(promise, callback);
  }

  deleteFile(filename, callback) {
    const filePath = path.join(this.baseDir, filename);
    const promise = fs.promises.unlink(filePath).catch((err) => {
      if (err.code === 'ENOENT') {
        throw new Error(`Невозможно удалить: файл "${filename}" не существует`);
      }
      throw err;
    });
    return handleHybrid(promise, callback);
  }
}

module.exports = HybridFileManager;
