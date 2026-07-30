---
description: Mevcut plan için insan onay kaydı ve SHA-256 üret
agent: orchestrator
---

Bu komut yalnızca kullanıcı açıkça planı onayladığında çalıştırılmalıdır.

1. `.opencode/state/approved-plan.json` dosyasının mevcut olduğunu doğrula.
2. `python3 .opencode/scripts/approve_plan.py --approved-by human` çalıştır.
3. Hash ve timestamp'i kullanıcıya göster.
4. Workflow durumunu `PLAN_APPROVED` yap.
5. Plan sonradan değişirse onayın geçersiz olacağını belirt.
