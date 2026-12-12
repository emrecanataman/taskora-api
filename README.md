# Taskora API

**Taskora — Görev ve Proje Yönetim Sistemi API** (*Taskora — Task and Project Management API*), ekip görevlerini yönetmek için hazırlanmış bir Node.js REST API'sidir. Görev oluşturma, listeleme, görüntüleme, güncelleme ve silme işlemlerini JSON üzerinden sunar.

## Özellikler ve teknolojiler

- Node.js, Express.js 5, JavaScript ES Modules ve npm
- Postman ile manuel API doğrulaması; Git ile sürüm kontrolü
- Beş görev CRUD endpointi
- UUID v4 kimlikleri ve UTC zaman damgaları
- Yerel JSON dosyasında depolama ve kayıt bütünlüğü kontrolleri
- İstek logger'ı ve merkezi JSON hata yanıtları

## Proje yapısı

```text
src/                         Express uygulaması ve backend katmanları
  routes/                    HTTP endpointleri ve POST/PATCH gövde işleme
  controllers/               HTTP istek ve yanıtları
  services/                  Görev iş kuralları
  middleware/                Logger ve merkezi hata yanıtları
  utils/                     JSON dosya işlemleri ve kayıt doğrulaması
data/tasks.json              Görev kayıtları; başlangıçta []
tests/                       Otomatik testler
tests/postman/screenshots/   Manuel Postman test kanıtları
docs/                        Proje tanıtımı, veri modeli ve API tasarımı
package.json                 Paket bilgileri ve npm komutları
```

## Gereksinimler ve çalıştırma

Express 5'in kilitli sürümü Node.js 18 veya üstünü gerektirir. Kurulum için [Node.js 24 LTS](https://nodejs.org/en/about/previous-releases) önerilir. Bu doğrulamadaki testler Node.js `v24.14.0` ile çalıştırılmıştır.

Proje klasöründe bağımlılıkları kurup sunucuyu başlatın:

```bash
npm install
npm start
```

Sunucu yerel olarak `http://127.0.0.1:3000` adresinde dinler. Değişiklikleri izleyen geliştirme modu:

```bash
npm run dev
```

Uygulama başlamadan önce `data/tasks.json` dosyasını okur ve doğrular. Başlangıç dosyası bulunmalı ve geçerli JSON görev dizisi içermelidir.

## API

JSON gövdeli POST ve PATCH isteklerinde `Content-Type: application/json` kullanın. Görev oluştururken başlık ve proje adı zorunludur; açıklama ve atanan kişi isteğe bağlıdır. PATCH isteğinde yalnızca güncellenecek alanlar gönderilir.

| Metot | Endpoint | Başarılı yanıt |
|---|---|---|
| POST | `/tasks` | `201 Created`, görev nesnesi ve `Location` başlığı |
| GET | `/tasks` | `200 OK`, görev listesi ve toplam |
| GET | `/tasks/:id` | `200 OK`, görev nesnesi |
| PATCH | `/tasks/:id` | `200 OK`, güncellenmiş görev nesnesi |
| DELETE | `/tasks/:id` | `204 No Content`, boş gövde |

Görev oluşturma isteği:

```http
POST /tasks
Content-Type: application/json
```

```json
{
  "title": "API görevlerini doğrula",
  "project": "Görev Yönetim Sistemi",
  "description": "CRUD akışını denetle.",
  "assignee": "Emrecan",
  "priority": "medium"
}
```

Başarılı yanıt örneği (`201 Created`):

```json
{
  "id": "bc72a148-7dfd-4da3-8cfe-6d716d04aa82",
  "title": "API görevlerini doğrula",
  "description": "CRUD akışını denetle.",
  "project": "Görev Yönetim Sistemi",
  "assignee": "Emrecan",
  "status": "pending",
  "priority": "medium",
  "createdAt": "2026-12-12T10:00:00.000Z",
  "updatedAt": "2026-12-12T10:00:00.000Z"
}
```

Kimlik ve zaman damgaları örnektir; gerçek değerleri sunucu üretir. Liste yanıtı `{ "data": [], "meta": { "total": 0 } }` biçimindedir. PATCH yalnızca gönderilen alanları günceller; örneğin `{ "status": "in_progress", "priority": "high" }`.

Hata yanıtı örneği (`404 Not Found`):

```json
{
  "error": {
    "code": "TASK_NOT_FOUND",
    "message": "Görev bulunamadı."
  }
}
```

Görev nesnesi `id`, `title`, `description`, `project`, `assignee`, `status`, `priority`, `createdAt` ve `updatedAt` alanlarını içerir. Alan kuralları [veri modeli belgesinde](docs/DATA_MODEL.md), HTTP sözleşmesi ve mimari [API tasarımında](docs/API_DESIGN.md) açıklanır.

## Logger ve hata yönetimi

Logger her isteğin UTC zamanını, HTTP metodunu ve sorgu değerleri çıkarılmış yolunu konsola yazar; gövdeyi ve hassas başlıkları kaydetmez. Merkezi hata middleware'i bilinen uygulama, servis ve JSON parser hatalarını tutarlı JSON yanıtlarına dönüştürür. İstemciye dosya yolu veya stack trace gönderilmez.

## Testler

Otomatik testleri çalıştırın:

```bash
npm test
```

Nihai teknik doğrulamada ana proje ve temiz izole kurulumdaki 32 otomatik testin tamamı başarılı olmuş, 13 JavaScript dosyasının syntax kontrolü geçmiştir. İzole gerçek sunucu başlangıcı, CRUD, `Location`, yeniden başlatma sonrası kalıcılık, hata yanıtları ve logger da doğrulanmıştır.

12 Aralık 2026 tarihli Taskora API Postman koleksiyonunda beş CRUD işlemi ve iki ek senaryo başarılıdır. `Location` başlığı ayrı ekran görüntüsünde doğrulanmıştır. Logger kanıtında UTC zaman damgalı dokuz kayıt bulunur; yedi kayıt planlı isteklere, iki kayıt ek isteklere aittir ve ek isteklerin kaynağı kesin değildir. Yedi HTTP isteğinin gözlenen ortalama süresi 15,43 ms'dir; bu değer performans veya yük testi sonucu değildir.

| Kanıt | Sonuç |
|---|---|
| [POST görev oluşturma](tests/postman/screenshots/01-post-create-task.png) | `201 Created` |
| [POST Location başlığı](tests/postman/screenshots/01b-post-location-header.png) | Başlık, gövdedeki görev kimliğiyle eşleşiyor |
| [Görevleri listeleme](tests/postman/screenshots/02-get-all-tasks.png) | `200 OK`, bir kayıt |
| [Görev detayını alma](tests/postman/screenshots/03-get-task-by-id.png) | `200 OK` |
| [Görevi güncelleme](tests/postman/screenshots/04-patch-update-task.png) | `200 OK` |
| [Görevi silme](tests/postman/screenshots/05-delete-task.png) | `204 No Content` |
| [Silinen görevi sorgulama](tests/postman/screenshots/06-get-deleted-task.png) | `404 TASK_NOT_FOUND` |
| [Boş listeyi doğrulama](tests/postman/screenshots/07-get-empty-task-list.png) | `200 OK`, sıfır kayıt |
| [Logger kayıtları](tests/postman/screenshots/08-request-logger.png) | Dokuz UTC istek kaydı |

## Tasarım belgeleri

- [Proje amacı ve kapsamı](docs/PROJECT_OVERVIEW.md)
- [Görev veri modeli](docs/DATA_MODEL.md)
- [API sözleşmesi ve backend tasarımı](docs/API_DESIGN.md)
- [Proje tanıtım özeti](docs/PROJECT_SUMMARY.md)
- [Proje tanıtım özeti (PDF)](docs/PROJECT_SUMMARY.pdf)

## Kapsam ve sınırlar

API yalnızca görev kayıtlarını yönetir. Proje ve çalışan adları görev üzerindeki metin alanlarıdır; ayrı kaynaklar değildir. Arama, filtreleme, sayfalama, raporlama, kimlik doğrulama ve yetkilendirme sunulmaz. JSON dosyası tek Node.js sürecindeki küçük yerel kullanım içindir; çok süreç koordinasyonu, transaction, yedekleme veya üretim yükü garantisi yoktur. Kimlik doğrulama olmadığı için API'yi genel ağa açmayın.
