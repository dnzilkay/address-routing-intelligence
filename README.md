# Address Routing Intelligence

Veri Madenciliği dersi kapsamında hazırlanan adres analizi ve coğrafi
modelleme ödevinin etkileşimli web sunumu.

**Ödevi hazırlayanlar:** [Deniz İlkay](https://github.com/dnzilkay) ·
[Fırat](https://github.com/firathdr)

[Canlı demo](https://address-routing.dnzilkay.com)

![Address Routing Intelligence veri madenciliği görselleştirmesi](public/address-routing-intelligence-cover.jpg)

## Ödev hakkında

Ödevin amacı, farklı biçimlerde yazılmış adresleri temizleyerek coğrafi
bölgelere ayırmak ve konuma göre yerel bir label tahmini üretmekti.

Ödev kapsamında uygulanan analiz akışı:

```text
adres verisi
  → metin normalizasyonu
  → koordinat çözümleme
  → coğrafi kümeleme
  → yerel label tahmini
  → harita üzerinde görselleştirme
```

Adreslerdeki Türkçe karakterler, kısaltmalar, noktalama işaretleri ve gereksiz
ayrıntılar standartlaştırıldı. Koordinatı doğrulanabilen kayıtlar çalışma
bölgesine göre filtrelendi ve enlem-boylam özellikleri üzerinden coğrafi
kümeler oluşturuldu.

Kümeleme aşamasında farklı yöntemler karşılaştırıldı. Ward bağlantılı
Agglomerative Clustering, coğrafi bölgelerin dengesi ve yorumlanabilirliği
gözetilerek tercih edildi. Ardından mesafe ağırlıklı KNN ile daha yerel label
tahminleri üretildi.

## Web demosu

Bu repo, derste yapılan veri işleme ve modelleme çalışmasını paylaşılabilir bir
ürün deneyimine dönüştürür.

- Adres önerilerini getirir ve seçilen adresi koordinata dönüştürür.
- Adresi sentetik hub ağıyla karşılaştırır.
- En yakın noktayı ve alternatifleri Haversine mesafesine göre sıralar.
- Sonucu Leaflet haritası üzerinde gösterir.
- Ödevin analiz yaklaşımını ve model kararlarını sayfa içinde anlatır.

Web demosundaki hub profilleri sentetiktir. Orijinal veri seti ve eğitilmiş
model dosyaları bu repoda yer almaz; demo, modelin ürün fikrini
göstermek için şeffaf bir mesafe hesabı kullanır.

## Paylaşılan analiz içeriği

Gerçek adres verisini yayınlamadan ödevin teknik akışını inceleyebilmek için
repo şu public demo dosyalarını içerir:

- [`analysis/address_pipeline.py`](analysis/address_pipeline.py): adres
  normalizasyonu, Ward tarzı kümeleme, en yakın merkez ataması ve mesafe
  ağırlıklı KNN
- [`notebooks/address_mining_demo.ipynb`](notebooks/address_mining_demo.ipynb):
  iki örnek kaydı adım adım işleyen çalıştırılabilir notebook
- [`data/demo_addresses.csv`](data/demo_addresses.csv): yalnızca sentetik
  adreslerden oluşan küçük örnek veri
- [`models/demo_model.json`](models/demo_model.json): sentetik veriden üretilen,
  okunabilir demo model paketi

Demo modelini yeniden oluşturmak ve analiz kodunu doğrulamak için:

```bash
python3 analysis/build_demo_model.py
python3 -m unittest analysis/test_address_pipeline.py
```

## Teknolojiler

- React, TypeScript ve Next.js uyumlu vinext
- Leaflet ve OpenStreetMap
- TürkiyeAPI adres servisleri
- Haversine mesafe hesabı
- Cloudflare uyumlu çalışma zamanı

## Yerelde çalıştırma

Node.js `>=22.13.0` gerektirir.

```bash
npm install
npm run dev
```

Uygulama `http://localhost:3000/` adresinde açılır.

## Kontroller

```bash
npm run lint
npm run typecheck
npm test
```
