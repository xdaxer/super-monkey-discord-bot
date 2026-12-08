import { EmbedBuilder } from 'discord.js';

import { ayarGetir } from '../lib/ayarlar.js';
import { veritabani } from '../lib/db.js';
import { guncelle } from '../lib/hisse.js';
import { asamaIsaretle, BASLANGIC_PARA, sanalKimlik, yarismaDurumu } from '../lib/yarisma.js';
import { KURALLAR, ODUL_METNI, yarismaSiralamasi } from '../web/rotalar/yarisma.js';

/**
 * Etkinlik yarışması döngüsü: yarışma açıkken sanal sunucunun borsasını
 * ilerletir; başlarken ve biterken `yarisma.kanal`a @everyone etiketli duyuru atar (bir kez).
 * Ödüller otomatik verilmez: yönetici sonucu denetleyip kendisi verir.
 */
export const VARSAYILAN_PERIYOT_MS = 60_000;
const muz = (n) => Math.round(n).toLocaleString('tr-TR');

async function gonder(client, db, guildId, embed) {
  const kanalId = ayarGetir(db, guildId, 'yarisma.kanal');
  if (!kanalId) return false;
  const kanal = await client.channels.fetch(kanalId).catch(() => null);
  if (!kanal?.isTextBased?.()) return false;
  return kanal.send({ content: '@everyone', embeds: [embed], allowedMentions: { parse: ['everyone'] } }).then(() => true, () => false);
}

export function yarismaDongusuBaslat(client, {
  db = veritabani(), guildId, periyotMs = VARSAYILAN_PERIYOT_MS, logger = console,
} = {}) {
  let calisiyor = false;
  const tur = async () => {
    if (!guildId || calisiyor) return;
    calisiyor = true;
    try {
      const d = yarismaDurumu(db, guildId);
      if (!d.tanimli) return;
      if (d.acik) {
        guncelle(db, { guildId: sanalKimlik(guildId) });
        if (asamaIsaretle(db, guildId, d.baslangic, 'basladi')) {
          await gonder(client, db, guildId, new EmbedBuilder()
            .setColor(0xf5c518)
            .setTitle('Etkinlik başladı: 1 haftalık muz yarışı')
            .setDescription([
              `Herkes **${muz(BASLANGIC_PARA)} muzla** başlıyor. Activity'yi aç, üst çubuktaki **Etkinlik** düğmesine bas.`,
              '', ...KURALLAR.map((k) => `- ${k}`), '',
              `**Ödül:** ${ODUL_METNI}`,
              `**Bitiş:** <t:${Math.floor(d.bitis / 1000)}:F> (<t:${Math.floor(d.bitis / 1000)}:R>)`,
            ].join('\n')));
        }
      } else if (d.bitti && asamaIsaretle(db, guildId, d.baslangic, 'bitti')) {
        const guild = client.guilds.cache.get(guildId) ?? null;
        const { liste } = yarismaSiralamasi(db, guild, guildId, { limit: 10 });
        const satirlar = liste.map((s) => `**${s.sira}.** <@${s.uye.id ?? ''}> ${s.uye.ad ? `(${s.uye.ad})` : ''} · ${muz(s.deger)} muz`);
        await gonder(client, db, guildId, new EmbedBuilder()
          .setColor(0xf5c518)
          .setTitle('Etkinlik bitti: sonuçlar')
          .setDescription([
            satirlar.length ? satirlar.join('\n') : 'Katılan olmadı.',
            '', `Kazanan denetimden sonra ödülünü alacak: ${ODUL_METNI}.`,
          ].join('\n')));
        logger.log(`Yarışma bitti: ${liste.length} kişilik sıralama duyuruldu.`);
      }
    } catch (error) {
      logger.error('Yarışma turu hata verdi:', error);
    } finally {
      calisiyor = false;
    }
  };

  tur();
  const zamanlayici = setInterval(tur, periyotMs);
  zamanlayici.unref?.();
  return () => clearInterval(zamanlayici);
}
