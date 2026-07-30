# Agent Contracts

Bu JSON Schema dosyaları agent aşamaları arasındaki serbest metin kaybını azaltır.

- `discovery.schema.json`: repository gerçekleri
- `plan.schema.json`: uygulanabilir plan
- `approval.schema.json`: insan onayı ve plan hash'i
- `verification-result.schema.json`: kalite kapısı kanıtı
- `audit-result.schema.json`: final karar

Script'ler minimum gerekli alanları doğrular. Agent çıktılarında bu sözleşmeleri
izleyin; ek alan eklenebilir fakat zorunlu alanlar atlanamaz.
