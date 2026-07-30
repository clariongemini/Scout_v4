---
description: Hash ile onaylanmış planı minimum diff ile uygula
agent: implementation-engineer
subtask: true
---

Önce approval doğrulaması yap:

```bash
python3 .opencode/scripts/validate_approval.py
```

PASS değilse kod yazma. PASS ise yalnızca approved plan kapsamını uygula.
Her checkpoint'te değişen dosyaları ve plan adımını belirt.
