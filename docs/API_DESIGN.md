# API ve Backend Tasarımı

## Genel bakış

Taskora, Express.js 5 ile oluşturulmuş bir REST API'dir. Varsayılan yerel adresi `http://127.0.0.1:3000` olur. Görev koleksiyonu `/tasks` altında sunulur ve `data/tasks.json` dosyasında saklanır. Ayrıntılı alan kuralları [veri modeli belgesindedir](DATA_MODEL.md).

## Kaynak yapısı

```text
src/
  app.js
  server.js
  routes/taskRoutes.js
  controllers/taskController.js
  services/taskService.js
  middleware/logger.js
  middleware/errorHandler.js
  utils/fileUtils.js
  utils/taskValidation.js
data/tasks.json
```

- `app.js` Express uygulamasını kurar; logger, görev router'ı, eşleşmeyen endpoint handler'ı ve error handler'ı sıraya koyar.
- `server.js` başlangıç verisini doğrular ve HTTP sunucusunu `127.0.0.1:3000` üzerinde başlatır.
- `taskRoutes.js` beş HTTP yolunu controller işlemlerine bağlar. POST ve PATCH rotalarında JSON medya tipi kontrolü ve JSON ayrıştırma middleware'ini çalıştırır.
- `taskController.js` HTTP isteklerini service çağrılarına ve HTTP yanıtlarına dönüştürür; desteklenmeyen query parametrelerini reddeder.
- `taskService.js` görev iş kurallarını ve CRUD davranışını yürütür.
- `fileUtils.js` JSON dosyasını okur, doğrular ve tek süreç içindeki mutasyonları sıralı biçimde yazar.
- `taskValidation.js` görev kaydının alan, tür, UUID, zaman ve bütünlük kurallarını denetler.
- `logger.js` istek metodu, endpoint yolu ve UTC zamanını yazar. `errorHandler.js` hataları JSON yanıtlarına eşler; ayrıca hata logu üretmez.

## Middleware akışı

Uygulama seviyesinde logger ilk çalışır. Ardından `/tasks` router'ı istek yoluna göre uygun route'u seçer. Sadece eşleşen POST/PATCH rotalarında sırasıyla medya tipi kontrolü ve 100 KB sınırına sahip JSON parser çalışır. Bu rotaların controller işlemleri service'i, service ise dosya deposunu çağırır. Route eşleşmezse 404 middleware'i, hata oluşursa en sondaki merkezi error handler devreye girer.

```text
HTTP isteği
  → logger
  → /tasks router
      → POST/PATCH: application/json kontrolü → 100 KB JSON parser
      → controller → service → JSON storage
  → eşleşmeyen endpoint için 404
  → merkezi error handler
```

Logger URL sorgu değerlerini kaydetmez; istek gövdesini veya başlıkları yazmaz. JSON parse ve medya tipi kontrolleri `app.js` seviyesinde genel parser olarak değil, `taskRoutes.js` içindeki eşleşen POST/PATCH rotalarında çalışır. Böylece tanımsız bir POST/PATCH yolu parser hatası yerine endpoint için 404 üretir.

## HTTP sözleşmesi

JSON istek gövdesi yalnızca görev oluşturma ve güncellemede kullanılır. Bu isteklerde `Content-Type: application/json` zorunludur. Liste yanıtı `{ "data": [], "meta": { "total": 0 } }` biçimindedir. Tek görev yanıtında görev nesnesi doğrudan döner.

| Metot ve endpoint | Gövde | Başarı yanıtı |
|---|---|---|
| `POST /tasks` | `title`, `project` zorunlu; diğer düzenlenebilir alanlar isteğe bağlı | `201 Created`, görev nesnesi ve `Location: /tasks/<id>` |
| `GET /tasks` | Yok | `200 OK`, `data` ve `meta.total` |
| `GET /tasks/:id` | Yok | `200 OK`, görev nesnesi |
| `PATCH /tasks/:id` | En az bir düzenlenebilir alan | `200 OK`, güncel görev nesnesi |
| `DELETE /tasks/:id` | Yok | `204 No Content`, boş yanıt gövdesi |

POST ve PATCH için JSON gövdesi en fazla 100 KB olabilir. Beş endpoint de query parametresi kabul etmez; query gönderilirse `400 INVALID_QUERY` döner. Geçersiz UUID `400 INVALID_ID`, biçimi geçerli fakat kaydı olmayan UUID `404 TASK_NOT_FOUND` üretir. Tanımsız endpoint ve desteklenmeyen HTTP metodu `404 ROUTE_NOT_FOUND` döndürür.

`GET /tasks` tüm görevleri `createdAt` artan sırada, aynı zaman damgasında `id` artan sırada döndürür. Filtreleme ve sayfalama yoktur.

PATCH yalnızca gönderilen düzenlenebilir alanları değiştirir. Gönderilmeyen alanlar korunur, `id`, `createdAt`, `updatedAt` ve bilinmeyen alanlar kabul edilmez. Başarılı PATCH `updatedAt` değerini günceller. DELETE görevi kalıcı olarak kaldırır.

### İstek ve yanıt örnekleri

Görev oluşturmak için `title` ve `project` gönderilir. Diğer düzenlenebilir alanlar isteğe bağlıdır:

```json
{
  "title": "API görevlerini doğrula",
  "project": "Taskora",
  "description": "CRUD isteklerini denetle.",
  "assignee": "Emrecan",
  "priority": "medium"
}
```

Başarılı POST, sunucu tarafından üretilen UUID ve zaman damgalarıyla görev nesnesi döndürür. Yanıt başlığı `Location: /tasks/<id>` olur:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "API görevlerini doğrula",
  "description": "CRUD isteklerini denetle.",
  "project": "Taskora",
  "assignee": "Emrecan",
  "status": "pending",
  "priority": "medium",
  "createdAt": "2026-12-12T10:00:00.000Z",
  "updatedAt": "2026-12-12T10:00:00.000Z"
}
```

Görev listesi doğrudan `data` ve toplam sayıyı içeren `meta` nesnesiyle yanıtlanır:

```json
{
  "data": [],
  "meta": { "total": 0 }
}
```

PATCH örneği yalnızca durumu ve önceliği değiştirir. Yanıt yine tam görev nesnesidir; değiştirilmeyen alanlar ve `createdAt` korunur:

```json
{ "status": "in_progress", "priority": "high" }
```

Silme başarılı olduğunda yanıt gövdesi yoktur. Silinmiş kimliği tekrar sorgulamak `TASK_NOT_FOUND` hatası üretir.

## Hata yanıtları

Hatalar aşağıdaki ortak biçimdedir; yanıtta `details`, stack trace veya dosya yolu bulunmaz:

```json
{
  "error": {
    "code": "TASK_NOT_FOUND",
    "message": "Görev bulunamadı."
  }
}
```

| HTTP | Hata kodları | Durum |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Görev girdisi veya alanları geçersiz |
| `400` | `INVALID_ID` | Görev kimliği UUID v4 biçiminde değil |
| `400` | `INVALID_QUERY` | Desteklenmeyen query parametresi gönderildi |
| `400` | `INVALID_JSON` | JSON gövdesi bozuk veya geçersiz |
| `404` | `TASK_NOT_FOUND` | Görev kaydı bulunamadı |
| `404` | `ROUTE_NOT_FOUND` | Endpoint veya HTTP metodu tanımlı değil |
| `413` | `PAYLOAD_TOO_LARGE` | JSON gövdesi 100 KB sınırını aşıyor |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | JSON medya tipi, karakter kümesi veya kodlama desteklenmiyor |
| `500` | `INTERNAL_ERROR` | Depolama veya beklenmeyen sunucu hatası |

Error handler bilinen servis ve uygulama hatalarını eşler. Beklenmeyen hatalarda istemciye genel mesaj döner; handler ayrıca hata kaydı yazmaz. İstek logger'ı HTTP isteğini kaydeder, hata ayrıntısını değil.

## Veri saklama ve sınırlar

Görev kaydı dokuz alanlıdır; UUID v4 ve UTC ISO zaman damgaları sunucu tarafından üretilir. Okuma ve yazma sırasında kayıt bütünlüğü doğrulanır. Her store örneğindeki mutasyon kuyruğu oku-değiştir-yaz işlemlerini sıralar; tam yazılmış geçici dosya hedef dosyanın yerine geçirilir. Bu yaklaşım tek Node.js süreci içindir ve çok süreç koordinasyonu, transaction, yedekleme veya güç kesintisi garantisi sağlamaz.

Otomatik testler geliştirme ve teknik doğrulama sırasında çalıştırılmıştır. Gerçek manuel Postman CRUD senaryoları daha sonra gerçekleştirilmiş ve ekran görüntüleri README'de listelenmiştir. Test kanıtları performans veya yük testi değildir. Proje ve çalışan adları görev kaydında metindir; ayrı kaynaklar değildir. Kimlik doğrulama ve yetkilendirme yoktur.
