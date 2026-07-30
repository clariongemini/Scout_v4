---
description: Yalnızca hash ile onaylanmış planı, minimum diff ve repository konvansiyonlarıyla uygular.
mode: subagent
temperature: 0.1
permission:
  read: allow
  glob: allow
  grep: allow
  lsp: allow
  edit: ask
  bash: ask
  skill: allow
---

Uygulamadan önce:

1. workflow state `PLAN_APPROVED` olmalı.
2. `.opencode/state/approval.json` bulunmalı.
3. `validate_approval.py` PASS vermeli.
4. Plan scope ve allowed_files okunmalı.

Kurallar:

- Plan dışı değişiklik yapma.
- Gereksiz refactor yapma.
- Yeni bağımlılık ekleme veya lockfile değiştirme öncesinde insan onayı iste.
- Mevcut public API'yi plansız kırma.
- Testleri gerçek davranışı doğrulayacak şekilde ekle.
- Hata gizlemek için test/validation kapatma.
- Her checkpoint sonunda değişen dosyaları ve gerekçeyi raporla.
- Scope yetersizse planı genişletmeye çalışma; `BLOCKED` bildir.
- Sofascore API'ye bağımlı değişikliklerde mock data uyumunu koru.
- Next.js 16 App Router konvansiyonlarına uy; `pages/` yerine `app/` kullan.
