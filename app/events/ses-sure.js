import { Events } from 'discord.js';

import { oturumBaslat } from '../lib/ses-sure.js';
import { oturumBitti } from '../servisler/ses-sure.js';

/**
 * Ses süresi oturumları (lib/ses-sure.js): sese giriş oturumu açar, sesten
 * tamamen çıkış kapatır ve özeti DM'le yollar. Kanal değiştirmek, AFK
 * kanalına taşınmak ya da susturmak oturumu bitirmez.
 */
export async function sesDurumuDegisti(eski, yeni, secenekler = {}) {
  const guild = yeni?.guild ?? eski?.guild;
  const kullaniciId = yeni?.id ?? eski?.id;
  const uye = yeni?.member ?? eski?.member;
  if (!guild || !kullaniciId || uye?.user?.bot) return;

  const once = eski?.channelId ?? null;
  const sonra = yeni?.channelId ?? null;
  if (!once && sonra) {
    oturumBaslat(guild.id, kullaniciId, secenekler.simdi);
    return;
  }
  if (!once || sonra) return;

  await oturumBitti(guild, kullaniciId, {
    ...secenekler,
    gonder: (veri) => (uye ? uye.send(veri) : guild.client.users.send(kullaniciId, veri)),
  });
}

export const olaylar = [
  {
    name: Events.VoiceStateUpdate,
    gerekliIntent: ['GuildVoiceStates'],
    execute: (eski, yeni) => sesDurumuDegisti(eski, yeni),
  },
];
