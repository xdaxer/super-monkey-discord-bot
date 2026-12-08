/**
 * Klanlar: kurma, üyelik, hazine, kart bağışı, maymun seviyesi, klan çiftlikleri
 * ve klan savaşının veritabanı tarafı (kurallar docs/para.md "Klanlar").
 *
 * Savaşın kendisi lib/klan-savas.js'te saf motor olarak durur; burada durum
 * JSON olarak saklanır. Discord işleri (oda, etiket, DM) servisler/klan.js'te;
 * bu dosya Discord'a dokunmaz.
 *
 * Kalıcı kurallar (Abdullah, 2026-12-07): klan en çok 4 kişi; kurmak 75.000 muz;
 * bağışlanan maymun geri alınamaz; klan dağılınca maymunlar ve hazine yok olur;
 * üyeyi yalnız lider atar; ayrılan/atılan 24 saat başka klana giremez.
 */

import {
  dus, ekle, islem, TURLER,
} from './ekonomi.js';
import { esyaDus, esyaHareketi, serbestAdet } from './envanter.js';
import { kartGetir } from './kasalar.js';
import {
  birimDegerleri, ENFAZLA_YETENEKLI, emirVer, savasBaslat, SEVIYE_SINIRI, takviyeGonder, turCoz, turHazirMi,
} from './klan-savas.js';

const SAAT = 3_600_000;
export const UYE_SINIRI = 4;
export const KURMA_BEDELI = 75_000;
export const BEKLEME_MS = 24 * SAAT;
export const HAFTALIK_BAGIS_SINIRI = 50_000;
export const CIFTLIK_SINIRI = 20;
export const CIFTLIK_URETIMI = 400; // saatte, hazineye
export const SALDIRI_BEDELI = 15_000;
export const HAZIRLIK_MS = 2 * SAAT;
export const TUR_SURESI = 2 * SAAT;
export const KALKAN_MS = 24 * SAAT;
export const GUC_ALT_SINIRI = 0.7; // hedef en az saldıranın %70'i güçte
export const CALMA_ORANI = 0.1;
export const CALMA_TAVANI = 100_000;
export const EK_KAYIP_ORANI = 0.05;
export const CIFTLIK_YIKIM_ORANI = 0.3;
export const ORDU_UYE_BASINA = 2;
export const ORDU_BOYUTU = UYE_SINIRI * ORDU_UYE_BASINA;
export const PUAN_KAZANC = 30;
export const PUAN_KAYIP = 15;

const hata = (sebep) => ({ ok: false, sebep });
const g = String;

export const ciftlikFiyati = (adet) => Math.round(25_000 * 1.25 ** adet);
export const seviyeBedeli = (seviye) => 4_000 * 2 ** seviye;
export const takviyeBedeli = (sayi) => 3_000 * (sayi + 1);

// ── Okuma ────────────────────────────────────────────────────────────────

export function klanGetir(db, id) {
  return db.prepare('SELECT * FROM klanlar WHERE id = ?').get(id) ?? null;
}

export function uyeKlani(db, guildId, kullaniciId) {
  const s = db.prepare('SELECT klan_id FROM klan_uyeleri WHERE guild_id = ? AND kullanici_id = ?').get(g(guildId), g(kullaniciId));
  return s ? klanGetir(db, s.klan_id) : null;
}

export function uyeler(db, klanId) {
  return db.prepare('SELECT kullanici_id, katilma FROM klan_uyeleri WHERE klan_id = ? ORDER BY katilma, kullanici_id').all(klanId);
}

export function maymunlar(db, klanId) {
  return db.prepare('SELECT * FROM klan_maymunlari WHERE klan_id = ? ORDER BY id').all(klanId)
    .map((m) => ({ ...m, ...birimDegerleri(m.kart, m.seviye) }));
}

/** Klan gücü: en güçlü ordu büyüklüğündeki maymunların güç toplamı. */
export function klanGucu(db, klanId) {
  return Math.round(maymunlar(db, klanId).map((m) => m.guc).sort((a, b) => b - a).slice(0, ORDU_BOYUTU).reduce((a, b) => a + b, 0));
}

export function beklemeBitisi(db, guildId, kullaniciId) {
  return db.prepare('SELECT bitis FROM klan_bekleme WHERE guild_id = ? AND kullanici_id = ?').get(g(guildId), g(kullaniciId))?.bitis ?? 0;
}

export function aktifSavas(db, klanId) {
  return db.prepare(`SELECT * FROM klan_savaslari WHERE durum IN ('hazirlik', 'suruyor')
    AND (saldiran_id = ? OR savunan_id = ?) ORDER BY id DESC LIMIT 1`).get(klanId, klanId) ?? null;
}

export function klanListesi(db, guildId) {
  return db.prepare(`SELECT k.*, (SELECT COUNT(*) FROM klan_uyeleri u WHERE u.klan_id = k.id) AS uye_sayisi
    FROM klanlar k WHERE guild_id = ? ORDER BY puan DESC, id`).all(g(guildId));
}

/** Klan çiftliklerinin birikmiş üretimini hazineye yazar. */
export function ciftlikTopla(db, klan, simdi = Date.now()) {
  if (!klan || klan.ciftlik <= 0) return klan;
  const saat = Math.floor((simdi - klan.ciftlik_son) / SAAT);
  if (saat <= 0) return klan;
  const uretim = saat * klan.ciftlik * CIFTLIK_URETIMI;
  db.prepare('UPDATE klanlar SET hazine = hazine + ?, ciftlik_son = ciftlik_son + ? WHERE id = ?').run(uretim, saat * SAAT, klan.id);
  return klanGetir(db, klan.id);
}

// ── Kurma, üyelik ────────────────────────────────────────────────────────

function beklemeVar(db, guildId, kullaniciId, simdi) {
  const b = beklemeBitisi(db, guildId, kullaniciId);
  return b > simdi ? b : 0;
}

export function klanKur(db, {
  guildId, kullaniciId, ad, etiket, simdi = Date.now(),
}) {
  const a = String(ad ?? '').trim().replace(/\s+/g, ' ');
  const e = String(etiket ?? '').trim().toUpperCase();
  if (a.length < 3 || a.length > 24) return hata('Klan adı 3–24 karakter olmalı.');
  if (!/^[A-Z0-9ÇĞİÖŞÜ]{2,5}$/.test(e)) return hata('Etiket 2–5 harf ya da rakam olmalı.');
  if (uyeKlani(db, guildId, kullaniciId)) return hata('Zaten bir klandasın.');
  if (beklemeVar(db, guildId, kullaniciId, simdi)) return hata('Klandan ayrıldıktan sonra 24 saat yeni klana giremezsin.');
  if (db.prepare('SELECT 1 FROM klanlar WHERE guild_id = ? AND (lower(ad) = lower(?) OR etiket = ?)').get(g(guildId), a, e)) {
    return hata('Bu ad ya da etiket kullanılıyor.');
  }
  return islem(db, () => {
    if (dus(db, {
      guildId, kullaniciId, miktar: KURMA_BEDELI, tur: TURLER.klan, oyun: 'klan-kur', simdi,
    }) === null) return hata(`Klan kurmak **${KURMA_BEDELI.toLocaleString('tr-TR')}** muz ister.`);
    const { lastInsertRowid: id } = db.prepare(`INSERT INTO klanlar (guild_id, ad, etiket, lider_id, ciftlik_son, kurulus)
      VALUES (?, ?, ?, ?, ?, ?)`).run(g(guildId), a, e, g(kullaniciId), simdi, simdi);
    db.prepare('INSERT INTO klan_uyeleri (guild_id, kullanici_id, klan_id, katilma) VALUES (?, ?, ?, ?)').run(g(guildId), g(kullaniciId), id, simdi);
    db.prepare('DELETE FROM klan_arayanlar WHERE guild_id = ? AND kullanici_id = ?').run(g(guildId), g(kullaniciId));
    return { ok: true, klan: klanGetir(db, Number(id)) };
  });
}

function katil(db, klan, kullaniciId, simdi) {
  db.prepare('INSERT INTO klan_uyeleri (guild_id, kullanici_id, klan_id, katilma) VALUES (?, ?, ?, ?)').run(klan.guild_id, g(kullaniciId), klan.id, simdi);
  db.prepare('DELETE FROM klan_basvurulari WHERE kullanici_id = ?').run(g(kullaniciId));
  db.prepare('DELETE FROM klan_arayanlar WHERE guild_id = ? AND kullanici_id = ?').run(klan.guild_id, g(kullaniciId));
}

/**
 * Davet (lider → üye) ya da istek (üye → klan). Karşı taraftan bekleyen varsa
 * hemen katılım olur.
 */
export function basvur(db, {
  guildId, kullaniciId, klanId, hedefId = null, simdi = Date.now(),
}) {
  let klan;
  let aday;
  let tur;
  if (hedefId) {
    klan = uyeKlani(db, guildId, kullaniciId);
    if (!klan || klan.lider_id !== g(kullaniciId)) return hata('Yalnız klan lideri davet eder.');
    aday = g(hedefId);
    tur = 'davet';
  } else {
    klan = klanGetir(db, Number(klanId));
    if (!klan || klan.guild_id !== g(guildId)) return hata('Klan bulunamadı.');
    aday = g(kullaniciId);
    tur = 'istek';
  }
  if (uyeKlani(db, guildId, aday)) return hata(tur === 'davet' ? 'Bu üye zaten bir klanda.' : 'Zaten bir klandasın.');
  if (uyeler(db, klan.id).length >= UYE_SINIRI) return hata(`Klan dolu (en çok ${UYE_SINIRI} kişi).`);
  if (beklemeVar(db, guildId, aday, simdi)) return hata('Bu üye 24 saatlik klan beklemesinde.');
  const karsi = db.prepare('SELECT tur FROM klan_basvurulari WHERE klan_id = ? AND kullanici_id = ?').get(klan.id, aday);
  if (karsi && karsi.tur !== tur) {
    katil(db, klan, aday, simdi);
    return { ok: true, katildi: true, klan };
  }
  db.prepare(`INSERT INTO klan_basvurulari (klan_id, kullanici_id, tur, zaman) VALUES (?, ?, ?, ?)
    ON CONFLICT (klan_id, kullanici_id) DO UPDATE SET tur = excluded.tur, zaman = excluded.zaman`).run(klan.id, aday, tur, simdi);
  return { ok: true, katildi: false, klan };
}

/** Bekleyen davet/isteği kabul (klan: lider isteği; üye: daveti) ya da reddet. */
export function basvuruYanitla(db, {
  guildId, kullaniciId, klanId, adayId, kabul, simdi = Date.now(),
}) {
  const klan = klanGetir(db, Number(klanId));
  if (!klan || klan.guild_id !== g(guildId)) return hata('Klan bulunamadı.');
  const aday = adayId ? g(adayId) : g(kullaniciId);
  const b = db.prepare('SELECT tur FROM klan_basvurulari WHERE klan_id = ? AND kullanici_id = ?').get(klan.id, aday);
  if (!b) return hata('Bekleyen başvuru yok.');
  if (b.tur === 'istek' && klan.lider_id !== g(kullaniciId)) return hata('İsteği yalnız lider yanıtlar.');
  if (b.tur === 'davet' && aday !== g(kullaniciId)) return hata('Daveti yalnız davet edilen yanıtlar.');
  if (!kabul) {
    db.prepare('DELETE FROM klan_basvurulari WHERE klan_id = ? AND kullanici_id = ?').run(klan.id, aday);
    return { ok: true, katildi: false };
  }
  if (uyeKlani(db, guildId, aday)) return hata('Zaten bir klanda.');
  if (uyeler(db, klan.id).length >= UYE_SINIRI) return hata('Klan dolu.');
  if (beklemeVar(db, guildId, aday, simdi)) return hata('24 saatlik klan beklemesi sürüyor.');
  katil(db, klan, aday, simdi);
  return { ok: true, katildi: true };
}

export function basvurular(db, guildId, kullaniciId) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  return {
    gelenDavetler: db.prepare(`SELECT b.klan_id, b.zaman, k.ad, k.etiket FROM klan_basvurulari b JOIN klanlar k ON k.id = b.klan_id
      WHERE b.kullanici_id = ? AND b.tur = 'davet' AND k.guild_id = ?`).all(g(kullaniciId), g(guildId)),
    gonderilenIstekler: db.prepare(`SELECT b.klan_id FROM klan_basvurulari b WHERE b.kullanici_id = ? AND b.tur = 'istek'`).all(g(kullaniciId)).map((x) => x.klan_id),
    klanIstekleri: klan ? db.prepare("SELECT kullanici_id, zaman FROM klan_basvurulari WHERE klan_id = ? AND tur = 'istek'").all(klan.id) : [],
    klanDavetleri: klan ? db.prepare("SELECT kullanici_id, zaman FROM klan_basvurulari WHERE klan_id = ? AND tur = 'davet'").all(klan.id) : [],
  };
}

export function klanAriyorum(db, { guildId, kullaniciId, acik, simdi = Date.now() }) {
  if (acik) {
    if (uyeKlani(db, guildId, kullaniciId)) return hata('Zaten bir klandasın.');
    db.prepare('INSERT OR REPLACE INTO klan_arayanlar (guild_id, kullanici_id, zaman) VALUES (?, ?, ?)').run(g(guildId), g(kullaniciId), simdi);
  } else {
    db.prepare('DELETE FROM klan_arayanlar WHERE guild_id = ? AND kullanici_id = ?').run(g(guildId), g(kullaniciId));
  }
  return { ok: true };
}

export function arayanlar(db, guildId) {
  return db.prepare('SELECT kullanici_id, zaman FROM klan_arayanlar WHERE guild_id = ? ORDER BY zaman DESC LIMIT 50').all(g(guildId));
}

/** Klan dağılır: maymunlar ve hazine yok olur; süren savaş rakibe hükmen gider. */
export function dagit(db, klan, simdi = Date.now()) {
  return islem(db, () => {
    const savas = aktifSavas(db, klan.id);
    if (savas) {
      const rakip = savas.saldiran_id === klan.id ? savas.savunan_id : savas.saldiran_id;
      // Saldıran dağıldıysa bedeli savunana; savunan dağıldıysa saldıranın bedeli geri.
      db.prepare('UPDATE klanlar SET hazine = hazine + ? WHERE id = ?').run(savas.bedel, rakip);
      db.prepare(`UPDATE klan_savaslari SET durum = 'bitti', bitis = ?, kazanan_id = ?, ozet_json = ? WHERE id = ?`)
        .run(simdi, rakip, JSON.stringify({ neden: 'rakip dağıldı' }), savas.id);
    }
    for (const id of [klan.kategori_id, klan.yazi_id, klan.ses_id].filter(Boolean)) {
      db.prepare('INSERT OR IGNORE INTO klan_kanal_cop (guild_id, kanal_id, sil_zaman) VALUES (?, ?, ?)').run(klan.guild_id, id, simdi);
    }
    db.prepare('DELETE FROM klan_maymunlari WHERE klan_id = ?').run(klan.id);
    db.prepare('DELETE FROM klan_basvurulari WHERE klan_id = ?').run(klan.id);
    db.prepare('DELETE FROM klan_uyeleri WHERE klan_id = ?').run(klan.id);
    db.prepare('DELETE FROM klanlar WHERE id = ?').run(klan.id);
    return { ok: true, dagildi: true };
  });
}

function beklemeKoy(db, guildId, kullaniciId, simdi) {
  db.prepare('INSERT OR REPLACE INTO klan_bekleme (guild_id, kullanici_id, bitis) VALUES (?, ?, ?)').run(g(guildId), g(kullaniciId), simdi + BEKLEME_MS);
}

export function ayril(db, { guildId, kullaniciId, simdi = Date.now() }) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return hata('Bir klanda değilsin.');
  return islem(db, () => {
    db.prepare('DELETE FROM klan_uyeleri WHERE guild_id = ? AND kullanici_id = ?').run(g(guildId), g(kullaniciId));
    beklemeKoy(db, guildId, kullaniciId, simdi);
    const kalan = uyeler(db, klan.id);
    if (kalan.length === 0) return dagit(db, klan, simdi);
    if (klan.lider_id === g(kullaniciId)) db.prepare('UPDATE klanlar SET lider_id = ? WHERE id = ?').run(kalan[0].kullanici_id, klan.id);
    return { ok: true, dagildi: false };
  });
}

export function uyeAt(db, {
  guildId, kullaniciId, hedefId, simdi = Date.now(),
}) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan || klan.lider_id !== g(kullaniciId)) return hata('Yalnız klan lideri üye atar.');
  if (g(hedefId) === g(kullaniciId)) return hata('Kendini atamazsın; ayrılabilirsin.');
  const r = db.prepare('DELETE FROM klan_uyeleri WHERE guild_id = ? AND kullanici_id = ? AND klan_id = ?').run(g(guildId), g(hedefId), klan.id);
  if (r.changes === 0) return hata('Bu üye klanında değil.');
  beklemeKoy(db, guildId, hedefId, simdi);
  return { ok: true };
}

export function dagitIstegi(db, { guildId, kullaniciId, simdi = Date.now() }) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan || klan.lider_id !== g(kullaniciId)) return hata('Klanı yalnız lider dağıtır.');
  for (const u of uyeler(db, klan.id)) beklemeKoy(db, guildId, u.kullanici_id, simdi);
  return dagit(db, klan, simdi);
}

// ── Hazine, bağış, çiftlik, seviye ───────────────────────────────────────

export function haftalikBagis(db, guildId, kullaniciId, simdi = Date.now()) {
  return -(db.prepare(`SELECT COALESCE(SUM(miktar), 0) AS n FROM ekonomi_hareketleri
    WHERE guild_id = ? AND kullanici_id = ? AND tur = ? AND oyun = 'klan-bagis' AND zaman >= ?`)
    .get(g(guildId), g(kullaniciId), TURLER.klan, simdi - 7 * 24 * SAAT).n);
}

export function muzBagisla(db, {
  guildId, kullaniciId, miktar, simdi = Date.now(),
}) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return hata('Bir klanda değilsin.');
  if (!Number.isSafeInteger(miktar) || miktar < 100) return hata('En az 100 muz bağışlanır.');
  const kalan = HAFTALIK_BAGIS_SINIRI - haftalikBagis(db, guildId, kullaniciId, simdi);
  if (miktar > kalan) return hata(`Haftalık bağış sınırın: kalan **${Math.max(0, kalan).toLocaleString('tr-TR')}** muz.`);
  return islem(db, () => {
    if (dus(db, {
      guildId, kullaniciId, miktar, tur: TURLER.klan, oyun: 'klan-bagis', karsiId: `klan-${klan.id}`, simdi,
    }) === null) return hata('Yeterli muzun yok.');
    db.prepare('UPDATE klanlar SET hazine = hazine + ? WHERE id = ?').run(miktar, klan.id);
    return { ok: true };
  });
}

/** Envanterdeki kartı klana bağışlar (geri alınamaz). */
export function maymunBagisla(db, {
  guildId, kullaniciId, kart, simdi = Date.now(),
}) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return hata('Bir klanda değilsin.');
  if (!kartGetir(kart)) return hata('Geçersiz kart.');
  if (serbestAdet(db, guildId, kullaniciId, kart) <= 0) return hata('Bu kart envanterinde serbest değil (seferde ya da pazarda olabilir).');
  return islem(db, () => {
    esyaDus(db, guildId, kullaniciId, kart);
    esyaHareketi(db, {
      guildId, kullaniciId, esya: kart, adet: -1, tur: 'klan-bagis', karsiId: `klan-${klan.id}`, simdi,
    });
    db.prepare('INSERT INTO klan_maymunlari (klan_id, kart, bagislayan, zaman) VALUES (?, ?, ?, ?)').run(klan.id, kart, g(kullaniciId), simdi);
    return { ok: true };
  });
}

function liderKlani(db, guildId, kullaniciId) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return [null, hata('Bir klanda değilsin.')];
  if (klan.lider_id !== g(kullaniciId)) return [null, hata('Bunu yalnız klan lideri yapar.')];
  return [klan, null];
}

export function ciftlikAl(db, { guildId, kullaniciId, simdi = Date.now() }) {
  const [k, h] = liderKlani(db, guildId, kullaniciId);
  if (h) return h;
  const klan = ciftlikTopla(db, k, simdi);
  if (klan.ciftlik >= CIFTLIK_SINIRI) return hata(`En çok ${CIFTLIK_SINIRI} klan çiftliği olur.`);
  const fiyat = ciftlikFiyati(klan.ciftlik);
  const r = db.prepare('UPDATE klanlar SET hazine = hazine - ?, ciftlik = ciftlik + 1, ciftlik_son = CASE WHEN ciftlik = 0 THEN ? ELSE ciftlik_son END WHERE id = ? AND hazine >= ?')
    .run(fiyat, simdi, klan.id, fiyat);
  if (r.changes === 0) return hata(`Hazinede **${fiyat.toLocaleString('tr-TR')}** muz olmalı.`);
  return { ok: true, fiyat };
}

export function seviyeBas(db, {
  guildId, kullaniciId, maymunId, simdi = Date.now(),
}) {
  const [k, h] = liderKlani(db, guildId, kullaniciId);
  if (h) return h;
  ciftlikTopla(db, k, simdi);
  const m = db.prepare('SELECT * FROM klan_maymunlari WHERE id = ? AND klan_id = ?').get(Number(maymunId), k.id);
  if (!m) return hata('Maymun bulunamadı.');
  if (m.seviye >= SEVIYE_SINIRI) return hata(`En yüksek seviye ${SEVIYE_SINIRI}.`);
  const bedel = seviyeBedeli(m.seviye);
  return islem(db, () => {
    const r = db.prepare('UPDATE klanlar SET hazine = hazine - ? WHERE id = ? AND hazine >= ?').run(bedel, k.id, bedel);
    if (r.changes === 0) return hata(`Hazinede **${bedel.toLocaleString('tr-TR')}** muz olmalı.`);
    db.prepare('UPDATE klan_maymunlari SET seviye = seviye + 1 WHERE id = ?').run(m.id);
    return { ok: true, bedel };
  });
}

// ── Savaş ────────────────────────────────────────────────────────────────

export function saldiriAc(db, {
  guildId, kullaniciId, hedefKlanId, simdi = Date.now(),
}) {
  const [k, h] = liderKlani(db, guildId, kullaniciId);
  if (h) return h;
  const klan = ciftlikTopla(db, k, simdi);
  const hedef = klanGetir(db, Number(hedefKlanId));
  if (!hedef || hedef.guild_id !== g(guildId) || hedef.id === klan.id) return hata('Hedef klan bulunamadı.');
  if (aktifSavas(db, klan.id)) return hata('Klanın zaten bir savaşta.');
  if (aktifSavas(db, hedef.id)) return hata('Hedef klan şu an başka bir savaşta.');
  if (hedef.kalkan_bitis > simdi) return hata('Hedef klan kalkan altında (yakın zamanda savaş kaybetti).');
  const benim = klanGucu(db, klan.id);
  const onun = klanGucu(db, hedef.id);
  if (benim <= 0) return hata('Savaşmak için klanda en az bir maymun olmalı.');
  if (onun <= 0) return hata('Hedef klanın maymunu yok.');
  if (onun < benim * GUC_ALT_SINIRI) return hata(`Hedef çok zayıf: yalnız gücü en az %${Math.round(GUC_ALT_SINIRI * 100)} olan klanlara saldırabilirsin.`);
  return islem(db, () => {
    const r = db.prepare('UPDATE klanlar SET hazine = hazine - ? WHERE id = ? AND hazine >= ?').run(SALDIRI_BEDELI, klan.id, SALDIRI_BEDELI);
    if (r.changes === 0) return hata(`Saldırı açmak için hazinede **${SALDIRI_BEDELI.toLocaleString('tr-TR')}** muz olmalı.`);
    const { lastInsertRowid } = db.prepare(`INSERT INTO klan_savaslari (guild_id, saldiran_id, savunan_id, durum, bedel, olusturma, baslangic)
      VALUES (?, ?, ?, 'hazirlik', ?, ?, ?)`).run(g(guildId), klan.id, hedef.id, SALDIRI_BEDELI, simdi, simdi + HAZIRLIK_MS);
    return { ok: true, savasId: Number(lastInsertRowid) };
  });
}

const tarafi = (savas, klanId) => (savas.saldiran_id === klanId ? 'saldiran' : 'savunan');

/** Hazırlıkta üyenin ordusu: havuzdan en çok 2 maymun, her biri cephe ve sıra ile. */
export function dizilimAyarla(db, {
  guildId, kullaniciId, secim,
}) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return hata('Bir klanda değilsin.');
  const savas = aktifSavas(db, klan.id);
  if (!savas || savas.durum !== 'hazirlik') return hata('Dizilim yalnız savaş hazırlığında yapılır.');
  if (!Array.isArray(secim) || secim.length > ORDU_UYE_BASINA) return hata(`En çok ${ORDU_UYE_BASINA} maymun seçilir.`);
  const havuz = new Map(maymunlar(db, klan.id).map((m) => [m.id, m]));
  const dizilim = JSON.parse(savas.dizilim_json);
  const taraf = tarafi(savas, klan.id);
  const tarafDizilim = dizilim[taraf] ?? {};
  const baskalari = Object.entries(tarafDizilim).filter(([u]) => u !== g(kullaniciId)).flatMap(([, l]) => l);
  const temiz = [];
  for (const s of secim) {
    const m = havuz.get(Number(s?.maymunId));
    if (!m) return hata('Maymun klan havuzunda değil.');
    if (![0, 1, 2].includes(s.cephe)) return hata('Geçersiz cephe.');
    if (baskalari.some((x) => x.maymunId === m.id) || temiz.some((x) => x.maymunId === m.id)) return hata(`${m.ad} başka bir üyenin ordusunda.`);
    temiz.push({ maymunId: m.id, cephe: s.cephe, sira: s.sira === 'arka' ? 'arka' : 'on' });
  }
  const yetenekli = [...baskalari, ...temiz].filter((x) => havuz.get(x.maymunId)?.yetenek).length;
  if (yetenekli > ENFAZLA_YETENEKLI) return hata(`Orduda en çok ${ENFAZLA_YETENEKLI} yetenekli (Mitik) maymun olabilir.`);
  tarafDizilim[g(kullaniciId)] = temiz;
  dizilim[taraf] = tarafDizilim;
  db.prepare('UPDATE klan_savaslari SET dizilim_json = ? WHERE id = ?').run(JSON.stringify(dizilim), savas.id);
  return { ok: true };
}

/** Dizilim yapmayan üyelerin yerine boşta kalan en güçlü maymunlar cephelere dağıtılır. */
function orduKur(db, savas, klanId, taraf) {
  const dizilim = JSON.parse(savas.dizilim_json)[taraf] ?? {};
  const havuz = maymunlar(db, klanId);
  const uyeListesi = uyeler(db, klanId).map((u) => u.kullanici_id);
  const ordu = [];
  const kullanilan = new Set();
  let yetenekli = 0;
  for (const u of uyeListesi) {
    for (const s of dizilim[u] ?? []) {
      const m = havuz.find((x) => x.id === s.maymunId);
      if (!m || kullanilan.has(m.id)) continue;
      kullanilan.add(m.id);
      if (m.yetenek) yetenekli += 1;
      ordu.push({ maymunId: m.id, kart: m.kart, seviye: m.seviye, sahip: u, cephe: s.cephe, sira: s.sira });
    }
  }
  const bos = havuz.filter((m) => !kullanilan.has(m.id)).sort((a, b) => b.guc - a.guc);
  let c = 0;
  for (const u of uyeListesi) {
    let eksik = ORDU_UYE_BASINA - ordu.filter((o) => o.sahip === u).length;
    while (eksik > 0) {
      const i = bos.findIndex((m) => !m.yetenek || yetenekli < ENFAZLA_YETENEKLI);
      if (i < 0) break;
      const [m] = bos.splice(i, 1);
      if (m.yetenek) yetenekli += 1;
      ordu.push({ maymunId: m.id, kart: m.kart, seviye: m.seviye, sahip: u, cephe: c % 3, sira: 'on' });
      c += 1;
      eksik -= 1;
    }
  }
  return ordu;
}

/** Hazırlığı biten savaşı başlatır. */
export function savasiBaslat(db, savas, simdi = Date.now()) {
  const s = savasBaslat({
    saldiran: orduKur(db, savas, savas.saldiran_id, 'saldiran'),
    savunan: orduKur(db, savas, savas.savunan_id, 'savunan'),
  }, { simdi, turSuresi: TUR_SURESI });
  db.prepare("UPDATE klan_savaslari SET durum = 'suruyor', durum_json = ? WHERE id = ?").run(JSON.stringify(s), savas.id);
  if (s.bitti) return savasiSonlandir(db, { ...savas, durum_json: JSON.stringify(s) }, s, simdi);
  return { ok: true, durum: s };
}

function uyeKumesi(db, klanId) {
  return new Set(uyeler(db, klanId).map((u) => u.kullanici_id));
}

/** Tur süresi dolduysa ya da bütün emirler verildiyse turu çözer (servis ve rotalar çağırır). */
export function savasIlerlet(db, savas, simdi = Date.now(), { zorla = false } = {}) {
  if (savas.durum === 'hazirlik') return simdi >= savas.baslangic ? savasiBaslat(db, savas, simdi) : { ok: true };
  if (savas.durum !== 'suruyor') return { ok: true };
  const s = JSON.parse(savas.durum_json);
  let degisti = false;
  // Bir istekte en çok birkaç yarım tur çözülür (iki taraf da hazırsa üst üste).
  for (let i = 0; i < 2 && !s.bitti; i += 1) {
    const klanId = s.sira === 'saldiran' ? savas.saldiran_id : savas.savunan_id;
    const hazir = turHazirMi(s, uyeKumesi(db, klanId));
    if (!(zorla || hazir || simdi >= s.siraBitis)) break;
    turCoz(s, { simdi, turSuresi: TUR_SURESI });
    degisti = true;
    zorla = false;
    if (i === 0 && !turHazirMi(s, uyeKumesi(db, s.sira === 'saldiran' ? savas.saldiran_id : savas.savunan_id))) break;
  }
  if (!degisti) return { ok: true, durum: s };
  db.prepare('UPDATE klan_savaslari SET durum_json = ? WHERE id = ?').run(JSON.stringify(s), savas.id);
  if (s.bitti) return savasiSonlandir(db, savas, s, simdi);
  return { ok: true, durum: s };
}

/** Ödül ve cezalar (Abdullah, 2026-12-07). */
export function savasiSonlandir(db, savas, s, simdi = Date.now()) {
  return islem(db, () => {
    const kazananId = s.kazanan === 'saldiran' ? savas.saldiran_id : savas.savunan_id;
    const kaybedenId = kazananId === savas.saldiran_id ? savas.savunan_id : savas.saldiran_id;
    const kazanan = klanGetir(db, kazananId);
    const kaybeden = klanGetir(db, kaybedenId);
    const ozet = { kazanan: kazananId, kaybeden: kaybedenId, neden: s.neden };
    if (!kazanan || !kaybeden) {
      db.prepare("UPDATE klan_savaslari SET durum = 'bitti', bitis = ?, kazanan_id = ?, ozet_json = ? WHERE id = ?").run(simdi, kazananId, JSON.stringify(ozet), savas.id);
      return { ok: true, bitti: true, ozet };
    }
    // Saldırı bedeli: saldıran kazanırsa geri, kaybederse savunana.
    db.prepare('UPDATE klanlar SET hazine = hazine + ? WHERE id = ?').run(savas.bedel, kazananId);
    const calinan = Math.min(CALMA_TAVANI, Math.floor(kaybeden.hazine * CALMA_ORANI));
    const kalan = kaybeden.hazine - calinan;
    const ekKayip = Math.floor(kalan * EK_KAYIP_ORANI);
    const uyeListesi = uyeler(db, kazananId);
    const kisiBasi = uyeListesi.length ? Math.floor(calinan / 2 / uyeListesi.length) : 0;
    const hazineye = calinan - kisiBasi * uyeListesi.length;
    db.prepare('UPDATE klanlar SET hazine = hazine - ? WHERE id = ?').run(calinan + ekKayip, kaybedenId);
    db.prepare('UPDATE klanlar SET hazine = hazine + ?, puan = puan + ? WHERE id = ?').run(hazineye, PUAN_KAZANC, kazananId);
    for (const u of uyeListesi) {
      if (kisiBasi > 0) {
        ekle(db, {
          guildId: savas.guild_id, kullaniciId: u.kullanici_id, miktar: kisiBasi, tur: TURLER.klan, oyun: 'klan-ganimet', karsiId: `klan-${kaybedenId}`, simdi,
        });
      }
    }
    let yikilan = 0;
    if (kaybedenId === savas.savunan_id && kaybeden.ciftlik > 0) {
      yikilan = Math.ceil(kaybeden.ciftlik * CIFTLIK_YIKIM_ORANI);
      db.prepare('UPDATE klanlar SET ciftlik = MAX(0, ciftlik - ?) WHERE id = ?').run(yikilan, kaybedenId);
    }
    db.prepare('UPDATE klanlar SET puan = MAX(0, puan - ?), kalkan_bitis = ? WHERE id = ?').run(PUAN_KAYIP, simdi + KALKAN_MS, kaybedenId);
    Object.assign(ozet, {
      calinan, kisiBasi, hazineye, ekKayip, yikilan, bedel: savas.bedel,
    });
    db.prepare("UPDATE klan_savaslari SET durum = 'bitti', bitis = ?, kazanan_id = ?, durum_json = ?, ozet_json = ? WHERE id = ?")
      .run(simdi, kazananId, JSON.stringify(s), JSON.stringify(ozet), savas.id);
    return { ok: true, bitti: true, ozet };
  });
}

function savasVeTaraf(db, guildId, kullaniciId) {
  const klan = uyeKlani(db, guildId, kullaniciId);
  if (!klan) return [null, null, hata('Bir klanda değilsin.')];
  const savas = aktifSavas(db, klan.id);
  if (!savas || savas.durum !== 'suruyor') return [null, null, hata('Süren bir savaş yok.')];
  return [savas, tarafi(savas, klan.id), null];
}

/** Birden çok emri tek seferde verir; tur hazırsa hemen çözülür. */
export function emirleriVer(db, {
  guildId, kullaniciId, emirler, simdi = Date.now(),
}) {
  const [savas, taraf, h] = savasVeTaraf(db, guildId, kullaniciId);
  if (h) return h;
  if (!Array.isArray(emirler) || emirler.length === 0 || emirler.length > ORDU_BOYUTU * 2) return hata('Emir listesi geçersiz.');
  const s = JSON.parse(savas.durum_json);
  for (const e of emirler) {
    const r = emirVer(s, {
      taraf, kullaniciId, birimId: e?.birimId, eylem: e?.eylem, hedef: e?.hedef ?? null,
    });
    if (!r.ok) return r;
  }
  db.prepare('UPDATE klan_savaslari SET durum_json = ? WHERE id = ?').run(JSON.stringify(s), savas.id);
  return savasIlerlet(db, { ...savas, durum_json: JSON.stringify(s) }, simdi);
}

export function takviye(db, {
  guildId, kullaniciId, maymunId, cephe, sira, simdi = Date.now(),
}) {
  const [savas, taraf, h] = savasVeTaraf(db, guildId, kullaniciId);
  if (h) return h;
  const klan = uyeKlani(db, guildId, kullaniciId);
  const m = maymunlar(db, klan.id).find((x) => x.id === Number(maymunId));
  if (!m) return hata('Maymun klan havuzunda değil.');
  if (![0, 1, 2].includes(cephe)) return hata('Geçersiz cephe.');
  const s = JSON.parse(savas.durum_json);
  const bedel = takviyeBedeli(s.takviye[taraf]);
  return islem(db, () => {
    const r = takviyeGonder(s, taraf, {
      maymunId: m.id, kart: m.kart, seviye: m.seviye, sahip: kullaniciId, cephe, sira,
    });
    if (!r.ok) return r;
    const d = db.prepare('UPDATE klanlar SET hazine = hazine - ? WHERE id = ? AND hazine >= ?').run(bedel, klan.id, bedel);
    if (d.changes === 0) return hata(`Takviye için hazinede **${bedel.toLocaleString('tr-TR')}** muz olmalı.`);
    db.prepare('UPDATE klan_savaslari SET durum_json = ? WHERE id = ?').run(JSON.stringify(s), savas.id);
    return { ok: true, bedel };
  });
}

/** Servis: süresi dolan hazırlık ve turları ilerletir. */
export function savaslariIlerlet(db, guildId, simdi = Date.now()) {
  const sonuc = [];
  for (const savas of db.prepare("SELECT * FROM klan_savaslari WHERE guild_id = ? AND durum IN ('hazirlik', 'suruyor')").all(g(guildId))) {
    sonuc.push({ id: savas.id, ...savasIlerlet(db, savas, simdi) });
  }
  return sonuc;
}
