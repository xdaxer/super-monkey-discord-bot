import { ChannelType, PermissionFlagsBits as P } from 'discord.js';

import { sistemAcikMi } from '../lib/ayarlar.js';
import { veritabani } from '../lib/db.js';
import { CEPHE_ADLARI } from '../lib/klan-savas.js';
import {
  klanGetir, savaslariIlerlet, TUR_SURESI, uyeler,
} from '../lib/klan.js';

/**
 * Klan servisi (dakikada bir):
 * 1. Süresi dolan savaş hazırlığı ve turlarını ilerletir (lib/klan.js).
 * 2. Savaş olaylarını bildirir: saldırı geldi (savunanların hepsi etiket + DM),
 *    savaş başladı, sıra sende (etiket + DM), süre yarılandı hatırlatması, sonuç.
 *    Her bildirim klan_savaslari.bildirilen'e yazılır; bir kez gider.
 * 3. Her klanın özel kategorisini (yazı + ses) açar ve izinlerini üyelere eşitler.
 * 4. Dağılan klanların ve biten savaşların kanallarını siler.
 * Discord hatası savaşı durdurmaz; bir sonraki tur yeniden dener.
 */
export const VARSAYILAN_PERIYOT_MS = 60_000;
const SAVAS_KATEGORISI = 'Klan Savaşları';
const SAVAS_KANALI_OMRU = 24 * 3_600_000;

const izinler = (guild, uyeIds) => [
  { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
  { id: guild.members.me.id, allow: [P.ViewChannel, P.SendMessages, P.ManageChannels, P.Connect] },
  ...uyeIds.map((id) => ({ id, allow: [P.ViewChannel, P.SendMessages, P.Connect, P.Speak, P.ReadMessageHistory] })),
];

async function kanal(guild, id) {
  if (!id) return null;
  return guild.channels.cache.get(id) ?? guild.channels.fetch(id).catch(() => null);
}

const imzalar = new Map();

async function odalariEsitle(db, guild) {
  for (const klan of db.prepare('SELECT * FROM klanlar WHERE guild_id = ?').all(guild.id)) {
    const uyeIds = uyeler(db, klan.id).map((u) => u.kullanici_id).filter((id) => guild.members.cache.has(id));
    const imza = `${klan.ad}|${uyeIds.join(',')}`;
    let kategori = await kanal(guild, klan.kategori_id);
    if (kategori && imzalar.get(klan.id) === imza) continue;
    const ad = `Klan · ${klan.ad}`;
    if (!kategori) {
      kategori = await guild.channels.create({ name: ad, type: ChannelType.GuildCategory, permissionOverwrites: izinler(guild, uyeIds) });
      const yazi = await guild.channels.create({ name: 'klan-sohbet', type: ChannelType.GuildText, parent: kategori.id, permissionOverwrites: izinler(guild, uyeIds) });
      const ses = await guild.channels.create({ name: 'Klan Sesi', type: ChannelType.GuildVoice, parent: kategori.id, permissionOverwrites: izinler(guild, uyeIds) });
      db.prepare('UPDATE klanlar SET kategori_id = ?, yazi_id = ?, ses_id = ? WHERE id = ?').run(kategori.id, yazi.id, ses.id, klan.id);
      await yazi.send(`**${klan.ad} [${klan.etiket}]** klanının özel odası. Savaş, bağış ve hazine Activity → **Klan** ekranında.`).catch(() => {});
    } else {
      await kategori.edit({ name: ad, permissionOverwrites: izinler(guild, uyeIds) });
      for (const id of [klan.yazi_id, klan.ses_id]) {
        const k = await kanal(guild, id);
        await k?.permissionOverwrites.set(izinler(guild, uyeIds));
      }
    }
    imzalar.set(klan.id, imza);
  }
}

async function copuTopla(db, guild) {
  for (const c of db.prepare('SELECT kanal_id FROM klan_kanal_cop WHERE guild_id = ? AND sil_zaman <= ?').all(guild.id, Date.now())) {
    const k = await kanal(guild, c.kanal_id);
    await k?.delete('Klan dağıldı ya da savaş bitti').catch(() => {});
    db.prepare('DELETE FROM klan_kanal_cop WHERE guild_id = ? AND kanal_id = ?').run(guild.id, c.kanal_id);
  }
}

async function savasKanali(db, guild, savas, a, b) {
  const var_ = await kanal(guild, savas.kanal_id);
  if (var_) return var_;
  let kategori = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === SAVAS_KATEGORISI);
  kategori ??= await guild.channels.create({ name: SAVAS_KATEGORISI, type: ChannelType.GuildCategory });
  const uyeIds = [...uyeler(db, a.id), ...uyeler(db, b.id)].map((u) => u.kullanici_id).filter((id) => guild.members.cache.has(id));
  const k = await guild.channels.create({
    name: `savas-${a.etiket}-vs-${b.etiket}`.toLowerCase(), type: ChannelType.GuildText, parent: kategori.id, permissionOverwrites: izinler(guild, uyeIds),
  });
  db.prepare('UPDATE klan_savaslari SET kanal_id = ? WHERE id = ?').run(k.id, savas.id);
  return k;
}

async function bildir(client, kanalNesnesi, uyeIds, metin, dm = true) {
  if (kanalNesnesi) {
    await kanalNesnesi.send({
      content: `${uyeIds.map((id) => `<@${id}>`).join(' ')}\n${metin}`.trim(), allowedMentions: { users: uyeIds },
    }).catch(() => {});
  }
  if (!dm) return;
  for (const id of uyeIds) {
    const u = await client.users.fetch(id).catch(() => null);
    await u?.send(metin).catch(() => {});
  }
}

const saat = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;

async function savaslariBildir(db, client, guild) {
  const savaslar = db.prepare(`SELECT * FROM klan_savaslari WHERE guild_id = ? AND (durum != 'bitti' OR bitis > ?)`).all(guild.id, Date.now() - 3_600_000);
  for (const savas of savaslar) {
    const bildirilen = new Set(savas.bildirilen.split(',').filter(Boolean));
    const isaretle = (anahtar) => {
      bildirilen.add(anahtar);
      db.prepare('UPDATE klan_savaslari SET bildirilen = ? WHERE id = ?').run([...bildirilen].join(','), savas.id);
    };
    const a = klanGetir(db, savas.saldiran_id);
    const b = klanGetir(db, savas.savunan_id);
    if (!a || !b) {
      if (!bildirilen.has('bitti')) isaretle('bitti');
      continue;
    }
    const sk = await savasKanali(db, guild, savas, a, b);
    const ids = (k) => uyeler(db, k.id).map((u) => u.kullanici_id);
    const ad = (k) => `**${k.ad} [${k.etiket}]**`;

    if (!bildirilen.has('acildi')) {
      isaretle('acildi');
      await bildir(client, sk, ids(b), `${ad(a)} klanı ${ad(b)} klanına **saldırdı!** Savaş ${saat(savas.baslangic)} başlıyor. Activity → Klan ekranından 2 maymununu seç ve cephesini belirle; seçmezsen en güçlü boştaki maymunlar otomatik dizilir.`);
      await bildir(client, sk, ids(a), `Saldırı açıldı. Hazırlık bitene kadar (${saat(savas.baslangic)}) Activity → Klan'dan dizilimini yap.`, false);
    }
    if (savas.durum === 'hazirlik') continue;
    const s = savas.durum_json ? JSON.parse(savas.durum_json) : null;
    if (!s) continue;
    if (!bildirilen.has('basladi')) {
      isaretle('basladi');
      await bildir(client, sk, [], `Savaş başladı! Cepheler: ${CEPHE_ADLARI.join(', ')}. İki cepheyi alan kazanır.`, false);
    }
    if (savas.durum === 'bitti' || s.bitti) {
      if (bildirilen.has('bitti')) continue;
      isaretle('bitti');
      const o = savas.ozet_json ? JSON.parse(savas.ozet_json) : {};
      const kazanan = savas.kazanan_id === a.id ? a : b;
      const kaybeden = kazanan === a ? b : a;
      const metin = `Savaş bitti: ${ad(kazanan)} kazandı (${o.neden ?? s.neden}).`
        + (o.calinan ? ` ${kaybeden.ad} hazinesinden **${o.calinan.toLocaleString('tr-TR')}** muz çalındı; üye başı **${o.kisiBasi.toLocaleString('tr-TR')}** muz dağıtıldı.` : '')
        + (o.yikilan ? ` ${kaybeden.ad} klanının **${o.yikilan}** çiftliği yıkıldı.` : '')
        + ` ${kaybeden.ad} 24 saat kalkan altında.`;
      await bildir(client, sk, [...ids(a), ...ids(b)], metin, true);
      if (sk) db.prepare('INSERT OR IGNORE INTO klan_kanal_cop (guild_id, kanal_id, sil_zaman) VALUES (?, ?, ?)').run(guild.id, sk.id, Date.now() + SAVAS_KANALI_OMRU);
      continue;
    }
    const sira = s.sira === 'saldiran' ? a : b;
    const bekleyenler = [...new Set(s.birimler.filter((x) => x.taraf === s.sira && x.can > 0 && x.sersem === 0 && !s.emirler[x.id]).map((x) => x.sahip))]
      .filter((id) => ids(sira).includes(id));
    if (!bildirilen.has(`tur-${s.tur}`)) {
      isaretle(`tur-${s.tur}`);
      const rakip = sira === a ? b : a;
      await bildir(client, sk, [], `Tur ${s.tur}/${s.sinir}: sıra ${ad(sira)} klanında. Hamle süresi ${saat(s.siraBitis)} doluyor.`, false);
      // Sırası gelen klan: kendi odasında herkes etiketlenir, herkese DM gider.
      const oda = await kanal(guild, sira.yazi_id);
      await bildir(client, oda, ids(sira), `**Sıra sizde!** ${ad(rakip)} hamlesini yaptı. Tur ${s.tur}/${s.sinir}; hamle süresi ${saat(s.siraBitis)} doluyor, dolarsa emir vermeyen birimler bu turu boş geçer. Activity → Klan → Savaş.`);
    } else if (!bildirilen.has(`hatir-${s.tur}`) && Date.now() > s.siraBitis - TUR_SURESI / 2 && bekleyenler.length) {
      isaretle(`hatir-${s.tur}`);
      await bildir(client, sk, bekleyenler, `Hatırlatma: hamleni ${saat(s.siraBitis)} içinde ver, yoksa birimlerin bu turu boş geçer.`);
    }
  }
}

export function klanDongusuBaslat(client, {
  db = veritabani(), guildId, periyotMs = VARSAYILAN_PERIYOT_MS, logger = console,
} = {}) {
  let calisiyor = false;
  const tur = async () => {
    if (!guildId || calisiyor || !sistemAcikMi(db, guildId, 'ekonomi')) return;
    calisiyor = true;
    try {
      savaslariIlerlet(db, guildId);
      const guild = client.guilds.cache.get(guildId);
      if (guild) {
        await savaslariBildir(db, client, guild).catch((e) => logger.error('Klan bildirimi:', e.message));
        await odalariEsitle(db, guild).catch((e) => logger.error('Klan odaları:', e.message));
        await copuTopla(db, guild).catch((e) => logger.error('Klan kanal silme:', e.message));
      }
    } catch (error) {
      logger.error('Klan turu hata verdi:', error);
    } finally {
      calisiyor = false;
    }
  };
  tur();
  const zamanlayici = setInterval(tur, periyotMs);
  zamanlayici.unref?.();
  return () => clearInterval(zamanlayici);
}
