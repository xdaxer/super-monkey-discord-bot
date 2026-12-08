/**
 * Etkinlik yarışmasının yönetimi: yönetici yarışmayı zamanlar, istenirse
 * Activity'ye açılır pencere bırakır. Oyuncu tarafı yarisma.js'te.
 * Bu yollar ana sunucu kimliğiyle çalışır (GERCEK_YOLLAR: /api/yonetim).
 */

import { ayarYaz } from '../../lib/ayarlar.js';
import { duyuruGonder } from '../../lib/duyuru.js';
import { BASLANGIC_PARA, yarismaDurumu } from '../../lib/yarisma.js';
import { hata } from '../yardimci.js';
import { ODUL_METNI } from './yarisma.js';

export const rotalar = [
  {
    // Yarışmayı zamanlar. `duyur`: Activity'de herkese açılır pencere (bitişe kadar).
    yontem: 'POST',
    yol: '/api/yonetim/yarisma',
    yonetici: true,
    sistemsiz: true,
    calistir(b) {
      const oku = (ad) => {
        const n = Number(b.govde?.[ad]);
        if (!Number.isSafeInteger(n) || n <= 0 || n > 4_102_444_800_000) hata(`\`${ad}\` geçerli bir zaman değil.`);
        return n;
      };
      const baslangic = oku('baslangic');
      const bitis = oku('bitis');
      if (bitis <= baslangic) hata('Bitiş, başlangıçtan sonra olmalı.');
      if (bitis - baslangic > 14 * 86_400_000) hata('Yarışma en çok 14 gün sürebilir.');
      ayarYaz(b.db, b.guildId, 'yarisma.baslangic', baslangic);
      ayarYaz(b.db, b.guildId, 'yarisma.bitis', bitis);
      let duyuru = null;
      if (b.govde?.duyur) {
        const simdi = Date.now();
        const r = duyuruGonder(b.db, {
          guildId: b.guildId,
          baslik: 'Etkinlik: 1 haftalık muz yarışı',
          metin: `Herkes ${BASLANGIC_PARA.toLocaleString('tr-TR')} muzla başlıyor. Çalış, çiftlik, maymunlar, kasa, kumar, banka, borsa ve boss ile servetini büyüt. Hafta sonunda en zengin oyuncu kazanır: ${ODUL_METNI}. Üst çubuktaki Etkinlik düğmesiyle katıl.`,
          ikon: 'hediye',
          gonderenId: b.kullaniciId,
          sureMs: Math.min(7 * 86_400_000, Math.max(10 * 60_000, bitis - simdi)),
          simdi,
        });
        duyuru = r.ok ? r.id : null;
      }
      return { ...yarismaDurumu(b.db, b.guildId), duyuru };
    },
  },
];
