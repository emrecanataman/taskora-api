# Görev Veri Modeli

**Durum:** Aşama 01.2'de kesinleştirilen sistem tasarımıdır; gerçek veri dosyası veya veri yönetimi kodu henüz yoktur.

## Gereksinimler ve kabul edilen teknik kararlar

Kılavuz; görev CRUD işlemlerini, proje ilişkilendirmesini, çalışan atamasını, durum ve öncelik yönetimini gerektirir. Dokuz alanlı model ve String tipleri, UUID v4, UTC ISO 8601, alan uzunlukları, varsayılanlar, geçiş politikası ve JSON dosyasının teknik saklama yaklaşımı bu gereksinimleri karşılamak için belirlenmiş ve Aşama 01.2'de kabul edilmiş teknik tasarım kararlarıdır; doğrudan kılavuz gereksinimi olarak sunulmaz. [API tasarımı](API_DESIGN.md) aynı kesinleştirilmiş sözleşmeyi esas alır.

## Alan sözleşmesi

Uzunluklar dış boşluklar `trim()` ile temizlendikten sonra JavaScript `String.length` ölçüsüdür (UTF-16 kod birimleri). İç boşluklar korunur. Otomatik String dönüşümü yapılmaz; `null`, sayı, boolean, dizi veya nesne metin yerine kabul edilmez.

| Alan | Tip ve amaç | POST kuralı / varsayılan | PATCH kuralı | Doğrulama |
|---|---|---|---|---|
| id | String; görev kimliği | Sunucu üretir | Değiştirilemez | `crypto.randomUUID()` ile UUID v4 |
| title | String; görev başlığı | Zorunlu | Gönderilirse değiştirilir | 1–200 karakter; yalnızca boşluk olamaz |
| description | String; açıklama | İsteğe bağlı; `""` | `""` ile temizlenebilir | 0–5000 karakter |
| project | String; proje adı | Zorunlu | Gönderilirse değiştirilir | 1–100 karakter; yalnızca boşluk olamaz |
| assignee | String; atanan çalışan | İsteğe bağlı; `""` | `""` ile atama kaldırılır | 0–100 karakter |
| status | String; işin durumu | İsteğe bağlı; `pending` | Gönderilirse değiştirilir | `pending`, `in_progress`, `completed` |
| priority | String; öncelik | İsteğe bağlı; `medium` | Gönderilirse değiştirilir | `low`, `medium`, `high` |
| createdAt | String; oluşturma zamanı | Sunucu üretir | Değiştirilemez | UTC ISO 8601; `Date.toISOString()` biçimi |
| updatedAt | String; son güncelleme | Başlangıçta createdAt ile aynı | Sunucu günceller | UTC ISO 8601; başarılı PATCH zamanı |

POST sonrasında saklanan kayıtta dokuz alanın tamamı bulunur. İsteğe bağlılık, istemcinin alanı göndermemesine ilişkindir. Varsayılanlar yalnızca eksik alanlara uygulanır; açıkça gönderilen geçersiz değerler varsayılanla gizlenmez. `status` ve `priority` için trim sonrası boş değer veya farklı harf büyüklüğü `400` olur; örneğin `HIGH` kabul edilmez.

### Gövde doğrulaması ve güncelleme

- POST ve PATCH gövdeleri JSON nesnesi olmalıdır; dizi, `null`, eksik gövde ve bozuk JSON `400` üretir.
- İstemciden gelen `id`, `createdAt`, `updatedAt` ve bilinmeyen alanlar sessizce atılmaz, `400` ile reddedilir. Kabul edilen alanlar açık bir izin listesiyle alınır.
- PATCH yalnızca gönderilen düzenlenebilir alanları değiştirir. Gönderilmeyen alanlar korunur; varsayılanlar tekrar uygulanmaz. Boş `{}` PATCH `400` olur.
- Geçerli PATCH, değerler aynı olsa bile `updatedAt` alanını işlem zamanına ayarlar; `createdAt` korunur. Başarısız güncellemede kayıt değişmez.
- Silme fiziksel silmedir; arşivleme veya geri alma kapsamda yoktur.

### Durumlar ve öncelikler

`pending`: henüz başlanmamış; `in_progress`: üzerinde çalışılıyor; `completed`: tamamlanmış görev. Bu üç durum arasında tüm geçişlere izin verilecektir; yanlışlıkla tamamlanan görev tekrar açılabilecektir. Geçmiş, geçiş tablosu veya ek iş akışı gereksinimi bulunmadığı için durum makinesi eklenmeyecektir.

Öncelikler düşükten yükseğe `low`, `medium`, `high` şeklindedir. Sıralama alfabetik değil bu iş anlamına göre yapılacaktır.

## Örnek kayıt ve dosya yapısı

Planlanan `data/tasks.json` dosyası üst seviyede görev dizisi tutar; başlangıç içeriği `[]` olur. Aşağıdaki yalnızca dokümantasyon örneğidir:

```json
[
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
]
```

Ayrı bir `tasks` üst nesnesi kullanılmayacaktır; tek koleksiyon için dizi yeterlidir. Uygulama kimlikleri tekrar kullanmaz; eklemede mevcut kimliklerle çakışma kontrol edilir ve gerekirse yeni UUID üretilir.

## Veri okuma, yazma ve bütünlük

1. Sabit veri dosyası yolu uygulamanın konumuna göre çözülür; istemci girdisi dosya yoluna eklenmez. İşlemler asenkron dosya API'siyle yapılır.
2. Okumada JSON parse edilir; üst yapının dizi, kayıtların sözleşmeye uygun ve kimliklerin benzersiz olduğu denetlenir. Bozuk JSON veya hatalı kayıt iç sistem/veri hatasıdır; istemci hatası sayılmaz.
3. İlk kurulumda, dosyanın daha önce oluşturulmadığı bilinen başlangıç adımı `[]` hazırlayabilir. Çalışma sırasında eksik/bozuk dosya otomatik boşaltılmaz. Başlatma doğrulaması başarısızsa sunucu dinlemeye başlamaz; istek sırasında okuma hatası olursa genel `500` döner.
4. POST, PATCH ve DELETE için **oku → doğrula/bul → değiştir → yaz** işlemlerinin tamamı tek süreç içindeki ortak yazma kuyruğunda sırayla çalışır. Yalnızca son yazmayı sıraya almak kayıp güncellemeyi önlemez. Bir işlem hata verdiğinde kuyruk sonraki işlemleri çalıştırabilmelidir.
5. Değişmiş dizi aynı dizindeki geçici dosyaya tam yazılır, ardından hedef dosya yeniden adlandırma/değiştirme işlemiyle değiştirilir. Önce hedefi silme yaklaşımı kullanılmaz. Başarı yanıtı dosya değişimi tamamlandıktan sonra verilir; yazma/değiştirme hatası genel `500` üretir.
6. Okuyucu hedef dosyanın tamamlanmış eski veya yeni sürümünü görmelidir. Her rapor tek okuma anlık görüntüsünden hesaplanır; farklı sayımlar için ayrı ayrı dosya okunmaz.

Geçici dosya yaklaşımı yarım JSON riskini azaltır; işletim sistemi/dosya sistemi davranışı uygulama aşamasında hata senaryolarıyla doğrulanmalıdır. Bu tasarım güç kesintisinde dayanıklılık veya yedekleme garantisi değildir. Önceki veriyi bozuk veriyle değiştirmek yerine hata görünür kılınır; istemciye dosya yolu veya stack trace gönderilmez.

## Aşamalı doğrulama sorumlulukları

Aşama 02'de veri yönetimi bağımlılığı kurulmaz. Aşama 03'te JSON kayıtlarının yapısını, alanlarını ve kimlik benzersizliğini koruyan temel bütünlük kontrolleri hazırlanır; başlangıç veri kontrolü gerçek veri altyapısına bu aşamada bağlanır. Aşama 04 CRUD işlemleri, Aşama 06 beklenmeden geçersiz kayıtların depolamaya yazılmasını engeller.

Aşama 06'da kapsamlı HTTP request validation middleware'i uygulanır: istemci gövdesi, izin verilen alanlar, POST/PATCH farkı ve açıklayıcı `400` yanıtları bu katmanın sorumluluğudur. Depolama bütünlüğü ise okunan ve yazılacak tam kaydın geçerliliğini korur; bozuk depolama verisi `500` veya başlangıç hatasıdır. Ortak alan kuralları tek kaynaktan kullanılacak, farklı katmanlarda ayrı kopyalar halinde tekrar edilmeyecektir. Bu ayrım henüz uygulanmış bir doğrulama sistemi anlamına gelmez.

## Kabul edilen kararlar ve sınırlar

| Karar | Gerekçe | Sınır |
|---|---|---|
| title ve project zorunlu | Görevin adı ve proje bağı açık olsun | Projesiz görev oluşturulmaz |
| description ve assignee boş olabilir | Açıklamasız ve henüz atanmamış görev desteklenir | Boş assignee atanmamış görevi temsil eder |
| pending ve medium varsayılan | En az girdiyle görev oluşturma | Yalnızca gönderilmeyen alanlarda uygulanır |
| 200 / 5000 / 100 uzunluk sınırları | Yanlışlıkla aşırı veri girişini sınırlamak | Kabul edilen teknik karardır; kılavuz zorunluluğu değildir |
| Tüm geçerli durum geçişleri açık | Yeniden açma ve düzeltme kolaylığı | Geçiş geçmişi tutulmaz |
| Tek süreçte yazma kuyruğu | Paralel isteklerin kayıp güncellemesini azaltmak | Çok süreç, cluster ve başka yazıcılar korunmaz |

Dosyanın tamamı belleğe alınır ve mutasyonlarda yeniden yazılır; veri büyüdükçe bellek ve süre maliyeti artar. İndeks, transaction, çok süreç kilidi ve çok makine desteği yoktur. Sonradan gelen PATCH aynı alanı değiştirdiğinde son işlem kazanır; istemci sürüm çatışması denetimi yoktur. Çalışma sırasında elle dosya düzenleme desteklenmez.

`project` ve `assignee` düz metindir; kayıtlar arasında referans bütünlüğü, gerçek çalışan doğrulaması veya ad benzersizliği yoktur. Görüntüleme için yazım korunur; arama/çalışan karşılaştırma politikası API belgesinde tanımlanır. Kabul edilen tasarım tek süreçli yerel eğitim kullanımını hedefler; çok süreçli veya üretim kullanımı için bu önlemler yeterli değildir.
