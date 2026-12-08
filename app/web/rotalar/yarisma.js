/**
 * Etkinlik yarışması (lib/yarisma.js): oyuncuya durum ve canlı sıralama.
 * Yönetim (zamanlama, duyuru) yarisma-yonetim.js'te.
 * Bu yollar her zaman ana sunucu kimliğiyle çalışır (GERCEK_YOLLAR).
 */

import { kendiSirasi, siralama } from '../../lib/siralamalar.js';
import {
  BASLANGIC_PARA, HESAP_YASI_GUN, hesapYeterliMi, katilimci, sanalKimlik, yarismaDurumu,
} from '../../lib/yarisma.js';
import { uyeOzeti } from '../gorsel.js';

export const ODUL_METNI = '200 TL Play Store / App Store kodu ya da Bloons TD 6 hediyesi + ana modda 1.000.000 muz';
export const KURALLAR = Object.freeze([
  `Herkes ${BASLANGIC_PARA.toLocaleString('tr-TR')} muzla başlar; bakiye ana hesabından ayrıdır.`,
  'Düello, takas, pazar, para gönderme, kredi, piyango ve promosyon kodları kapalı.',
  'Puan toplam servettir: cüzdan + bankadaki mevduat + hisselerin değeri.',
  `Discord hesabın en az ${HESAP_YASI_GUN} günlük olmalı; yan hesap kullanan elenir.`,
]);

/** Yarışmanın ilk N sırası (toplam servet). */
export function yarismaSiralamasi(db, guild, guildId, { limit = 10, kullaniciId = null } = {}) {
  const g = sanalKimlik(guildId);
  const satir = (k, sira) => ({
    sira, uye: uyeOzeti(guild, k.kullanici_id), deger: k.deger, ben: k.kullanici_id === kullaniciId,
  });
  const liste = siralama(db, g, 'toplam', { limit }).map((k, i) => satir(k, i + 1));
  const kendi = kullaniciId ? kendiSirasi(db, g, 'toplam', kullaniciId) : null;
  return { liste, kendi: kendi ? satir(kendi, kendi.sira) : null };
}

export const rotalar = [
  {
    yontem: 'GET',
    yol: '/api/yarisma',
    sistemsiz: true,
    calistir(b) {
      const durum = yarismaDurumu(b.db, b.guildId);
      const { liste, kendi } = yarismaSiralamasi(b.db, b.guild, b.guildId, { kullaniciId: b.kullaniciId });
      return {
        ...durum,
        odul: ODUL_METNI,
        kurallar: KURALLAR,
        baslangicPara: BASLANGIC_PARA,
        katilimci: katilimci(b.db, b.guildId),
        uygun: hesapYeterliMi(b.kullaniciId),
        satirlar: liste,
        kendi,
        simdi: Date.now(),
      };
    },
  },
];
