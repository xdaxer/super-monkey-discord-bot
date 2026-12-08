/**
 * Kart birleştirme: aynı kartın PARAGON_ADEDI (3) normal kopyası, o kartın
 * Paragon sürümüne dönüşür (3 × Dart Maymunu → Paragon Dart Maymunu, derece 1).
 * Elde Paragon varken her 3 kopya derecesini 1 artırır (en çok 100; envanter
 * adedi derecedir). Paragon kasadan çıkmaz; tek yolu budur. Parlak ve Paragon
 * kartlar birleştirilemez.
 *
 * Ekonomi (docs/para.md "Paragon ve birleştirme"): Paragon satılamaz ve
 * devredilemez (prestijde korunur), yani birleştirilen kopyaların satış değeri
 * ekonomiden çıkar. Karşılığı Paragon gücü (lib/paragon.js), setler ve
 * başarımlardır. 2026-11-06'ya kadar 5 kopya → bir üst nadirlikten rastgele
 * kart idi; kullanıcı isteğiyle kaldırıldı.
 */

import { islem } from './ekonomi.js';
import {
  adet, esyaDus, esyaEkle, esyaHareketi, serbestEnvanter,
} from './envanter.js';
import {
  kartGetir, KARTLAR, PARAGON_ADEDI, paragonKimlik, paragonMi, parlakMi,
} from './kasalar.js';
import { DERECE_TAVANI } from './paragon.js';

/** Bir Paragon için gereken normal kopya sayısı. */
export const BIRLESTIRME_ADEDI = PARAGON_ADEDI;
/** Tek komutta en çok birleştirme sayısı. */
export const BIRLESTIRME_SINIRI = 50;

/** Birleştirilebilir kart mı (normal sürüm; parlak ve Paragon değil)? */
export function birlestirilebilirMi(kimlik) {
  return Boolean(kartGetir(kimlik)) && !parlakMi(kimlik) && !paragonMi(kimlik);
}

/**
 * Serbest (kilitsiz) kopya sayısından yapılabilecek birleştirme sayısı;
 * Paragon'un mevcut derecesi tavanı (100) aşmasın.
 */
export function birlestirilebilirAdet(serbestAdet, mevcutDerece = 0) {
  const kopyadan = Math.floor((serbestAdet ?? 0) / BIRLESTIRME_ADEDI);
  return Math.max(0, Math.min(kopyadan, DERECE_TAVANI - (mevcutDerece ?? 0)));
}

/** Tek karttan `kac` birleştirme yapar; çağıran işlem içinde olmalı. */
function birlestirYaz(db, { guildId, kullaniciId, kart, kac, simdi }) {
  const harcanan = kac * BIRLESTIRME_ADEDI;
  // esyaDus kilitli kopyaları (çalışan/seferdeki maymun) saymaz; yetmezse hiçbir şey yazılmaz.
  if (!esyaDus(db, guildId, kullaniciId, kart.kimlik, harcanan)) return null;
  const paragon = kartGetir(paragonKimlik(kart.kimlik));
  const onceki = adet(db, guildId, kullaniciId, paragon.kimlik);
  if (onceki + kac > DERECE_TAVANI) return null;
  const yeni = onceki === 0;
  esyaHareketi(db, { guildId, kullaniciId, esya: kart.kimlik, adet: -harcanan, tur: 'birlestir', simdi });
  const toplam = esyaEkle(db, guildId, kullaniciId, paragon.kimlik, kac);
  esyaHareketi(db, {
    guildId, kullaniciId, esya: paragon.kimlik, adet: kac, tur: 'birlestir', karsiId: kart.kimlik, simdi,
  });
  return {
    kaynak: kart, harcanan, sonuclar: [{ kart: paragon, adet: toplam, derece: toplam, onceki, kac, yeniKart: yeni }],
  };
}

/**
 * Bir kartın normal kopyalarından `kac` Paragon yapar (her biri 3 kopya).
 * @returns {{ok: false, sebep: string} | {ok: true, kaynak: object, harcanan: number, sonuclar: Array<{kart: object, adet: number, kac: number, yeniKart: boolean}>, yeniKart: number}}
 */
export function birlestir(db, {
  guildId, kullaniciId, kimlik, adet: kac = 1, simdi = Date.now(),
}) {
  const kart = kartGetir(kimlik);
  if (!kart) return { ok: false, sebep: 'Böyle bir kart yok.' };
  if (parlakMi(kimlik)) return { ok: false, sebep: 'Parlak kartlar birleştirilemez.' };
  if (paragonMi(kimlik)) return { ok: false, sebep: 'Paragon kartlar birleştirilemez: en üst nadirlik.' };
  if (!Number.isSafeInteger(kac) || kac < 1 || kac > BIRLESTIRME_SINIRI) {
    return { ok: false, sebep: `Birleştirme sayısı 1-${BIRLESTIRME_SINIRI} olmalı.` };
  }

  return islem(db, () => {
    const gereken = kac * BIRLESTIRME_ADEDI;
    const mevcut = adet(db, guildId, kullaniciId, paragonKimlik(kart.kimlik));
    if (mevcut + kac > DERECE_TAVANI) {
      return {
        ok: false,
        sebep: mevcut >= DERECE_TAVANI
          ? `**Paragon ${kart.ad}** zaten en yüksek derecede (${DERECE_TAVANI}).`
          : `**Paragon ${kart.ad}** derece ${mevcut}; en çok ${DERECE_TAVANI - mevcut} derece daha yükselebilir.`,
      };
    }
    const sonuc = birlestirYaz(db, {
      guildId, kullaniciId, kart, kac, simdi,
    });
    if (!sonuc) {
      return {
        ok: false,
        sebep: `${kac} birleştirme için **${kart.ad}** kartından ${gereken} serbest kopya gerekir (${BIRLESTIRME_ADEDI} kopya → Paragon ya da +1 derece). Çalışan ya da seferdeki maymunun kopyası sayılmaz.`,
      };
    }
    return { ok: true, ...sonuc, yeniKart: sonuc.sonuclar.filter((s) => s.yeniKart).length };
  });
}

/**
 * Toptan birleştirmenin yazmadan önizlemesi. `serbest`: kilitsiz envanter
 * (normal kopyalar), `sahip`: tam envanter (Paragon dereceleri).
 */
export function toptanBirlestirOnizleme(serbest, sahip = serbest) {
  let birlestirme = 0;
  for (const kart of KARTLAR) {
    birlestirme += birlestirilebilirAdet(serbest[kart.kimlik], sahip[paragonKimlik(kart.kimlik)]);
  }
  return { birlestirme, harcanan: birlestirme * BIRLESTIRME_ADEDI };
}

/**
 * Bütün uygun kopyaları Paragon'a çevirir (ya da derecesini artırır): her
 * kartın serbest kopyaları 3'lü gruplara bölünür, artan (1-2 kopya) kalır.
 */
export function toptanBirlestir(db, { guildId, kullaniciId, simdi = Date.now() }) {
  return islem(db, () => {
    const serbest = serbestEnvanter(db, guildId, kullaniciId);
    const sonuclar = [];
    let harcanan = 0;
    for (const kart of KARTLAR) {
      const kac = birlestirilebilirAdet(serbest[kart.kimlik], adet(db, guildId, kullaniciId, paragonKimlik(kart.kimlik)));
      if (kac < 1) continue;
      const y = birlestirYaz(db, {
        guildId, kullaniciId, kart, kac, simdi,
      });
      if (!y) continue;
      harcanan += y.harcanan;
      sonuclar.push(...y.sonuclar);
    }
    return {
      ok: true,
      birlestirme: sonuclar.reduce((t, s) => t + s.kac, 0),
      harcanan,
      sonuclar,
      yeniKart: sonuclar.filter((s) => s.yeniKart).length,
    };
  });
}
