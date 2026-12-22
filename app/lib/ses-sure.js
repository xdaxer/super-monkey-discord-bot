/**
 * Ses süresi sıralaması: seste geçen dakikalar, AFK'ya karşı korumalı.
 *
 * Bir dakika iki kapıdan geçerse yazılır:
 *
 * 1. Kanal kuralları (ses XP'siyle ortak, lib/seviye.js `sesKatilimcilari`):
 *    AFK kanalı, botlar ve kulaklığı kapalı üyeler sayılmaz; kanalda kulaklığı
 *    açık en az iki insan ve mikrofonu açık en az bir insan olmalı. Discord
 *    boşta kalan üyeyi sunucunun AFK zaman aşımında AFK kanalına taşır, oradaki
 *    süre sayılmaz.
 * 2. Günlük tavan: bir Türkiye gününde en çok `seviye.sesGunlukDk` (varsayılan
 *    960 = 16 saat) dakika.
 *
 * Ödüller: sayılan her tam saat `seviye.sesSaatlikMuz` (varsayılan 10.000) muz,
 * saat eşikleri ayrıca başarım (lib/basarimlar.js "ses" kategorisi). İkisini de
 * servisler/ses-sure.js saat dolduğu dakikada verir; üye sesten çıkınca oturum
 * özeti DM'le gider (`seviye.sesDm`).
 *
 * Sayılar docs/ekonomi.md "Ses süresi sıralaması" bölümüyle aynıdır.
 */

import { ayarGetir, sistemAcikMi } from './ayarlar.js';
import { ekle, trGunBaslangici, TURLER } from './ekonomi.js';
import { uzakMi } from './ekonomi-uzak.js';
import { haftaBaslangici } from './siralamalar.js';

export const ACIK_AYAR = 'seviye.sesSiralama';
export const GUNLUK_AYAR = 'seviye.sesGunlukDk';
export const DUYURU_AYAR = 'seviye.sesDuyuruKanal';
export const SAATLIK_AYAR = 'seviye.sesSaatlikMuz';
export const DM_AYAR = 'seviye.sesDm';
/** Bundan az sayılan, ödülsüz oturumun özeti DM'le gönderilmez (kısa giriş-çıkışlar). */
export const DM_ESIK_DK = 10;

/** /zenginler ve Activity sıralamasındaki ses türleri (lib/siralamalar.js). */
export const SES_TURLERI = Object.freeze(['ses', 'sesToplam']);
/** Ses sıralamalarının altındaki kural notu (/zenginler ve Activity). */
export const SES_DIPNOT = 'AFK kanalı, kulaklığı kapalıyken ve kanalda tek başına geçen süre sayılmaz.';

const GUN_MS = 86_400_000;
const DK_MS = 60_000;

/** Ses süresi sıralaması bu sunucuda çalışıyor mu (seviye sistemi ve ayar açık). */
export function sesSiralamaAcikMi(db, guildId) {
  return sistemAcikMi(db, guildId, 'seviye') && Boolean(ayarGetir(db, guildId, ACIK_AYAR));
}

/** Üyenin bu Türkiye gününde sayılan dakikası. */
export function gunlukDakika(db, guildId, kullaniciId, simdi = Date.now()) {
  const satir = db
    .prepare('SELECT dakika FROM ses_sureleri WHERE guild_id = ? AND kullanici_id = ? AND gun = ?')
    .get(String(guildId), String(kullaniciId), trGunBaslangici(simdi));
  return satir?.dakika ?? 0;
}

/** Üyenin bu hafta (Pazartesi 00:00 TR'den beri) sayılan dakikası. */
export function haftalikDakika(db, guildId, kullaniciId, simdi = Date.now()) {
  const hafta = haftaBaslangici(simdi);
  const satir = db
    .prepare(`SELECT COALESCE(SUM(dakika), 0) AS dakika FROM ses_sureleri
              WHERE guild_id = ? AND kullanici_id = ? AND gun >= ? AND gun < ?`)
    .get(String(guildId), String(kullaniciId), hafta, hafta + 7 * GUN_MS);
  return satir?.dakika ?? 0;
}

/** Üyenin bütün zamanlarda sayılan dakikası. */
export function toplamDakika(db, guildId, kullaniciId) {
  const satir = db
    .prepare('SELECT COALESCE(SUM(dakika), 0) AS dakika FROM ses_sureleri WHERE guild_id = ? AND kullanici_id = ?')
    .get(String(guildId), String(kullaniciId));
  return satir?.dakika ?? 0;
}

/**
 * Dakika yazar; günlük `tavan` (0 = sınırsız) aşılmayacak kadar kırpılır.
 * @returns {number} gerçekten yazılan dakika
 */
export function dakikaEkle(db, {
  guildId, kullaniciId, dakika = 1, simdi = Date.now(), tavan = 0,
} = {}) {
  let eklenecek = Math.max(0, Math.floor(dakika));
  if (tavan > 0) eklenecek = Math.min(eklenecek, Math.max(0, tavan - gunlukDakika(db, guildId, kullaniciId, simdi)));
  if (eklenecek <= 0) return 0;
  db.prepare(
    `INSERT INTO ses_sureleri (guild_id, kullanici_id, gun, dakika) VALUES (?, ?, ?, ?)
     ON CONFLICT(guild_id, kullanici_id, gun) DO UPDATE SET dakika = ses_sureleri.dakika + excluded.dakika`,
  ).run(String(guildId), String(kullaniciId), trGunBaslangici(simdi), eklenecek);
  return eklenecek;
}

/**
 * Sayılan bir tam saatin muz ödülü. Ekonomi kapalıysa, ayar 0'sa ya da üye
 * ekonomiden uzaklaştırıldıysa hiçbir şey yazmaz.
 * @returns {number} verilen muz
 */
export function saatOdulu(db, { guildId, kullaniciId, simdi = Date.now() }) {
  const miktar = ayarGetir(db, guildId, SAATLIK_AYAR);
  if (!(miktar > 0) || !sistemAcikMi(db, guildId, 'ekonomi') || uzakMi(db, guildId, kullaniciId)) return 0;
  ekle(db, { guildId, kullaniciId, miktar, tur: TURLER.ses, simdi });
  return miktar;
}

// ── Oturumlar (bellekte) ─────────────────────────────────────────────────────
// Sesten çıkınca DM'le giden özet için: girişten çıkışa sayılan dakika, verilen
// muz ve başarımlar. Bot yeniden başlarsa o an sesteki üyelerin oturumu ilk
// sayılan dakikadan başlar; kayıp yalnız özetin süre satırıdır, dakikalar
// veritabanındadır.

const oturumlar = new Map();
const anahtar = (guildId, kullaniciId) => `${guildId}:${kullaniciId}`;

/** Testler için. */
export function oturumlariSifirla() {
  oturumlar.clear();
}

export function oturumGetir(guildId, kullaniciId) {
  return oturumlar.get(anahtar(guildId, kullaniciId)) ?? null;
}

/** Sese girişte (ya da ilk sayılan dakikada) oturumu açar; açıksa dokunmaz. */
export function oturumBaslat(guildId, kullaniciId, simdi = Date.now()) {
  const k = anahtar(guildId, kullaniciId);
  if (!oturumlar.has(k)) oturumlar.set(k, { baslangic: simdi, sayilanDk: 0, muz: 0, basarimlar: [] });
  return oturumlar.get(k);
}

/** Ses turunun yazdıklarını oturuma ekler. */
export function oturumaYaz(guildId, kullaniciId, { dakika = 0, muz = 0, basarimlar = [] } = {}, simdi = Date.now()) {
  const o = oturumBaslat(guildId, kullaniciId, simdi - dakika * DK_MS);
  o.sayilanDk += dakika;
  o.muz += muz;
  o.basarimlar.push(...basarimlar);
  return o;
}

/** Sesten çıkışta oturumu kapatır; `sureDk` girişten beri geçen süredir. */
export function oturumBitir(guildId, kullaniciId, simdi = Date.now()) {
  const k = anahtar(guildId, kullaniciId);
  const o = oturumlar.get(k);
  oturumlar.delete(k);
  if (!o) return null;
  return { ...o, sureDk: Math.max(o.sayilanDk, Math.floor((simdi - o.baslangic) / DK_MS)) };
}

/** Haftalık duyuru: geçen hafta duyurulmadıysa ve hafta yeni başladıysa (ilk 2 gün) onun başlangıcı, değilse null. */
export function duyurulacakHafta(db, guildId, simdi = Date.now()) {
  const buHafta = haftaBaslangici(simdi);
  if (simdi - buHafta >= 2 * GUN_MS) return null;
  const gecen = buHafta - 7 * GUN_MS;
  const var_ = db
    .prepare('SELECT 1 FROM ses_duyurulari WHERE guild_id = ? AND hafta = ?')
    .get(String(guildId), gecen);
  return var_ ? null : gecen;
}

/** Haftanın duyurulduğunu (ya da duyurulacak bir şey olmadığını) kaydeder. */
export function duyuruKaydet(db, guildId, hafta, simdi = Date.now()) {
  db.prepare('INSERT OR IGNORE INTO ses_duyurulari (guild_id, hafta, zaman) VALUES (?, ?, ?)')
    .run(String(guildId), hafta, simdi);
}
