import { readFile, open, rename, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { validateTasks } from './taskValidation.js';

// import.meta.url çalışma dizininden bağımsızdır; Türkçe proje yolu da korunur.
const defaultPath = fileURLToPath(new URL('../../data/tasks.json', import.meta.url));

// Her dosya erişim örneği kendi kuyruğunu tutar. Uygulama yalnızca varsayılan örneği kullanır.
export function createTaskStore(filePath, fileOperations = {}) {
  let queue = Promise.resolve();
  const fileSystem = { readFile, open, rename, unlink, ...fileOperations };

  async function readTasks() {
    // Hatalı veya eksik dosya otomatik oluşturulmaz; hata çağırana iletilir.
    const text = await fileSystem.readFile(filePath, 'utf8');
    const tasks = JSON.parse(text);
    validateTasks(tasks);
    return tasks;
  }

  async function writeTasks(tasks) {
    validateTasks(tasks);
    // Geçici dosya aynı dizindedir; hedef dosya ancak tam yazımdan sonra değiştirilir.
    const temporaryPath = join(dirname(filePath), `.tasks-${randomUUID()}.tmp`);
    let temporaryFile;
    let ownsTemporaryFile = false;
    try {
      // open(wx) başarılı olmadıkça bu işlem geçici dosyanın sahibi değildir.
      temporaryFile = await fileSystem.open(temporaryPath, 'wx');
      ownsTemporaryFile = true;
      await temporaryFile.writeFile(`${JSON.stringify(tasks, null, 2)}\n`, { encoding: 'utf8' });
      await temporaryFile.close();
      temporaryFile = undefined;
      await fileSystem.rename(temporaryPath, filePath);
    } catch (error) {
      if (temporaryFile) {
        try { await temporaryFile.close(); } catch { /* Asıl hatayı gizleme. */ }
      }
      // Yalnızca bu işlem dosyayı oluşturduysa temizler; EEXIST sonrası sahiplenmez.
      if (ownsTemporaryFile) {
        try { await fileSystem.unlink(temporaryPath); } catch { /* Asıl hatayı gizleme. */ }
      }
      throw error;
    }
  }

  function mutateTasks(change) {
    // Kuyruk oku-değiştir-doğrula-yaz adımlarının tamamını kapsar; eski veriye paralel yazımı önler.
    const operation = queue.then(async () => {
      const tasks = await readTasks();
      const result = await change(tasks); // Callback diziyi yerinde değiştirir ve işlem sonucunu döndürür.
      await writeTasks(tasks);
      return result; // Yalnız kalıcı yazma tamamlandıktan sonra döner.
    });
    // Başarısız işlem çağırana hata verir; kuyruk sonraki işlem için açık kalır.
    queue = operation.catch(() => {});
    return operation;
  }

  return { readTasks, mutateTasks };
}

export const taskStore = createTaskStore(defaultPath);
