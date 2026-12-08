/**
 * Profil alanı: kendi ya da başka bir üyenin profili ve vitrin seçimi
 * (/profil komutunun Activity karşılığı). Kurallar lib/profil.js'tedir.
 */

import { basarimGetir, basarimOzeti, KADEMELER } from '../../lib/basarimlar.js';
import { envanter } from '../../lib/envanter.js';
import { kartDegeri, kartGetir } from '../../lib/kasalar.js';
import { profilVerisi } from '../../lib/profil-gorsel.js';
import { VITRIN_BASARIM_ADEDI, VITRIN_KART_ADEDI, vitrinAyarla } from '../../lib/profil.js';
import { uyeOzeti } from '../gorsel.js';
import { basarili, hata, kimlikMi } from '../yardimci.js';

/** Vitrine konabilecekler: elde olan kartlar (değerliden ucuza) ve kazanılan başarımlar. */
function secenekler(b) {
  const { db, guildId, kullaniciId } = b;
  const sahip = envanter(db, guildId, kullaniciId);
  const kartlar = Object.entries(sahip)
    .filter(([kimlik, adet]) => adet > 0 && kartGetir(kimlik))
    .map(([kimlik, adet]) => ({ kart: kartGetir(kimlik), adet }))
    .sort((x, y) => kartDegeri(y.kart) - kartDegeri(x.kart) || x.kart.ad.localeCompare(y.kart.ad, 'tr'))
    .map(({ kart, adet }) => ({ kimlik: kart.kimlik, ad: kart.ad, nadirlik: kart.nadirlik, adet }));
  const basarimlar = db
    .prepare('SELECT basarim, zaman FROM basarimlar WHERE guild_id = ? AND kullanici_id = ? ORDER BY zaman DESC')
    .all(String(guildId), String(kullaniciId))
    .map((s) => ({ tanim: basarimGetir(s.basarim), zaman: s.zaman }))
    .filter((x) => x.tanim)
    .map(({ tanim, zaman }) => ({
      kimlik: tanim.kimlik, ad: tanim.ad, aciklama: tanim.aciklama, kademe: tanim.kademe, zaman,
    }));
  return { kartlar, basarimlar };
}

export function profilYaniti(b, hedefId) {
  const { db, guildId } = b;
  const v = profilVerisi(db, guildId, hedefId);
  const kendisi = String(hedefId) === String(b.kullaniciId);
  return {
    uye: uyeOzeti(b.guild, hedefId),
    kendisi,
    seviye: v.seviye,
    suAnki: v.suAnki,
    sonraki: v.sonraki,
    xpSirasi: v.xpSirasi,
    kademe: v.kademe?.ad ?? null,
    prestij: v.prestij,
    bakiye: v.bakiye,
    zenginlikSirasi: v.zenginlikSirasi,
    seri: v.seri,
    koleksiyon: { farkli: v.koleksiyon.farkli, toplam: v.koleksiyon.toplam, puan: v.koleksiyon.puan },
    basarim: basarimOzeti(db, guildId, hedefId),
    vitrin: v.vitrin,
    enDegerliKartlar: v.enDegerliKartlar.map((k) => k.kimlik),
    sinirlar: { kart: VITRIN_KART_ADEDI, basarim: VITRIN_BASARIM_ADEDI },
    kademeler: Object.fromEntries(Object.entries(KADEMELER).map(([k, x]) => [k, x.ad])),
    ...(kendisi ? { secenekler: secenekler(b) } : {}),
  };
}

export const rotalar = [
  {
    // ?kullanici=<id> (boşsa kendisi)
    yontem: 'GET',
    yol: '/api/profil',
    calistir(b) {
      const hedef = b.sorgu.get('kullanici') || b.kullaniciId;
      if (!kimlikMi(String(hedef))) hata('Geçersiz üye.');
      return profilYaniti(b, hedef);
    },
  },
  {
    // { kartlar?: ["kart-..."], basarimlar?: ["..."] }
    yontem: 'POST',
    yol: '/api/profil/vitrin',
    calistir(b) {
      basarili(vitrinAyarla(b.db, {
        guildId: b.guildId, kullaniciId: b.kullaniciId, kartlar: b.govde?.kartlar, basarimlar: b.govde?.basarimlar,
      }));
      return profilYaniti(b, b.kullaniciId);
    },
  },
];
