---
description: Kalite kapılarını çalıştır ve evidence ledger üret
agent: test-engineer
subtask: true
---

Testing strategy skill'ini yükle.
Önce `.opencode/policies/quality-gates.yaml` içindeki proje komutlarını kontrol et.
Ardından:

```bash
python3 .opencode/scripts/run_quality_gates.py
python3 .opencode/scripts/enforce_diff_policy.py
```

Gerçek sonuçları verification-result sözleşmesine göre raporla.
