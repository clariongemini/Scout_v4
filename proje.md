# ⚽ SCOUT v4 — PROJE DETAYLI TEKNİK VE DOKÜMANTASYON KILAVUZU

Bu dosya, **Scout v4** projesinin mimarisini, dizin yapısını, veri akış süreçlerini, veri çekme/işleme yöntemlerini, PDF/PNG render motorunu ve tüm komponent işlevlerini eksiksiz açıklayan **resmi teslimat ve devir dokümanıdır**. Projeyi devralan yazılımcı veya sistem yöneticisi, başka hiçbir kaynağa ihtiyaç duymadan sadece bu dokümanı okuyarak projenin ne yaptığını, hangi dosyanın hangi görevi üstlendiğini ve sistemin nasıl çalıştırılıp geliştirileceğini anlayabilir.

---

## 📋 İÇİNDEKİLER
1. [Proje Özeti ve Amacı](#1-proje-özeti-ve-amacı)
2. [Teknoloji Yığını (Tech Stack)](#2-teknoloji-yığını-tech-stack)
3. [Sistem ve Veri Akış Mimarisi (Diagramlar)](#3-sistem-ve-veri-akış-mimarisi-diagramlar)
4. [Detaylı Dizin ve Dosya Ağacı](#4-detaylı-dizin-ve-dosya-ağacı)
5. [Veri Çekme, İşleme ve Zenginleştirme Mantığı](#5-veri-çekme-işleme-ve-zenginleştirme-mantığı)
6. [Multi-Provider Veri İşleme Motoru](#6-multi-provider-veri-işleme-motoru)
7. [PDF / PNG Render Servisi ve Güvenlik (/api/render)](#7-pdf--png-render-servisi-ve-güvenlik-apirender)
8. [Rapor Mimarisi ve Arayüz Bileşenleri](#8-rapor-mimarisi-ve-arayüz-bileşenleri)
9. [Veritabanı Yapısı (Supabase)](#9-veritabanı-yapısı-supabase)
10. [Geliştirici ve Dağıtım Kılavuzu (Setup & Deploy)](#10-geliştirici-ve-dağıtım-kılavuzu-setup--deploy)
11. [Projedeki Tespit Edilen Eksiklikler ve Geliştirme Alanları](#11-projedeki-tespit-edilen-eksiklikler-ve-geliştirme-alanları)
12. [Çoklu Kaynaktan (Transfermarkt, Sofascore, FotMob, Capology, FBref/Opta) Veri Kazıma (Scraping) Stratejisi ve Altyapı İyileştirmeleri](#12-çoklu-kaynaktan-transfermarkt-sofascore-fotmob-capology-fbrefopta-veri-kazıma-scraping-stratejisi-ve-altyapı-iyileştirmeleri)

---

## 1. Proje Özeti ve Amacı

**Scout v4**, oyuncu kimliğini kanonik biçimde çözen (Canonical Identity Resolution), farklı sağlayıcılardan gelen gözlemleri normalize eden, çakışmaları ve doğrulama kapsamını (Verification Coverage) yöneten, scouting analizleri üreten ve sonuçları A4 rapor (`EXECUTIVE_A4`), geniş dossier (`EXTENDED_DOSSIER`), pozisyon şablonu, sosyal kart ve JSON olarak projekte eden kurumsal bir **Player Identification, Verification & Scouting System**'dir.

Sistem üzerindeki 2 sayfalık A4 rapor görünümü (`/reports/[id]`), bu gelişmiş altyapının ürettiği projeksiyonlardan sadece bir tanesidir (`EXECUTIVE_A4`).

### Ana Yetenekler:
1. **Canonical Identity & Multi-Provider Ingestion**: Sofascore, StatsBomb Open Data, OpenFootball gibi izinli kaynaklardan gelen gözlemleri toplayan, normalize eden ve oyuncu kimliğini eşleştiren motor.
2. **Field-Level Provenance & Verification Coverage**: `CanonicalPlayerDossier` nesnesindeki her alanın hangi sağlayıcıdan ne zaman geldiğini (provenance), tazelik durumunu (freshness) ve doğrulama seviyesini (SINGLE_SOURCE_ONLY, MULTI_SOURCE_INDEPENDENT vb.) izleme.
3. **Yayınlama Kapısı ve Dereceli Bloklama (Publication Projection)**: Rapor, bölüm ve iddia bazında yayınlama kararlarını (`REPORT_PUBLICATION`, `SECTION_PUBLICATION`, `CLAIM_PUBLICATION`) otomatik değerlendirme ve engelleme nedeni (blockingReasons) sunma.
4. **Çoklu Projeksiyon Motoru (Executive A4, Extended Dossier, JSON)**:
   - **Sayfa 1**: Oyuncu Profil Künyesi, Radar Grafiği, Finansal Değerleme, AI Potansiyel Tahminleri, Isı Haritası (Heatmap), Şut Haritası (Shotmap), Pozisyon ve Rol Uyum Matrisi.
   - **Sayfa 2**: Pozisyona Özel Detaylı İstatistik Gridleri (Kaleci, Stoper, Hücum, Kanat), Kariyer Çizelgesi, Transfer/Sakatlık Geçmişi, Kupalar ve Yüzdelik (Percentile) Bazlı İstatistik Metrikleri.
5. **Headless Chrome (Playwright) PDF/PNG Render Servisi**: Dahili rapor görünümlerini sıfır piksel kaygısıyla yüksek çözünürlüklü A4 PDF veya PNG çıktısına dönüştürür.
6. **Güvenli ve Ölçeklenebilir Yapı**: HMAC-SHA256 imzalama, API Key doğrulaması, Replay attack koruması, Upstash Redis tabanlı Rate Limiter ve Network Policy ile kısıtlanmış render motoru.

---

## 2. Teknoloji Yığını (Tech Stack)

| Katman | Teknoloji | Açıklama |
| :--- | :--- | :--- |
| **Framework** | **Next.js 16 (App Router)** | React 19 ile sunucu ve istemci taraflı hibrit mimari |
| **Dil** | **TypeScript 5** | Tip güvenliği ve sıfır-ambiguity veri kontratları |
| **Stil / CSS** | **Tailwind CSS v4** | Özelleştirilmiş renk paleti ve katı yazdırma (print) düzeni |
| **Grafik / Viz** | **Recharts & Custom SVG** | Radar grafikleri, Donut chart'lar, Isı ve Şut haritaları |
| **Veritabanı** | **Supabase (PostgreSQL)** | `@supabase/ssr`, `@supabase/supabase-js`, RLS ve Görünümler (`v_report_full`) |
| **Cache / Rate Limit**| **Upstash Redis** | Render isteklerini limitleme ve replay atağı engelleme |
| **Render Engine** | **Playwright / Chromium** | Sunucu tarafında A4 PDF/PNG oluşturma (Lokal render için; scraping bypass kesinlikle uygulanmaz) |
| **Validasyon** | **Zod v4** | API istek ve çevre değişkenleri validasyonu |
| **Test Runner** | **Playwright Test** | Unit, Provider ve Render testleri (Baseline: 399, S11.6C: 402, S11.7/S11.8 Güncel: 409/409 PASS; Jest kullanılmaz) |
| **Deploy** | **Vercel & Docker** | Konteyner veya serverless ortam desteği |

---

## 3. Sistem ve Veri Akış Mimarisi (Diagramlar)

### 3.1. Güncel Veri Akış Mimarisi (Controlled Cutover vs. Fallback/Rollback)

#### A) Aktif Kontrollü Geçiş Akışı (CONTROLLED CUTOVER MODE - S11.7)

```mermaid
flowchart TD
    subgraph Input_State ["İstek & Allowlist Kontrolü"]
        REQ["serializeReport(reportId)"]
        FLAG_CHECK{"CANONICAL_REPORT_PIPELINE_ENABLED=true\n& Allowlist Match?"}
    end

    subgraph Canonical_Pipeline ["Canonical Report Pipeline (Ana Akış)"]
        STORE["MemoryObservationStore.getByPlayerId()"]
        OBS["ProviderObservation[]"]
        PROJ_DOSSIER["projectObservationsToDossier()"]
        DOSSIER[("CanonicalPlayerDossier\n(Field-Level Provenance)")]
        PUB_PROJ["projectPublicationDecisions()"]
        PUB_STORE[("MemoryPublicationDecisionStore")]
        COMPAT_PROJ["projectDossierToPlayerDataJson()"]
        CANONICAL_DTO["Canonical PlayerDataJson"]
    end

    subgraph Legacy_Fallback ["Reversible Rollback / Legacy Fallback"]
        LEGACY["report-source.ts / Supabase / Mock"]
        UNVERIFIED["Fabricated data suppressed in Prod\n(dataOrigin: LEGACY_UNVERIFIED)"]
    end

    REQ --> FLAG_CHECK
    FLAG_CHECK -- "Evet (Allowlist / Match)" --> STORE --> OBS --> PROJ_DOSSIER --> DOSSIER
    DOSSIER --> PUB_PROJ --> PUB_STORE
    DOSSIER --> COMPAT_PROJ --> CANONICAL_DTO
    CANONICAL_DTO --> OUTPUT["Nihai Rapor Çıktısı"]

    FLAG_CHECK -- "Hayır / Rollback / 0 Observation" --> LEGACY --> UNVERIFIED --> OUTPUT
```

#### B) Hedef Tam Canlı Akışı (TARGET FULL CUTOVER - S12+)

```mermaid
flowchart TD
    subgraph Ingestion ["Provider Ingestion Engine"]
        SOFA["Sofascore Adapter"]
        STATSBOMB["StatsBomb Open Data"]
        NORM["Normalizers"]
        RESOLVER["Identity Resolver"]
        CONFLICT["Conflict Detector"]
        STORAGE[("Observation Store")]
    end

    subgraph Canonical_Core ["Canonical Domain Core"]
        DOSSIER_ENG["Canonical Dossier Projection"]
        DOSSIER[("CanonicalPlayerDossier")]
        PUB_GATE["Publication Decision Engine"]
    end

    subgraph Projections ["Multi-Format Projections"]
        A4["EXECUTIVE_A4 (2-Sayfa Rapor UI)"]
        EXT["EXTENDED_DOSSIER"]
        JSON_OUT["JSON Dossier API"]
    end

    SOFA & STATSBOMB --> NORM --> RESOLVER --> CONFLICT --> STORAGE
    STORAGE --> DOSSIER_ENG --> DOSSIER
    DOSSIER --> PUB_GATE
    PUB_GATE -- "PERMITTED" --> A4 & EXT & JSON_OUT
    PUB_GATE -- "BLOCKED" --> REJECT["Publication Blocked (With Reasons)"]
```

### 3.2. Render Servisi Güvenlik ve Yaşam Döngüsü (`/api/render`)

```mermaid
sequenceDiagram
    autonumber
    actor Client as Dış İstemci / API User
    participant API as Next.js API (/api/render)
    participant Auth as Request Authenticator (HMAC/API Key)
    participant Replay as Replay Store (Redis / Memory)
    participant Policy as Network Policy
    participant Browser as Playwright Browser Manager
    participant Page as Next.js Rapor Sayfası (/reports/id)

    Client->>API: POST /api/render (reportId, format, headers)
    API->>Auth: İmzayı ve API Key'i doğrula
    Auth->>Replay: Nonce ve Timetamp kontrolü yap
    alt Kimlik Doğrulama Başarısız
        Auth-->>API: 401 / 403 Unauthenticated
        API-->>Client: Hata Yanıtı (JSON)
    end
    Auth-->>API: Başarılı (Validated)

    API->>Policy: Hedef URL ve Alt Kaynak Erişim İzinlerini Oluştur
    API->>Browser: Browser instance al (Acquire page)
    Browser->>Page: Headless Chromium ile /reports/[id] navigasyonu yap
    Policy-->>Page: Sadece sofascore.com görsellerine izin ver (Diğerlerini blokla)
    Page-->>Browser: Page Loaded (DOM & Images Ready)
    Browser->>Browser: A4 PDF / PNG Ekran Görüntüsü Al
    Browser-->>API: Buffer Verisi
    API-->>Client: 200 OK (Content-Type: application/pdf)
```

---

## 4. Detaylı Dizin ve Dosya Ağacı

Aşağıdaki ağaç, projedeki her dizinin ve kritik dosyanın tam konumunu ve işlevini göstermektedir:

```text
Scout/
├── .github/                       # GitHub Actions CI/CD workflows
├── .opencode/                     # Workflow state, OpenCode config & Kanıt (Evidence) Manifest dizini
│   └── evidence/                  # Phase evidence artifacts (S10.8, S22A, S11.0-S11.6 manifest & test outputs)
├── .scraped/                      # Kazınmış ve mock oyuncu verileri (Sofascore ID bazlı)
│   ├── 233114/                    # Mauro Icardi (events, statistics, characteristics)
│   ├── 566102/                    # Davinson Sánchez
│   ├── 824509/                    # Gianluigi Donnarumma
│   └── 904096/                    # Barış Alper Yılmaz
├── docs/                          # Veritabanı şema dokümanları
│   ├── supabase_er_diagram.md     # ER diyagramı dokümantasyonu
│   └── supabase_schema.sql        # Supabase tablo, view ve fonksiyon SQL kodları
├── public/                        # Statik dosyalar (logolar, resimler)
├── scripts/                       # Yardımcı ve veri kazıma betikleri
├── src/                           # Uygulama kaynak kodları
│   ├── app/                       # Next.js App Router dizini
│   │   ├── api/
│   │   │   └── render/
│   │   │       └── route.ts       # POST /api/render PDF/PNG motor servisi
│   │   ├── reports/
│   │   │   └── [id]/
│   │   │       └── page.tsx       # 2 Sayfalık Rapor Görünümü (Page1 + Page2)
│   ├── components/                # React İstemci & Sunucu Komponentleri
│   ├── lib/                       # İş mantığı ve veri işleme kütüphaneleri
│   │   ├── data/                  # Mock fetcher ve stats aggregator
│   │   ├── infrastructure/        # S10.8 Generic Persistence Ports (AppendOnlyStore & SnapshotStore)
│   │   │   └── persistence/       # Jenerik depo arayüzleri ve hata tanımları
│   │   ├── providers/             # Multi-Provider Veri İşleme Mimarisi
│   │   │   ├── adapters/          # Ham API bağdaştırıcıları (sofascore adapter)
│   │   │   ├── conflict/          # Veri çekişme çözücü (Conflict Detector & Resolution)
│   │   │   ├── core/              # Çekirdek provider tipleri ve gözlem modelleri
│   │   │   ├── identity/          # Oyuncu ID eşleştirici (Identity Resolver)
│   │   │   ├── ingestion/         # Veri alım servisi ve tazelik (freshness) politikası
│   │   │   ├── normalization/     # Para, tarih, pozisyon normalizasyon modülleri
│   │   │   ├── pipeline/          # S11 Canonical Pipeline (observation-to-dossier, publication-projection, compatibility-projection)
│   │   │   ├── portfolio/         # Kapsama ve yayınlama politikaları
│   │   │   ├── registry/          # Kaynak kayıt defteri ve uyumluluk kapısı
│   │   │   └── storage/           # Gözlem, raw payload, audit, DossierStore ve PublicationDecisionStore (MemoryStore)
│   │   ├── render/                # PDF/PNG Render Motor Altyapısı
│   │   ├── report-data/           # Rapor verisi dönüştürme, zenginleştirme ve Legacy Fallback Isolation
│   │   ├── scraping/              # Browser tabanlı kazıma yardımcıları
│   │   ├── supabase/              # Supabase bağlantı istemcileri (Server & Client)
│   │   └── serialize-report.ts    # DB/Mock/Shadow/Cutover verisini PlayerDataJson DTO'suna serileştiren ana fonksiyon
│   ├── middleware.ts              # Next.js Middleware
│   └── types/                     # TypeScript Tip Tanımları
│       ├── dossier.ts             # S11.1 CanonicalPlayerDossier & CanonicalFieldValue<T> (Alan seviyesinde provenance)
│       ├── provider.ts            # Provider mimarisi tipleri
│       └── report.ts              # PlayerDataJson (Tek Sözleşme / Contract DTO)
├── tests/                         # Otomatik Testler (Playwright Test Runner - 409 Test Pass)
│   ├── e2e/                       # Playwright End-to-End testleri (tests/e2e/playwright.config.ts)
│   ├── providers/                 # Provider mimarisi birim & uyumluluk testleri
│   ├── render/                    # Render API testleri
│   └── unit/                      # Birim testler (Aggregator, Normalizer, Integrity)
├── AGENTS.md                      # Proje Çalışma Sözleşmesi ve Kuralları
├── Dockerfile                     # Production Docker imaj tanımı
├── docker-compose.yml             # Local geliştirme ve test konteyner yapılandırması
├── FSRS_v8.1_SCOUT_RAPOR_SISTEMI.md # Rapor grafik ve görsel tasarım spesifikasyonu
├── next.config.ts                 # Next.js yapılandırması
├── package.json                   # Bağımlılıklar ve npm test komutları (S22A eklendi)
├── playwright.config.ts           # S22A Root Playwright test runner yapılandırması
├── proje.md                       # Detaylı proje teknik dokümantasyonu
├── tsconfig.json                  # TypeScript derleyici yapılandırması
├── vercel.json                    # Vercel deployment konfigürasyonu
└── yapılacaklar.md                # Scoute v4 Execution Contract ve Yol Haritası (S10.8 - S22B)
```

---

## 5. Veri Çekme, İşleme ve Zenginleştirme Mantığı

Scout v4, oyuncu verilerini iki farklı ortamda kesintisiz sunabilecek şekilde hibrit (DB + Mock/Scraped) mimaride tasarlanmıştır.

### 5.1. Veri Okuma Akışı (`serialize-report.ts`)
1. **İstek Alınır**: `ReportPage` veya `/api/render` servisi `serializeReport(reportId)` fonksiyonunu çağırır.
2. **Supabase Kontrol Edilir**: İlk olarak Supabase SQL veritabanındaki `v_report_full` view'ından oyuncunun tüm verisi (`report_id` üzerinden) sorgulanır.
3. **Mock Fallback (Geliştirme / Çevrimdışı Ortam)**: Supabase bağlantısı yoksa veya ID veritabanında bulunamazsa (ve ortam üretim ortamı değilse), `loadMockById(reportId)` devreye girer.
4. **`.scraped/` Dizininden Dinamik Oluşturma**:
   - `player-registry.ts` içindeki `SOFASCORE_PLAYERS` haritasından oyuncu bilgisi alınır.
   - `.scraped/[sofascoreId]/` dizinindeki ham `events-*.json`, `statistics-*.json` ve `characteristics-*.json` dosyaları okunur.
   - `stats-aggregator.ts` çalışarak oyuncunun tüm maç verilerini birleştirir (toplam dakikalar, gol, asist, rating, Per-90 değerleri).
   - `report-enricher.ts` çağrılarak Sofascore'a özel gelişmiş metrikler (psXG, hava topu %, pas baskı % vb.) rapora enjekte edilir (`enrichWithSofascore`).
5. **DTO Çıktısı**: Tüm veriler `PlayerDataJson` tipindeki tek bir kontrat nesnesine dönüştürülerek UI komponentlerine sunulur.

---

## 6. Multi-Provider Veri İşleme Motoru (`src/lib/providers/`)

Farklı futbol veri sağlayıcılarından gelen (Sofascore, Transfermarkt vb.) verilerin tutarlı bir şekilde işlenmesi için `src/lib/providers/` dizininde modüler bir mimari yer alır:

1. **Adapters (`adapters/sofascore/`)**: Dış servisten gelen ham JSON (DTO) verisini iç `Observation` modeline dönüştürür.
2. **Normalization (`normalization/`)**:
   - `money-normalizer.ts`: `€65M`, `$10,000,000` gibi finansal ifadeleri sayısal EUR değerine çevirir.
   - `position-normalizer.ts`: Farklı dillerdeki pozisyon isimlerini standart `GK`, `CB`, `LB`, `RB`, `CDM`, `CM`, `CAM`, `WING`, `FW` kodlarına dönüştürür.
   - `date-normalizer.ts` & `unit-normalizer.ts`: Tarih ve ölçü birimlerini (cm, kg) standardize eder.
3. **Identity Resolver (`identity/`)**: Farklı platformlardaki oyuncu ID'lerini (Sofascore ID, Transfermarkt ID, İç Veritabanı ID) birbiriyle eşleştirir ve güven puanı (confidence score) atar.
4. **Conflict Detector & Resolution (`conflict/`)**: Aynı oyuncu için iki farklı kaynaktan farklı bilgi geldiğinde (Örn: Boy bilgisi Sofascore'da 186 cm, Transfermarkt'ta 187 cm) çözünürlük politikasına (`ResolutionPolicy`) göre doğru veriyi seçer.
5. **Storage Katmanı (`storage/`)**: Ham verileri (`raw-payload-store`), işlenmiş gözlemleri (`observation-store`) ve çalıştırma günlüklerini (`ingestion-run-store`) hem dosya sisteminde hem de Supabase'de saklar.

---

## 7. PDF / PNG Render Servisi ve Güvenlik (`/api/render`)

`src/app/api/render/route.ts`, tarayıcı olmadan sunucu tarafında A4 boyutunda yüksek kaliteli PDF ve PNG çıktısı üreten HTTP POST uç noktasıdır.

### Güvenlik Önlemleri:
- **HMAC-SHA256 İmza Doğrulaması**: İstek başlığında gelen `x-signature`, istek gövdesi ve gizli anahtar (`HMAC_SECRET`) kullanılarak doğrulanır.
- **Replay Attack Koruması**: `x-timestamp` ve `x-nonce` değerleri kontrol edilerek aynı isteğin tekrar çalıştırılması engellenir.
- **Rate Limiting**: `rate-limiter-upstash.ts` ile Redis üzerinden IP/API Key başına istek kısıtlaması uygulanır.
- **Network Policy**: Chromium çalışırken güvenlik amacıyla harici ağ istekleri engellenir. Sadece dahili uygulama kökenine (`RENDER_INTERNAL_ORIGIN`) ve Sofascore resim CDN'ine (`img.sofascore.com`) erişim izni verilir.
- **Browser Resource Management**: `browser-manager.ts`, bellek sızıntılarını önlemek için Playwright Chromium örneklerini yönetir, işlem bitince sayfaları kapatır.

---

## 8. Rapor Mimarisi ve Arayüz Bileşenleri

Rapor tasarımı, `FSRS_v8.1_SCOUT_RAPOR_SISTEMI.md` spesifikasyonuna tam uyumlu olarak 2 sayfa A4 piksel hassasiyetinde yazdırılabilir (print-ready) yapıda kurgulanmıştır.

### Renk Paleti ve Teması:
- **Lacivert (Navy)**: `#141C3A` (Kart başlıkları, ana vurgular)
- **Yeşil (Green)**: `#1B8A44` (Skorlar, olumlu metrikler)
- **Dark Banner**: `#0F172A` (Rapor üst bilgi alanı)
- **Grid Çizgileri**: `#E2E8F0`
- **Isı Haritası**: `#FF6B35` (Yüksek yoğunluklu aksiyonlar)

### 8.1. Sayfa 1 (`src/components/report/Page1.tsx`)
- **Header (`PageHeader.tsx`)**: Oyuncu adı, takımı, yaş, boy, kilo, uyruk, sözleşme bitiş tarihi ve kulüp/oyuncu görselleri.
- **EnhancedRadar (`viz/EnhancedRadar.tsx`)**: Oyuncunun mevkisine özel 6 ana parametredeki yetenek puanlarını gösteren radar grafiği.
- **FinancialAnalysis (`viz/ContractCard.tsx`)**: Piyasa değeri, maksimum piyasa değeri, tahmin edilen bonservis aralığı ve maaş bilgileri.
- **AiPrediction (`viz/RoleFit.tsx` & `SimilarPlayers.tsx`)**: AI tabanlı potansiyel tavan/taban puanı, benzer oyuncu önerileri ve risk faktörü.
- **Position & Role Map (`viz/PositionMap.tsx`)**: Oyuncunun maça çıktığı mevkiler ve yüzdesel dağılımı.
- **Haritalar (`viz/GradientHeatmap.tsx` & `viz/Shotmap.tsx`)**: Oyuncunun sahada bastığı alanların ısı haritası ve sezonda attığı şutların xG değerlerine göre dağılımı.

### 8.2. Sayfa 2 (`src/components/report/Page2.tsx`)
- **Pozisyona Özel Metrik Gridleri (`src/components/report/grids/`)**:
  - `GKAdvancedGrid.tsx`: Kaleciler için PSxG/GA, orta karşılama %, ceza sahası dışı süpürücü aksiyon, kurtarış yüzdesi vb.
  - `AttackingGrid.tsx`: Santrfor ve forvetler için xG, kilit pas, akan oyunda şut, ceza sahasında topla buluşma.
  - `DefensiveGrid.tsx`: Stoper ve bekler için ikili mücadele %, top kapma, pas arası, hava topu %, tehlike uzaklaştırma.
  - `WideGrid.tsx`: Kanat oyuncuları için dripling başarısı %, ceza sahasına orta, 1v1 kazanma, asist beklentisi (xA).
- **CareerTimeline (`viz/CareerTimeline.tsx`)**: Sezon bazlı oynanan maç, gol, asist ve ortalama rating geçmişi.
- **Transfer & Injury History (`viz/TransferHistoryTable.tsx`)**: Transfer ücretleri, geldiği/gittiği kulüpler ve sakatlık gün kayıpları.
- **Trophies & National Team (`viz/TrophiesList.tsx` & `viz/HorizontalNationalTeam.tsx`)**: Kulüp ve milli takım düzeyinde kazanılan kupalar, milli maç sayıları.

---

## 9. Veritabanı Yapısı (Supabase)

Projenin veritabanı şeması `docs/supabase_schema.sql` dosyasında tanımlanmıştır. Ana veri yapısı görünüm (view) odaklıdır:

- **`v_report_full` Görünümü**: Oyuncunun kişisel bilgileri, kontratı, radar skorları, maç istatistikleri, sakatlık geçmişi, kupa verileri, şut ve ısı haritaları JSONB kolonlarında tek bir satır olarak birleştirilir.
- **Tablolar**:
  - `players`: Temel oyuncu kimlik bilgileri (ad, soyad, doğum tarihi, boy, kilo, ayak, uyruk).
  - `scout_reports`: Rapor genel bilgileri (skorlar, scout notları, transfer tavsiyesi).
  - `player_contracts`: Sözleşme ve finansal detaylar.
  - `player_metrics`: Oyuncunun sezonsal metrik ve percentile verileri.
  - `player_match_actions`: Şut ve aksiyon koordinat verileri.

---

## 10. Geliştirici ve Dağıtım Kılavuzu (Setup & Deploy)

### 10.1. Ortam Değişkenleri (`.env.local`)
Projeyi çalıştırmadan önce root dizinde `.env.local` dosyası oluşturulmalı veya tanımlanmalıdır:

```env
# Next.js Ortam Tanımı
NODE_ENV=development

# Supabase Veritabanı Bağlantısı
NEXT_PUBLIC_SUPABASE_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Render API ve Güvenlik Yapılandırması
RENDER_INTERNAL_ORIGIN=http://127.0.0.1:3000
SCOUT_API_KEY=your-scout-api-key
HMAC_SECRET=your-hmac-secret-key

# Upstash Redis (Rate Limiting & Replay Protection - İsteğe Bağlı)
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-redis-token
```

### 10.2. Kurulum ve Yerel Geliştirme Komutları

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Geliştirme sunucusunu başlatın (http://localhost:3000)
npm run dev

# 3. TypeScript tip kontrolü yapın
npx tsc --noEmit

# 4. ESLint ile kod kalitesini denetleyin
npm run lint

# 5. Production build oluşturun ve derleme testini doğrulayın
npm run build
```

### 10.3. Testleri Çalıştırma (Playwright Test Runner)

Projede test runner olarak kanonik `@playwright/test` kullanılır (Jest kullanılmaz):

```bash
# 1. Kök seviyesindeki unit, provider ve render testlerini çalıştırın (399/399 PASS)
npm test

# 2. E2E tarayıcı ve UI testlerini çalıştırın
npm run test:e2e

# 3. Tüm test paketini (Unit + E2E) sırayla çalıştırın
npm run test:all

# 4. Statik tip denetimini çalıştırın
npx tsc --noEmit

# 5. ESLint denetimi yapın
npm run lint
```

### 10.4. Vercel veya Docker Üzerinde Dağıtım (Deployment)

#### Vercel Deployment:
Proje Vercel üzerinde tek tıkla canlıya alınabilir. `vercel.json` yapılandırması mevcuttur:
```bash
npx vercel --prod
```

#### Docker Dağıtımı:
Proje kök dizinindeki `Dockerfile` ve `docker-compose.yml` kullanılarak konteynerize edilebilir:
```bash
# Docker imajını oluşturun me başlatın
docker-compose up --build -d
```

---

## 11. Projedeki Tespit Edilen Eksiklikler ve Geliştirme Alanları

Projenin kod tabanı, veritabanı şeması ve bileşenleri detaylı incelendiğinde öne çıkan teknik borçlar ve eksiklikler aşağıda özetlenmiştir:

### 11.1. Veri Kaynağı ve Canlı Veri Çekme Eksiklikleri
- **Sabitlenmiş Oyuncu Listesi (Hardcoded Registry)**: `src/lib/report-data/player-registry.ts` dosyasında sadece 4 oyuncu (*233114, 566102, 824509, 904096*) eşlenmiştir. Veritabanında ve yerelde bulunmayan yeni bir oyuncu çağrıldığında runtime anında Sofascore'a gidip canlı veri çekme mekanizması bulunmamaktadır.
- **Statik ve Hardcoded Fallback Verileri**: Sakatlık geçmişi, detaylı kontrat maddeleri, temsilci bilgisi ve kupa geçmişi Sofascore JSON verisinde bulunmadığında `report-source.ts` içerisinde hardcoded (örneğin Donnarumma ve Milan verileri) dönmektedir.
- **Multi-Provider Mimarisi Entegrasyonu**: `src/lib/providers/` dizininde yazılmış olan ileri seviye adapter, normalizer, identity resolver ve conflict resolution katmanları `serializeReport()` ana akışına tam bağlanmamıştır.

### 11.2. Güvenlik ve Kimlik Doğrulama (Auth) Eksiklikleri
- **Web Rapor Sayfasında Oturum Kontrolü Yok**: `/api/render` API uç noktası HMAC ve API Key ile korunurken, `/reports/[id]` web rotasında yetkilendirme (Auth/Session) yoktur. `middleware.ts` sadece `/api/render` yolunu denetler; URL'yi bilen herkes rapora erişebilmektedir.

### 11.3. Otomasyon ve Otomatik Güncelleme Eksiklikleri
- **Arka Plan İşçisi (Worker / Cron Job) Yok**: Sofascore veya diğer kaynaklardan periyodik veri çekip Supabase'e güncelleyen bir kuyruk (BullMQ/Redis) veya Cron görevi yoktur. Kazıma işlemleri `scripts/` altındaki betikler ile manuel yürütülmektedir.

### 11.4. Kullanıcı Deneyimi ve Arayüz (UI/UX) Eksiklikleri
- **Çoklu Dil (i18n) Desteği Yok**: Rapor arayüzü ve etiketleri tamamen Türkçe kodlanmıştır. Uluslararası scouting kullanımı için İngilizce/İspanyolca dil seçeneği yoktur.
- **Yüzen PDF İndir / Yazdır Butonu Yok**: Web görünümünde ekranın üstünde/yanında hızlı çıktı almayı sağlayan bir "PDF İndir" butonu yer almamaktadır.
- **Next.js Error Boundary (`error.tsx`) Eksikliği**: `/reports/[id]/` altında bileşen render hatalarını yakalayan bir `error.tsx` sınır bileşeni eksiktir.

### 11.5. DevOps, Test ve JSON API Eksiklikleri
- **`package.json` Test Betiği**: S22A aşamasında `package.json` içerisine kanonik `"test"`, `"test:e2e"` ve `"test:all"` script'leri eklendi. Test runner olarak Playwright kullanılarak 399 adet unit, provider ve render testi sıfır hata ile geçmektedir.
- **Public JSON API Uç Noktası Yok**: Ham `PlayerDataJson` verisini dış istemcilere dönen korumalı bir `GET /api/reports/[id]` JSON uç noktası bulunmamaktadır.

### 11.6. Son Tamamlanan İcra Aşamaları (S10.8, S22A ve S11.0–S11.6)
- **S10.8 — Soyut Depo Sınırları (Generic Persistence Ports)**: Domain bağımsız `AppendOnlyStore` ve `SnapshotStore` portları `src/lib/infrastructure/persistence/` altında eklendi.
- **S22A — CI / Test Baz Çizgisi**: Kök `playwright.config.ts` ve `package.json` test komutları sabitlendi, macOS AppleDouble (`._*`) metadata dosyaları testlerden izole edildi. 399 test yeşillendi.
- **S11.0 – S11.6 — Canonical Pipeline Shadow Mode Integration**:
  - `src/types/dossier.ts`: Field-level provenance taşıyan `CanonicalFieldValue<T>` ve `CanonicalPlayerDossier` modelleri tanımlandı.
  - `src/lib/providers/pipeline/observation-to-dossier.ts`: Gözlem verilerini canonical dossier'a çeviren saf projeksiyon motoru eklendi.
  - `src/lib/providers/pipeline/compatibility-projection.ts`: Canonical dossier'ı deterministik biçimde legacy `PlayerDataJson` DTO'suna çeviren uyumluluk projeksiyonu eklendi.
  - `src/lib/serialize-report.ts`: `CANONICAL_REPORT_SHADOW_MODE=true` ile paralel gölge çalışma modu entegre edildi.
  - `src/lib/report-data/report-source.ts`: Hardcoded mock fallback'ler `@module LEGACY_FALLBACK_ISOLATED` sözleşmesi ile kanonik akıştan izole edildi.

---

## 12. Provider Access, Compliance and Evidence Strategy

Projenin yönetişim kuralları (AGENTS.md ve yapılacaklar.md) gereğince, **yasa dışı bot bypass, rotating residential proxies, TLS/JA3 impersonation, CAPTCHA/WAF bypass ve token extraction KESİNLİKLE YASAKTIR**. Scout v4 bir scraper platformu değil, kurumsal doğrulama ve scouting sistemidir.

### 12.1. Sağlayıcı Uyum ve Erişim Politikası Matrisi

| Sağlayıcı | Rol & Statü | İzin Verilen Erişim Yöntemi | Uyum & Yönetişim Politikası |
| :--- | :--- | :--- | :--- |
| **Sofascore** | `PRIMARY_BROAD_PROVIDER` | İzinli REST API (`/api/v1/player/...`) & Scraped Snapshot Store | Aktif birincil otomatik kaynak. |
| **StatsBomb Open Data** | `OPEN_EVENT_REFERENCE` | Açık Veri / GitHub Open Data | Açık lisanslı referans etkinlik verisi. |
| **OpenFootball** | `OPEN_IDENTITY_REFERENCE` | Open Data Repositories | Açık lisanslı kimlik ve lig verisi. |
| **FotMob** | `MANUAL_REVIEW_ONLY` | Manuel İnceleme / Referans | Otomatik kazıma veya endpoint interception YASAKTIR. |
| **Understat** | `MANUAL_REVIEW_ONLY` | Manuel İnceleme / Referans | Robots.txt engeli nedeniyle otomatik kazıma YASAKTIR. |
| **Transfermarkt** | `MANUAL_REVIEW_REFERENCE` | Manuel İnceleme / Cited Manual Evidence | Otomatik production scraper onaylanmamıştır (`NOT_VERIFIED`). |
| **Capology** | `MANUAL_REVIEW_REFERENCE` | Manuel İnceleme / Cited Manual Evidence | Otomatik production scraper onaylanmamıştır (`NOT_VERIFIED`). |
| **API-Football / Opta** | `DEFERRED_CREDENTIAL_PROVIDER` | Resmi API Key Entegrasyonu | Lisanssız / izinsiz kazıma YASAKTIR. |

---

### 12.2. Manuel Kanıt ve Uyumlu Veri Alım Mimarisi (`CitedManualObservation`)

Finansal veriler (Capology brüt maaş, Transfermarkt bonservis detayı vb.) veya otomasyona kapalı kaynaklardan gelen bilgiler, yetkili analist tarafından `CitedManualObservation` sözleşmesiyle sisteme girilir:

```typescript
export interface CitedManualObservation {
  canonicalPlayerId: string;
  canonicalField: string;
  value: unknown;
  citedPublisher: string;       // Örn: "Transfermarkt", "Capology", "KAP Açıklaması"
  citedSourceUrl: string;       // Doğrulanabilir kaynak URL'si
  observedAt: string;
  reviewerId: string;
  sourceType: 'OFFICIAL_CLUB' | 'REGULATORY_DISCLOSURE' | 'DATA_PROVIDER_REFERENCE' | 'NEWS_REFERENCE';
}
```

---

### 12.3. Deprecated / Yasaklanmış Yöntemler (Tarihsel Notlar)

> [!CAUTION]
> **DEPRECATED — DO NOT IMPLEMENT**: Aşağıdaki yapı tarihsel mimari önerisidir ve Scout v4 yönetişim sözleşmesi (AGENTS.md) gereğince **YASAKLANMIŞTIR**. Üretim koduna uygulanamaz.

```text
[DEPRECATED ARCHITECTURE - PROHIBITED BY GOVERNANCE CONTRACT]
- Rotating Residential Proxies (BrightData / Smartproxy)
- TLS/JA3 Fingerprint Impersonation (curl_cffi)
- WAF / Cloudflare Bypass Engines
- Unofficial Private Token Extraction
```

---

## 🔑 ÖZET: PROJEYİ DEVRALAN YAZILIMCININ BİLMESİ GEREKEN HIZLI BAŞLANGIÇ

1. **Raporu Tarayıcıda Görmek İçin**: `npm run dev` çalıştırdıktan sonra `http://localhost:3000/reports/824509` (Donnarumma), `http://localhost:3000/reports/233114` (Icardi) veya `http://localhost:3000/reports/566102` (Sánchez) adreslerine gidin.
2. **Veri Değiştirmek / Yeni Oyuncu Eklemek İçin**: `src/lib/report-data/player-registry.ts` dosyasına yeni Sofascore oyuncusunu ekleyin veya Supabase `v_report_full` view'ına yeni satır girin.
3. **Grafik / Arayüz Düzenlemek İçin**: Sayfa 1 için `src/components/report/Page1.tsx`, Sayfa 2 için `src/components/report/Page2.tsx` ve ilgili `src/components/report/viz/` bileşenlerini düzenleyin.
4. **PDF Çıktı Motorunu Test Etmek İçin**: `/api/render` adresine POST isteği gönderin veya tarayıcıda sayfa üzerindeki `Yazdır / PDF İndir` butonunu kullanın.
5. **Testleri Çalıştırmak İçin**: `npm test` komutuyla 402 testi tek seferde çalıştırın.
