"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { RouteMap } from "./route-map";

type Suggestion = {
  tkgmId: string;
  type: string;
  label: string;
  fullAddress: string;
  city: string | null;
  district: string | null;
  streetId: string | null;
};

type RankedHub = {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  regionCode: string;
  demoZone: string;
  nodeRole: string;
  capacityLabel: string;
  networkDensity: string;
  coverageRadiusKm: number;
  serviceWindow: string;
  referencePointCount: number;
  distanceKm: number;
};

export type RouteResult = {
  address: {
    label: string;
    fullAddress: string;
    latitude: number;
    longitude: number;
    coordinatePrecision: "exact" | "street-fallback";
  };
  nearestHub: RankedHub;
  alternatives: RankedHub[];
};

const EXAMPLE_QUERIES = [
  "6093 Sokak",
  "Bağdat Caddesi",
  "Atatürk Bulvarı Ankara",
];

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 12h14M14 7l5 5-5 5" />
    </svg>
  );
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [result, setResult] = useState<RouteResult | null>(null);
  const [searchState, setSearchState] = useState<
    "idle" | "loading" | "ready" | "empty" | "error"
  >("idle");
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [message, setMessage] = useState(
    "Başlamak için en az 3 karakter yaz.",
  );
  const requestSequence = useRef(0);
  const suppressNextSearch = useRef(false);

  useEffect(() => {
    const trimmedQuery = query.trim();
    const currentSequence = ++requestSequence.current;

    if (suppressNextSearch.current) {
      suppressNextSearch.current = false;
      return;
    }

    if (trimmedQuery.length < 3) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearchState("loading");
      setMessage("Adres önerileri aranıyor…");

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}`,
          {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        const payload = (await response.json()) as {
          suggestions?: Suggestion[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Adres araması tamamlanamadı.");
        }

        if (currentSequence !== requestSequence.current) return;

        const nextSuggestions = payload.suggestions ?? [];
        setSuggestions(nextSuggestions);
        setSearchState(nextSuggestions.length > 0 ? "ready" : "empty");
        setMessage(
          nextSuggestions.length > 0
            ? `${nextSuggestions.length} öneri bulundu. Bir adres seç.`
            : "Bu aramayla eşleşen adres bulunamadı.",
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        if (currentSequence !== requestSequence.current) return;

        setSuggestions([]);
        setSearchState("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "Adres servisine ulaşılamadı.",
        );
      }
    }, 360);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (suggestions.length === 1) {
      void resolveSuggestion(suggestions[0]);
      return;
    }

    setMessage(
      suggestions.length > 1
        ? "Devam etmek için aşağıdaki önerilerden birini seç."
        : "Önce geçerli bir adres önerisi bulmalıyız.",
    );
  }

  async function resolveSuggestion(suggestion: Suggestion) {
    setResolvingId(suggestion.tkgmId);
    setMessage("Koordinat çözülüyor ve en yakın hub hesaplanıyor…");

    try {
      const response = await fetch("/api/resolve", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(suggestion),
      });
      const payload = (await response.json()) as RouteResult & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Hub eşleştirmesi tamamlanamadı.");
      }

      suppressNextSearch.current = true;
      setQuery(suggestion.fullAddress);
      setSuggestions([]);
      setResult(payload);
      setSearchState("idle");
      setMessage("Eşleştirme tamamlandı.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Hub eşleştirmesi tamamlanamadı.",
      );
      setSearchState("error");
    } finally {
      setResolvingId(null);
    }
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < 3) {
      setSuggestions([]);
      setSearchState("idle");
      setMessage("Başlamak için en az 3 karakter yaz.");
    }
  }

  function handleExample(example: string) {
    setQuery(example);
    setResult(null);
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Address Routing ana sayfa">
          <span className="brand-mark" aria-hidden="true">
            AR
          </span>
          <span>
            Address Routing
            <small>Intelligence Lab</small>
          </span>
        </a>
        <div className="header-note">
          <span className="live-dot" aria-hidden="true" />
          Yerel case study
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow">
            <span>01</span>
            KONUM ZEKÂSI / SENTETİK AĞ
          </div>
          <h1>
            Bir adres.
            <br />
            <em>En yakın hub.</em>
          </h1>
          <p className="hero-lead">
            Türkiye’deki bir adresi koordinata dönüştürür, sentetik dağıtım
            ağındaki en yakın operasyon noktasını saniyeler içinde eşleştirir.
          </p>
          <div className="trust-row" aria-label="Proje özellikleri">
            <span>Adresler kaydedilmez</span>
            <span>8 sentetik hub</span>
            <span>Kuş uçuşu mesafe</span>
          </div>
        </div>

        <div className="search-panel">
          <div className="panel-index" aria-hidden="true">
            ROUTE / 001
          </div>
          <form onSubmit={handleSubmit} className="search-form">
            <label htmlFor="address-query">Adresini yaz</label>
            <div className="search-field">
              <span className="search-icon">
                <SearchIcon />
              </span>
              <input
                id="address-query"
                type="search"
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                placeholder="Örn. 6093 Sokak, Antalya"
                minLength={3}
                maxLength={120}
                autoComplete="off"
                spellCheck={false}
                aria-describedby="search-status"
              />
              <button type="submit" aria-label="Adresi ara">
                <ArrowIcon />
              </button>
            </div>
          </form>

          <div className="examples">
            <span>DENE:</span>
            {EXAMPLE_QUERIES.map((example) => (
              <button
                type="button"
                key={example}
                onClick={() => handleExample(example)}
              >
                {example}
              </button>
            ))}
          </div>

          <p
            id="search-status"
            className={`search-status ${searchState === "error" ? "error" : ""}`}
            role="status"
            aria-live="polite"
          >
            {searchState === "loading" && (
              <span className="status-spinner" aria-hidden="true" />
            )}
            {message}
          </p>

          {suggestions.length > 0 && (
            <ul className="suggestions" aria-label="Adres önerileri">
              {suggestions.map((suggestion) => (
                <li key={`${suggestion.type}-${suggestion.tkgmId}`}>
                  <button
                    type="button"
                    onClick={() => void resolveSuggestion(suggestion)}
                    disabled={resolvingId !== null}
                  >
                    <span className="suggestion-type">{suggestion.type}</span>
                    <span>{suggestion.fullAddress}</span>
                    <ArrowIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="workspace" aria-label="Eşleştirme çalışma alanı">
        <div className="map-shell">
          <div className="map-topbar">
            <span>CANLI HARİTA</span>
            <span className="map-coordinates">
              {result
                ? `${result.address.latitude.toFixed(4)}, ${result.address.longitude.toFixed(4)}`
                : "38.9637, 35.2433"}
            </span>
          </div>
          <RouteMap result={result} />
          {!result && (
            <div className="map-prompt" aria-hidden="true">
              <span>+</span>
              <strong>Bir adres seç</strong>
              <small>Eşleşme burada görünecek</small>
            </div>
          )}
          <div className="map-legend">
            <span>
              <i className="legend-dot address-dot" />
              Adres
            </span>
            <span>
              <i className="legend-dot hub-dot" />
              Hub
            </span>
            <span>
              <i className="legend-line" />
              Doğrusal mesafe
            </span>
            <span>
              <i className="legend-ring" />
              Sentetik kapsam
            </span>
          </div>
        </div>

        <aside className="result-panel">
          <div className="section-kicker">
            <span>02</span>
            EŞLEŞTİRME SONUCU
          </div>

          {result ? (
            <>
              <div className="result-address">
                <span>SEÇİLEN ADRES</span>
                <p>{result.address.fullAddress}</p>
                {result.address.coordinatePrecision === "street-fallback" && (
                  <small>Sokak merkez koordinatı kullanıldı.</small>
                )}
              </div>

              <div className="primary-result">
                <div className="hub-number">01</div>
                <div>
                  <span>EN YAKIN SENTETİK HUB</span>
                  <h2>{result.nearestHub.name}</h2>
                  <p>
                    {result.nearestHub.regionCode} · {result.nearestHub.city}
                  </p>
                </div>
                <strong>{result.nearestHub.distanceKm.toFixed(1)} km</strong>
              </div>

              <div className="hub-profile">
                <div>
                  <span>DÜĞÜM ROLÜ</span>
                  <strong>{result.nearestHub.nodeRole}</strong>
                </div>
                <div>
                  <span>DEMO BÖLGESİ</span>
                  <strong>{result.nearestHub.demoZone}</strong>
                </div>
                <div>
                  <span>KAPSAMA PROFİLİ</span>
                  <strong>{result.nearestHub.coverageRadiusKm} km</strong>
                </div>
                <div>
                  <span>AĞ YOĞUNLUĞU</span>
                  <strong>{result.nearestHub.networkDensity}</strong>
                </div>
                <div>
                  <span>REFERANS NOKTA</span>
                  <strong>
                    {result.nearestHub.referencePointCount.toLocaleString(
                      "tr-TR",
                    )}
                  </strong>
                </div>
                <div>
                  <span>ÇALIŞMA PENCERESİ</span>
                  <strong>{result.nearestHub.serviceWindow}</strong>
                </div>
              </div>

              <div className="alternatives">
                <div className="table-head">
                  <span>ALTERNATİFLER</span>
                  <span>MESAFE</span>
                </div>
                {result.alternatives.slice(1).map((hub, index) => (
                  <div className="alternative-row" key={hub.id}>
                    <span className="alternative-index">
                      {String(index + 2).padStart(2, "0")}
                    </span>
                    <span>
                      <strong>{hub.name}</strong>
                      <small>
                        {hub.regionCode} · {hub.city}
                      </small>
                    </span>
                    <b>{hub.distanceKm.toFixed(1)} km</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-result">
              <span className="empty-result-number">—</span>
              <h2>Henüz rota yok.</h2>
              <p>
                Üstteki alandan bir adres ara ve önerilerden doğru olanı seç.
              </p>
            </div>
          )}

          <div className="case-note">
            <strong>CASE STUDY NOTU</strong>
            <p>
              Bu ekrandaki bölge kodu, kapasite, kapsama ve referans nokta
              değerleri sentetik bir hub profilidir. Aşağıdaki bölüm ders
              ödevindeki model pipeline’ını, bu ekran ise yayınlanabilir ürün
              uyarlamasını anlatır.
            </p>
          </div>
        </aside>
      </section>

      <section className="case-study">
        <div className="case-study-heading">
          <div className="section-kicker">
            <span>03</span>
            VERİ MADENCİLİĞİ DERSİ ÖDEVİ
          </div>
          <h2>Adres karmaşasından coğrafi bölgelere.</h2>
          <p>
            Çalışmanın asıl amacı yalnızca en yakın noktayı bulmak değildi.
            Gürültülü adres metinlerini normalize edip koordinata dönüştürmek,
            coğrafi kümeyi belirlemek ve o küme içinde anlamlı bir label
            tahmini üretmekti.
          </p>
        </div>

        <div className="story-label">VERİ DARALTMA HUNİSİ</div>
        <ol className="data-funnel" aria-label="Verinin modele hazırlanma süreci">
          <li>
            <span>01 / HAM GİRDİ</span>
            <strong>Dağınık adres metinleri</strong>
            <p>
              Serbest yazım, farklı kısaltmalar, tekrarlanan konum ifadeleri ve
              tahmini zorlaştıran ayrıntılar aynı veri havuzunda bulunuyordu.
            </p>
          </li>
          <li>
            <span>02 / NORMALİZASYON</span>
            <strong>Ortak bir adres dili</strong>
            <p>
              Türkçe karakterler, noktalama, boşluklar ve adres bileşenleri
              standartlaştırılarak aynı yeri anlatan farklı yazımlar
              yakınlaştırıldı.
            </p>
          </li>
          <li>
            <span>03 / COĞRAFİ FİLTRE</span>
            <strong>Doğrulanmış bölgesel alt küme</strong>
            <p>
              Koordinatı çözülebilen kayıtlar kontrol edildi; çalışma alanıyla
              ilişkili noktalar seçilerek gürültü ve kapsam dışı kayıtlar
              ayrıldı.
            </p>
          </li>
          <li>
            <span>04 / MODEL GİRDİSİ</span>
            <strong>Konum ve hedef sinyali</strong>
            <p>
              Enlem, boylam ve label ilişkisi modellemeye taşındı. Cluster ise
              veride hazır gelen değil, analiz sırasında üretilen bir bölge
              katmanıydı.
            </p>
          </li>
        </ol>
        <p className="funnel-caption">
          Buradaki asıl hikâye kayıt sayısı değil, ham metnin güvenilir bir
          coğrafi sinyale dönüşmesidir. Gizli satırlar ve gerçek adres
          örnekleri yayınlanmaz.
        </p>

        <div className="research-grid">
          <article>
            <span className="article-index">A / VERİ</span>
            <h3>Model hangi sinyalleri kullanıyordu?</h3>
            <p>
              Temel kayıt yapısı; serbest biçimli adres metni, hedef label,
              enlem ve boylam alanlarından oluşuyordu. Adres metni geocode
              öncesinde Türkçe karakter, kısaltma, noktalama, kat ve daire gibi
              parçalar için normalize ediliyordu.
            </p>
            <ul className="field-list" aria-label="Veri alanları">
              <li>adres metni</li>
              <li>latitude</li>
              <li>longitude</li>
              <li>label</li>
              <li>cluster</li>
            </ul>
          </article>

          <article>
            <span className="article-index">B / MODEL</span>
            <h3>Neden iki aşamalı bir tahmin?</h3>
            <p>
              İlk aşama koordinatları geniş coğrafi bölgelere ayırarak arama
              uzayını anlamlı parçalara bölüyordu. Yeni bir nokta, ölçeklenmiş
              uzayda en yakın bölge merkezine atanıyor; ikinci aşamadaki
              mesafe ağırlıklı KNN ise daha yerel label tahminini üretiyordu.
            </p>
            <div className="model-specs">
              <span>20 CLUSTER</span>
              <span>KNN k=7</span>
              <span>WARD LINKAGE</span>
              <span>NEAREST CENTROID</span>
              <span>MINKOWSKI p=2</span>
              <span>DISTANCE WEIGHTED</span>
            </div>
          </article>
        </div>

        <section className="cluster-choice" aria-labelledby="cluster-choice-title">
          <div>
            <span className="article-index">C / MODEL KARARI</span>
            <h3 id="cluster-choice-title">Neden 20 cluster?</h3>
            <p>
              Bu sayı evrensel bir doğru olarak seçilmedi. Farklı kümeleme
              yaklaşımları ve bölge sayıları karşılaştırıldı; coğrafi
              ayrışmayı okunabilir tutan, çok küçük ve dengesiz bölgeleri
              sınırlayan deneysel bir çalışma noktası olarak kullanıldı.
            </p>
          </div>
          <ul>
            <li>
              <strong>Dendrogram</strong>
              <span>Doğal birleşme seviyeleri ve bölge hiyerarşisi okundu.</span>
            </li>
            <li>
              <strong>Silhouette</strong>
              <span>Kümelerin kendi içinde yakın, birbirinden ayrık kalması izlendi.</span>
            </li>
            <li>
              <strong>Denge</strong>
              <span>Aşırı büyük veya çok küçük kümelerin analizi bozması kontrol edildi.</span>
            </li>
            <li>
              <strong>Kontrol</strong>
              <span>Ward yaklaşımıyla bölge sayısı ve sonuçların yorumlanabilirliği korundu.</span>
            </li>
          </ul>
        </section>

        <ol className="pipeline-flow">
          <li>
            <span>01</span>
            <strong>Normalize et</strong>
            <p>
              Türkçe büyük/küçük harfleri, adres kısaltmalarını ve gürültülü
              işaretleri standartlaştır.
            </p>
          </li>
          <li>
            <span>02</span>
            <strong>Geocode et</strong>
            <p>
              Adres önerisini seç, koordinatı çöz; numarataj bulunamazsa sokak
              merkezini kontrollü fallback olarak kullan.
            </p>
          </li>
          <li>
            <span>03</span>
            <strong>Cluster ata</strong>
            <p>
              Noktayı ölçekle, 20 merkezle karşılaştır ve en yakın coğrafi
              cluster’ı belirle.
            </p>
          </li>
          <li>
            <span>04</span>
            <strong>Label tahmin et</strong>
            <p>
              Yedi komşunun uzaklıklarını ağırlıklandır; label, olasılık ve
              komşuluk mesafelerini üret.
            </p>
          </li>
          <li>
            <span>05</span>
            <strong>Kapsamı gör</strong>
            <p>
              Cluster ve label noktalarından merkez, yaklaşık yarıçap ve nokta
              sayısı çıkarıp haritada katmanlaştır.
            </p>
          </li>
        </ol>

        <section
          className="model-comparison"
          aria-labelledby="model-comparison-title"
        >
          <div className="comparison-heading">
            <span className="article-index">D / DENEYLER</span>
            <h3 id="model-comparison-title">Model karşılaştırması</h3>
            <p>
              Deneyler yalnızca “hangi algoritma daha iyi?” sorusuna
              bakmıyordu. Metin ile koordinatın problemi ne kadar farklı
              temsil ettiğini de gösteriyordu.
            </p>
          </div>
          <div className="comparison-table" role="table" aria-label="Model deneylerinin nitel karşılaştırması">
            <div className="comparison-row comparison-head" role="row">
              <span role="columnheader">Yaklaşım</span>
              <span role="columnheader">Sinyal</span>
              <span role="columnheader">Deneyden çıkan okuma</span>
            </div>
            <div className="comparison-row selected" role="row">
              <strong role="cell">KNN</strong>
              <span role="cell">Koordinat</span>
              <p role="cell">
                Fiziksel yakınlığı doğrudan taşıdığı için en güçlü yerel sinyali
                verdi ve ikinci aşama için seçildi.
              </p>
            </div>
            <div className="comparison-row" role="row">
              <strong role="cell">Naive Bayes</strong>
              <span role="cell">TF-IDF metin</span>
              <p role="cell">
                Hızlı bir referans noktası sağladı; birbirine benzeyen çok
                sayıdaki label arasında ayrım gücü sınırlı kaldı.
              </p>
            </div>
            <div className="comparison-row" role="row">
              <strong role="cell">Logistic Regression</strong>
              <span role="cell">TF-IDF metin</span>
              <p role="cell">
                Yorumlanabilir doğrusal bir temel sundu; yakın sınıfların
                kelime uzayındaki sınırlarını tek başına ayırmakta zorlandı.
              </p>
            </div>
            <div className="comparison-row" role="row">
              <strong role="cell">Random Forest</strong>
              <span role="cell">TF-IDF + SVD</span>
              <p role="cell">
                Doğrusal olmayan ilişkileri denedi; metni yoğun temsile
                indirgemek bazı seyrek adres sinyallerini kaybettirdi.
              </p>
            </div>
            <div className="comparison-row" role="row">
              <strong role="cell">Decision Tree</strong>
              <span role="cell">TF-IDF metin</span>
              <p role="cell">
                Basit bir karşılaştırma modeli oldu; yüksek boyutlu metin
                uzayında kararlı bir genelleme üretmedi.
              </p>
            </div>
          </div>
        </section>

        <aside className="regional-reading">
          <span>SONUÇ NASIL OKUNMALI?</span>
          <h3>Hata, her zaman coğrafi kopuş anlamına gelmiyordu.</h3>
          <p>
            Confusion matrix incelendiğinde yanlış label tahminlerinin önemli
            bir bölümünün daha geniş coğrafi bölge içinde kaldığı görüldü. Bu,
            modelin bölgesel tutarlılığı koruyabildiğini anlatır; operasyonel
            atama başarısı veya saha performansı iddiası değildir.
          </p>
        </aside>

        <section
          className="public-package"
          aria-labelledby="public-package-title"
        >
          <div className="package-intro">
            <span className="article-index">E / PUBLIC ÖDEV PAKETİ</span>
            <h3 id="public-package-title">
              Kod, notebook ve sentetik veri birlikte.
            </h3>
            <p>
              Gerçek adres satırları paylaşılmadan ödevin nasıl çalıştığı
              incelenebilir. Public paket; normalizasyonu, Ward tarzı
              kümelemeyi, en yakın merkez atamasını ve mesafe ağırlıklı KNN
              akışını küçük bir sentetik veri üzerinde yeniden üretir.
            </p>

            <div className="artifact-links">
              <a
                href="https://github.com/dnzilkay/address-routing-intelligence/blob/main/analysis/address_pipeline.py"
                target="_blank"
                rel="noreferrer"
              >
                <span>
                  <strong>Python pipeline</strong>
                  <small>Normalizasyon · cluster · KNN</small>
                </span>
                <b>↗</b>
              </a>
              <a
                href="https://github.com/dnzilkay/address-routing-intelligence/blob/main/notebooks/address_mining_demo.ipynb"
                target="_blank"
                rel="noreferrer"
              >
                <span>
                  <strong>Çalıştırılabilir notebook</strong>
                  <small>Ödev akışının adım adım demosu</small>
                </span>
                <b>↗</b>
              </a>
              <a
                href="https://github.com/dnzilkay/address-routing-intelligence/blob/main/models/demo_model.json"
                target="_blank"
                rel="noreferrer"
              >
                <span>
                  <strong>Şeffaf demo model</strong>
                  <small>Centroid ve KNN yapılandırması</small>
                </span>
                <b>↗</b>
              </a>
            </div>
          </div>

          <div className="sample-transform">
            <div className="sample-heading">
              <span>SENTETİK ÖRNEK / 01</span>
              <strong>Ham metinden model girdisine</strong>
            </div>
            <div className="sample-line">
              <span>HAM</span>
              <code>Örnek Mh. Veri Sk. No: 1, İzmir</code>
            </div>
            <div className="sample-line emphasized">
              <span>NORMALİZE</span>
              <code>örnek mahallesi veri sokagi no 1 izmir</code>
            </div>
            <div className="sample-line">
              <span>MODEL</span>
              <code>latitude · longitude · demo_merkez</code>
            </div>
            <p>
              Bu kayıt ve koordinatlar yalnızca veri biçimini göstermek için
              üretilmiştir; gerçek kişi veya teslimat verisi değildir.
            </p>
          </div>
        </section>

        <div className="publication-boundary">
          <div>
            <span>DERS ÖDEVİNDE</span>
            <h3>Daha zengin model çıktısı</h3>
            <ul>
              <li>Cluster kimliği ve merkeze uzaklık</li>
              <li>KNN label ve tahmin olasılığı</li>
              <li>En yakın / ortalama komşu mesafesi</li>
              <li>Cluster ve label kapsama yarıçapı</li>
              <li>Bağlam noktalarıyla katmanlı Folium haritası</li>
            </ul>
          </div>
          <div>
            <span>YAYIN DEMOSUNDA</span>
            <h3>Güvenli ürün uyarlaması</h3>
            <ul>
              <li>Gerçek zamanlı adres ve koordinat çözümleme</li>
              <li>8 sentetik hub ve açıklayıcı ağ profili</li>
              <li>Haversine ile şeffaf mesafe sıralaması</li>
              <li>Gerçek ham veri ve özel eğitim artefact’ı yok</li>
              <li>Eğitilmiş özel model çalışıyormuş gibi bir iddia yok</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="method">
        <div className="method-intro">
          <div className="section-kicker light">
            <span>04</span>
            DEMO NASIL ÇALIŞIR?
          </div>
          <h2>Model fikrinden güvenli ürün deneyimine.</h2>
        </div>
        <ol className="method-steps">
          <li>
            <span>01</span>
            <strong>ADRESİ DOĞRULA</strong>
            <p>
              Girilen metni Türkiye adres dizinindeki önerilerle eşleştir;
              kullanıcı doğru kaydı kendisi seçsin.
            </p>
          </li>
          <li>
            <span>02</span>
            <strong>KONUMU ÇÖZ</strong>
            <p>
              Seçilen adresi sunucu tarafında enlem ve boylama dönüştür; adresi
              saklama veya loglama.
            </p>
          </li>
          <li>
            <span>03</span>
            <strong>AĞI KARŞILAŞTIR</strong>
            <p>
              Haversine formülüyle sekiz sentetik hub’ı tara; en yakın noktayı
              ve iki alternatifi sırala.
            </p>
          </li>
          <li>
            <span>04</span>
            <strong>SONUCU AÇIKLA</strong>
            <p>
              Mesafeyi, kapsama profilini, bölge kodunu ve ağ yoğunluğunu
              birlikte göster; sentetik sınırı görünür tut.
            </p>
          </li>
        </ol>
      </section>

      <footer>
        <span>ADDRESS ROUTING INTELLIGENCE</span>
        <span>LOCAL PROTOTYPE · 2026</span>
      </footer>
    </main>
  );
}
