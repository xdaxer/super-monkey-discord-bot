/**
 * Profil vitrini: üye envanterindeki kartlardan ve kazandığı başarımlardan
 * en çok üçer tanesini profilinde sergiler (/profil görseli ve Activity'de
 * Profil ekranı).
 *
 * Seçim kaydedilirken sahiplik denetlenir. Kart sonradan satılır ya da
 * bağışlanırsa kayıt silinmez, gösterimde atlanır; kart geri gelirse yeniden
 * görünür. Başarımlar geri alınmadığı için kazanılan başarım hep geçerlidir.
 */

import { basarimGetir, KADEMELER } from './basarimlar.js';
import { envanter } from './envanter.js';
import { kartGetir } from './kasalar.js';

export const VITRIN_KART_ADEDI = 3;
export const VITRIN_BASARIM_ADEDI = 3;

function diziOku(json) {
  try {
    const d = JSON.parse(json);
    return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Kayıtlı seçim (denetimsiz, sıralı). */
export function vitrinKaydi(db, guildId, kullaniciId) {
  const satir = db
    .prepare('SELECT kartlar, basarimlar FROM profil_vitrinleri WHERE guild_id = ? AND kullanici_id = ?')
    .get(String(guildId), String(kullaniciId));
  return { kartlar: diziOku(satir?.kartlar ?? '[]'), basarimlar: diziOku(satir?.basarimlar ?? '[]') };
}

function kazanilanBasarimlar(db, guildId, kullaniciId) {
  const satirlar = db
    .prepare('SELECT basarim FROM basarimlar WHERE guild_id = ? AND kullanici_id = ?')
    .all(String(guildId), String(kullaniciId));
  return new Set(satirlar.map((s) => s.basarim));
}

/**
 * Gösterilecek vitrin: yalnız hâlâ elde olan kartlar ve kazanılmış başarımlar.
 * @returns {{kartlar: Array<object>, basarimlar: Array<object>}}
 */
export function vitrin(db, guildId, kullaniciId) {
  const kayit = vitrinKaydi(db, guildId, kullaniciId);
  const sahip = envanter(db, guildId, kullaniciId);
  const kazanilan = kazanilanBasarimlar(db, guildId, kullaniciId);
  const kartlar = kayit.kartlar
    .filter((k) => (sahip[k] ?? 0) > 0 && kartGetir(k))
    .map((k) => {
      const kart = kartGetir(k);
      return {
        kimlik: kart.kimlik, ad: kart.ad, nadirlik: kart.nadirlik, emojiAdi: kart.emojiAdi,
        parlak: Boolean(kart.parlak), paragon: Boolean(kart.paragon),
      };
    });
  const basarimlar = kayit.basarimlar
    .filter((k) => kazanilan.has(k) && basarimGetir(k))
    .map((k) => {
      const t = basarimGetir(k);
      return {
        kimlik: t.kimlik, ad: t.ad, aciklama: t.aciklama, kademe: t.kademe, kademeAd: KADEMELER[t.kademe].ad,
      };
    });
  return { kartlar, basarimlar };
}

function liste(deger, ad, enFazla) {
  if (deger === undefined || deger === null) return { ok: true, liste: null };
  if (!Array.isArray(deger) || deger.some((x) => typeof x !== 'string' || x.length > 80)) {
    return { ok: false, sebep: `Geçersiz ${ad} listesi.` };
  }
  if (new Set(deger).size !== deger.length) return { ok: false, sebep: `Aynı ${ad} iki kez seçilemez.` };
  if (deger.length > enFazla) return { ok: false, sebep: `Vitrine en çok **${enFazla}** ${ad} konabilir.` };
  return { ok: true, liste: deger };
}

/**
 * Vitrini ayarlar. Verilmeyen (undefined/null) alan değişmez; boş dizi temizler.
 * @returns {{ok: true, vitrin: object} | {ok: false, sebep: string}}
 */
export function vitrinAyarla(db, {
  guildId, kullaniciId, kartlar, basarimlar, simdi = Date.now(),
}) {
  const k = liste(kartlar, 'kart', VITRIN_KART_ADEDI);
  if (!k.ok) return k;
  const b = liste(basarimlar, 'başarım', VITRIN_BASARIM_ADEDI);
  if (!b.ok) return b;

  if (k.liste) {
    const sahip = envanter(db, guildId, kullaniciId);
    const yanlis = k.liste.find((x) => !kartGetir(x) || (sahip[x] ?? 0) <= 0);
    if (yanlis) return { ok: false, sebep: 'Yalnız envanterinde olan kartları sergileyebilirsin.' };
  }
  if (b.liste) {
    const kazanilan = kazanilanBasarimlar(db, guildId, kullaniciId);
    const yanlis = b.liste.find((x) => !kazanilan.has(x));
    if (yanlis) return { ok: false, sebep: 'Yalnız kazandığın başarımları sergileyebilirsin.' };
  }

  const once = vitrinKaydi(db, guildId, kullaniciId);
  db.prepare(`
    INSERT INTO profil_vitrinleri (guild_id, kullanici_id, kartlar, basarimlar, guncelleme)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (guild_id, kullanici_id) DO UPDATE SET
      kartlar = excluded.kartlar, basarimlar = excluded.basarimlar, guncelleme = excluded.guncelleme
  `).run(
    String(guildId), String(kullaniciId),
    JSON.stringify(k.liste ?? once.kartlar), JSON.stringify(b.liste ?? once.basarimlar), simdi,
  );
  return { ok: true, vitrin: vitrin(db, guildId, kullaniciId) };
}
