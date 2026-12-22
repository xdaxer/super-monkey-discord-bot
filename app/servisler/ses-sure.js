import { ayarGetir, sistemAcikMi } from '../lib/ayarlar.js';
import { BASARIMLAR, basarimlariKontrolEt, odulMetni } from '../lib/basarimlar.js';
import { dakikaMetni, gomu, zaman } from '../lib/bicim.js';
import { veritabani } from '../lib/db.js';
import { muz } from '../lib/ekonomi.js';
import { uzakMi } from '../lib/ekonomi-uzak.js';
import {
  dakikaEkle, DM_AYAR, DM_ESIK_DK, DUYURU_AYAR, duyuruKaydet, duyurulacakHafta, gunlukDakika, GUNLUK_AYAR,
  oturumaYaz, oturumBitir, SAATLIK_AYAR, saatOdulu, SES_DIPNOT, sesSiralamaAcikMi, toplamDakika,
} from '../lib/ses-sure.js';
import { degerMetni, siralama } from '../lib/siralamalar.js';
import { SES_PERIYOT_MS, sesDurumlari, sesKatilimcilari } from '../lib/seviye.js';

/** Haftalık duyuruda listelenen kişi sayısı. */
export const DUYURU_ADEDI = 10;

/** Ses başarımı kazanana, ses kanalının sohbetine düşen tebrik. */
export function basarimMesaji(kullaniciId, yeniler) {
  const satirlar = yeniler.map(({ tanim }) => (
    `<@${kullaniciId}> seste **${tanim.hedef.toLocaleString('tr-TR')} saati** doldurdu: `
    + `**${tanim.ad}** başarımı. Ödül: ${odulMetni(tanim.odul, muz)}`
  ));
  return { content: satirlar.join('\n'), allowedMentions: { parse: [], users: [String(kullaniciId)] } };
}

/**
 * Yeni bir tam saate ulaşan üyenin ses başarımlarına bakar; yeni kazanılanı ses
 * kanalının sohbetinde duyurur (gönderilemezse ödül yine verilmiştir).
 * @returns {Promise<object[]>} yeni kazanılan başarım tanımları
 */
async function sesBasarimi(guild, db, kullaniciId, kanalId, simdi, logger) {
  // Ekonomiden uzaklaştırılan üye ödül almaz (sıralamada da görünmez).
  if (uzakMi(db, guild.id, kullaniciId)) return [];
  const yeniler = basarimlariKontrolEt(db, guild.id, kullaniciId, simdi, { kategori: 'ses' });
  if (yeniler.length === 0) return [];
  const kanal = guild.channels.cache.get(kanalId);
  try {
    if (kanal?.isTextBased?.()) await kanal.send(basarimMesaji(kullaniciId, yeniler));
  } catch (error) {
    logger.warn(`Ses başarımı duyurulamadı (${kanalId}): ${error.message}`);
  }
  return yeniler.map((y) => y.tanim);
}

/** Sesten çıkan üyeye DM'le giden oturum özeti. */
export function oturumMesaji(db, guild, kullaniciId, oturum, simdi = Date.now()) {
  const toplam = toplamDakika(db, guild.id, kullaniciId);
  const bugun = gunlukDakika(db, guild.id, kullaniciId, simdi);
  const tavan = ayarGetir(db, guild.id, GUNLUK_AYAR);
  const saatlik = ayarGetir(db, guild.id, SAATLIK_AYAR);
  const odulAcik = saatlik > 0 && sistemAcikMi(db, guild.id, 'ekonomi') && !uzakMi(db, guild.id, kullaniciId);

  const satirlar = [`Seste **${dakikaMetni(oturum.sureDk)}** kaldın, **${dakikaMetni(oturum.sayilanDk)}** sayıldı.`];
  if (oturum.muz > 0) satirlar.push(`Kazandığın: **${muz(oturum.muz)}** (sayılan her saat için ${muz(saatlik)}).`);
  if (odulAcik) satirlar.push(`Sonraki saat ödülüne **${60 - (toplam % 60)} dk** kaldı; yarım kalan dakikalar silinmez.`);
  for (const tanim of oturum.basarimlar) satirlar.push(`Başarım: **${tanim.ad}** → ${odulMetni(tanim.odul, muz)}`);

  const doldu = tavan > 0 && bugun >= tavan;
  satirlar.push('', `Bugün sayılan: **${dakikaMetni(bugun)}**${tavan > 0 ? ` / ${dakikaMetni(tavan)}` : ''}`
    + (doldu ? ' (bugünün sınırı doldu, yarın sıfırlanır)' : ''));
  const saat = Math.floor(toplam / 60);
  const siradaki = BASARIMLAR.find((b) => b.kategori === 'ses' && b.hedef > saat);
  satirlar.push(`Toplam: **${dakikaMetni(toplam)}**`
    + (siradaki ? ` · sıradaki başarım **${siradaki.ad}** (${siradaki.hedef.toLocaleString('tr-TR')} saat)` : ''));
  satirlar.push('', `-# ${SES_DIPNOT} Sıralama: \`/zenginler tur:Haftalık ses\``);

  return {
    embeds: [gomu('bilgi', `${guild.name} — ses özeti`).setDescription(satirlar.join('\n'))],
    allowedMentions: { parse: [] },
  };
}

/**
 * Üye sesten çıktı: oturumu kapatır, yeterince uzunsa özeti `gonder` ile (DM) yollar.
 * DM'i kapalı üyede sessizce geçer.
 * @returns {Promise<boolean>} gönderildi mi
 */
export async function oturumBitti(guild, kullaniciId, {
  db = veritabani(), simdi = Date.now(), logger = console, gonder,
} = {}) {
  const oturum = oturumBitir(guild.id, kullaniciId, simdi);
  if (!oturum || !sesSiralamaAcikMi(db, guild.id) || !ayarGetir(db, guild.id, DM_AYAR)) return false;
  if (oturum.sayilanDk < DM_ESIK_DK && oturum.muz === 0 && oturum.basarimlar.length === 0) return false;
  try {
    await gonder(oturumMesaji(db, guild, kullaniciId, oturum, simdi));
    return true;
  } catch (error) {
    // 50007: üye DM almıyor.
    if (error?.code !== 50007) logger.warn(`Ses özeti gönderilemedi (${kullaniciId}): ${error.message}`);
    return false;
  }
}

/** Geçen haftanın ses sıralaması duyurusu (embed + ilk 3'ün etiketi). */
export function duyuruMesaji(guild, liste, hafta) {
  const madalya = ['🥇', '🥈', '🥉'];
  const satirlar = liste.map((k, i) => {
    const isaret = madalya[i] ?? `\`#${String(i + 1).padStart(2, ' ')}\``;
    return `${isaret} <@${k.kullanici_id}> — ${degerMetni('ses', k, String)}`;
  });
  satirlar.push(
    '',
    `-# ${zaman(hafta, 'D')} haftası (Pazartesi 00:00 – Pazar 23:59). AFK kanalı, kulaklığı kapalıyken ve `
    + 'kanalda tek başına geçen süre sayılmaz. Bu haftanın sıralaması: `/zenginler tur:Haftalık ses`',
  );
  const ilk3 = liste.slice(0, 3).map((k) => k.kullanici_id);
  return {
    content: `Geçen haftanın ses şampiyonları: ${ilk3.map((k) => `<@${k}>`).join(' ')}`,
    embeds: [gomu('bilgi', `${guild.name} — geçen haftanın ses süresi`).setDescription(satirlar.join('\n'))],
    allowedMentions: { parse: [], users: ilk3 },
  };
}

/** Pazartesi (ya da Salı, bot kapalıysa) geçen haftayı bir kez duyurur; kanal ayarlı değilse hiçbir şey yapmaz. */
async function haftalikDuyuru(guild, db, simdi, logger) {
  const kanalId = ayarGetir(db, guild.id, DUYURU_AYAR);
  if (!kanalId) return;
  const hafta = duyurulacakHafta(db, guild.id, simdi);
  if (hafta === null) return;

  const liste = siralama(db, guild.id, 'ses', { limit: DUYURU_ADEDI, simdi: hafta });
  if (liste.length > 0) {
    const kanal = guild.channels.cache.get(String(kanalId));
    if (!kanal?.isTextBased?.()) return;
    try {
      await kanal.send(duyuruMesaji(guild, liste, hafta));
    } catch (error) {
      // Kaydetmeden çık: bir sonraki turda yeniden denenir.
      logger.warn(`Haftalık ses duyurusu gönderilemedi: ${error.message}`);
      return;
    }
  }
  duyuruKaydet(db, guild.id, hafta, simdi);
}

/**
 * Bir dakikalık tur: kanal kurallarından geçen üyelere dakika yazar, tam saati
 * dolduranın saat ödülünü ve başarımını verir, haftalık duyuruyu yapar.
 * @returns {Promise<{sayilan: number}>}
 */
export async function birTur(client, {
  db = veritabani(), guildId, simdi = Date.now(), logger = console,
} = {}) {
  const guild = client.guilds.cache.get(String(guildId));
  if (!guild || !sesSiralamaAcikMi(db, guild.id)) return { sayilan: 0 };

  const katilimcilar = sesKatilimcilari(sesDurumlari(guild), { afkKanalId: guild.afkChannelId });
  const tavan = ayarGetir(db, guild.id, GUNLUK_AYAR);

  let sayilan = 0;
  for (const { kullaniciId, kanalId } of katilimcilar) {
    try {
      const dakika = dakikaEkle(db, { guildId: guild.id, kullaniciId, simdi, tavan });
      if (dakika === 0) continue;
      sayilan += 1;
      let kazanc = 0;
      let basarimlar = [];
      if (toplamDakika(db, guild.id, kullaniciId) % 60 === 0) {
        kazanc = saatOdulu(db, { guildId: guild.id, kullaniciId, simdi });
        basarimlar = await sesBasarimi(guild, db, kullaniciId, kanalId, simdi, logger);
      }
      oturumaYaz(guild.id, kullaniciId, { dakika, muz: kazanc, basarimlar }, simdi);
    } catch (error) {
      logger.error(`Ses süresi yazılamadı (${kullaniciId}):`, error.message);
    }
  }

  await haftalikDuyuru(guild, db, simdi, logger);
  return { sayilan };
}

/**
 * Dakikalık ses süresi taramasını başlatır.
 * @returns {() => void} durdurma fonksiyonu
 */
export function sesSureDongusuBaslat(client, secenekler = {}) {
  const { periyotMs = SES_PERIYOT_MS, logger = console } = secenekler;

  let calisiyor = false;
  const tur = async () => {
    if (calisiyor) return;
    calisiyor = true;
    try {
      await birTur(client, { ...secenekler, simdi: Date.now(), logger });
    } catch (error) {
      logger.error('Ses süresi turu hata verdi:', error);
    } finally {
      calisiyor = false;
    }
  };

  const zamanlayici = setInterval(tur, periyotMs);
  zamanlayici.unref?.();

  return () => clearInterval(zamanlayici);
}
