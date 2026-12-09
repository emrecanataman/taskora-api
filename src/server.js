import app from './app.js';
import { taskStore } from './utils/fileUtils.js';

// HOST yalnızca yerel IPv4 erişimini, PORT dinlenecek bağlantı noktasını belirler.
const HOST = '127.0.0.1';
const PORT = 3000;

// Express 5, dinleme hatasını da callback'e iletir; başarı mesajından önce kontrol ederiz.
// Veri dosyası okunup doğrulanmadan HTTP bağlantısı açılmaz.
let dataReady = false;
try {
  await taskStore.readTasks();
  dataReady = true;
} catch (error) {
  console.error(`Sunucu başlatılamadı: görev verisi okunamadı veya geçersiz. ${error.message}`);
  process.exitCode = 1;
}

if (dataReady) app.listen(PORT, HOST, (error) => {
  if (error) {
    const reason = error.code === 'EADDRINUSE'
      ? `${HOST}:${PORT} adresi kullanımda.`
      : `Başlangıç hatası: ${error.code ?? error.message}`;
    console.error(`Sunucu başlatılamadı. ${reason}`);
    process.exitCode = 1;
    return;
  }

  // Bu mesaj yalnızca HTTP sunucusu başarıyla dinlemeye başladığında yazılır.
  console.log(`Görev ve Proje Yönetim Sistemi API çalışıyor: http://${HOST}:${PORT}`);
});
