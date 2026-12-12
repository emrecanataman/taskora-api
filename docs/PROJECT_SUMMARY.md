# Taskora — Proje Tanıtımı

## Amaç ve ele alınan problem

Taskora — Görev ve Proje Yönetim Sistemi API, yazılım ekiplerinin görevlerini, sorumlularını ve durumlarını ortak bir servis üzerinden takip edebilmesi için hazırlanmış bir REST API projesidir. Görev bilgilerinin farklı dosyalarda veya mesajlarda tutulması, kimin hangi işten sorumlu olduğunu ve işin hangi durumda bulunduğunu takip etmeyi güçleştirir. Taskora bu kayıtları standart HTTP istekleriyle yönetilen görev nesnelerinde toplar.

Proje, backend geliştirmeye giriş konularını uygulamalı biçimde göstermek üzere sınırlandırılmıştır. Kullanıcı arayüzü içermez. Proje ve çalışan bilgileri ayrı kaynaklar halinde yönetilmez; görev kaydındaki `project` ve `assignee` metin alanlarında tutulur.

## Kullanılan teknolojiler ve mimari

Uygulama Node.js, Express.js 5, JavaScript ES Modules ve npm kullanır. Express uygulaması istekleri router'a yönlendirir. Controller HTTP isteği ve yanıtıyla ilgilenir; service görev kurallarını uygular; storage katmanı `data/tasks.json` dosyasını okur, doğrular ve günceller. Bu ayrım HTTP davranışıyla veri işlemlerinin sorumluluklarını görünür kılar.

API beş endpoint sağlar: `POST /tasks` görev oluşturur, `GET /tasks` listeyi döndürür, `GET /tasks/:id` görev ayrıntısını getirir, `PATCH /tasks/:id` kısmi güncelleme yapar ve `DELETE /tasks/:id` görevi siler. Başarılı POST `201` ve görev nesnesiyle birlikte `Location` başlığı döndürür. Liste yanıtı `data` ve `meta.total` alanlarını içerir. DELETE başarılı olduğunda `204 No Content` ve boş gövde kullanılır.

## Veri modeli ve depolama

Her görev `id`, `title`, `description`, `project`, `assignee`, `status`, `priority`, `createdAt` ve `updatedAt` alanlarını taşır. Kimlik UUID v4 biçimindedir; zaman damgaları UTC ISO 8601 biçiminde tutulur. Başlık ve proje zorunludur. Açıklama ve görevli isteğe bağlıdır. Durum seçenekleri `pending`, `in_progress` ve `completed`; öncelik seçenekleri `low`, `medium` ve `high` değerleridir.

Görevler JSON dizisi olarak yerel dosyada saklanır. Uygulama okunan kayıtların yapısını ve alanlarını doğrular; bozuk veriyi sessizce boşaltmaz. Mutasyonlar tek Node.js sürecindeki bir kuyrukta sıraya alınır. Değişiklik geçici dosyaya yazılıp tamamlandıktan sonra hedef dosya değiştirilir. Böylece yarım JSON yazılması riski azaltılır. Bu yöntem çok süreçli yazma koordinasyonu, transaction, yedekleme veya güç kesintisinde dayanıklılık garantisi vermez.

## Middleware, hata yönetimi ve doğrulama

Logger istek akışının başında çalışır ve her isteğin UTC zamanını, HTTP metodunu ve endpoint yolunu konsola yazar. Sorgu değerleri, gövde ve başlıklar kaydedilmez. Görev oluşturma ve güncelleme rotalarında `application/json` medya tipi kontrol edilir; JSON gövdesi 100 KB ile sınırlıdır. Merkezi hata middleware'i doğrulama, bulunamayan görev, JSON parser ve depolama hatalarını ortak `{ "error": { "code": "...", "message": "..." } }` biçiminde yanıtlar. İstemciye iç hata ayrıntıları verilmez.

Otomatik testler Node.js'in yerleşik `node:test` altyapısını kullanır. İzole geçici dosyalar ve yerel HTTP sunucuları üzerinden CRUD işlemleri, HTTP durumları, veri bütünlüğü, logger ve hata yanıtları denetlenir. Nihai teknik doğrulamada ana proje ve temiz izole kurulumda 32'şer test başarılı olmuş; 13 JavaScript dosyasının syntax kontrolü geçmiştir. Ayrı izole sunucuda başlangıç, beş CRUD işlemi, POST `Location`, yeniden başlatma sonrası kalıcılık, hata yanıtları, logger ve başlangıç hata senaryoları da doğrulanmıştır.

12 Aralık 2026 tarihli Taskora API Postman koleksiyonunda beş CRUD işlemi ve iki ek senaryo başarılıdır. POST `201`, GET ve PATCH `200`, DELETE boş gövdeyle `204`, silinen kaydın sorgusu `404 TASK_NOT_FOUND` ve boş listenin alınması `200` vermiştir. POST `Location` başlığı ayrı görselde yanıt gövdesindeki kimlikle eşleşmektedir. Logger kanıtında UTC zaman damgalı dokuz kayıt yer alır; yedi kayıt planlı isteklere, ikisi ek isteklere aittir. Bu iki isteğin kaynağı kesin olarak doğrulanmamıştır. Postman test sonuçları dokuz ekran görüntüsüyle belgelenmiştir. Yedi Postman isteğinin gözlenen ortalama yanıt süresi 15,43 ms'dir; bu değer performans veya yük testi sonucu değildir.

## Sonuç ve sınırlar

Taskora temel REST routing, CRUD, middleware, asenkron dosya işlemleri, kayıt doğrulaması ve hata yönetimini bir arada gösterir. Kapsamda arama, filtreleme, sayfalama, raporlama, ayrı proje veya çalışan kaynakları, kimlik doğrulama ve yetkilendirme yoktur. JSON dosyası küçük ve yerel kullanım içindir; API üretim ortamı veya genel ağa açık hizmet olarak doğrulanmamıştır. Kurulum komutları ve endpoint örnekleri [README'de](../README.md), alan sözleşmesi ve API ayrıntıları ise [tasarım belgelerinde](DATA_MODEL.md) ve [API tasarımında](API_DESIGN.md) açıklanır.
