# Görev Veri Modeli

## Alanlar

Her görev JSON nesnesi aşağıdaki dokuz alanı içerir. Metin uzunlukları dış boşluklar temizlendikten sonra JavaScript `String.length` ile ölçülür. Sayı, boolean, `null`, dizi ve nesne metin yerine kabul edilmez.

Service metin alanlarının dış boşluklarını temizler; iç boşluklar korunur ve otomatik tür dönüşümü yapılmaz.

| Alan | Tür ve kural | POST varsayılanı | PATCH |
|---|---|---|---|
| `id` | String; sunucunun ürettiği UUID v4 | Sunucu üretir | Değiştirilemez |
| `title` | String; 1–200 karakter, boş olamaz | Zorunlu | Güncellenebilir |
| `description` | String; 0–5000 karakter | `""` | `""` ile temizlenebilir |
| `project` | String; 1–100 karakter, boş olamaz | Zorunlu | Güncellenebilir |
| `assignee` | String; 0–100 karakter | `""` | `""` ile atama kaldırılır |
| `status` | String; `pending`, `in_progress`, `completed` | `pending` | Bu değerlerden biri |
| `priority` | String; `low`, `medium`, `high` | `medium` | Bu değerlerden biri |
| `createdAt` | String; UTC ISO 8601, milisaniyeli | Sunucu üretir | Değiştirilemez |
| `updatedAt` | String; UTC ISO 8601, milisaniyeli | `createdAt` ile aynı | Sunucu günceller |

POST için `title` ve `project` zorunludur. İsteğe bağlı alanlarda varsayılanlar yalnızca alan gönderilmediğinde kullanılır; gönderilen geçersiz değerler varsayılanla gizlenmez. Metin alanları dış boşluklardan arındırılır. Durum ve öncelik değerleri küçük harfe duyarlıdır. Durumlar arasında geçiş kısıtlaması yoktur.

## İstek gövdeleri

POST ve PATCH gövdeleri JSON nesnesi olmalıdır. Diziler, `null`, eksik gövde ve bozuk JSON reddedilir. Service yalnızca düzenlenebilir alanları kabul eder; `id`, `createdAt`, `updatedAt` ve bilinmeyen alanlar hata üretir.

PATCH gönderilen alanları kısmen günceller. Gönderilmeyen alanlar korunur, boş `{}` reddedilir. Başarılı güncellemede `createdAt` değişmez ve `updatedAt` işlem zamanına göre güncellenir; saat geriye gitmişse değer `createdAt` değerinden eski olmaz. Başarısız istek kayıt verisini değiştirmez. Silme kalıcıdır; arşivleme veya geri alma yoktur.

## Örnek kayıt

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

## JSON dosyası ve bütünlük

`data/tasks.json` üst düzeyde görev dizisi içerir. Başlangıç değeri `[]`'dir. Her okuma sırasında dosyanın JSON biçimi, dizi yapısı, dokuz alan ve alan kuralları doğrulanır; kimlikler büyük/küçük harf duyarsız olarak benzersiz olmalıdır. Hatalı veya eksik dosya otomatik olarak boş diziyle değiştirilmez. Başlangıç kontrolü başarısızsa sunucu dinlemeye başlamaz.

Görev dosyasının yolu uygulama konumuna göre sabittir; istek verisi dosya yoluna eklenmez. Dosya işlemleri asenkrondur. Mutasyon kuyruğu, tek store örneğindeki oku-değiştir-doğrula-yaz akışını sıraya alır. Yeni kimlik çakışması mevcut kayıtlarla karşılaştırılır ve sınırlı sayıda yeniden denenir.

Değişiklik önce aynı dizinde benzersiz geçici dosyaya yazılır ve dosya kapatılır; ardından geçici dosya hedefin yerine yeniden adlandırılır. Yazma veya değiştirme başarısız olursa hata döner ve yalnızca bu işlem tarafından oluşturulmuş geçici dosya temizlenir. Başarı yanıtı kalıcı yazma tamamlandıktan sonra gönderilir. Bu yaklaşım yarım JSON riskini azaltır; yedekleme, güç kesintisinde dayanıklılık veya çok süreçli koordinasyon garantisi değildir.

Depo dosyası belleğe alınır ve her mutasyonda yeniden yazılır. Büyük veri kümeleri, birden fazla Node.js süreci veya başka yazıcılar için tasarlanmamıştır. `project` ve `assignee` düz metin olduğundan ayrı kayıtlarla referans bütünlüğü veya ad doğrulaması sağlanmaz.

## Listeleme ve dosya biçimi

- `GET /tasks` tüm kayıtları döndürür; filtreleme ve sayfalama desteklenmez.
- Liste `createdAt` artan sırada, eşit zamanlarda `id` artan sırada verilir.
- Her başarılı mutasyondan sonra dosyanın tamamı iki boşluklu girintiyle ve satır sonuyla yazılır.
