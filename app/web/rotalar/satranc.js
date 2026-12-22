/**
 * Satranç alanı: davetler ve lobi. Oyunun kendisi canlı bağlantıdan
 * (servisler/satranc.js, /api/satranc/ws) oynanır; burada yalnız davet açma,
 * kabul, ret ve lobi listesi var.
 *
 * Davet açılınca `ekonomi.kanallar` listesinin ilk kanalı (yoksa
 * `ekonomi.akisKanal`) varsa rakip orada etiketlenir; kanal yoksa davet yalnız
 * Activity'de görünür. Satranç bahissizdir; ekonomi kuralları girmez.
 */

import { ayarGetir } from '../../lib/ayarlar.js';
import { satrancServisi } from '../../servisler/satranc.js';
import {
  hata, kimlikMi, metin, tamSayi,
} from '../yardimci.js';

/** Servisin `{ok: false, hata}` sonucunu kullanıcı hatasına çevirir. */
function tamam(s) {
  if (!s?.ok) hata(s?.hata ?? 'İşlem yapılamadı.');
  return s;
}

function servis() {
  const s = satrancServisi();
  if (!s) hata('Satranç şu an kapalı.', 503);
  return s;
}

async function davetKanali(b) {
  try {
    const liste = ayarGetir(b.db, b.anaGuildId, 'ekonomi.kanallar');
    const kimlik = (Array.isArray(liste) ? liste[0] : null) ?? ayarGetir(b.db, b.anaGuildId, 'ekonomi.akisKanal');
    if (!kimlik || !b.client?.channels?.fetch) return null;
    const kanal = await b.client.channels.fetch(String(kimlik)).catch(() => null);
    return kanal?.send ? kanal : null;
  } catch {
    return null;
  }
}

export const rotalar = [
  {
    yontem: 'GET',
    yol: '/api/satranc',
    calistir: (b) => servis().lobi(b.kullaniciId),
  },
  {
    yontem: 'POST',
    yol: '/api/satranc/davet',
    async calistir(b) {
      const alanId = metin(b.govde, 'rakipId', { uzunluk: 25 });
      if (!kimlikMi(alanId)) hata('Rakip geçersiz.');
      const uye = await b.guild?.members.fetch(alanId).catch(() => null);
      if (!uye) hata('Rakip bu sunucunun üyesi değil.');
      if (uye.user?.bot) hata('Botlarla satranç oynanmaz.');
      const dk = tamSayi(b.govde, 'dk', { min: 1, max: 60 });
      const artis = tamSayi(b.govde, 'artis', { min: 0, max: 60 });
      const renk = metin(b.govde, 'renk', { zorunlu: false, uzunluk: 10 }) ?? 'rastgele';
      const s = tamam(servis().davetAc({
        gonderenId: b.kullaniciId, alanId, dk, artis, renk,
      }));

      const kanal = await davetKanali(b);
      if (kanal) {
        kanal.send({
          content: `<@${alanId}>, <@${b.kullaniciId}> seni **${dk}+${artis}** satranca davet etti. Activity'de **Satranç** ekranından kabul edebilirsin (10 dk geçerli).`,
          allowedMentions: { users: [alanId] },
        }).catch(() => {});
      }
      return { davet: s.davet };
    },
  },
  {
    yontem: 'POST',
    yol: '/api/satranc/davet/:id/kabul',
    calistir(b) {
      const id = Number(b.params.id);
      if (!Number.isSafeInteger(id)) hata('Bu davet artık geçerli değil.', 404);
      return { oyun: tamam(servis().davetKabul({ id, kullaniciId: b.kullaniciId })).oyun };
    },
  },
  {
    yontem: 'POST',
    yol: '/api/satranc/davet/:id/kapat',
    calistir(b) {
      const id = Number(b.params.id);
      if (!Number.isSafeInteger(id)) hata('Bu davet artık geçerli değil.', 404);
      tamam(servis().davetKapat({ id, kullaniciId: b.kullaniciId }));
      return {};
    },
  },
];
