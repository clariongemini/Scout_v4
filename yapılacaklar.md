# 📋 SCOUT v4 — PROJE YAPILACAKLAR (ROADMAP & EXECUTION CONTRACT)

Bu dosya, **Scout v4** projesinin mevcut mimari olgunluğundan hareketle, sistemi **"2 Sayfalık Rapor Oluşturucu"** seviyesinden kurumsal **"Player Identification, Verification & Scouting System"** seviyesine taşıyacak stratejik yol haritasını (S10.8 – S22B), execution disiplinini, rollback stratejilerini, kanıt manifest standartlarını ve uygulanacak somut checkpoint'leri tanımlayan **bağlayıcı çalışma sözleşmesi ve aksiyon planıdır**.

---

## 📋 İÇİNDEKİLER
1. [Mevcut Olgunluk ve Sistem Teşhisi](#1-mevcut-olgunluk-ve-sistem-teşhisi)
2. [Global Faz Sözleşmesi ve Temel İlkeler (Governance & Invariants)](#2-global-faz-sözleşmesi-ve-temel-ilkeler-governance--invariants)
3. [Definition of Ready (DoR) & Definition of Done (DoD)](#3-definition-of-ready-dor--definition-of-done-dod)
4. [Kanıt (Evidence) Manifest Standardı ve Esasları](#4-kanıt-evidence-manifest-standardı-ve-esasları)
5. [Revize Edilmiş Önceliklendirilmiş Yol Haritası (Foundation & P0 – P3)](#5-revize-edilmiş-önceliklendirilmiş-yol-haritası-foundation--p0--p3)
6. [S10.8 & S22A — Temel Altyapı ve CI/Test Baz Çizgisi (FOUNDATION)](#6-s108--s22a--temel-altyapı-ve-citest-baz-çizgisi-foundation)
7. [S11 — Canonical Report Pipeline Integration (İLK İCRA FAZI)](#7-s11--canonical-report-pipeline-integration-i%CC%87lk-i%CC%87cra-fazi)
8. [S12 — Repository-Wide Truthfulness Audit & Isolation](#8-s12--repository-wide-truthfulness-audit--isolation)
9. [S18A & S14A — Minimum Rota Koruması ve Finansal Kontratlar](#9-s18a--s14a--minimum-rota-koruması-ve-finansal-kontratlar)
10. [S13 — Multi-Format Report & 8 Position Engine Architecture](#10-s13--multi-format-report--8-position-engine-architecture)
11. [S16 — Database Productionization (Veritabanı Üretimleşmesi)](#11-s16--database-productionization-veritabanı-üretimleşmesi)
12. [P1 Fazları — Operasyonel Ürün, Worker ve İnceleme Konsolu (S17, S18B, S20, S14B)](#12-p1-fazları--operasyonel-ürün-worker-ve-i%CC%87nceleme-konsolu-s17-s18b-s20-s14b)
13. [P2 Fazları — Analitik Metodoloji, i18n ve Erişilebilirlik (S19, S21)](#13-p2-fazları--analitik-metodoloji-i18n-ve-erişilebilirlik-s19-s21)
14. [P3 Fazları — Görsel Kanıt (PixelRAG) ve S22B Release Hardening (S15, S22B)](#14-p3-fazları--görsel-kanıt-pixelrag-ve-s22b-release-hardening-s15-s22b)

---

## 1. Mevcut Olgunluk ve Sistem Teşhisi

Projede S8–S10 aşamalarında veri kontratları, provider altyapısı, normalizasyon ve uyumluluk kapıları son derece yüksek bir mühendislik olgunluğuna ulaşmıştır. Ancak projenin genel skorunu aşağı çeken temel etken, **yeni veri motorunun ürünün gerçek rapor üretim akışına henüz bağlanmamış olmasıdır**.

```text
[Mevcut Hazırlık Değerlendirmesi]
Mimari Yön Hazırlığı                : 97/100 (Yüksek)
Faz Sıralaması Olgunluğu           : 94/100 (Yüksek)
Governance ve Doğruluk             : 98/100 (Üst Düzey)
Evidence Disiplini                 : 92/100 (Yüksek)
Rollback Güvenliği                 : 95/100 (Yüksek)
Checkpoint Uygulanabilirliği       : 90/100 (Yüksek)
------------------------------------------------
Ürün Entegrasyon Seviyesi          : Orta / Darboğazda ⚠️
Genel Planlama Skoru               : Non-Normative Planning Estimate (~94/100)
```

---

## 2. Global Faz Sözleşmesi ve Temel İlkeler (Governance & Invariants)

### 2.0. Belge Otorite Hiyerarşisi (Document Authority Hierarchy):
Bir çelişki durumunda belgenin bağlayıcılık sırası aşağıdadır:
1. `AGENTS.md` (Değişmez Güvenlik & Çalışma İlkeleri)
2. `yapılacaklar.md` (Scout v4 Execution Contract & Roadmap)
3. Taahhüt Edilmiş Faz Manifestleri (`.opencode/evidence/<phase>/<checkpoint>/manifest.json`)
4. `proje.md` (Teknik ve Mimari Genel Bakış Dokümanı)
5. Tarihsel Notlar ve Scratchpad Kayıtları

### 2.1. Checkpoint Kontrat Şablonu (Checkpoint Contract Schema):
Her checkpoint icrası öncesinde aşağıdaki kısıt ve izin parametreleri sabitlenir:

```yaml
checkpointContract:
  baselineSha: "<git-commit-sha>"
  allowedPaths: []
  forbiddenPaths: []
  networkPolicy: "NONE | READ_ONLY_APPROVED | IMPLEMENTATION_ALLOWED"
  dependencyPolicy: "NO_CHANGE | PREAPPROVED_ONLY"
  databasePolicy: "NO_CHANGE | MIGRATION_ALLOWED"
  productionSourcePolicy: "READ_ONLY | SCOPED_WRITE"
  commitPolicy: "NOT_ALLOWED | EVIDENCE_ONLY | SCOPED_IMPLEMENTATION"
  pushPolicy: "EXPLICIT_APPROVAL_REQUIRED"
```

### 2.2. Değişmez Kurallar (Cross-Phase Invariants):
1. **Provenance Asla Kaybedilmez**: Field-level kaynak bilgisi (hangi sağlayıcıdan ne zaman geldiği) projeksiyon katmanında silinemez.
2. **Bilinmeyen Veri Sıfıra Dönüştürülmez**: Bilinmeyen veya eksik sayısal değerler `0` veya `""` olarak gizlenemez; semantik olarak `null`, `UNAVAILABLE` veya `MANUAL_REVIEW_REQUIRED` işaretlenir.
3. **Uydurulmuş (Fabricated) Veri Yasağı**:
   - Kaynak kanıtı yoksa -> `null` / `UNAVAILABLE` / `MANUAL_REVIEW_REQUIRED`.
   - Kaynak kanıtı yoksa -> örnek, tahmin veya hardcoded gerçek veri KESİNLİKLE YASAKTIR.
4. **Yasa Dışı / Bot-Bypass Yasağı**:
   - Rotating residential proxies, TLS/JA3 impersonation, CAPTCHA/WAF bypass veya token extraction kesinlikle yasaktır.
   - PixelRAG bir scraper değil, görsel doğrulama (visual QA) sistemidir.
5. **AI Veri Uyduramaz**: AI metin üretimi yalnız `CanonicalPlayerDossier` üzerinden yapılır; AI hiçbir veri alanını uydurarak dolduramaz.
6. **YENİ SCRAPER ARAMASI DURDURULDU (`PAUSED`)**: S8–S10 veri motoru rapor akışına bağlanmadan yeni scraper yazılmayacaktır.

---

## 3. Definition of Ready (DoR) & Definition of Done (DoD)

### Definition of Ready (DoR - Başlama Şartları):
- [ ] Çalışma ağacı (working tree) temiz olmalı; veya önceden var olan ilgisiz değişiklikler (ör. `opencode.jsonc`) baseline manifestinde dosya yolu, SHA ve nedeni ile **known-dirty state** olarak kayıt altına alınmalıdır.
- [ ] Bağımlılık grafiği ve kaynak dosyalar (source-of-truth) tanımlanmış olmalı.
- [ ] Checkpoint kabul kriterleri netleşmiş olmalı.
- [ ] Feature flag / rollback mekanizması hazır olmalı.

### Definition of Done (DoD - Tamamlanma Şartları):
- [ ] Gerçek çalışma zamanı kanıtı (runtime evidence) üretilmiş olmalı.
- [ ] Uydurulmuş (fabricated) veri kullanımı olmadığı doğrulanmış olmalı.
- [ ] `.opencode/evidence/` manifest dosyaları eksiksiz oluşturulmuş olmalı.
- [ ] Bağımsız read-only denetim (independent audit) kritik P0/P1 checkpoint'lerinde tamamlanmış olmalı (bkz. §3.1).
- [ ] Odaklanmış testler ve regresyon testleri başarıyla geçmiş olmalı.
- [ ] Negatif kontrol (negative-control fixture) kanıtsız veriyi reddetmiş olmalı.
- [ ] Rollback mekanizması test edilmiş olmalı.
- [ ] Nihai faz raporu checkpoint manifestlerinden deterministik olarak sentezlenmeli (bkz. §3.2).

### 3.1. Bağımsız Audit (Independent Audit) Zorunlu Checkpoint'leri
Aşağıdaki kritik checkpoint'lerde implementer kendi sonucunu tek başına PASS ilan edemez. Her biri için bağımsız read-only audit tamamlanmış ve audit manifesti oluşturulmuş olmalıdır:

| Checkpoint | Risk Düzeyi | Audit Kapsamı |
| :--- | :--- | :--- |
| **S11.5** — Shadow Integration | P0 Kritik | Legacy vs Canonical parity sonuçlarının doğrulanması |
| **S11.7** — Cutover | P0 Kritik | Feature flag geçiş güvenliği ve rollback testi |
| **S11.8** — Parity Audit | P0 Kritik | Gerçek oyuncu verisinin end-to-end doğrulanması |
| **S12 Final** — Truthfulness | P0 Kritik | Tüm hardcoded veri temizliğinin taranması |
| **S16 Migration** — DB | P0 Kritik | Şema migrasyonu ve veri bütünlüğü doğrulaması |
| **S18 Auth** — Route Protection | P1 Kritik | Güvenlik kapısı ve erişim kontrol testi |
| **S22B Release** | P1 Kritik | Tüm golden testler ve release kapısı doğrulaması |

### 3.2. Deterministik Final Report Sentezi
Her fazın nihai raporu checkpoint manifestlerinden otomatik olarak sentezlenir. Manuel yorum veya test sayısı eklenmesi yasaktır:

```text
Final Phase Report Synthesis:
  1. .opencode/evidence/<phase>/*/manifest.json dosyalarını oku
  2. PASS/FAIL/BLOCKED sayılarını manifest kayıtlarından yeniden hesapla
  3. Zorunlu artifact SHA256 değerlerini manifest ile karşılaştır
  4. Manuel olarak yeni test sayısı veya sonuç üretme
  5. Checkpoint sonucu ile final rapor çelişirse → FAZ FAİL
  6. Bağımsız audit manifesti eksikse → FAZ FAİL (kritik checkpoint için)
```

---

## 4. Kanıt (Evidence) Manifest Standardı ve Esasları

Her checkpoint tamamlandığında `.opencode/evidence/<phase>/<checkpoint>/` dizininde kanıt dosyaları oluşturulur.

### 4.1. Artifact Sınıflandırması:
- **Zorunlu Artifact'ler (Mandatory)**:
  - `result.json` (Çalışma sonucu ve durum özeti)
  - `validation.json` (Girdi/çıktı doğrulama sonuçları)
  - `source-change.json` (Baseline SHA, `git status`, `git diff` ve değiştirilen dosya allowlist'i)
  - `manifest.json` (Tüm kanıt dizinini bağlayan ana manifest)
- **Koşullu Artifact'ler (Conditional - İlgili checkpoint için geçerliyse)**:
  - `tests.json`, `parity.json`, `runtime-evidence.json`, `security.json`, `rollback.json`, `negative-control.json`, `migration.json`.

Uygulanmayan bir artifact için uydurma dosya oluşturulmaz; `manifest.json` içinde durumu açıkça belirtilir:
```json
{
  "artifact": "parity",
  "applicable": false,
  "reason": "NO_LEGACY_AND_NEW_OUTPUT_COMPARISON_IN_THIS_CHECKPOINT"
}
```

---

## 5. Revize Edilmiş Önceliklendirilmiş Yol Haritası (Foundation & P0 – P3)

```mermaid
gantt
    title Scout v4 Execution Contract Yol Haritası
    dateFormat  YYYY-MM-DD
    section TEMEL (FOUNDATION)
    S10.8 Generic Persistence Boundaries          :done, s10_8, 2026-08-04, 1d
    S22A Continuous CI / Test Baseline             :done, s22a, 2026-08-04, 1d
    section P0 — DOĞRULUK VE ENTEGRASYON
    S11 Canonical Report Pipeline Integration      :done, s11, 2026-08-04, 7d
    S12 Repository-Wide Truthfulness Audit         :active, s12, 2026-08-04, 4d
    S18A Minimum Route Protection (Auth Guard)    :s18a, after s12, 2d
    S14A Manual Evidence Domain Contracts          :s14a, after s18a, 3d
    S13 Multi-Format Report & 8 Position Engine    :s13, after s14a, 6d
    S16 Database Productionization (PostgreSQL)    :s16, after s13, 5d
    section P1 — OPERASYONEL ÜRÜN
    S17 Worker & Scheduler Architecture            :s17, after s16, 5d
    S18B Full Auth, Protected API & RBAC           :s18b, after s17, 4d
    S20 UI Transparency & Review Console           :s20, after s18b, 6d
    S14B Financial/Transfer Workbench UI           :s14b, after s20, 5d
    section P2 — İNTELİJANS VE ERİŞİLEBİLİRLİK
    S19 Scouting Intelligence Engine               :s19, after s14b, 6d
    S21 i18n & Accessibility (a11y)                :s21, after s19, 5d
    section P3 — GELİŞMİŞ GÖRSEL KANIT & RELEASE
    S15 Visual Evidence Feasibility (PixelRAG)     :s15, after s21, 5d
    S22B Full Release Hardening & Golden Tests     :s22b, after s15, 4d
```

---

## 6. S10.8 & S22A — Temel Altyapı ve CI/Test Baz Çizgisi (FOUNDATION)

### S10.8 — Generic Persistence Boundaries (Soyut Depo Sınırları) ✅ TAMAMLANDI
S10.8 henüz tanımlanmamış domain tiplerine bağımlı olmamalıdır. Yalnızca jenerik kalıcılık prensiplerini ve port sınırlarını tanımlar:
```typescript
export interface AppendOnlyStore<TRecord, TId> {
  append(record: TRecord): Promise<TId>;
}

export interface SnapshotStore<TSnapshot, TKey> {
  save(key: TKey, snapshot: TSnapshot): Promise<void>;
  get(key: TKey): Promise<TSnapshot | null>;
}
```
- **Üretilen Dosyalar**: `src/lib/infrastructure/persistence/ports.ts`, `src/lib/infrastructure/persistence/index.ts`
- **Kanıt**: `.opencode/evidence/s10-8/checkpoint-01/manifest.json` — TSC PASS, 0 domain import
- **Not**: Somut `CanonicalDossierStore` ve `PublicationDecisionStore` portları S11.1 ve S11.3B içinde oluşturuldu.

### S22A — Continuous CI / Test Baseline ✅ TAMAMLANDI
- [x] `package.json`, `tsconfig.json` ve yapılandırma dosyalarını inceleyerek mevcut test çalıştırıcısını doğrula. **Tespit: `@playwright/test` — Jest yok.**
- [x] Root `playwright.config.ts` oluşturuldu. `"test"` script'i `package.json`'a eklendi.
- [x] `"test:e2e"` script'i mevcut Playwright konfigürasyonu ile tanımlandı.
- [x] **E2E Infrastructure-Blocked Politikası** uygulandı.
- [x] macOS AppleDouble (`._*`) dosyaları `testIgnore` ve dosya filtrelerinden dışlandı.
- **Test Sonucu**: **399/399 PASS** (1.2s) — `.opencode/evidence/s22a/baseline/tests.json` kanıtı mevcut.

---

## 7. S11 — Canonical Report Pipeline Integration (İLK İCRA FAZI)

### Hedef Mimari ve Gölgelendirme (Shadow Mode)
S11'de eski pipeline hemen silinmeyecek, **Shadow Mode** ile çalışacaktır:

```text
[Girdi: Stored Observations]
       │
       ▼
Canonical Player Dossier Generation
       │
       ├──────────────────────────────┐
       ▼                              ▼
[Canonical Pipeline]         [Legacy Pipeline]
       │                              │
       ▼                              ▼
Canonical Projection         Legacy PlayerDataJson
       │                              │
       └──────────────┬───────────────┘
                      ▼
            Parity & Shadow Audit
                      │
       (Feature Flag: CANONICAL_ENABLED)
                      │
                      ▼
               Final Render Output
```

### S11 Checkpoint'leri:

- [x] **S11.0 — Baseline & Dependency Map** ✅ — Bağımlılık haritası oluşturuldu. Kritik darboğaz: `serializeReport()` ↔ legacy `report-source.ts`. Kanıt: `.opencode/evidence/s11/s11-0-baseline/manifest.json`
- [x] **S11.1 — Field-Level Provenance & Canonical Dossier Contract** ✅ — `src/types/dossier.ts` oluşturuldu. `CanonicalFieldValue<T>`, `FieldProvenance`, `FreshnessState`, `CanonicalPlayerDossier` tanımlandı. TSC PASS.
- [x] **S11.2 — Observation-to-Dossier Projection Engine** ✅ — `src/lib/providers/pipeline/observation-to-dossier.ts` oluşturuldu. `projectObservationsToDossier()` saf fonksiyon. TSC PASS.
- [x] **S11.3 — Verification & Publication Projection Engine** ✅ — `src/lib/providers/pipeline/publication-projection.ts` eklendi. `REPORT_PUBLICATION`, `SECTION_PUBLICATION` ve `CLAIM_PUBLICATION` kararları yayınlama engelleme nedenleriyle (`blockingReasons`) hesaplanıyor.
- [x] **S11.3B — Concrete Dossier & Publication Store Ports** ✅ — `src/lib/providers/storage/dossier-store.ts` ve `publication-decision-store.ts` oluşturuldu. `MemoryDossierStore` & `MemoryPublicationDecisionStore` aktif.
- [x] **S11.4 — Controlled Compatibility Projection (`PlayerDataJson`)** ✅ — `src/lib/providers/pipeline/compatibility-projection.ts` oluşturuldu. `UNAVAILABLE` alanlar semantik olarak açık absence representation (`null` / `'N/A'`) ile dönüştürülür, asla uydurulmuş sıfır/boş değer basılmaz; kayıplar `projectionLoss[]` içinde raporlanır.
- [x] **S11.5 — `serializeReport` Shadow Integration** ✅ — `CANONICAL_REPORT_SHADOW_MODE=true` ile shadow mode aktif. Legacy output korunuyor.
- [x] **S11.6 — Legacy Fallback Isolation** ✅ — `src/lib/report-data/report-source.ts` modül seviyesinde `@module LEGACY_FALLBACK_ISOLATED` olarak izole edildi; kanonik pipeline bu modülü import etmez (statik izolasyon doğrulandı).
- [x] **S11.6C — Pre-Cutover Contract Consistency Audit** ✅ — `tests/providers/conformance/s11-consistency.spec.ts` ile yayınlama projeksiyonu, depolama, statik izolasyon ve `UNAVAILABLE` semantik dönüşüm doğrulandı (**402/402 TEST PASS**).
- [x] **S11.7 — Cutover (Geçiş)** ✅ — `CANONICAL_REPORT_PIPELINE_ENABLED=true` ile `runCanonicalCutover()` aktif; allowlist filtresi ve safe legacy fallback doğrulandı. Kanıt: `.opencode/evidence/s11/s11-7-cutover/manifest.json`.
- [x] **S11.8 — Real Player Evidence & Parity Audit** ✅ — Donnarumma (`824509`) ve Icardi (`233114`) için gerçek snapshot verileri ile parite ve doğruluk manifesti doğrulandı. Kanıt: `.opencode/evidence/s11/s11-8a-parity/manifest.json` (**409/409 TEST PASS**).

---

## 8. S12 — Repository-Wide Truthfulness Audit & Isolation (AKTİF FAZ)

S11'de izole edilen legacy fallback'ler ve veritabanı projeksiyonlarındaki kanıtsız uydurma veriler bu aşamada temizlenir ve doğruluk ilkesine oturtulur:

- [x] **S12.0 — Read-Only Repository Truthfulness Inventory** ✅ — Repository genelinde read-only doğruluk taraması yapıldı (8 P1, 8 P2, 3 P3 bulgu tespit edildi). `serializeReport()` üretken ortam filtresi ve mock izolasyonu doğrulandı. Kanıt: `.opencode/evidence/s12/s12-0-inventory/manifest.json`.
- [x] **S12.1A — Legacy Consumer & Fabrication Removal** ✅ — `report-source.ts` içindeki uydurma kupa listeleri (`trophies: null`), Mino Raiola kontrat detayları (`contractDetail: undefined`), Donnarumma transfer geçmişi sızıntısı (`transferHistory: null`), sentetik milli takım caps'leri (`nationalTeamLevels: null`), uydurma pozisyon/rol skorları (`positionsPlayed: null`, `roleFit: null`) ve `goals/assists: null` (unknown-to-zero ayrımı) temizlendi. Tüketici bağımlılık haritası üretildi (`consumer-dependency-map.json`). Kanıt: `.opencode/evidence/s12/s12-1a/manifest.json`.
- [x] **S12.1B — Production DB Projection Truthfulness** ✅ — `serialize-report.ts` ve `compatibility-projection.ts` içindeki katsayıya dayalı finansal projeksiyon iddiaları (`estimatedFee`, `minFee`, `ceiling`, `floor`, `mv12months`) `null` yapıldı. Bilinmeyen forma numarası `0` yerine `null`, `contractDetail.agent` alanındaki oyuncu adı ataması `null` (domain seviyesinde asla 'N/A' string placeholder tutulmaz, UI katmanında işlenir) yapıldı. Kanıt: `.opencode/evidence/s12/s12-1b/manifest.json` (**414/414 TEST PASS**).
- [ ] Ortam Ayrımını Kesinleştir:
  - `production`: Sadece doğrulanmış kaynak kanıtı (stored evidence).
  - `development-demo`: Açıkça `DEMO_DATA` etiketli synthetic fixture.
  - `test`: Deterministic synthetic fixture.

---

## 9. S18A & S14A — Minimum Rota Koruması ve Finansal Kontratlar

### S18A — Minimum Route Protection (Auth Guard)
- [ ] `/reports/[id]` rotasına gizli/yetkisiz erişimi engelleyen temel oturum kontrolünü ekle.
- [ ] Açık demo erişimleri için `/demo/reports/[id]` rotasını ayır.

### S14A — Manual Evidence Domain Contracts
- [ ] Kullanıcı tarafından girilecek manuel kaynaklı veriler için `CitedManualObservation` domain kontratlarını tanımla:
  ```typescript
  export interface CitedManualObservation {
    canonicalPlayerId: string;
    canonicalField: string;
    value: unknown;
    citedPublisher: string;
    citedSourceUrl: string;
    observedAt: string;
    reviewerId: string;
    sourceType: 'OFFICIAL_CLUB' | 'REGULATORY_DISCLOSURE' | 'DATA_PROVIDER_REFERENCE' | 'NEWS_REFERENCE';
  }
  ```

---

## 10. S13 — Multi-Format Report & 8 Position Engine Architecture

### 10.1. Projection Tipleri (`ReportFormat`):
`EXECUTIVE_A4`, `EXTENDED_DOSSIER`, `POSITION_TEMPLATE`, `SOCIAL_CARD`, `JSON_DOSSIER`.

### 10.2. 8 Pozisyon Standart Motoru:
`GK`, `CB`, `FB`, `DM`, `CM`, `AM`, `WINGER`, `ST`.

### 10.3. Dereceli Yayınlama Bloklama Kuralları (Publication Blocking Rules):
- **`REPORT_PUBLICATION` Bloklayıcıları (Tüm Raporu Engelleyenler)**:
  - Oyuncu kimliği doğrulanamamışsa (unresolved identity) veya belirsizse,
  - Mevcut kulüp/serbest statüsü doğrulanamamışsa,
  - Pozisyon veya sezon bağlamı yoksa,
  - Zorunlu kimlik alanları için kaynak kanıtı (provenance) eksikse.
- **`SECTION_PUBLICATION` Bloklayıcıları (İlgili Bölümü Engelleyenler)**:
  - Örneğin kaleci istatistiği yoksa `GK Analytics Section` bloklanır; ancak temel oyuncu künyesi yayımlanabilir.
- **`CLAIM_PUBLICATION` Bloklayıcıları (Belirli İddiayı Engelleyenler)**:
  - Örneğin xG/şut haritası verisi yoksa `Finishing / xG Claim` bloklanır.

---

## 11. S16 — Database Productionization (Veritabanı Üretimleşmesi)

PostgreSQL (Supabase) üzerinde `v_report_full` view'ına bağımlılık bitirilip ilişkisel üretim tabloları oluşturulur:
- `canonical_players`, `provider_player_mappings`, `raw_provider_payloads`, `provider_observations`, `quarantined_observations`, `ingestion_runs`, `conflict_reports`, `resolution_decisions`, `verification_snapshots`, `publication_decisions`, `manual_evidence`.

---

## 12. P1 Fazları — Operasyonel Ürün, Worker ve İnceleme Konsolu (S17, S18B, S20, S14B)

- **S17 (Worker & Scheduler)**: Dağıtık iş kuyruğu (BullMQ / Platform Scheduler), idempotency ve circuit breaker (yalnız izin verilen kaynaklarda).
- **S18B (Full Auth, API & RBAC)**: `OWNER`, `SCOUT`, `REVIEWER`, `VIEWER` rolleri ve korumalı JSON API uç noktaları (`/api/v1/players/{id}/dossier`).
- **S20 (UI Transparency & Review Console)**: Scout ve analiz ekibi için Gözlem Gezgini (Observation Explorer), Çakışma İnceleme (Conflict Review) ve Veri Kapsama Kartları.
- **S14B (Financial Workbench UI)**: Temsilci, bonservis ve maaş verilerinin manuel kanıt URL'si ile girilebildiği kullanıcı arayüzü.

---

## 13. P2 Fazları — Analitik Metodoloji, i18n ve Erişilebilirlik (S19, S21)

- **S19 (Scouting Intelligence Engine)**: Lig gücü ayarlaması (League Strength Adjustment), Yaş Eğrisi (Age Curve) ve Örneklem Güvenilirlik analizi.
- **S21 (i18n & a11y)**: Türkçe/İngilizce dil desteği ve WCAG 2.2 AA erişilebilirlik uyumu.

---

## 14. P3 Fazları — Görsel Kanıt (PixelRAG) ve S22B Release Hardening (S15, S22B)

- **S15 (Visual Evidence Feasibility - PixelRAG)**: Yerel ekran görüntüleri ve resmî PDF'lerden görsel kanıt doğrulama (Visual QA) Python sidecar servisi.
- **S22B (Full Release Hardening)**: 8 pozisyon template'i için visual regression ve golden render testlerinin tamamlanması (E2E zorunlu geçiş kapısıdır).

---

## 🔑 S11 İCRA FAZI REVERSIBLE ROLLBACK STRATEJİSİ

S11 canlıya alınırken olası aksaklıklarda aşağıdaki feature flag mimarisi devreye girecektir:

```env
# S11 Feature Flags
CANONICAL_REPORT_PIPELINE_ENABLED=true
CANONICAL_REPORT_SHADOW_MODE=false
```

- **Rollback Tetikleyici**: Render hatası, parite kaybı veya kritik alan eksikliği tespiti.
- **Rollback Aksiyonu**: `CANONICAL_REPORT_PIPELINE_ENABLED=false` yapılarak legacy rendering katmanına dönülür.
- **Güvenlik Notu**: Rollback işlemi uydurulmuş (fabricated) verileri tekrar aktif ETMEZ; sadece eski rendering şablonuna güvenli geçiş sağlar.
