# API ve Backend Mimari Tasarımı

**Durum:** Aşama 01.2 ile revize edilip kesinleştirilmiş tasarımdır. Endpointler, kaynak dosyalar ve testler henüz oluşturulmamıştır. JSON örnekleri gerçek API çıktısı değildir.

JavaScript, Node.js, Express.js, ES Modules, npm ve yerel JSON depolama kullanılacaktır. Endpoint adresleri kılavuzdaki gibi doğrudan `/tasks` ve `/reports` altındadır. PATCH kısmi güncelleme yapar. [Veri modeli](DATA_MODEL.md) alan doğrulamasının tek referansıdır.

Kılavuzdaki CRUD, gelişmiş listeleme ve raporlama gereksinimleri korunmuştur. Yanıt biçimi, sorgu davranışları, arama/sıralama politikaları ve mimari ayrıntılar bu gereksinimleri karşılamak için alınan ve Aşama 01.2’de kabul edilen teknik tasarım kararlarıdır. Örnekler kesinleştirilmiş sözleşmeyi gösterir.

Varsayılan yerel adres `http://127.0.0.1:3000` olacaktır: `HOST: 127.0.0.1`, `PORT: 3000`. Sunucu varsayılan olarak yalnızca yerel erişime açık olacaktır. Kimlik doğrulaması olmayan bu eğitim API’sinin public GitHub reposu, public API servisi anlamına gelmez. Henüz sunucu veya yapılandırma dosyası oluşturulmamıştır.

## Backend yapısı ve sorumluluklar

Aşağıdaki yapı kabul edilen nihai mimaridir; bütün dosyalar Aşama 02’de oluşturulmayacaktır. Bu aşamada uygulama klasörleri yoktur; yalnızca tasarım ve ilerleme belgeleri vardır:

```text
src/
  app.js
  server.js
  routes/
    taskRoutes.js
    reportRoutes.js
  controllers/
    taskController.js
    reportController.js
  services/
    taskService.js
    reportService.js
  middleware/
    logger.js
    validateTask.js
    errorHandler.js
  utils/
    fileUtils.js
data/
  tasks.json
docs/
  PROJECT_OVERVIEW.md
  DATA_MODEL.md
  API_DESIGN.md
  PROJECT_STATUS.md
tests/
  postman/
    screenshots/
```

| Dosya / klasör | Sorumluluk |
|---|---|
| app.js | Express uygulamasını oluşturur; JSON parser, router, 404 ve hata middleware'lerini bağlar; uygulamayı dışa aktarır |
| server.js | HTTP sunucusunu dinlemeye açar; Aşama 03’te bağlanacak başlangıç veri kontrolü başarısızsa anlaşılır konsol kaydıyla durur |
| taskRoutes.js | Görev yollarını, HTTP metotlarını ve ilgili doğrulamaları controller'a bağlar |
| reportRoutes.js | Üç rapor yolunu reportController'a bağlar |
| taskController.js | HTTP girdilerini alır, sorgu/parametre sözleşmesini doğrular, servisi çağırır ve HTTP yanıtını oluşturur |
| reportController.js | Rapor servisini çağırır ve JSON yanıtı döner |
| taskService.js | CRUD, filtreleme, arama, sıralama ve sayfalama; HTTP req/res nesnelerine bağımlı olmaz |
| reportService.js | Aynı veri okuma yardımcısıyla tek anlık görüntüden görev sayılarını hesaplar |
| logger.js | İstek başında metot, endpoint ve UTC zaman damgasını konsola yazar |
| validateTask.js | POST/PATCH nesne, alan ve izin listesi doğrulaması; PATCH'te yalnızca gönderilen alanlar |
| errorHandler.js | Bilinen hataları HTTP yanıtına dönüştürür; beklenmeyen hatayı içeride kaydeder, dışarıya genel mesaj gönderir |
| fileUtils.js | Sabit dosya yolu, asenkron JSON okuma, kayıt bütünlüğü kontrolü ve tek süreçte sıralı, geçici dosyalı mutasyon |
| data/tasks.json | Görev dizisi; bu aşamada oluşturulmaz |
| docs/ | Tasarım belgeleri; sonraki aşamada nihai kullanım/API/test belgeleri |
| tests/postman/ | Daha sonra gerçek Postman koleksiyonu ve test kanıtları; screenshots/ yalnızca gerçek ekran görüntülerini içerir |

Controller HTTP'yi, service görev kurallarını, fileUtils dosya işlemlerini bilir. Genel repository sınıfı, dependency injection, DTO veya ayrı çalışan/proje katmanı eklenmez. Raporlar görev listesinin sayfalanmış veya filtrelenmiş sonucunu kullanmaz; gerçek veri kümesinin tamamını okur. Küçük sorgu doğrulamaları için başlangıçta ayrı bir genel validation altyapısı kurulmaz.

### Aşamalı geliştirme bağımlılıkları

- Aşama 02 yalnızca temel Express uygulaması, sunucu ve routing altyapısını kurar. Henüz mevcut olmayan controller, service veya veri dosyalarını import etmez; veri yönetimi bağımlılığı oluşturmaz.
- Aşama 03 gerçek JSON veri altyapısını ve temel kayıt bütünlüğü kontrollerini hazırlar; başlangıç veri kontrolünü sunucuya bu aşamada bağlar.
- Aşama 04 CRUD işlemleri, bütünlük kontrollerini kullanarak geçersiz kayıtların depolamaya yazılmasını engeller; bu koruma Aşama 06’ya ertelenmez.
- Aşama 05 temel middleware’i, Aşama 06 kapsamlı istemci girdisi doğrulamasını validation middleware olarak tamamlar. HTTP request validation istek biçimi, izin verilen alanlar ve `400` yanıtlarıyla ilgilenir; kayıt bütünlüğü tam kaydın depolamadaki geçerliliğiyle ilgilenir.
- Ortak alan kuralları tek kaynaktan kullanılır; middleware ve depolamada ayrı kopyalarla tekrar edilmez. Kod içindeki yeri ilgili geliştirme aşamasında belirlenir; bu revizyonda yeni katman veya kaynak dosya eklenmez.
- Aşama 07 gelişmiş listelemeyi, Aşama 08 raporlamayı ekler. Aşağıdaki akış nihai sistemi anlatır; henüz yapılmayan bileşenler çalışır özellik olarak raporlanmaz.

## İstek akışı ve middleware sırası

```mermaid
flowchart TD
    A[HTTP isteği] --> B[Logger]
    B --> C[JSON body parser]
    C --> D[Router]
    D --> E[Parametre, sorgu ve gövde doğrulaması]
    E --> F[Controller]
    F --> G[Service]
    G --> H[JSON dosya işlemi]
    H --> I[Controller: HTTP yanıtı]
    D --> J[Eşleşmeyen endpoint: 404]
    C -. Hata .-> K[Merkezi hata yönetimi]
    E -. Hata .-> K
    F -. Hata .-> K
    G -. Hata .-> K
    H -. Hata .-> K
    J --> K
    K --> L[Tutarlı hata yanıtı]
```

1. Logger ilk sıradadır; geçersiz JSON ve bulunamayan endpoint dahil tüm API isteklerini yakalar. Örnek konsol satırı: `2026-12-09T10:00:00.000Z POST /tasks`. Endpoint için sorgu değerleri hariç URL yolu kaydedilir; request body ve hassas başlıklar kaydedilmez.
2. JSON parser, route doğrulamasından önce gövdeyi ayrıştırır. Gövdeli POST/PATCH istekleri `application/json` kullanır; farklı medya tipi `415`, 100 KB üzeri gövde `413`, bozuk JSON `400` olur. Boyut sınırı alan uzunluğu doğrulamasının yerini almaz.
3. Router uygun route'u seçer; POST/PATCH validation middleware'i ve ilgili parametre/sorgu kontrolleri service çağrısından önce çalışır. Service geçerli girdilerle işlem yapar; dosyadan gelen kayıtların bütünlüğü ayrıca kontrol edilir.
4. Router'lardan sonra eşleşmeyen endpoint middleware'i `404` üretir. Mevcut tasarımda desteklenmeyen metotlar da bu kapsamda `404` döner; ayrı `405` yönetimi bu aşamada planlanmaz.
5. Dört parametreli merkezi hata middleware'i en sonda yer alır. Asenkron hatalar da bu akışa iletilir; kullanılan Express sürümüne uygun iletim uygulama aşamasında doğrulanır.

Görev router'ında sıra: `/search`, `/assignee/:assignee`, `/`, `/:id`. Sabit yollar dinamik `/:id` yolundan önce tanımlanır; `search` bir kimlik gibi yorumlanmaz.

## Ortak HTTP ve yanıt sözleşmesi

Tek görev doğrudan görev nesnesi, rapor doğrudan rapor nesnesi, liste ise `{ "data": [], "meta": {...} }` olarak döner. Ek `success` veya iç içe `result` katmanları yoktur. JSON yanıtlarında `Content-Type: application/json` kullanılır; DELETE başarısında gövde yoktur. GET ve DELETE isteklerinin gövdesi yoktur ve tasarımda kullanılmaz.

| Kod | Kullanım |
|---|---|
| 200 OK | Liste, detay, arama, çalışan listesi, PATCH ve raporlar |
| 201 Created | Başarılı POST; `Location: /tasks/<id>` başlığı |
| 204 No Content | Başarılı DELETE; JSON veya başka bir response body gönderilmez |
| 400 Bad Request | Alan, query veya route parametresi hatası; eksik/bozuk JSON |
| 404 Not Found | Geçerli biçimli kimlikle görev bulunamaması veya eşleşmeyen endpoint |
| 413 Content Too Large | 100 KB gövde boyutu sınırının aşılması |
| 415 Unsupported Media Type | POST/PATCH gövdesinin JSON medya tipiyle gönderilmemesi |
| 500 Internal Server Error | Beklenmeyen hata veya dosya okuma/yazma/bütünlük hatası |

Hata biçimi aşağıdaki örneklerle tanımlanır; `details` yalnızca alan/sorgu hatalarında gereken açıklamalar için eklenir. Mesajlar Türkçe, teknik kodlar ve alan adları İngilizcedir. İstemciye dosya yolu, stack trace, ham exception veya dosya içeriği gönderilmez.

**V — Doğrulama hatası, 400:**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "İstek verileri geçersiz.",
    "details": [{ "field": "title", "message": "Başlık boş olamaz." }]
  }
}
```

**Q — Geçersiz sorgu, 400:**

```json
{
  "error": {
    "code": "INVALID_QUERY",
    "message": "Sorgu parametreleri geçersiz.",
    "details": [{ "field": "page", "message": "page pozitif bir tam sayı olmalıdır." }]
  }
}
```

**I — Geçersiz kimlik, 400:**

```json
{ "error": { "code": "INVALID_ID", "message": "Görev kimliği geçerli bir UUID v4 olmalıdır." } }
```

**N — Görev bulunamadı, 404:**

```json
{ "error": { "code": "TASK_NOT_FOUND", "message": "Görev bulunamadı." } }
```

**R — Endpoint bulunamadı, 404:**

```json
{ "error": { "code": "ROUTE_NOT_FOUND", "message": "Endpoint bulunamadı." } }
```

**J — Bozuk JSON, 400:**

```json
{ "error": { "code": "INVALID_JSON", "message": "Geçerli bir JSON gövdesi gönderin." } }
```

**B / M — Boyut ve medya tipi, sırasıyla 413 / 415:**

```json
{ "error": { "code": "PAYLOAD_TOO_LARGE", "message": "İstek gövdesi izin verilen boyutu aşıyor." } }
```

```json
{ "error": { "code": "UNSUPPORTED_MEDIA_TYPE", "message": "Content-Type application/json olmalıdır." } }
```

**S — İç hata, 500:**

```json
{ "error": { "code": "INTERNAL_ERROR", "message": "İşlem sırasında bir sunucu hatası oluştu." } }
```

## Endpoint sözleşmeleri

Tablodaki hata harfleri yukarıdaki **tam hata response örneklerine** referanstır. Tüm endpointlerde beklenmeyen veya depolama hatası `S/500` olabilir. Geçersiz URL kodlaması gibi ayrıştırma hataları `400` olarak ele alınır.

| Metot ve endpoint | Amaç | Route parametresi | Query | Request body | Başarı | Olası hatalar |
|---|---|---|---|---|---|---|
| POST /tasks | Görev oluşturma | Yok | Yok | Düzenlenebilir görev alanları | 201, görev nesnesi | V/400, J/400, Q/400, B/413, M/415, S/500 |
| GET /tasks | Görevleri listeleme | Yok | status, priority, page, limit, sort, order | Yok | 200, liste ve meta | Q/400, S/500 |
| GET /tasks/search | Anahtar kelime arama | Yok | keyword zorunlu; ortak liste parametreleri | Yok | 200, liste ve meta | Q/400, S/500 |
| GET /tasks/assignee/:assignee | Çalışanın görevleri | assignee | Ortak liste parametreleri | Yok | 200, liste ve meta | V/400, Q/400, S/500 |
| GET /tasks/:id | Görev detayı | id | Yok | Yok | 200, görev nesnesi | I/400, N/404, Q/400, S/500 |
| PATCH /tasks/:id | Kısmi güncelleme ve atama | id | Yok | En az bir düzenlenebilir alan | 200, güncel görev nesnesi | I/400, V/400, J/400, N/404, Q/400, B/413, M/415, S/500 |
| DELETE /tasks/:id | Görev silme | id | Yok | Yok | 204, gövdesiz | I/400, N/404, Q/400, S/500 |
| GET /reports/completed | Tamamlananların sayısı | Yok | Yok | Yok | 200, status ve count | Q/400, S/500 |
| GET /reports/pending | Bekleyenlerin sayısı | Yok | Yok | Yok | 200, status ve count | Q/400, S/500 |
| GET /reports/summary | Genel sistem özeti | Yok | Yok | Yok | 200, özet nesnesi | Q/400, S/500 |

Kimlik UUID v4 biçiminde doğrulanır; büyük/küçük harf farkı normalize edilip aynı kimlik kabul edilir. Geçerli UUID olup kaydı olmayan id `404`, biçimsiz id `400` olur. Atama PATCH içindeki `assignee` alanıyla, proje ilişkisi `project` alanıyla yönetilir; ayrı atama endpointi gerekmez.

### POST /tasks

Örnek request body (title ve project zorunludur):

```json
{
  "title": "Backend API geliştirme",
  "description": "Görev yönetimi endpointlerini oluştur.",
  "project": "Görev Yönetim Sistemi",
  "assignee": "musa",
  "priority": "high"
}
```

`201 Created` response; `Location: /tasks/550e8400-e29b-41d4-a716-446655440000`:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Backend API geliştirme",
  "description": "Görev yönetimi endpointlerini oluştur.",
  "project": "Görev Yönetim Sistemi",
  "assignee": "musa",
  "status": "pending",
  "priority": "high",
  "createdAt": "2026-12-09T10:00:00.000Z",
  "updatedAt": "2026-12-09T10:00:00.000Z"
}
```

### GET /tasks/:id

Örnek: `GET /tasks/550e8400-e29b-41d4-a716-446655440000`. Oluşturulan kayıt değiştirilmemişse `200` gövdesi yukarıdaki POST response nesnesiyle aynıdır; route parametresi id'dir, query ve body yoktur. `GET /tasks/not-a-uuid` I/400; geçerli UUID ile olmayan kayıt N/404 üretir.

### PATCH /tasks/:id

Örnek: `PATCH /tasks/550e8400-e29b-41d4-a716-446655440000`:

```json
{ "status": "in_progress", "assignee": "ayse" }
```

`200 OK` response; gönderilmeyen alanlar korunur:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Backend API geliştirme",
  "description": "Görev yönetimi endpointlerini oluştur.",
  "project": "Görev Yönetim Sistemi",
  "assignee": "ayse",
  "status": "in_progress",
  "priority": "high",
  "createdAt": "2026-12-09T10:00:00.000Z",
  "updatedAt": "2026-12-09T11:00:00.000Z"
}
```

`{}` veya istemciden `id` gönderilmesi V/400'dür. Doğrulama hatası varsa dosyaya yazılmaz. Kayıt bulunamazsa N/404 döner. Alanlar ve boş değer kuralları DATA_MODEL belgesindeki POST/PATCH tablosuyla aynıdır.

### DELETE /tasks/:id

Örnek: `DELETE /tasks/550e8400-e29b-41d4-a716-446655440000`. Başarı yanıtı `204 No Content` ve **sıfır gövde** içerir. Silinmiş göreve aynı istek tekrar gönderilirse N/404 döner; veri durumu yine silinmiş kalır. Gerçek silme kalıcıdır.

## Listeleme, arama, filtreleme ve sıralama

| Parametre | Kesinleştirilmiş sözleşme |
|---|---|
| status | Tek değer; pending, in_progress veya completed; harfe duyarlı |
| priority | Tek değer; low, medium veya high; harfe duyarlı |
| keyword | Yalnızca /tasks/search üzerinde zorunlu; trim sonrası 1–200 karakter |
| page | Gönderilirse sayfalamayı açar; pozitif, güvenli tam sayı. Yalnızca limit gönderilmişse 1 olur |
| limit | Gönderilirse sayfalamayı açar; 1–100 arasında tam sayı. Yalnızca page gönderilmişse 10 olur |
| sort | createdAt (varsayılan), updatedAt, title veya priority |
| order | asc (varsayılan) veya desc |

Bu ortak parametreler (`keyword` hariç) üç liste endpointinde de desteklenir. `/tasks` üzerinde `keyword` kabul edilmez; kılavuzdaki `/tasks/search?keyword=backend` korunur. Çalışan filtresi `/tasks/assignee/musa` yoluyla uygulanır; bağımsız çalışan kaydı aranmaz. `assignee` route değeri URL decode ve trim sonrası 1–100 karakter olmalıdır; yalnızca boşluk V/400 olur. Özel karakterler URL kodlanır; boş atama araması bu route'un kapsamı değildir.

Birden fazla filtre **AND** ile birleştirilir. Örnek: `/tasks?status=completed&priority=high&page=1&limit=10&sort=createdAt&order=desc`. Çalışan ve arama rotaları da status/priority ile daraltılabilir.

Arama `title` ve `description` alanlarında alt metin eşleşmesiyle yapılır; regex veya kelime indekslemesi yoktur. Çalışan eşleşmesi tam metin eşleşmesidir. Arama ve çalışan karşılaştırmasında trim ve Türkçe yerel küçük harf normalizasyonu (`tr-TR`) kullanılır. Türkçe karakterler ASCII’ye dönüştürülmez; `s` ile `ş` aynı değildir. Örneğin `I` → `ı`, `İ` → `i` dönüşümü uygulanır. Karşılaştırma için yapılan dönüşüm kaydedilmiş metni değiştirmez; alan sözleşmesindeki dış boşluk temizliği dışında özgün yazım korunur.

Sıralamada tarihler zaman değerine, title Türkçe alfabetik sıraya, priority ise `low < medium < high` sırasına göre karşılaştırılır. Başlık sıralaması için Türkçe küçük harf normalizasyonuyla birlikte `localeCompare` veya `Intl.Collator` gibi yerleşik JavaScript özellikleri `tr-TR` yereliyle değerlendirilecektir; harici bağımlılık eklenmeyecektir. Varsayılan `createdAt/asc`, desteklenen yönler `asc` ve `desc` olarak korunur. Eşitlikte id artan sıralı ikinci anahtardır; aynı veri kümesinde sayfalama deterministik olur. Durum veya çalışan gibi ek sıralama alanları ihtiyaç olmadan eklenmez.

İşlem sırası: **girdi doğrulama → veriyi okuma → rota araması/çalışan koşulu ve filtreler → sıralama → toplamı hesaplama → etkinse sayfalama**. `total` filtrelenmiş sonuç sayısıdır; depodaki tüm kayıt sayısı değildir.

Sayfa ve limit yalnızca ondalık rakamlardan oluşan pozitif tam sayı dizgileri olarak kabul edilir. `0`, negatif değer, `1.5`, `abc`, `1e2` ve güvenli tam sayı sınırını aşan değerler Q/400'dür; sessizce düzeltme yapılmaz. Sayfa offset hesabı da güvenli tam sayı sınırında olmalıdır. Bilinmeyen, tekrarlanan veya dizi/nesne biçimli sorgu parametreleri Q/400 olur. Parametresi olmayan endpointlere query eklemek de Q/400'dür. Böylece yazım hataları sessizce sonuçları değiştirmez.

### Sayfalamanın etkinleşmesi

Bu politika `/tasks`, `/tasks/search` ve `/tasks/assignee/:assignee` için aynıdır. `page` ve `limit` yoksa sayfalama kapalıdır: sıralanmış, eşleşen tüm görevler döner; meta yalnızca `total` içerir. Durum veya öncelik filtresi tek başına sayfalamayı açmaz. `page` veya `limit` parametrelerinden en az biri varsa sayfalama açıktır; boş/geçersiz değer gönderilmesi parametrenin yok sayılmasına değil Q/400 yanıtına yol açar.

| Gönderilen parametreler | Davranış | Meta alanları |
|---|---|---|
| İkisi de yok | Eşleşen tüm görevler | total |
| Yalnız page | İstenen sayfa, limit=10 | page, limit, total, totalPages |
| Yalnız limit | page=1, istenen limit | page, limit, total, totalPages |
| page ve limit | İstenen sayfa ve limit | page, limit, total, totalPages |

Sayfalama açıkken limit 1–100 aralığındadır. Filtreleme ve sıralama her zaman sayfalamadan önce yapılır. Sayfalama kapalıyken sonuç sayısı 100 ile sınırlanmaz; büyük veri kümelerinde yanıt boyutu artabilir.

### Başarılı liste örnekleri

`GET /tasks?page=1&limit=10&sort=createdAt` → `200`:

```json
{
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "title": "Backend API geliştirme",
      "description": "Görev yönetimi endpointlerini oluştur.",
      "project": "Görev Yönetim Sistemi",
      "assignee": "musa",
      "status": "pending",
      "priority": "high",
      "createdAt": "2026-12-09T10:00:00.000Z",
      "updatedAt": "2026-12-09T10:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```

Aynı tek kayıtlı, PATCH öncesi örnek veri için aşağıdaki istekler `200` döner. Yukarıdaki `data` dizisi korunur; sayfalama parametresi bulunmadığından meta yalnızca `{"total": 1}` olur. Request body yoktur:

- `GET /tasks`
- `GET /tasks?status=pending`
- `GET /tasks?priority=high`
- `GET /tasks/search?keyword=backend`
- `GET /tasks/assignee/musa`

`GET /tasks?status=completed` bu veri kümesinde boş sonuç verir. Hiç eşleşme olmadığında üç liste endpointinin tamamında `200` kullanılır, `404` kullanılmaz:

```json
{
  "data": [],
  "meta": { "total": 0 }
}
```

Aynı boş sonuç için `GET /tasks?status=completed&page=1` sayfalamayı etkinleştirir ve varsayılan limit 10 ile şu `200` yanıtını verir:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
}
```

Yalnızca `limit=10` gönderilirse page 1 olur ve aynı meta yapısı kullanılır. `page`, `limit` ve `totalPages` yalnızca sayfalama etkin olduğunda bulunur. Bu durumda `totalPages = ceil(total / limit)`. Son sayfadan sonraki geçerli sayfa isteği `200` ve boş data döner; meta istenen page ile gerçek total/totalPages değerlerini korur. Örneğin tek kayıtta page=2 için meta `page: 2, limit: 10, total: 1, totalPages: 1` olur. `/tasks/search` için eksik veya boş keyword Q/400'dür; var olmayan çalışan adı ise boş listeyle `200` döner.

## Raporlama servisleri

Raporların tamamı sayfalama veya filtreleme uygulanmamış gerçek veri kümesindeki tüm görevler üzerinden hesaplanır; route parametresi, query ve body kabul etmez. Boş veri kümesinde sayılar sıfır olur ve `200` döner. `pending` sadece başlanmamış işleri içerir; `in_progress` eklenmez. Silinen görevler sayılmaz.

`GET /reports/completed` → `200` örneği:

```json
{ "status": "completed", "count": 2 }
```

`GET /reports/pending` → `200` örneği:

```json
{ "status": "pending", "count": 3 }
```

`GET /reports/summary` → `200` örneği (yukarıdaki iki raporla aynı altı görevli örnek anlık görüntü):

```json
{
  "totalTasks": 6,
  "byStatus": { "pending": 3, "in_progress": 1, "completed": 2 },
  "byPriority": { "low": 1, "medium": 2, "high": 3 },
  "unassignedTasks": 1
}
```

`unassignedTasks`, `assignee === ""` olan görevlerin sayısıdır. `byStatus` toplamı ve `byPriority` toplamı ayrı ayrı `totalTasks` ile eşit olmalıdır; sıfır olan kategoriler de yanıtta bulunur. Özetin kapsamı kesinleştirilmiştir; çalışan/proje sayısı veya performans metriği eklenmez. Dosya okunamazsa sayıların sıfır olduğu uydurulmaz; S/500 gönderilir. Ayrı HTTP istekleri arasındaki değişiklikler raporları doğal olarak farklı anlara ait kılabilir.

## Kesinleştirilen teknik kararlar

| Konu | Karar ve gerekçe |
|---|---|
| Mimari | route/controller/service/fileUtils ayrımı; öğretici sorumluluk sınırları |
| Yanıt biçimi | Doğrudan görev/rapor nesnesi, listede data/meta, hatada error; sade ve tutarlı sözleşme |
| Sayfalama | page veya limit varsa etkin; yoksa eşleşen tüm kayıtlar. Yalnız page için limit=10, yalnız limit için page=1; etkin limit 1–100 |
| Arama ve karşılaştırma | title/description alt metni ve çalışan tam eşleşmesi; Türkçe harf normalizasyonu, özgün yazımı koruma |
| Sıralama | createdAt/asc; asc/desc, dört alan ve eşitlikte id; başlıkta yerleşik Türkçe alfabetik karşılaştırma |
| Katı query ve alan doğrulama | Bilinmeyen/tekrarlanan query ve bilinmeyen gövde alanlarını 400 ile görünür kılma |
| Özet rapor | Tüm veri kümesinden durum, öncelik ve atanmamış sayıları; pending ayrı sayılır |
| Gövde ve hata yönetimi | 100 KB sınırı, 413/415, merkezi hata yönetimi; Logger gövde ve hassas başlık kaydetmez |
| HTTP ve rota düzeni | POST 201 + Location, PATCH 200, DELETE gövdesiz 204; geçersiz UUID 400, olmayan görev 404; sabit rotalar önce |
| Yerel erişim | HOST 127.0.0.1, PORT 3000; kimlik doğrulamasız eğitim kullanımına uygun varsayılan |

DATA_MODEL belgesindeki zorunluluklar, uzunluklar, varsayılanlar, serbest durum geçişleri ve tek süreçli dosya bütünlüğü yaklaşımı da kabul edilmiştir. Kararlar kesinleşmiştir; uygulamaları henüz geliştirilmemiştir.

## Sonraki aşamalarda doğrulama planı

Bu bölüm test sonucu değil, ileride uygulanacak test kapsamıdır:

- POST → GET → PATCH → DELETE akışı, sunucu tarafından üretilen kimlik/tarihler, Location başlığı ve gövdesiz 204.
- PATCH'te gönderilmeyen alanların korunması, atama kaldırma, geçersiz durum/öncelik, boş alanlar, sınır uzunlukları, bilinmeyen ve salt okunur alanlar.
- Bozuk JSON, yanlış medya tipi, büyük gövde, geçersiz UUID, olmayan görev ve endpoint; iç hata ayrıntılarının gizlenmesi.
- Üç liste endpointinde page/limit yokken 10 ve 100 üzeri eşleşmelerin tamamının dönmesi ve meta içinde yalnız total bulunması; yalnız filtre kullanımının sayfalamayı açmaması.
- Yalnız page için limit=10, yalnız limit için page=1, iki parametreyle istenen sayfalama; boş/geçersiz değerlerde 400, etkin limitin 1–100 sınırı; boş sonuç ve son sayfa sonrası meta.
- Birleşik filtre ve sıralamanın sayfalamadan önce uygulanması; Türkçe harflerle arama, çalışan tam eşleşmesi, özgün metnin korunması, Türkçe alfabetik başlık sırası, eşitlikte id ve sabit route önceliği.
- Raporlarda pending/in_progress ayrımı, boş veri kümesi, kategori toplamları ve silinen görevin sayılmaması.
- Paralel mutasyonlarda kayıp kayıt olmaması, bozuk/eksik dosya ve yazma hatasında önceki verinin korunması, hata sonrası kuyruğun devam etmesi.
- Logger'ın başarılı ve hatalı her istekte metot, endpoint ve zamanı üretmesi.

Postman testleri ve gerçek ekran görüntüleri Aşama 10'da hazırlanacaktır. Bu aşama çalışır API, performans testi, dosya sistemi dayanıklılık testi veya üretim güvenliği kanıtı sunmaz. JSON depolama ve kimlik doğrulamasız kullanım sınırları [tanıtım](PROJECT_OVERVIEW.md) ve [veri modeli](DATA_MODEL.md) belgelerinde açıklanmıştır.
