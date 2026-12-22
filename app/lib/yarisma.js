/**
 * Etkinlik yarışması: süreli, ödüllü, ana ekonomiden ayrı bir muz yarışı.
 *
 * Yarışma ayrı bir "sanal sunucu" kimliğinde (`<guildId>:yarisma`) oynanır:
 * Activity `X-Etkinlik: 1` başlığıyla istek atınca web/sunucu.js o isteğin
 * `guildId`'sini sanal kimliğe çevirir. Böylece cüzdan, çiftlik, maymunlar,
 * mağaza, banka, borsa, boss ve prestij kodu hiç değişmeden ayrı bakiyeyle
 * çalışır; ana bakiye, envanter ve sıralama etkilenmez.
 *
 * Kurallar:
 *  - Herkes BASLANGIC_PARA ile başlar (ilk girişte bir kez).
 *  - Düello/XOX, takas, pazar, para gönderme, hediye, kredi,
 *    piyango, promosyon ve klan yarışmada kapalıdır (yan hesapla para
 *    toplamayı önlemek için; kumar açık (Abdullah'ın kararı, 2026-12-08).
 *  - Discord hesabı en az HESAP_YASI_GUN günlük olmalı.
 *  - Puan: toplam servet (bakiye + bankadaki mevduat + hisse değeri),
 *    lib/siralamalar.js `toplam` türü.
 *  - Bitişten sonra yarışma salt okunurdur; sıralama donar.
 */

import { ayarGetir } from './ayarlar.js';

export const BASLANGIC_PARA = 1000;
export const HESAP_YASI_GUN = 30;
const DISCORD_EPOCH = 1_420_070_400_000n;

export const sanalKimlik = (guildId) => `${guildId}:yarisma`;

/** Yarışmada kapalı yollar (önek eşleşmesi). */
export const KAPALI_YOLLAR = Object.freeze([
  '/api/duello', '/api/xox', '/api/takas', '/api/pazar',
  '/api/gonder', '/api/envanter/hediye', '/api/kredi', '/api/piyango', '/api/promo',
  '/api/klan', '/api/magaza/rol', '/api/magaza/renk', '/api/davetler', '/api/profil', '/api/satranc',
]);

/** Yarışmada da ana sunucuda kalan yollar (kimlik, duyuru, katalog, yönetim). */
export const GERCEK_YOLLAR = Object.freeze([
  '/api/ben', '/api/giris', '/api/olaylar', '/api/akis', '/api/emoji', '/api/avatar',
  '/api/katalog', '/api/uyeler', '/api/nabiz', '/api/talep', '/api/yonetim', '/api/yarisma',
]);

/**
 * Yönetim panelinin etkinlik modunda yarışma ekonomisine bakan yolları:
 * panel özeti, hareketler, satışlar, üye, muz ver/al, kullanım, grev, yoklama
 * ve 2x muz gibi ekonomi etkinlikleri (duyurusu ana sunucunun kanalına gider).
 * Ana sunucuda kalanlar: ayarlar, roller, uzaklaştırma (iki ekonomiye de
 * geçerli), boss (Discord mesajlı), bildirim/duyuru, yarışma zamanlaması ve
 * yarışmada zaten kapalı pazar, promo, mağaza rolleri.
 */
export const ETKINLIK_YONETIM_YOLLARI = Object.freeze([
  '/api/yonetim/panel', '/api/yonetim/hareketler', '/api/yonetim/satislar',
  '/api/yonetim/uye', '/api/yonetim/muz', '/api/yonetim/kullanim',
  '/api/yonetim/grev', '/api/yonetim/yoklama', '/api/yonetim/etkinlik',
]);

const onekle = (liste, yol) => liste.some((o) => yol === o || yol.startsWith(`${o}/`));
export const kapaliMi = (yol) => onekle(KAPALI_YOLLAR, yol);
export const etkinlikYonetimiMi = (yol) => onekle(ETKINLIK_YONETIM_YOLLARI, yol);
export const gercekMi = (yol) => !etkinlikYonetimiMi(yol) && onekle(GERCEK_YOLLAR, yol);

/** Yarışmanın zamanları ve durumu. */
export function yarismaDurumu(db, guildId, simdi = Date.now()) {
  const baslangic = Number(ayarGetir(db, guildId, 'yarisma.baslangic')) || 0;
  const bitis = Number(ayarGetir(db, guildId, 'yarisma.bitis')) || 0;
  const tanimli = baslangic > 0 && bitis > baslangic;
  return {
    baslangic,
    bitis,
    tanimli,
    acik: tanimli && simdi >= baslangic && simdi < bitis,
    bitti: tanimli && simdi >= bitis,
    baslamadi: tanimli && simdi < baslangic,
  };
}

/** Discord kimliğinden hesap açılış zamanı (ms). */
export function hesapZamani(kullaniciId) {
  try {
    return Number((BigInt(kullaniciId) >> 22n) + DISCORD_EPOCH);
  } catch {
    return Date.now();
  }
}

export function hesapYeterliMi(kullaniciId, simdi = Date.now()) {
  return simdi - hesapZamani(kullaniciId) >= HESAP_YASI_GUN * 86_400_000;
}

/**
 * Oyuncunun yarışma hesabını açar ve başlangıç parasını bir kez verir.
 * @returns {boolean} bu çağrıda yeni hesap açıldıysa true
 */
export function hesapHazirla(db, guildId, kullaniciId, simdi = Date.now()) {
  const g = sanalKimlik(guildId);
  const k = String(kullaniciId);
  const var_ = db.prepare('SELECT 1 FROM bakiyeler WHERE guild_id = ? AND kullanici_id = ?').get(g, k);
  if (var_) return false;
  db.prepare('INSERT INTO bakiyeler (guild_id, kullanici_id, bakiye) VALUES (?, ?, ?)').run(g, k, BASLANGIC_PARA);
  db.prepare(
    `INSERT INTO ekonomi_hareketleri (guild_id, kullanici_id, tur, miktar, bakiye_sonra, karsi_id, zaman, oyun)
     VALUES (?, ?, 'yarisma-baslangic', ?, ?, NULL, ?, NULL)`,
  ).run(g, k, BASLANGIC_PARA, BASLANGIC_PARA, simdi);
  return true;
}

/** Yarışmaya katılan oyuncu sayısı. */
export function katilimci(db, guildId) {
  return db.prepare('SELECT COUNT(*) AS n FROM bakiyeler WHERE guild_id = ?').get(sanalKimlik(guildId)).n;
}

/** Duyurusu yapılan aşamalar ('basladi', 'bitti'); yarışma zamanıyla anahtarlanır. */
function duyuruTablosu(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS yarisma_duyurulari (
    guild_id TEXT NOT NULL, baslangic INTEGER NOT NULL, asama TEXT NOT NULL, zaman INTEGER NOT NULL,
    PRIMARY KEY (guild_id, baslangic, asama))`);
}

/** Aşamayı duyurulmuş olarak işaretler; daha önce işaretliyse false döner. */
export function asamaIsaretle(db, guildId, baslangic, asama, simdi = Date.now()) {
  duyuruTablosu(db);
  const r = db.prepare('INSERT OR IGNORE INTO yarisma_duyurulari (guild_id, baslangic, asama, zaman) VALUES (?, ?, ?, ?)')
    .run(String(guildId), baslangic, asama, simdi);
  return r.changes > 0;
}

export function asamaDuyurulduMu(db, guildId, baslangic, asama) {
  duyuruTablosu(db);
  return Boolean(db.prepare('SELECT 1 FROM yarisma_duyurulari WHERE guild_id = ? AND baslangic = ? AND asama = ?')
    .get(String(guildId), baslangic, asama));
}
