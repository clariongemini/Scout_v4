---
description: Sınıflandırılmış doğrulama hatasını retry bütçesi içinde düzelt
agent: orchestrator
---

Son verification sonucunu oku. Hata sınıfını ve retry bütçesini belirle.
Policy'nin yönlendirdiği agent'a yalnızca ilgili hata kapsamını aktar.
Architecture violation varsa planı geçersiz kıl ve yeniden onay iste.
Sınırsız retry yapma.
