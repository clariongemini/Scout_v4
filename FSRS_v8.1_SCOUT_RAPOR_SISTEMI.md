# FSRS v8.1 — Futbol Scout Rapor Sistemi (Scout-v4)

## 1. PROJE TANIMI

**FSRS v8.1** (Football Scout Report System), futbol oyuncuları için profesyonel, A4 formatında **2 sayfalık infografik scout raporları** üreten bir **Next.js 16** uygulamasıdır.

Raporlar; oyuncu kimlik kartı, yetenek radarı, rol uyumu, kupa geçmişi, milli takım kariyeri, kulüp kronolojisi, ısı haritası, şut haritası, pas ağı, donut grafikleri, sezon istatistikleri, transfer geçmişi ve kontrat detaylarını içerir. PDF/PNG olarak dışa aktarılabilir.

**Canlı:** https://scout-v4-nu.vercel.app  
**Repo:** https://github.com/clariongemini/Scout_v4  
**Stack:** Next.js 16 (Turbopack) + TypeScript + Tailwind CSS v4 + Recharts + Playwright

---

## 2. NE YAPAR?

| Özellik | Açıklama |
|---------|----------|
| **Scout Raporu Görüntüleme** | `/reports/[id]` route'unda oyuncu bazlı 2 sayfalık infografik rapor |
| **2 Sayfa Tasarım** | Page1: Kimlik + radar + roller + kupalar + milli takım + kariyer + footer. Page2: Metrik grid + ısı haritası + şut haritası + pas network + donut chart'lar + sezon/transfer/kontrat detayı |
| **PDF Dışa Aktarma** | `/api/render` endpoint'i ile Playwright üzerinden PDF/PNG render |
| **4 Pozisyon Desteği** | Kaleci (GK), Stoper (CB), Forvet (FW), Kanat (WING) — her pozisyona özel metrik grid'leri |
| **Mock Veri** | `.scraped/` dizinindeki gerçek Sofascore API snapshot'ları ile 4 oyuncu (Icardi, Sánchez, Donnarumma, Barış Alper) |
| **Supabase (Opsiyonel)** | Production'da `v_report_full` view'ından veri çekme; Supabase yoksa mock veriye fallback |
| **QA Durumu** | Veri bütünlüğü, görsel tutarlılık, API durumu, güncellik — footer'da badge'ler |
| **Sofascore Enrichment** | Maç bazlı istatistik dosyalarından xG, xA, fiziksel metrikler, kaleci metrikleri hesaplama |
| **Kalite Kapıları** | `next lint`, `npx tsc --noEmit`, `npm run build` — blocking gates. `playwright` E2E test |
| **OpenCode Agent Harness** | Discovery → Plan → Approval → Implementation → Verification → Audit → Release state machine |

---

## 3. GİRDİ / ÇIKTI

```
GİRDİ:
  ├─ Sofascore numeric ID (ör: 233114)
  │    ├─ URL'den: /reports/233114
  │    └─ API'den: POST /api/render { reportId: "233114" }
  │
  └─ Supabase'dan (varsa):
       └─ v_report_full view → report_id ile sorgu
       └─ player_id üzerinden Sofascore enrichment

ÇIKTI:
  ├─ Web:
  │    └─ 2 sayfa A4 (210mm × 297mm), responsive HTML
  │
  └─ PDF/PNG:
       └─ /api/render → Playwright chromium → PDF buffer
       └─ Format: A4, marginsiz, printBackground: true
```

### Route Yapısı

| Route | HTTP | Açıklama |
|-------|------|----------|
| `/` | GET | Next.js varsayılan splash sayfası |
| `/reports/[id]` | GET | Scout raporu (2 sayfa). `id` = Sofascore numeric ID (233114, 566102, 824509, 904096) veya legacy UUID |
| `/api/render` | POST | Playwright ile PDF/PNG render. Body: `{ reportId, outputFormat? }`. HMAC+timestamp auth |

### Veri Akışı

```
[Sofascore API Snapshot (.scraped/)]
       │
       ▼
[buildMockFromScraped()]
       │
       ├── events-*.json → Kulüp kariyeri + sezon istatistikleri
       ├── events/{id}/statistics.json → Maç bazlı xG/xA/fiziksel metrikler
       ├── events/{id}/heatmap.json → Isı haritası noktaları
       ├── events/{id}/shotmap.json → Şut haritası noktaları
       ├── characteristics-*.json → Radar skorları (attacking/defending/technical...)
       └── statistics-*.json → Milli takım verisi
       │
       ▼
[aggregateMatchStats() + buildAdvancedMetrics()]
       │
       ├── detailedStats: saving/passing/possession/discipline/defensive/attacking
       ├── advancedMetrics: PSxG, xG/90, max speed, distance, cross accuracy...
       └── percentile estimation (0-100 benchmark range)
       │
       ▼
[enrichWithSofascore() → PlayerDataJson]
       │
       ▼
[React Components → Page1 + Page2]
       │
       ▼
[Playwright → PDF/PNG]
```

---

## 4. VERİ KAYNAKLARI

### 4.1 Birincil Kaynak: Sofascore API (SSOT)

**Domain:** `https://www.sofascore.com/api/v1/`  
⚠ **Kesinlikle `api.sofascore.com` değil, `www.sofascore.com` kullanılır.**

Sofascore'dan **Playwright Network Interception** yöntemiyle veri çekilir. Canlı API'ye doğrudan istek atılmaz; tarayıcı üzerinden XHR/Fetch yanıtları yakalanır.

**SofascoreInterceptor** sınıfı (`src/lib/scraping/sofascore-interceptor.ts`):
- Playwright `page.on('response')` event'ini dinler
- `www.sofascore.com/api/v1/` pattern'ini regex ile eşleştirir
- Yanıtları otomatik sınıflandırır: `statistics`, `heatmap`, `shotmap`, `characteristics`, `events`, `season`
- Yakalanan her payload'ı `.scraped/{playerId}/{endpointType}-{timestamp}.json` olarak diske kaydeder

### 4.2 İkincil Kaynak: Supabase (Production)

**Tablo:** `v_report_full` (View — tüm rapor verilerini tek satırda birleştirir)

Veritabanı şeması (`src/lib/supabase/types.ts`):
- `scouts` — Scout kullanıcı profilleri
- `players` — Oyuncu temel bilgileri
- `reports` — Rapor başlık/metadata
- `contracts` — Kontrat bilgileri
- `metric_groups` / `metric_definitions` / `report_metrics` — Metrik sistemi
- `radar_scores` — Radar skorları
- `club_history`, `national_team_history`, `mv_history`, `injury_history`, `trophies`, `season_stats`, `player_traits`, `actions`, `shotmap`, `heatmap` — Detay verileri
- `provider_player_mappings` — Scraping haritalama

Supabase bağlantısı yoksa veya hatalıysa **otomatik mock veriye fallback** yapar (`serializeReport()` → `loadMockById()`).

### 4.3 Veri Toplama Süreci (Scraping Pipeline)

```
[Playwright Browser]
       │
       ├── goto: https://www.sofascore.com/player/{name}/{id}
       │
       ├── SofascoreInterceptor.attach(page)
       │    └── page.on('response') → API call'ları yakala
       │         ├── /api/v1/player/{id}/characteristics
       │         ├── /api/v1/player/{id}/statistics/seasons
       │         ├── /api/v1/player/{id}/events/last/{n}
       │         ├── /api/v1/event/{eventId}/player/{id}/statistics
       │         ├── /api/v1/event/{eventId}/player/{id}/heatmap
       │         └── /api/v1/event/{eventId}/shotmap/player/{id}
       │
       └── Detach → Kaydedilen JSON'lar .scraped/{id}/ altında
```

### 4.4 Mock Verideki 4 Oyuncu

| Sofascore ID | internalId | İsim | Pozisyon | Takım |
|-------------|-----------|------|----------|-------|
| 233114 | 31828 | Mauro Icardi | FW | Galatasaray |
| 566102 | 31827 | Davinson Sánchez | CB | Galatasaray |
| 824509 | 31826 | Gianluigi Donnarumma | GK | PSG |
| 904096 | 31829 | Barış Alper Yılmaz | WING | Galatasaray |

**ID Mapping** iki yerde tanımlı:
1. `src/lib/serialize-report.ts` → `SOFASCORE_PLAYERS` (profile bilgileri + internalId)
2. `src/lib/data/stats-aggregator.ts` → `SOFASCORE_ID_MAP` (internalId → Sofascore ID)
3. `src/lib/data/mock-fetcher.ts` → `SOFASCORE_ID_MAP` (internalId → Sofascore ID)

---

## 5. VERİ ÇEKERKEN DİKKAT EDİLMESİ GEREKENLER

### 5.1 Sofascore API Kuralları

| Kural | Detay |
|-------|-------|
| **Domain** | `www.sofascore.com/api/v1/` — `api.sofascore.com` **KULLANMA** |
| **CDN** | `https://img.sofascore.com/api/v1/player/{id}/image` — Oyuncu fotoğrafı |
| **Koordinat Sistemi** | 0-100 percentage grid. SVG `viewBox 680x440` ile eşlenir |
| **Image Loading** | Next.js `<Image unoptimized>` kullan → WAF bypass |
| **Player ID** | Sofascore numeric ID (ör: 233114) — legacy UUID'den farklı |
| **Overwrite** | `enrichWithSofascore()` **tüm key'leri overwrite eder** (shallow merge değil) |

### 5.2 Mock Data (`.scraped/`) Kuralları

| Kural | Detay |
|-------|-------|
| **Dizin** | `.scraped/{sofascoreId}/` — her oyuncu kendi alt dizininde |
| **Önemli** | `.scraped/` **repo'ya commit edilir** → Vercel CI'da kullanılabilir |
| **Vercel** | `next.config.ts` → `outputFileTracingIncludes` ile `.scraped/**` bundle'a dahil |
| **Events** | `.scraped/{id}/events/{eventId}/` altında `statistics.json`, `heatmap.json`, `shotmap.json` |
| **Sofascore enrichment olmazsa** | Tüm advanced metrics/detailedStats boş kalır |
| **Dosya bozulursa** | try/catch ile korunur; hatalı dosya atlanır |

### 5.3 Supabase Kuralları

| Kural | Detay |
|-------|-------|
| **Connection** | `createClient()` → `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| **SSR Cookie** | `@supabase/ssr` ile Server Component uyumlu cookie yönetimi |
| **Fallback** | Supabase bağlantısı yoksa veya sorgu hatalıysa → `loadMockById()` |
| **View** | `v_report_full` — tüm join'leri tek satırda döndüren view |
| **JSONB Parse** | `club_history`, `national_team`, `season_stats` vb. JSONB alanları `safeJsonArray()` ile parse edilir |

### 5.4 Metrik Hesaplama Kuralları

| Kural | Detay |
|-------|-------|
| **Benchmark Range** | Her metrik için `BENCHMARKS` tablosu: `[min, max]` → percentile hesaplama |
| **Detailed Map** | `DETAILED_MAP` → raw Sofascore key'lerini grid-expected key'lere eşler |
| **Advanced Config** | `ADVANCED_CONFIG` → raw key'leri advancedMetrics'e eşler |
| **Pozisyon Filtreleme** | GK metrikleri sadece GK için, outfield metrikler sadece outfield için |
| **Null Safety** | Grid helper'ları (`amNum`, `amObj`, `t`) eksik metrikte `0` veya `null` döndürür |
| **Per90** | Tüm metrikler 90 dakikaya normalize edilir (totalMinutes > 0 ise) |

### 5.5 UI / CSS Kuralları

| Kural | Değer |
|-------|-------|
| **Dil** | Türkçe (tüm etiketler, badge'ler, başlıklar) |
| **Navy** | `#141C3A` |
| **Green** | `#1B8A44` |
| **Dark Banner** | `#0F172A` |
| **Grid** | `#E2E8F0` |
| **Heatmap Orange** | `#FF6B35` |
| **Goal Red** | `#DC3545` |
| **Warning Orange** | `#FF9800` |
| **Sayfa Boyutu** | 210mm × 297mm (A4) |
| **Padding** | `14px 22px 10px` |
| **Font** | Inter (Google Fonts) |
| **Framework** | Tailwind v4 (`@import "tailwindcss"`) |
| **Print CSS** | `@page { size: A4; margin: 0 }` — Playwright printBackground ile uyumlu |

### 5.6 Önemli Teknik Uyarılar

| Uyarı | Açıklama |
|-------|----------|
| **`output: "standalone"`** | `next.config.ts`'de standalone output — Vercel için gerekli |
| **`serverExternalPackages: ["playwright"]`** | Playwright'ın server bundle'da dışlanması |
| **`outputFileTracingIncludes`** | `.scraped/**` dosyalarının production bundle'a dahil edilmesi |
| **`remotePatterns`** | `img.sofascore.com` için image remote pattern izni |
| **Turbopack** | Next.js 16 varsayılan builder — `next build` ile kullanılır |
| **middleware.ts** | `/api/render` route'unda API Key + timestamp auth |
| **HMAC** | `/api/render` endpoint'inde opsiyonel HMAC SHA-256 payload integrity |

---

## 6. PROJE AĞACI

```
scout-v4/
│
├── AGENTS.md                          # OpenCode İşletim Sözleşmesi (112 satır)
│   # 10 temel ilke, 15 state'li durum makinesi, workflow, plan onayı,
│   # definition of done, tool güvenliği, scout-v4 proje kuralları
│
├── opencode.jsonc                     # OpenCode yapılandırması (66 satır)
│   # Talimat: .opencode/policies/*, .opencode/contracts/README.md
│   # İzinler: read allow/deny, edit ask, bash allow/deny listeleri
│   # Güvenlik: .env, .pem, .key, secrets deny; rm -rf, force push deny
│
├── .opencode/                         # OpenCode Production Agent Harness
│   ├── agents/                        # 7 agent tanımı
│   │   ├── orchestrator.md            # Ana workflow yöneticisi. State geçişlerini yönetir,
│   │   │                              #   doğru aşamada doğru agent'ı çağırır. Plan onayı
│   │   │                              #   olmadan implementation çağırmaz.
│   │   ├── repo-scout.md              # Repository keşfi. Salt-okunur; dosya, sembol,
│   │   │                              #   mimari, komut ve risk gerçeklerini çıkarır.
│   │   ├── principal-architect.md     # Plan üretimi. Discovery üzerinden scope-kilitli,
│   │   │                              #   test edilebilir plan hazırlar. Kod yazmaz.
│   │   ├── implementation-engineer.md # Kod uygulama. Onaylı planı minimum diff ile uygular.
│   │   │                              #   Plan scope'u dışına çıkmaz.
│   │   ├── test-engineer.md           # Doğrulama. Lint/typecheck/build/test koşturur,
│   │   │                              #   evidence ledger üretir.
│   │   ├── security-reviewer.md       # Güvenlik incelemesi. Auth, injection, secret sızıntısı,
│   │   │                              #   dependency risk, Sofascore/OData güvenliği.
│   │   └── final-auditor.md           # Final audit. Plan, diff, verification, security
│   │                                  #   çapraz kontrol → PASS/BLOCKED kararı.
│   │
│   ├── policies/                      # 7 policy dosyası
│   │   ├── operating-policy.md        # İnsan onayı zorunluluğu, çakışma çözümü,
│   │   │                              #   repository gerçekleri için kanıt kuralı
│   │   ├── diff-policy.yaml           # max 12 dosya, 600 satır ekleme, 300 satır silme
│   │   ├── quality-gates.yaml         # lint (next lint), typecheck (tsc --noEmit),
│   │   │                              #   build (npm run build) → blocking gates
│   │   ├── context-policy.yaml        # L0-L6 context katmanları tanımı
│   │   ├── model-routing.yaml         # Her aşama için model önerileri
│   │   ├── retry-policy.yaml          # Hata sınıflarına göre retry bütçesi
│   │   └── tool-permissions.yaml      # Dosya/shell/network izin kuralları
│   │
│   ├── contracts/                     # 5 JSON Schema + README
│   │   ├── README.md                  # Sözleşme dokümantasyonu
│   │   ├── discovery.schema.json      # Keşif çıktısı: status, stack, commands, facts
│   │   ├── plan.schema.json           # Plan: objective, scope, steps, acceptance_criteria
│   │   ├── approval.schema.json       # Onay: plan_id, plan_sha256, approved_by=human
│   │   ├── verification-result.schema.json  # Doğrulama: gates, exit_code, duration
│   │   └── audit-result.schema.json   # Audit: scope/approval/verification/security PASS
│   │
│   ├── commands/                      # 10 komut tanımı
│   │   ├── inspect.md                 # repo-scout → repository keşfi
│   │   ├── plan.md                    # principal-architect → plan üretimi
│   │   ├── approve-plan.md            # orchestrator → onay + SHA-256
│   │   ├── implement.md               # implementation-engineer → kod yazma
│   │   ├── verify.md                  # test-engineer → quality gates
│   │   ├── security-review.md         # security-reviewer → güvenlik incelemesi
│   │   ├── audit.md                   # final-auditor → final kontrol
│   │   ├── repair.md                  # orchestrator → hata düzeltme
│   │   ├── release-gate.md            # orchestrator → release readiness
│   │   └── benchmark.md               # orchestrator → benchmark ölçümü
│   │
│   ├── scripts/                       # 8 Python script
│   │   ├── common.py                  # Paylaşılan araçlar: JSON I/O, SHA-256, git helpers
│   │   ├── bootstrap.py               # package.json'dan kalite komutlarını tespit
│   │   ├── approve_plan.py            # İnsan onayı kaydı + SHA-256 hash
│   │   ├── validate_approval.py       # Onay geçerlilik kontrolü
│   │   ├── set_state.py               # Workflow state geçişlerini doğrulama
│   │   ├── run_quality_gates.py       # Kalite kapılarını çalıştırma
│   │   ├── enforce_diff_policy.py     # Değişiklikleri plan scope'uyla karşılaştırma
│   │   └── release_gate.py            # Release readiness kontrolü
│   │
│   ├── skills/                        # 6 skill prosedürü
│   │   ├── repository-discovery/      # Repository keşif prosedürü
│   │   ├── architecture-planning/     # Mimari planlama prosedürü
│   │   ├── implementation-protocol/   # Uygulama protokolü
│   │   ├── testing-strategy/          # Test stratejisi (scout-v4 gates)
│   │   ├── security-review/           # Güvenlik inceleme prosedürü
│   │   └── diff-auditing/             # Diff denetim prosedürü
│   │
│   ├── state/                         # Workflow state
│   │   ├── workflow-state.json        # Mevcut durum: DISCOVERY_PENDING
│   │   └── approved-plan.json         # Onaylı plan template'i
│   │
│   ├── evidence/                      # Kanıt ledger
│   │   ├── evidence-ledger.jsonl      # Boş (henüz kayıt yok)
│   │   ├── audit-result.json          # Audit: BLOCKED
│   │   └── verification-result.json   # Verification: BLOCKED
│   │
│   ├── templates/                     # Örnek sözleşmeler
│   │   ├── discovery.example.json     # Discovery örnek çıktı
│   │   └── plan.example.json          # Plan örnek çıktı
│   │
│   ├── benchmarks/                    # Benchmark sistemi
│   │   ├── scoring.yaml               # Ağırlıklı puanlama matrisi
│   │   ├── tasks/example-task.json    # Örnek benchmark görevi
│   │   └── results/.gitkeep           # Sonuç dizini
│   │
│   └── .gitignore                     # __pycache__, *.pyc, *.tmp ignore
│
├── .env                               # Gerçek env (repo'da var, .gitignore'a eklenmemiş)
├── .env.local.example                 # Örnek env: SUPABASE_URL, ANON_KEY, SCOUT_API_KEY, HMAC_SECRET
│
├── .gitignore                         # node_modules, .env, .next, .vercel, playwright
│
├── package.json                       # Next.js 16, React 19, Recharts 3, Playwright 1.62
│   # Scripts: dev, build, start, lint
│   # Dependencies: @supabase/ssr, playwright, playwright-extra, recharts
│   # DevDeps: @playwright/test, tailwindcss v4, typescript 5
│
├── next.config.ts                     # standalone output, serverExternalPackages,
│   #   remotePatterns (img.sofascore.com), outputFileTracingIncludes (.scraped/)
│
├── tsconfig.json                      # strict mode, bundler moduleResolution,
│   #   @/ → ./src/* path alias, ES2017 target
│
│
├── src/                               # Kaynak kodu
│   │
│   ├── app/                           # Next.js App Router
│   │   ├── layout.tsx                 # Root layout: Inter font, Turkish meta, antialiased
│   │   ├── globals.css                # Tailwind import, print CSS (@page A4 margin:0),
│   │   │                              #   screen/print media queries
│   │   ├── page.tsx                   # Ana sayfa (Next.js splash)
│   │   │
│   │   ├── reports/
│   │   │   └── [id]/
│   │   │       └── page.tsx           # Rapor sayfası. serializeReport(id) ile veri çeker,
│   │   │           #   dynamic route. Hata durumunda "Rapor Bulunamadı" gösterir.
│   │   │           #   Render: Page1 + Page2 bileşenlerini yan yana koyar.
│   │   │
│   │   └── api/
│   │       └── render/
│   │           └── route.ts           # POST /api/render. Playwright chromium ile PDF/PNG üretir.
│   │               #   HMAC SHA-256 payload integrity. timestamp replay koruması.
│   │               #   CORS: sadece localhost:3000. networkidle bekleme.
│   │
│   ├── middleware.ts                  # /api/render route'unda API Key + timestamp auth
│   │
│   ├── types/
│   │   └── report.ts                  # 279 satır — Tüm DTO'lar (PlayerDataJson ve alt tipleri)
│   │       # PlayerDataJson: 40+ alan (playerId, name, stats, radarScores, heatmap,
│   │       #   shotmap, trophies, transfers, contract, qaStatus, vs.)
│   │       # Alt tipler: Contract, Stats, SeasonStat, ClubHistoryItem, NationalTeamItem,
│   │       #   FinancialAnalysis, AdvancedMetrics, DetailedStats, HeatmapPoint,
│   │       #   ShotmapPoint, PositionPlayed, RoleFitItem, TransferItem, vb.
│   │
│   ├── lib/                           # Yardımcı kütüphaneler
│   │   ├── serialize-report.ts        # 797 satır — ANA VERİ SERİALIZER.
│   │   │   # serializeReport(id) → Supabase'den veya mock'tan PlayerDataJson üretir.
│   │   │   # buildMockFromScraped() → .scraped/ dosyalarından komple PlayerDataJson inşa eder.
│   │   │   # enrichWithSofascore() → builAdvancedMetrics() sonuçlarını overwrite eder.
│   │   │   # SOFASCORE_PLAYERS → 4 oyuncu profili. MOCK_FILE_MAP → legacy UUID mapping.
│   │   │
│   │   ├── data/
│   │   │   ├── mock-fetcher.ts        # 81 satır. loadLatestMatches() → son 5 maçın
│   │   │   │                          #   heatmap/shotmap/statistics verisini .scraped/ events/ dizininden okur.
│   │   │   │                          #   SOFASCORE_ID_MAP ile internalId → Sofascore ID bridge.
│   │   │   └── stats-aggregator.ts    # 440 satır. aggregateMatchStats() → per90/totals/peaks hesaplar.
│   │   │       # buildAdvancedMetrics() → DETAILED_MAP + ADVANCED_CONFIG + computed metrikler.
│   │   │       # BENCHMARKS: her metrik için [min, max] → percentile estimate.
│   │   │       # Pozisyon bazlı filtreleme (GK vs outfield).
│   │   │
│   │   ├── scraping/
│   │   │   ├── sofascore-interceptor.ts  # 115 satır. Playwright network interceptor.
│   │   │   │   # page.on('response') → Sofascore API call'larını sınıflandırır.
│   │   │   │   # classifyEndpoint(): statistics, heatmap, shotmap, characteristics,
│   │   │   │   #   events, season, unknown. saveToDisk() → .scraped/{id}/ altına kaydeder.
│   │   │   └── types/
│   │   │       └── sofascore.ts       # 186 satır. Tüm Sofascore API response DTO'ları.
│   │   │           # SofascorePlayerResponse, SofascoreHeatmapResponse,
│   │   │           # SofascoreShotmapResponse, SofascoreEventResponse,
│   │   │           # SofascoreCharacteristicsResponse, vb.
│   │   │
│   │   └── supabase/
│   │       ├── client.ts              # 9 satır. Browser client (createBrowserClient)
│   │       ├── server.ts              # 33 satır. Server client (createServerClient + cookie)
│   │       └── types.ts               # 446 satır. Database tipleri.
│   │           # scouts, players, reports, contracts, metric_groups/definitions,
│   │           # radar_scores, club_history, national_team_history, mv_history,
│   │           # injury_history, trophies, season_stats, player_traits, actions,
│   │           # shotmap, heatmap. v_report_full view. Provider mapping sistemi.
│   │
│   ├── components/
│   │   └── report/
│   │       ├── Page1.tsx              # 117 satır. Rapor 1. sayfa.
│   │       │   # Row 1: PlayerPhoto + kimlik + skor + PositionMap
│   │       │   # Row 2: BlackDataBar (12 metrik)
│   │       │   # Row 3: EnhancedRadar + RoleFit + TrophiesList + HorizontalNationalTeam
│   │       │   # Row 4: CareerTimeline + Footer
│   │       │
│   │       ├── Page2.tsx              # 162 satır. Rapor 2. sayfa.
│   │       │   # Row 0: MetricGridFactory (pozisyona göre grid)
│   │       │   # Row 1: GradientHeatmap + GKSaveMap + Shotmap
│   │       │   # Row 2: PassNetwork + 3 DonutChart (pas/şut/mücadele)
│   │       │   # Row 3: SeasonStatsTable + TransferHistoryTable + ContractCard
│   │       │
│   │       ├── PageHeader.tsx         # 26 satır. Sayfa üst bilgisi (rapor ID, sayfa no)
│   │       ├── Page3.tsx              # Eski sayfa 3 (kullanılmıyor, korunuyor)
│   │       ├── Page4.tsx              # Eski sayfa 4 (kullanılmıyor, korunuyor)
│   │       │
│   │       ├── viz/                   # 24 görselleştirme bileşeni
│   │       │   ├── PlayerPhoto.tsx    # Next.js Image + SVG silhouette fallback
│   │       │   ├── FlagBadge.tsx      # Ülke kısaltma pill'i (TR/IT/AR)
│   │       │   ├── ClubLogo.tsx       # Kulüp logosu (Sofascore CDN)
│   │       │   ├── EnhancedRadar.tsx  # Recharts RadarChart + lig ortalaması overlay
│   │       │   ├── ScoreRadar.tsx     # Alternatif radar (kullanılmıyor olabilir)
│   │       │   ├── PositionMap.tsx    # SVG pitch + pozisyon dağılım çubukları
│   │       │   ├── RoleFit.tsx        # Rol uyumu progress bar'ları
│   │       │   ├── CareerTimeline.tsx # Kulüp kronolojisi + kariyer toplam
│   │       │   ├── BlackDataBar.tsx   # 12 metrikli koyu bar
│   │       │   ├── GradientHeatmap.tsx# Canvas-based Gaussian heatmap
│   │       │   ├── Heatmap.tsx        # SVG-based heatmap (FootballPitch)
│   │       │   ├── Shotmap.tsx        # Şut haritası (FootballPitch)
│   │       │   ├── GKSaveMap.tsx      # Kaleci kurtarış haritası
│   │       │   ├── PassNetwork.tsx    # Pas ağı görselleştirmesi
│   │       │   ├── PassMap.tsx        # Alternatif pas haritası
│   │       │   ├── DonutChart.tsx     # Recharts donut chart
│   │       │   ├── TrophiesList.tsx   # Kupa listesi
│   │       │   ├── HorizontalNationalTeam.tsx  # Milli takım level badge'leri + bağlantı çizgisi
│   │       │   ├── NationalTeamStats.tsx       # Milli takım istatistikleri
│   │       │   ├── SeasonStatsTable.tsx        # Sezon istatistik tablosu
│   │       │   ├── TransferHistoryTable.tsx    # Transfer geçmişi tablosu
│   │       │   ├── ContractCard.tsx  # Kontrat detay kartı
│   │       │   ├── SimilarPlayers.tsx # Benzer oyuncular
│   │       │   └── FooterSources.tsx # Veri kaynağı logo'ları + QA badge'leri
│   │       │
│   │       ├── factories/             # Factory bileşenleri
│   │       │   ├── Card.tsx           # Grid kart wrapper
│   │       │   ├── MetricGridFactory.tsx  # Pozisyona göre doğru grid'i seçer
│   │       │   ├── MetricRow.tsx      # StatRow + PercentBar alt bileşenleri
│   │       │   ├── HeroFactory.tsx    # Eski factory (kullanılmıyor)
│   │       │   └── VizSwitcher.tsx    # Eski viz switcher (kullanılmıyor)
│   │       │
│   │       ├── grids/                 # Pozisyon bazlı metrik grid'leri
│   │       │   ├── GKAdvancedGrid.tsx  # Kaleci grid'i (124 satır)
│   │       │   │   # 3 kolon: Şut Çıkarma, Dağıtım, Fiziksel
│   │       │   │   # PSxG+/-, Kurtarış %, Penaltı %, Pas İsabet %,
│   │       │   │   # Uzun Top %, Orta Toplama %, Sweeper, Maks Hız
│   │       │   ├── DefensiveGrid.tsx  # Stoper grid'i
│   │       │   ├── AttackingGrid.tsx  # Forvet grid'i
│   │       │   └── WideGrid.tsx       # Kanat grid'i
│   │       │
│   │       ├── ActionScatter.tsx       # Aksiyon scatter grafiği
│   │       ├── GoalFrameScatter.tsx    # Gol kare dağılımı
│   │       ├── MvChart.tsx             # Piyasa değeri chart'ı
│   │       └── pitch/
│   │           └── FootballPitch.tsx   # SVG futbol sahası (680x440 viewBox)
│   │
│   └── .DS_Store                      # macOS metadata
│
│
├── .scraped/                          # Sofascore API snapshot'ları (COMMIT EDİLİR)
│   ├── 233114/                        # Mauro Icardi (FW)
│   │   ├── characteristics-*.json     # Yetenek profili (attacking/defending/technical...)
│   │   ├── events-*.json              # Maç listesi + playedForTeamMap
│   │   ├── season-*.json              # Sezon turnuva bilgisi
│   │   ├── statistics-*.json          # Kariyer istatistikleri + milli takım
│   │   └── events/
│   │       ├── 14109758/              # Maç event ID
│   │       │   ├── statistics.json    # Maç istatistikleri (goals, assists, xG, saves...)
│   │       │   ├── heatmap.json       # Isı haritası koordinatları
│   │       │   └── shotmap.json       # Şut haritası koordinatları
│   │       ├── 14109767/
│   │       ├── 14566935/
│   │       ├── 15138459/
│   │       └── 15326124/
│   │
│   ├── 566102/                        # Davinson Sánchez (CB)
│   │   ├── characteristics-*.json
│   │   ├── events-*.json
│   │   ├── season-*.json
│   │   ├── statistics-*.json
│   │   └── events/
│   │       ├── 14109789/
│   │       ├── 14109796/
│   │       ├── 14109800/
│   │       ├── 14566665/
│   │       └── 15452736/
│   │
│   ├── 824509/                        # Gianluigi Donnarumma (GK)
│   │   ├── characteristics-*.json
│   │   ├── events-*.json
│   │   ├── season-*.json
│   │   ├── statistics-*.json
│   │   └── events/
│   │       ├── 14025116/
│   │       ├── 14025149/
│   │       ├── 14025173/
│   │       ├── 14566665/
│   │       └── 15247041/
│   │
│   └── 904096/                        # Barış Alper Yılmaz (WING)
│       ├── characteristics-*.json
│       ├── events-*.json
│       ├── season-*.json
│       ├── statistics-*.json
│       └── events/
│           ├── 14109777/
│           ├── 14109796/
│           ├── 14109800/
│           ├── 14566665/
│           └── 14566935/
│
│
├── tests/                             # Test dosyaları
│   └── e2e/
│       ├── playwright.config.ts       # Playwright config: chromium, baseURL localhost:3000
│       ├── fixtures/
│       │   └── expected-values.ts     # 4 oyuncu için beklenen metrik değerleri
│       └── specs/
│           └── report-data.spec.ts    # E2E test: her oyuncu için metrik değer doğrulama
│
│
└── tailwind.config.ts                 # Tailwind v4 yapılandırması (minimal)
```

---

## 7. SİSTEM MİMARİSİ

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                               NEXT.JS 16 APP ROUTER                               │
│                                                                                    │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────────────┐         │
│  │    / (Ana)   │  │ /reports/[id]    │  │ /api/render (POST)           │         │
│  │   page.tsx   │  │  page.tsx        │  │  route.ts                    │         │
│  └──────┬───────┘  └───────┬──────────┘  └──────────────┬───────────────┘         │
│         │                  │                             │                          │
│         │          ┌───────▼──────────┐          ┌───────▼───────────────┐          │
│         │          │  serializeReport │          │  Playwright chromium  │          │
│         │          │  (id)            │          │  PDF/PNG Render       │          │
│         │          └───────┬──────────┘          └───────────────────────┘          │
│         │                  │                                                         │
│         │         ┌────────▼────────┐                                               │
│         │         │  Supabase       │     ┌──────────────────┐                      │
│         │         │  v_report_full  │─────│ fallback: mock   │                      │
│         │         └─────────────────┘     │ .scraped/ dizini │                      │
│                                           └────────┬─────────┘                      │
│                                                    │                                │
│                    ┌───────────────────────────────▼──────────────────────────┐     │
│                    │               PlayerDataJson DTO                          │     │
│                    │  { playerId, name, stats, radarScores, heatmap, shotmap, │     │
│                    │    trophies, transfers, contract, qaStatus, ... }        │     │
│                    └───────────────────────────────┬──────────────────────────┘     │
│                                                    │                                │
│         ┌──────────────────────────────────────────▼──────────────────────────────┐│
│         │              React Bileşen Ağacı                                        ││
│         │                                                                         ││
│         │  ┌────────────────────── Page1 ──────────────────────┐                  ││
│         │  │  ┌──────────┐ ┌───────────────┐ ┌──────────────┐ │                  ││
│         │  │  │ Player   │ │  Identity     │ │  PositionMap │ │                  ││
│         │  │  │ Photo    │ │  + Score      │ │              │ │                  ││
│         │  │  └──────────┘ └───────────────┘ └──────────────┘ │                  ││
│         │  │  ┌──────────────── BlackDataBar ────────────────┐ │                  ││
│         │  │  │   Maç/Dk/Gol/Asist/xG/Şut%/Pas%/Müc.%/Hava%│ │                  ││
│         │  │  └──────────────────────────────────────────────┘ │                  ││
│         │  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌─────────────────┐ │                  ││
│         │  │  │Radar │ │Roles │ │Kupalar│ │ Milli Takım     │ │                  ││
│         │  │  └──────┘ └──────┘ └──────┘ └─────────────────┘ │                  ││
│         │  │  ┌────────────── CareerTimeline ─────────────┐   │                  ││
│         │  │  └───────────────────────────────────────────┘   │                  ││
│         │  │  ┌───────────── FooterSources ────────────────┐  │                  ││
│         │  └───────────────────────────────────────────────────┘                  ││
│         │                                                                         ││
│         │  ┌────────────────────── Page2 ──────────────────────┐                  ││
│         │  │  ┌────────── MetricGridFactory (pozisyona göre) ─┐│                  ││
│         │  │  │  GKAdvancedGrid / DefensiveGrid / Attacking / ││                  ││
│         │  │  └───────────────────────────────────────────────┘│                  ││
│         │  │  ┌──────────┐ ┌──────────┐ ┌──────────┐         │                  ││
│         │  │  │Heatmap   │ │GK Save   │ │Shotmap   │         │                  ││
│         │  │  └──────────┘ └──────────┘ └──────────┘         │                  ││
│         │  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌─────────┐        │                  ││
│         │  │  │Pass  │ │Donut │ │Donut │ │ Donut   │        │                  ││
│         │  │  │Network│ │(Pas) │ │(Şut) │ │(Mücadele)│        │                  ││
│         │  │  └──────┘ └──────┘ └──────┘ └─────────┘        │                  ││
│         │  │  ┌──────┐ ┌──────────┐ ┌──────────┐           │                  ││
│         │  │  │Season│ │Transfer  │ │Contract  │           │                  ││
│         │  │  │Stats │ │History   │ │Card      │           │                  ││
│         │  │  └──────┘ └──────────┘ └──────────┘           │                  ││
│         │  │  ┌───────────── FooterSources ────────────────┐│                  ││
│         │  └───────────────────────────────────────────────────┘                  ││
│         └─────────────────────────────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────────────┐
│                            VERİ KATMANI                                           │
│                                                                                    │
│  ┌─────────────────┐  ┌─────────────────────┐  ┌────────────────────────┐         │
│  │ serialize-report │  │ stats-aggregator.ts │  │ mock-fetcher.ts        │         │
│  │ .ts              │  │                     │  │                        │         │
│  │                  │  │ aggregateMatchStats()│  │ loadLatestMatches()    │         │
│  │ buildMockFrom-   │  │ buildAdvancedMetrics│  │  → son 5 maç heatmap/  │         │
│  │ Scraped()        │  │                     │  │    shotmap/statistics  │         │
│  │ enrichWith-      │  │ DETAILED_MAP:       │  │                        │         │
│  │ Sofascore()      │  │   raw key → grid    │  │ SOFASCORE_ID_MAP:      │         │
│  │                  │  │ ADVANCED_CONFIG:    │  │   internalId → numeric │         │
│  │ SOFASCORE_       │  │   raw → advanced    │  │                        │         │
│  │ PLAYERS: 4 profil│  │ BENCHMARKS: [min,max]│  └────────────────────────┘         │
│  └─────────────────┘  └─────────────────────┘                                      │
│                                                                                    │
│  ┌────────────────────────────────────────────────────────────────────┐             │
│  │                      .scraped/ (Dosya Sistemi)                    │             │
│  │  {sofascoreId}/                                                    │             │
│  │    ├── characteristics-*.json  → radar skorları                    │             │
│  │    ├── events-*.json           → maç listesi + playedForTeamMap    │             │
│  │    ├── season-*.json           → turnuva/liga bilgisi              │             │
│  │    ├── statistics-*.json       → kariyer istatistikleri            │             │
│  │    └── events/{eventId}/                                          │             │
│  │          ├── statistics.json   → maç metrikleri (goals, xG, saves) │             │
│  │          ├── heatmap.json      → ısı haritası koordinatları        │             │
│  │          └── shotmap.json      → şut haritası koordinatları        │             │
│  └────────────────────────────────────────────────────────────────────┘             │
│                                                                                    │
│  ┌────────────────────────────────────────────────────────────────────┐             │
│  │  Supabase (Opsiyonel, production)                                  │             │
│  │  v_report_full view: 365 sütun, tüm join'ler tek satırda           │             │
│  │  Tablolar: scouts, players, reports, contracts, metrics,           │             │
│  │    club_history, national_team, mv_history, trophies, shotmap,     │             │
│  │    heatmap, season_stats, player_traits, actions                   │             │
│  └────────────────────────────────────────────────────────────────────┘             │
└────────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────────────┐
│                         SCRAPING KATMANI                                           │
│                                                                                    │
│  ┌──────────────────────────────────────────────────────────────────────┐          │
│  │  SofascoreInterceptor (src/lib/scraping/sofascore-interceptor.ts)   │          │
│  │                                                                      │          │
│  │  1. Playwright page.on('response') → dinle                            │          │
│  │  2. www.sofascore.com/api/v1/ → regex eşleştir                       │          │
│  │  3. classifyEndpoint(): statistics/heatmap/shotmap/characteristics/   │          │
│  │     events/season/unknown                                             │          │
│  │  4. extractPlayerId(): URL'den numeric ID çıkar                      │          │
│  │  5. saveToDisk(): .scraped/{playerId}/{type}-{timestamp}.json        │          │
│  │  6. onIntercept callback (opsiyonel)                                  │          │
│  └──────────────────────────────────────────────────────────────────────┘          │
│                                                                                    │
│  ┌──────────────────────────────────────────────────────────────────────┐          │
│  │  Sofascore API Endpoint'leri (www.sofascore.com)                     │          │
│  │                                                                      │          │
│  │  GET /api/v1/player/{id}                          → profil           │          │
│  │  GET /api/v1/player/{id}/statistics/seasons        → sezonlar        │          │
│  │  GET /api/v1/player/{id}/characteristics           → yetenek profili │          │
│  │  GET /api/v1/player/{id}/attribute-overviews       → alternatif attr │          │
│  │  GET /api/v1/player/{id}/events/last/{n}           → son n maç      │          │
│  │  GET /api/v1/event/{eid}/player/{id}/statistics   → maç istatistiği  │          │
│  │  GET /api/v1/event/{eid}/player/{id}/heatmap       → ısı haritası    │          │
│  │  GET /api/v1/event/{eid}/shotmap/player/{id}       → şut haritası    │          │
│  └──────────────────────────────────────────────────────────────────────┘          │
└────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 8. ÇALIŞTIRMA / GELİŞTİRME / DEPLOY

### 8.1 Geliştirme

```bash
# Bağımlılıkları yükle
npm install

# Geliştirme sunucusu
npm run dev        # → http://localhost:3000

# Raporu görüntüle
# localhost:3000/reports/233114       → Icardi
# localhost:3000/reports/566102       → Sánchez
# localhost:3000/reports/824509       → Donnarumma
# localhost:3000/reports/904096       → Barış Alper
```

### 8.2 Kalite Kapıları (Build'den önce çalıştır)

```bash
# Lint (bloklayıcı)
npm run lint                          # next lint --max-warnings 0

# TypeScript kontrol (bloklayıcı)
npx tsc --noEmit

# Build (bloklayıcı)
npm run build                         # Turbopack ile production build

# E2E Test
cd tests/e2e && npx playwright test   # 4 oyuncu metrik doğrulaması
```

### 8.3 Deploy

```bash
# Vercel'e production deploy
npx vercel --prod

# Canlı URL
# https://scout-v4-nu.vercel.app
```

### 8.4 PDF/PNG Render (API)

```bash
curl -X POST http://localhost:3000/api/render \
  -H "Content-Type: application/json" \
  -d '{"reportId":"233114","outputFormat":"pdf"}' \
  --output report.pdf
```

**API Auth (opsiyonel):** `SCOUT_API_KEY` ve `HMAC_SECRET` env değişkenleri ile:
```bash
curl -X POST http://localhost:3000/api/render \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk_test_fsrs_v8_2026" \
  -H "x-timestamp: $(date +%s)" \
  -d '{"reportId":"233114","outputFormat":"pdf"}' \
  --output report.pdf
```

### 8.5 Scraping (Yeni Oyuncu Ekleme)

```bash
# Playwright script ile Sofascore'u ziyaret et
# Interceptor otomatik tüm API yanıtlarını .scraped/{id}/ altına kaydeder
#
# Manuel yapılması gerekenler:
# 1. SOFASCORE_PLAYERS'a yeni oyuncu profili ekle (serialize-report.ts)
# 2. SOFASCORE_ID_MAP'e mapping ekle (stats-aggregator.ts, mock-fetcher.ts)
# 3. Test fixture'larına beklenen değerleri ekle
```

---

## 9. ENVIRONMENT VARIABLES

| Değişken | Zorunlu | Açıklama |
|----------|---------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Mock çalışıyorsa hayır | Supabase proje URL'i |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Mock çalışıyorsa hayır | Supabase anon key |
| `SCOUT_API_KEY` | Hayır (opsiyonel auth) | `/api/render` için API Key |
| `HMAC_SECRET` | Hayır (opsiyonel auth) | `/api/render` için HMAC SHA-256 secret |

**.env.local.example** içeriği:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SCOUT_API_KEY=sk_test_fsrs_v8_2026
HMAC_SECRET=hmac_secret_fsrs_v8_change_in_production
```

---

## 10. ÖNEMLİ DOSYALAR VE YAPILAR REFERANSI

### 10.1 Veri Akışının Kilit Dosyaları

| Dosya | Rolü |
|-------|------|
| `src/app/reports/[id]/page.tsx` | Giriş noktası: HTTP request → `serializeReport(id)` → React render |
| `src/lib/serialize-report.ts` | **En kritik dosya.** Veri kaynağını seçer (Supabase vs mock), PlayerDataJson inşa eder, Sofascore enrichment yapar |
| `src/lib/data/stats-aggregator.ts` | Maç bazlı istatistik dosyalarından advanced metrics hesaplar |
| `src/lib/data/mock-fetcher.ts` | `.scraped/` events dizinindeki heatmap/shotmap/statistics dosyalarını okur |
| `src/lib/scraping/sofascore-interceptor.ts` | Playwright ile Sofascore API yanıtlarını yakalama |
| `src/types/report.ts` | Tüm DTO'ların merkezi tanımı |

### 10.2 Görsel Bileşenlerin Kilit Dosyaları

| Dosya | Görselleştirme Türü |
|-------|---------------------|
| `GradientHeatmap.tsx` | Canvas-based Gauss ısı haritası (680×440 pitch) |
| `EnhancedRadar.tsx` | Recharts RadarChart + lig ortalaması overlay |
| `CareerTimeline.tsx` | Kulüp kronolojisi + kariyer toplam mini-grid |
| `BlackDataBar.tsx` | 12 metrikli koyu bar (Maç/Dk/Gol/Asist/xG/vb.) |
| `DonutChart.tsx` | Recharts donut chart (pas/şut/mücadele dağılımı) |
| `HorizontalNationalTeam.tsx` | Milli takım level badge'leri + bağlantı çizgisi |
| `PlayerPhoto.tsx` | Next.js Image + GK/outfield SVG silhouette fallback |
| `GKAdvancedGrid.tsx` | Kaleciye özel 3 kolonlu ileri nesil metrik grid |

### 10.3 OpenCode Agent Harness Kullanımı

Bu proje, **scoutcard-v2** projesindeki Production Agent Harness yapısının aynısını kullanır. Her görev şu state machine'den geçer:

```
DISCOVERY_PENDING → DISCOVERY_COMPLETE → PLAN_PENDING → PLAN_READY
→ PLAN_APPROVED → IMPLEMENTATION_IN_PROGRESS → IMPLEMENTATION_COMPLETE
→ VERIFICATION_IN_PROGRESS → AUDIT_PENDING → RELEASE_READY → DONE

Hata durumları: VERIFICATION_FAILED → REPAIR_IN_PROGRESS → IMPLEMENTATION_COMPLETE
                 AUDIT_FAILED → REPAIR_IN_PROGRESS
                 BLOCKED → DISCOVERY_PENDING veya PLAN_PENDING
```

**Temel workflow:**
1. `inspect` → repo-scout: repository keşfi + discovery contract
2. `plan` → principal-architect: scope-kilitli plan
3. `approve-plan` → orchestrator: insan onayı + SHA-256
4. `implement` → implementation-engineer: kod uygulama
5. `verify` → test-engineer: lint + typecheck + build gates
6. `security-review` → security-reviewer: güvenlik incelemesi
7. `audit` → final-auditor: çapraz kontrol → PASS/BLOCKED
8. `release-gate` → orchestrator: release readiness

Her aşama arasında **JSON sözleşmeleri** (contracts/*.schema.json) kullanılır.
Plan onayı olmadan **kesinlikle kod yazılmaz**.

---

## 11. SIK YAPILAN HATALAR VE ÇÖZÜMLERİ

| Hata | Sebep | Çözüm |
|------|-------|-------|
| Rapor 404 | Yanlış ID | Sadece 233114, 566102, 824509, 904096 geçerli |
| Fotoğraf 403 | Sofascore CDN WAF | `<Image unoptimized>` kullanılır; SVG silhouette fallback |
| Isı haritası boş | events/ dizininde heatmap.json yok | Mock data eksik; yeni scraping gerekebilir |
| Radar boş | .scraped/{id}/ altında characteristics yok | Mock data eksik |
| Build hatası | `serverExternalPackages` yanlış | `next.config.ts` kontrol et |
| Vercel deploy'da .scraped yok | `outputFileTracingIncludes` eksik | `next.config.ts` kontrol et |
| TypeScript hatası | Strict mode | Tüm nullable alanlar için optional chaining + fallback |
| Playwright timeout | Chromium indirilmemiş | `npx playwright install chromium` |
| PDF boş sayfa | networkidle bekleme yetersiz | `waitUntil: 'networkidle'` + 30s timeout |
---

## 12. PROJEYİ DEVRALMA KONTROL LİSTESİ

- [ ] `.env` dosyasını `.env.local.example`'dan oluştur
- [ ] `npm install` çalıştır
- [ ] `npm run dev` ile local'de çalıştığını doğrula
- [ ] 4 oyuncu için raporları kontrol et:
  - [ ] `/reports/233114` → Icardi (FW)
  - [ ] `/reports/566102` → Sánchez (CB)
  - [ ] `/reports/824509` → Donnarumma (GK)
  - [ ] `/reports/904096` → Barış Alper (WING)
- [ ] `npx tsc --noEmit` ile type check geçtiğini doğrula
- [ ] `npm run lint` ile lint geçtiğini doğrula
- [ ] `npm run build` ile build geçtiğini doğrula
- [ ] PDF render API'sini test et: `curl localhost:3000/api/render -d '{"reportId":"233114"}' --output test.pdf`
- [ ] Vercel'e deploy et: `npx vercel --prod`
- [ ] `.scraped/` dizinini incele, her oyuncu için events/ altında en az 3 maç olduğunu doğrula
- [ ] OpenCode state machine'ini anla: `AGENTS.md` + `.opencode/` yapısı
- [ ] `serialize-report.ts` içindeki `SOFASCORE_PLAYERS` ve `SOFASCORE_ID_MAP` mapping'lerini güncellemeyi öğren
