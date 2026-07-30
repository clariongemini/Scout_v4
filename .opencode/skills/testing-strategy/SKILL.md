# Testing Strategy

1. Plan acceptance criteria'larını gate matrisiyle eşleştir.
2. Quality gates yaml'ından komutları oku.
3. Sırasıyla: lint → typecheck → build → test.
4. Her gate için gerçek çıktıyı evidence ledger'a kaydet.
5. Başarısız gate'i retry sınıfıyla etiketle.
6. scout-v4: `next lint`, `npx tsc --noEmit`, `npm run build`.
