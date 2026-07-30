---
description: Nihai release readiness kapısını çalıştır
agent: orchestrator
---

Aşağıdaki komutu çalıştır:

```bash
python3 .opencode/scripts/release_gate.py
```

PASS değilse DONE deme. Eksik veya başarısız kapıları açıkça göster.
PASS ise workflow durumunu `RELEASE_READY`, ardından kullanıcı onayıyla `DONE` yap.
