# Görev ve Proje Yönetim Sistemi API Geliştirme Projesi

**Teknik ad:** Task and Project Management API  
**Durum:** Aşama 01.2 ile teknik kararları kesinleştirilmiş tasarım belgesi. Burada anlatılan API henüz geliştirilmemiştir.

## Amaç, problem ve senaryo

Bir yazılım şirketinin görevleri, bu görevlerin bağlı olduğu projeleri ve çalışanların sorumluluklarını tek bir REST API üzerinden takip etmesi amaçlanır. Dağınık görev kayıtları; sorumluluğun, önceliğin ve işin durumunun anlaşılmasını güçleştirir. Sistem görev oluşturma, atama, güncelleme, arama ve temel sayısal raporlamayla bu ihtiyacı karşılamayı hedefler.

Örnek senaryoda ekip sorumlusu bir proje için görev oluşturur ve çalışan adını belirtir. Görev `pending` durumundan `in_progress`, ardından `completed` durumuna güncellenir. Ekip, filtrelerle ilgili görevleri bulur ve raporlarla bekleyen ve tamamlanan işleri sayar. Bunlar kullanım rolleridir; kullanıcı hesabı veya yetki sistemi tasarlanmamaktadır.

Hedef kullanıcılar ekip sorumluları, geliştiriciler ve API'yi Postman ile inceleyen eğitmenlerdir. Proje hem öğrenme hem GitHub portföyü amacı taşır.

## Fonksiyonel gereksinimler ve kapsam

| Grup | Planlanan özellikler |
|---|---|
| Zorunlu görev işlemleri | Görev oluşturma, listeleme, detay görüntüleme, kısmi güncelleme ve silme |
| Zorunlu görev bilgileri | Çalışana atama, projeyle ilişkilendirme, durum ve öncelik yönetimi |
| Zorunlu izleme ve test | Tüm API isteklerinde HTTP metodu, endpoint ve zaman damgasını konsola yazan Logger; Postman ile temel CRUD testleri |
| Pratik 1 | Durum ve öncelik filtreleri, anahtar kelime araması, çalışana göre listeleme, sayfalama ve sıralama |
| Pratik 2 | Başlık, açıklama, öncelik, atanan çalışan ve diğer alanlar için validation; geçersiz veya eksik girdide açıklayıcı `400` yanıtı |
| Pratik 3 | Tamamlanan görev sayısı, bekleyen görev sayısı ve genel sistem özeti |
| Pratik 4 | API dokümantasyonu, test dokümantasyonu ve kullanım kılavuzu |

Kılavuzda isteğe bağlı adlandırılan dört pratiğin **tamamı geliştirme kapsamındadır**. `pending` bekleyen, `in_progress` devam eden işi temsil eder; bekleyen raporuna devam eden görevler dahil edilmez.

Bu özellikler kılavuz gereksinimleridir. Dokuz alanlı model, UUID v4, UTC ISO 8601, alan uzunlukları, varsayılanlar ve JSON dosyasının teknik saklama politikası ise bu gereksinimleri karşılamak için belirlenen ve Aşama 01.2'de kabul edilen teknik tasarım kararlarıdır.

## Temel fonksiyonel olmayan gereksinimler

- Öğretici, okunabilir JavaScript; kısa Türkçe açıklamalar ve tutarlı İngilizce teknik isimler.
- KISS, DRY ve YAGNI ile sınırlı sorumluluklar; gereksiz bağımlılık ve kurumsal katman yok.
- Tutarlı JSON yanıtları, uygun HTTP kodları ve giriş sınırında doğrulama.
- Başarısız dosya işlemlerinde veriyi koruma; bozuk dosyayı sessizce boş veriyle değiştirmeme.
- İç hata ayrıntılarını istemciye sızdırmama. Logger gövdeyi kaydetmez.
- Küçük veri kümesi ve tek Node.js süreci hedefi. Çok kullanıcılı üretim yükü veya ölçülmüş performans garantisi verilmez.
- Gerçek test sonuçlarıyla izlenebilir teslim; çalıştırılmamış testler başarılı gösterilmez.

## Teknolojiler ve sınırlar

JavaScript, Node.js, Express.js, ES Modules (`import/export`), npm, REST, JSON, Node.js `crypto.randomUUID()`, konsol Logger, Postman, Git ve GitHub kullanılacaktır. Routing, middleware, CRUD, asenkron dosya işlemleri ve hata yönetimi eğitim konularıdır. Yerel JSON dosyası başlangıç depolamasıdır.

Frontend, TypeScript, ORM, harici veritabanı, Docker, authentication ve authorization kapsam dışındadır. Proje ve çalışan için bağımsız CRUD modülleri yoktur: `project` ve `assignee` görevde metin olarak tutulur. Dolayısıyla merkezi çalışan/proje kaydı, referans bütünlüğü, benzersiz ad garantisi ve toplu ad değiştirme sağlanmaz. Kimlik doğrulaması bulunmadığı için sistem güvenilir yerel eğitim ortamını hedefler; kamuya açık üretim hizmeti olarak hazır sayılmaz.

Varsayılan çalışma adresi `http://127.0.0.1:3000` olacaktır (`HOST: 127.0.0.1`, `PORT: 3000`); yalnızca yerel erişim sağlanacaktır. Public GitHub reposu kaynak kodunun paylaşılmasıdır, public API servisi anlamına gelmez.

## Beklenen çıktılar ve yol haritası

| Aşama | Planlanan sonuç |
|---|---|
| 00 — Hazırlık (tamamlandı) | AGENTS.md ve yerel Git deposu |
| 01 — Analiz ve tasarım (tamamlandı) | Bu tanıtım belgesi, [veri modeli](DATA_MODEL.md), [API ve mimari tasarımı](API_DESIGN.md) |
| 01.2 — Tasarım revizyonu | Teknik kararların kesinleştirilmesi, isteğe bağlı sayfalama ve [ilerleme takibi](PROJECT_STATUS.md) |
| 02 — Backend altyapısı | Yalnızca temel Express uygulaması, sunucu ve routing altyapısı; package.json ve package-lock.json |
| 03 — Veri yönetimi | Yerel JSON okuma/yazma, kayıt bütünlüğü kontrolleri ve başlangıç veri kontrolünün bağlanması |
| 04 — Görev yönetimi | Görev CRUD işlemleri; geçersiz kayıtların depolamaya yazılmasının engellenmesi |
| 05 — Temel middleware | Logger ve temel hata akışı |
| 06 — Validation | Kapsamlı HTTP istemci girdisi doğrulamasının middleware olarak uygulanması |
| 07 — Gelişmiş API | Filtre, arama, çalışan listesi, sayfalama ve sıralama |
| 08 — Raporlama | Üç raporlama servisi |
| 09 — İnceleme ve denetim | Kod, veri bütünlüğü ve kapsam kontrolü |
| 10 — Postman | Gerçek CRUD ve sınır durum testleri, gerçek ekran görüntüleri, test kayıtları |
| 11 — Dokümantasyon ve teslim | Kurulum README'si, nihai API/test dokümantasyonu, kullanım kılavuzu, tüm kaynaklar ve public GitHub reposu |

Nihai mimari bütün aşamaların sonunda oluşacaktır. Aşama 02 henüz bulunmayan dosyalara veya veri yönetimi modüllerine bağımlı olmayacaktır. Kayıt bütünlüğü ile HTTP request validation farklı sorumluluklardır; ortak alan kuralları gereksiz yere çoğaltılmadan kullanılacaktır. Her aşamada yalnızca gerçekten tamamlanan özellikler çalışıyor olarak raporlanacaktır.

Teslim kapsamına bu tanıtım dokümanı da dahildir. Sonraki aşamalarda tasarım uygulamayla karşılaştırılarak güncellenecektir. GitHub deposu ve push işlemleri yalnızca ilgili aşamada açık talimatla yapılacaktır. Aşama 01.2 yalnızca mevcut üç tasarım belgesinin revizyonunu ve kısa ilerleme takip belgesini kapsar; kaynak kod, veri dosyası, test veya paket kurulumu yapılmaz.
