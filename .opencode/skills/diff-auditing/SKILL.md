# Diff Auditing

1. Değişen her dosyayı plan scope'uyla karşılaştır.
2. Forbidden pattern kontrolü yap.
3. Binary/generated artifact kontrolü yap.
4. Diff limitlerini (max lines/files) doğrula.
5. Scope ihlali varsa BLOCKED bildir.
