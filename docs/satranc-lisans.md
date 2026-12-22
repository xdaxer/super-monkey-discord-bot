# Satranç: üçüncü taraf kod ve görseller

Satranç modülü (app/lib/satranc/, app/servisler/satranc.js, activity/src/ekranlar/satranc/)
aşağıdaki açık kaynak parçaları kullanır. Botun lisansı (AGPL-3.0) bunlarla uyumludur.

| Parça | Kaynak | Lisans |
|---|---|---|
| Kural motoru `chessops` | https://github.com/niklasf/chessops | GPL-3.0-or-later |
| Tahta `@lichess-org/chessground` | https://github.com/lichess-org/chessground | GPL-3.0-or-later |
| Taş seti cburnett (chessground paketinin içinde) | Colin M.L. Burnett | GPL-2.0-or-later |
| Canlı bağlantı `ws` | https://github.com/websockets/ws | MIT |

Saat, gecikme telafisi (kota), kopma süreleri, ilk hamle süreleri ve oyun sonu kuralları
Lichess'in sunucu kodundan (lichess-org/lila ve lila-ws: AGPL-3.0, scalachess: MIT) okunarak
JavaScript'e uyarlandı. İlgili Lichess dosyaları kaynak dosyaların başında yazılıdır.
