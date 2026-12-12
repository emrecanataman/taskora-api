# Taskora — Görev ve Proje Yönetim Sistemi API

**İngilizce adı:** Taskora — Task and Project Management API

## Amaç ve problem

Taskora, bir yazılım ekibinin görevlerini, proje bağlantılarını ve çalışan atamalarını HTTP üzerinden yönetmek için hazırlanmış bir REST API'dir. Dağınık görev kayıtları işin sorumlusunu, önceliğini ve durumunu izlemeyi zorlaştırır. API, bu bilgileri ortak bir görev kaydında toplar.

## Kullanım senaryosu

Ekip üyesi bir proje için görev oluşturur, isterse görevliyi atar ve durumu günceller. Ekip görevleri listeleyebilir, kimliğe göre görüntüleyebilir, kısmen güncelleyebilir veya silebilir. `project` ve `assignee` değerleri görevde metin olarak tutulur; kullanıcı hesabı ya da proje yönetimi modülü bulunmaz.

## Kapsam ve gereksinimler

- Görev oluşturma, listeleme, detay görüntüleme, kısmi güncelleme ve silme.
- Görev başlığı, açıklaması, proje adı, atanan kişi, durum ve öncelik alanları.
- Uygun HTTP durum kodları ve JSON yanıtları.
- Her istekte HTTP metodu, endpoint ve UTC zaman damgasını yazan logger.
- Yerel JSON verisinin ve görev kayıtlarının doğrulanması.
- Postman ile temel CRUD senaryolarının elle doğrulanması.

## Teknolojiler ve yaklaşım

JavaScript ES Modules, Node.js, Express.js, npm, REST, JSON, Postman ve Git kullanılır. İstekler Express router'ından controller'a, görev kurallarını yürüten service'e ve JSON dosyasını yöneten storage katmanına geçer. Logger istek akışının başındadır; merkezi hata middleware'i HTTP hata yanıtlarını oluşturur.

## Kapsam dışı ve sınırlar

Arama, filtreleme, sayfalama, gelişmiş sıralama ve raporlama sunulmaz. Proje ve çalışanlar için ayrı kayıtlar, kullanıcı hesabı, kimlik doğrulama veya yetkilendirme yoktur. Harici veritabanı, ORM, frontend, Docker ve TypeScript kullanılmaz.

Veri `data/tasks.json` dosyasında saklanır. Depolama tek Node.js sürecindeki küçük yerel kullanım için tasarlanmıştır; birden fazla süreç arasında yazma koordinasyonu, transaction, yedekleme ve güç kesintisi dayanıklılığı garantisi vermez. Kimlik doğrulaması bulunmadığından API genel ağa açık hizmet olarak kullanılmamalıdır.

Alanların kesin kuralları [veri modeli belgesinde](DATA_MODEL.md), HTTP sözleşmesi ve bileşen sorumlulukları [API tasarımında](API_DESIGN.md) yer alır.
