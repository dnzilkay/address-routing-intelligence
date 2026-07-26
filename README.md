# Address Routing Intelligence

Türkiye'deki bir adresi koordinata dönüştürüp sentetik dağıtım ağı içindeki en
yakın hub ile eşleştiren, harita tabanlı bir full-stack case study. Bu repo,
daha kapsamlı bir veri madenciliği çalışmasının paylaşılabilir ürün
uyarlamasıdır.

**Çalışma ekibi:** [Deniz İlkay](https://github.com/dnzilkay) ·
[Fırat (@firathdr)](https://github.com/firathdr)

Orijinal veri madenciliği çalışması Deniz İlkay ve Fırat tarafından birlikte
yürütülen proje çalışmasından türetilmiştir. Bu temiz repo, araştırma fikrini
ham veriyi ve özel model dosyalarını paylaşmadan anlatan ürünleştirilmiş
uyarlamadır.

> Bu proje gerçek bir lojistik karar sistemi değildir. Hub konumları ve kapasite
> etiketleri tamamen sentetiktir. Gösterilen uzaklık yol mesafesi değil,
> koordinatlar arasındaki kuş uçuşu mesafedir.

## Neler yapar?

- Yazılan adres için Türkiye adres dizininden öneriler getirir.
- Seçilen adresi sunucu tarafında koordinata dönüştürür.
- Haversine formülüyle 8 sentetik hub'ın uzaklığını hesaplar.
- En yakın hub'ı ve iki alternatifi sıralar.
- Seçilen adresi, hub'ı ve doğrusal mesafeyi etkileşimli haritada gösterir.

Kurye ataması, gerçek teslimat süresi tahmini, trafik verisi veya operasyonel
karar üretimi bu prototipin kapsamında değildir.

## Repo içeriği

```text
app/
  page.tsx                 araştırma anlatısı ve ürün arayüzü
  route-map.tsx            Leaflet tabanlı etkileşimli harita
  api/search/route.ts      güvenli adres önerisi proxy'si
  api/resolve/route.ts     koordinat çözümleme ve hub sıralaması
lib/
  routing.ts               sentetik hub ağı ve Haversine hesabı
  server-fetch.ts          süre sınırlandırılmış sunucu istekleri
tests/
  rendered-html.test.mjs   üretim derlemesi için temel render testi
worker/
  index.ts                 vinext / Cloudflare çalışma zamanı girişi
```

Uygulama, adres sorgularını tarayıcıdan dış servise doğrudan göndermek yerine
aynı-origin API rotaları üzerinden işler. Girdiler sınırlandırılır, dış servis
yanıtları doğrulanır ve istekler süre aşımıyla sonlandırılır.

## Orijinal analiz nasıl çalışıyordu?

Orijinal araştırma pipeline'ı aşağıdaki akışı uyguluyordu:

```text
serbest biçimli adres
  → Türkçe adres ön işleme
  → adres önerisi ve koordinat çözümleme
  → Hierarchical Clustering ile coğrafi cluster
  → KNN ile yerel label tahmini
  → cluster / label kapsama alanı
  → katmanlı Folium haritası ve JSON çıktı
```

### 1. Veri daraltma hunisi

Modelleme doğrudan ham veri üzerinde başlamıyordu. Veri, aşağıdaki kararlarla
adım adım kullanılabilir bir coğrafi alt kümeye dönüştürülüyordu:

1. **Ham adresler:** Serbest yazım, farklı kısaltmalar, tekrarlar ve konumla
   ilgisi düşük ayrıntılar birlikte bulunuyordu.
2. **Normalize edilmiş corpus:** Türkçe karakterler, noktalama, boşluklar ve
   adres bileşenleri ortak bir forma getiriliyordu.
3. **Koordinatı doğrulanmış kayıtlar:** Adres dizininde karşılığı bulunan ve
   güvenilir koordinat üretilebilen satırlar ayrılıyordu.
4. **Bölgesel alt küme:** Çalışma alanı dışındaki noktalar filtreleniyor,
   modelin çözmeye çalıştığı coğrafyaya odaklanılıyordu.
5. **Model girdisi:** Enlem, boylam ve label ilişkisi korunuyor; `cluster`
   analiz sırasında üretilen yeni bir bölge katmanı olarak ekleniyordu.

Bu projede önemli olan ham kayıt sayısı değil, dağınık adres metninin
denetlenebilir bir coğrafi sinyale nasıl dönüştürüldüğüdür.

### 2. Adres ön işleme

Adres metninde Türkçe `I/İ` dönüşümleri, HTML karakterleri, gereksiz noktalama,
boşluklar ve yaygın adres kısaltmaları normalize ediliyordu. Mahalle, cadde,
sokak, apartman, blok, numara gibi parçalar standartlaştırılıyor; label
genellemesini bozabilecek kat ve daire bilgileri son aşamada temizleniyordu.

### 3. Koordinat çözümleme

Normalize edilmiş metin Türkiye adres dizininde aranıyor, kullanıcı doğru
öneriyi seçiyor ve kayıt koordinata dönüştürülüyordu. Numarataj koordinatı
bulunamadığında bağlı sokak merkezi kontrollü fallback olarak
kullanılabiliyordu.

### 4. Coğrafi cluster tahmini

Metadata kaydına göre model:

- `latitude` ve `longitude` özellikleri üzerinde çalışıyordu.
- Ward bağlantılı Agglomerative Clustering ile `20` coğrafi cluster
  oluşturuyordu.
- Yeni koordinatı ölçeklenmiş uzayda en yakın cluster merkezine atıyordu.
- Sonuçta cluster kimliğiyle birlikte merkeze uzaklık da üretilebiliyordu.

#### Neden hiyerarşik yaklaşım ve neden 20 cluster?

K-Means, DBSCAN, Hierarchical Clustering ve MeanShift gibi farklı kümeleme
yaklaşımları karşılaştırıldı. Seçim yalnızca tek bir skora dayanmıyordu:

- Dendrogram üzerinden doğal birleşme seviyeleri incelendi.
- Silhouette davranışıyla küme içi yakınlık ve kümeler arası ayrışma izlendi.
- Çok küçük veya aşırı büyük kümelerin oluşturduğu dengesizlik kontrol edildi.
- Bölge sayısının yorumlanabilir ve tekrar üretilebilir olması gözetildi.

Ward bağlantılı hiyerarşik model ve `20` cluster, bu deney içinde coğrafi
ayrışma ile okunabilirlik arasında kurulan bir dengeydi. `20`, her veri seti
için geçerli evrensel bir optimum değil, bu çalışmanın deneysel tasarım
kararıdır.

### 5. Yerel label tahmini

İkinci katmanda mesafe ağırlıklı KNN kullanılıyordu:

- `k = 7`
- Minkowski metriği, `p = 2`
- Hedef alan: `label`

Model desteklediğinde label olasılığı, en yakın komşu mesafesi ve ortalama
komşu mesafesi de sonuç kaydına ekleniyordu.

#### Model karşılaştırmasından ne öğrendik?

KNN; koordinatların fiziksel yakınlığı doğrudan taşıması sayesinde en güçlü
yerel sinyali verdi. Naive Bayes ve Logistic Regression, TF-IDF adres
temsilleri üzerinde faydalı temel modeller oldu ancak birbirine benzeyen çok
sayıda label'ı ayırmakta sınırlı kaldı. Random Forest, TF-IDF + SVD ile
doğrusal olmayan ilişkileri denedi; yoğun temsile indirgeme bazı seyrek adres
ipuçlarını kaybettirdi. Decision Tree ise yüksek boyutlu metin uzayında kararlı
bir genelleme sağlayamadı.

Bu karşılaştırmanın ana sonucu “bir algoritma her durumda üstündür” değildir.
Koordinat, konumu doğrudan temsil ettiği için bu problemde metin
özelliklerinden daha güçlü bir sinyal taşımıştır.

### 6. Kapsama alanı ve harita

Tahmin edilen cluster ve label'a ait bağlam noktaları ayrılıyor; her katman için
ortalama merkez, yaklaşık yarıçap ve nokta sayısı hesaplanıyordu. Yarıçap, en
uzak bağlam noktasına küçük bir pay eklenerek ve en az `250 m` olacak şekilde
üretiliyordu. Folium haritası şunları gösterebiliyordu:

- Girilen adres
- Cluster kapsama dairesi
- Label kapsama dairesi
- Örneklenmiş bağlam noktaları
- Cluster / label katman kontrolleri

### 7. Sonuçları doğru yorumlama

Confusion matrix, yanlış label tahminlerinin bir bölümünün yine aynı geniş
coğrafi cluster içinde kaldığını gösteriyordu. Bu durum **bölgesel
tutarlılık** olarak okunabilir; gerçek saha performansı, operasyonel atama
başarısı veya üretim SLA'i olarak yorumlanamaz.

## Neden yayın demosu farklı?

Orijinal model dosyaları ve ham veri bu temiz repoya taşınmadı. Mevcut web
deneyimi, araştırmanın ürün fikrini güvenli ve anlaşılır biçimde göstermek için:

- gerçek zamanlı adres ve koordinat çözümlemeyi korur,
- 8 adet sentetik hub profili kullanır,
- mesafeyi şeffaf Haversine hesabıyla sıralar,
- sentetik kapsama yarıçapını haritada gösterir,
- orijinal cluster/KNN modeli çalışıyormuş gibi bir iddiada bulunmaz.

Hub kartlarındaki bölge kodu, düğüm rolü, ağ yoğunluğu, çalışma penceresi,
kapsama yarıçapı ve referans nokta sayısı yalnızca demo amaçlı sentetik
alanlardır.

## Veri ve gizlilik

- Ham müşteri/adres veri seti içermez.
- Adresler veritabanına, dosyaya veya log'a kaydedilmez.
- Tarayıcı dış servise doğrudan bağlanmaz; adres istekleri aynı-origin API
  rotaları üzerinden, sabit ve izinli bir hedefe gönderilir.
- API yanıtları önbelleğe alınmaz.
- Repo; model dosyası, gizli anahtar, üretilmiş harita HTML'i veya eski proje
  geçmişi taşımaz.
- Orijinal ham adres satırları, label listesi ve eğitim/test sonuç dosyaları
  paylaşılmaz; yalnızca şema ve toplulaştırılmış metadata anlatılır.

## Teknoloji

- React 19 + TypeScript
- Next.js uyumlu vinext çalışma zamanı
- Leaflet + OpenStreetMap karo katmanı
- TürkiyeAPI adres ve koordinat uçları
- Haversine mesafe hesabı

## Proje durumu

Bu repository, portföy ve teknik inceleme için hazırlanmış public bir case
study sürümüdür. Orijinal araştırma verisi ve eğitilmiş model artefact'ları
bilinçli olarak kapsam dışında tutulmuştur. Canlı demo bağlantısı yayınlama
tamamlandığında bu bölüme eklenecektir.

## Yerelde çalıştırma

Node.js `>=22.13.0` gerektirir.

```bash
npm install
npm run dev
```

Ardından `http://localhost:3000/` adresini aç.

## Kontroller

```bash
npm run lint
npm run build
npm test
```
