/**
 * Klan alanı (Activity → Klan). Kurallar lib/klan.js ve lib/klan-savas.js'tedir;
 * Discord bildirimleri ve odalar servisler/klan.js'te. Her yanıt ekranın
 * tamamını (klanVerisi) döner.
 */

import { serbestEnvanter } from '../../lib/envanter.js';
import { kartDegeri, kartGetir } from '../../lib/kasalar.js';
import {
  CEPHE_ADLARI, ENFAZLA_YETENEKLI, gorunum, hedefler, SEVIYE_SINIRI, YETENEKLER,
} from '../../lib/klan-savas.js';
import {
  aktifSavas, arayanlar, ayril, basvur, basvurular, basvuruYanitla, CIFTLIK_SINIRI, CIFTLIK_URETIMI, ciftlikAl, ciftlikFiyati,
  ciftlikTopla, dagitIstegi, dizilimAyarla, emirleriVer, GUC_ALT_SINIRI, HAFTALIK_BAGIS_SINIRI, haftalikBagis, klanAriyorum,
  klanGucu, klanKur, klanListesi, KURMA_BEDELI, maymunBagisla, maymunlar, muzBagisla, ORDU_UYE_BASINA, saldiriAc, SALDIRI_BEDELI,
  savasIlerlet, seviyeBas, seviyeBedeli, takviye, takviyeBedeli, TUR_SURESI, UYE_SINIRI, uyeAt, uyeKlani, uyeler,
} from '../../lib/klan.js';
import { uyeOzeti } from '../gorsel.js';
import {
  basarili, hata, kimlikMi, metin, tamSayi,
} from '../yardimci.js';

const k = (b) => ({ guildId: b.guildId, kullaniciId: b.kullaniciId });

function savasVerisi(b, klan) {
  const { db } = b;
  let savas = aktifSavas(db, klan.id);
  if (savas) {
    savasIlerlet(db, savas);
    savas = db.prepare('SELECT * FROM klan_savaslari WHERE id = ?').get(savas.id);
  } else {
    savas = db.prepare(`SELECT * FROM klan_savaslari WHERE (saldiran_id = ? OR savunan_id = ?) AND durum = 'bitti' AND bitis > ?
      ORDER BY id DESC LIMIT 1`).get(klan.id, klan.id, Date.now() - 24 * 3_600_000);
  }
  if (!savas) return null;
  const taraf = savas.saldiran_id === klan.id ? 'saldiran' : 'savunan';
  const rakipId = taraf === 'saldiran' ? savas.savunan_id : savas.saldiran_id;
  const rakip = db.prepare('SELECT id, ad, etiket FROM klanlar WHERE id = ?').get(rakipId) ?? { id: rakipId, ad: 'Dağılan klan', etiket: '?' };
  const dizilim = JSON.parse(savas.dizilim_json)[taraf] ?? {};
  let durum = null;
  if (savas.durum_json) {
    const s = gorunum(JSON.parse(savas.durum_json), taraf);
    durum = {
      tur: s.tur, sinir: s.sinir, sira: s.sira, siraBitis: s.siraBitis, cepheler: s.cepheler, bitti: Boolean(s.bitti), kazanan: s.kazanan ?? null,
      takviyeBedeli: takviyeBedeli(s.takviye[taraf]), takviyeYapildi: s.takviyeTuru === s.tur,
      gunluk: s.gunluk.slice(-40),
      emirler: s.emirler,
      birimler: s.birimler.map((x) => ({
        id: x.id, taraf: x.taraf, maymunId: x.maymunId, kart: x.kart, ad: x.ad, nadirlik: x.nadirlik, sahip: x.sahip, sahipUye: uyeOzeti(b.guild, x.sahip),
        cephe: x.cephe, sira: x.sira, atk: x.atk, def: x.def, can: x.can, maxCan: x.maxCan, hiz: x.hiz,
        yetenek: x.yetenek ? { kod: x.yetenek.kod, ad: x.yetenek.ad, aktif: x.yetenek.aktif, guclu: x.yetenek.guclu } : null,
        savun: x.savun, koru: x.koru, hazir: x.hazir, sersem: x.sersem, bekle: x.bekle, zirh: x.zirh, isi: x.isi, gorunmez: x.gorunmez, mod: x.mod,
        hedefler: x.taraf === taraf && x.can > 0 ? hedefler(JSON.parse(savas.durum_json), x).map((h) => h.id) : [],
      })),
    };
  }
  return {
    id: savas.id, durum: savas.durum, taraf, rakip, baslangic: savas.baslangic, bedel: savas.bedel,
    kazandik: savas.kazanan_id ? savas.kazanan_id === klan.id : null,
    ozet: savas.ozet_json ? JSON.parse(savas.ozet_json) : null,
    dizilim, benimDizilim: dizilim[String(b.kullaniciId)] ?? [],
    oyun: durum,
  };
}

export function klanVerisi(b) {
  const { db, guildId, kullaniciId } = b;
  let klan = uyeKlani(db, guildId, kullaniciId);
  if (klan) klan = ciftlikTopla(db, klan);
  const serbest = serbestEnvanter(db, guildId, kullaniciId);
  const benimGuc = klan ? klanGucu(db, klan.id) : 0;
  const liste = klanListesi(db, guildId).map((x) => {
    const guc = klanGucu(db, x.id);
    return {
      id: x.id, ad: x.ad, etiket: x.etiket, puan: x.puan, uyeSayisi: x.uye_sayisi, guc, ciftlik: x.ciftlik,
      kalkan: x.kalkan_bitis > Date.now() ? x.kalkan_bitis : null,
      lider: uyeOzeti(b.guild, x.lider_id),
      saldirilabilir: Boolean(klan && x.id !== klan.id && guc > 0 && guc >= benimGuc * GUC_ALT_SINIRI && x.kalkan_bitis <= Date.now()),
    };
  });
  return {
    ben: uyeOzeti(b.guild, kullaniciId),
    sabitler: {
      uyeSiniri: UYE_SINIRI, kurmaBedeli: KURMA_BEDELI, haftalikBagisSiniri: HAFTALIK_BAGIS_SINIRI, ciftlikSiniri: CIFTLIK_SINIRI,
      ciftlikUretimi: CIFTLIK_URETIMI, saldiriBedeli: SALDIRI_BEDELI, gucAltSiniri: GUC_ALT_SINIRI, turSuresi: TUR_SURESI,
      ordUyeBasina: ORDU_UYE_BASINA, enFazlaYetenekli: ENFAZLA_YETENEKLI, seviyeSiniri: SEVIYE_SINIRI, cepheler: CEPHE_ADLARI,
      yetenekler: Object.fromEntries(Object.entries(YETENEKLER).map(([kimlik, y]) => [kimlik, { ad: y.ad, aciklama: y.aciklama }])),
    },
    klan: klan ? {
      id: klan.id, ad: klan.ad, etiket: klan.etiket, hazine: klan.hazine, puan: klan.puan, ciftlik: klan.ciftlik,
      ciftlikFiyati: ciftlikFiyati(klan.ciftlik), kalkan: klan.kalkan_bitis > Date.now() ? klan.kalkan_bitis : null,
      lider: klan.lider_id === String(kullaniciId), liderId: klan.lider_id, guc: benimGuc,
      uyeler: uyeler(db, klan.id).map((u) => ({ ...uyeOzeti(b.guild, u.kullanici_id), katilma: u.katilma, lider: u.kullanici_id === klan.lider_id })),
      maymunlar: maymunlar(db, klan.id).map((m) => ({
        id: m.id, kart: m.kart, ad: m.ad, nadirlik: m.nadirlik, seviye: m.seviye, atk: m.atk, def: m.def, hiz: m.hiz, guc: m.guc, maxCan: m.maxCan,
        yetenek: m.yetenek ? { ad: m.yetenek.ad, aciklama: m.yetenek.aciklama, guclu: m.yetenek.guclu } : null,
        seviyeBedeli: m.seviye < SEVIYE_SINIRI ? seviyeBedeli(m.seviye) : null, bagislayan: uyeOzeti(b.guild, m.bagislayan),
      })).sort((x, y) => y.guc - x.guc),
      savas: savasVerisi(b, klan),
    } : null,
    bagisKalan: Math.max(0, HAFTALIK_BAGIS_SINIRI - haftalikBagis(db, guildId, kullaniciId)),
    kartlar: Object.entries(serbest).filter(([id, n]) => n > 0 && kartGetir(id))
      .map(([id, n]) => ({ kimlik: id, ad: kartGetir(id).ad, nadirlik: kartGetir(id).nadirlik, adet: n }))
      .sort((x, y) => kartDegeri(kartGetir(y.kimlik)) - kartDegeri(kartGetir(x.kimlik))),
    klanlar: liste,
    basvurular: (() => {
      const v = basvurular(db, guildId, kullaniciId);
      return {
        ...v,
        klanIstekleri: v.klanIstekleri.map((x) => uyeOzeti(b.guild, x.kullanici_id)),
        klanDavetleri: v.klanDavetleri.map((x) => uyeOzeti(b.guild, x.kullanici_id)),
      };
    })(),
    arayanlar: arayanlar(db, guildId).map((x) => uyeOzeti(b.guild, x.kullanici_id)),
    ariyorum: arayanlar(db, guildId).some((x) => x.kullanici_id === String(kullaniciId)),
  };
}

const kimlikAl = (b, ad) => {
  const v = metin(b.govde, ad, { uzunluk: 25 });
  if (!kimlikMi(v)) hata('Geçersiz üye.');
  return v;
};

const post = (yol, fn) => ({
  yontem: 'POST',
  yol,
  calistir(b) {
    basarili(fn(b));
    return klanVerisi(b);
  },
});

export const rotalar = [
  { yontem: 'GET', yol: '/api/klan', calistir: (b) => klanVerisi(b) },
  post('/api/klan/kur', (b) => klanKur(b.db, { ...k(b), ad: metin(b.govde, 'ad', { uzunluk: 30 }), etiket: metin(b.govde, 'etiket', { uzunluk: 8 }) })),
  post('/api/klan/basvur', (b) => (b.govde?.hedefId
    ? basvur(b.db, { ...k(b), hedefId: kimlikAl(b, 'hedefId') })
    : basvur(b.db, { ...k(b), klanId: tamSayi(b.govde, 'klanId', { min: 1 }) }))),
  post('/api/klan/yanitla', (b) => basvuruYanitla(b.db, {
    ...k(b), klanId: tamSayi(b.govde, 'klanId', { min: 1 }), adayId: b.govde?.adayId ? kimlikAl(b, 'adayId') : null, kabul: b.govde?.kabul === true,
  })),
  post('/api/klan/ariyorum', (b) => klanAriyorum(b.db, { ...k(b), acik: b.govde?.acik === true })),
  post('/api/klan/ayril', (b) => ayril(b.db, k(b))),
  post('/api/klan/at', (b) => uyeAt(b.db, { ...k(b), hedefId: kimlikAl(b, 'hedefId') })),
  post('/api/klan/dagit', (b) => dagitIstegi(b.db, k(b))),
  post('/api/klan/bagis', (b) => muzBagisla(b.db, { ...k(b), miktar: tamSayi(b.govde, 'miktar', { min: 1, max: 10_000_000 }) })),
  post('/api/klan/maymun-bagis', (b) => maymunBagisla(b.db, { ...k(b), kart: metin(b.govde, 'kart', { uzunluk: 80 }) })),
  post('/api/klan/ciftlik', (b) => ciftlikAl(b.db, k(b))),
  post('/api/klan/seviye', (b) => seviyeBas(b.db, { ...k(b), maymunId: tamSayi(b.govde, 'maymunId', { min: 1 }) })),
  post('/api/klan/saldir', (b) => saldiriAc(b.db, { ...k(b), hedefKlanId: tamSayi(b.govde, 'hedefKlanId', { min: 1 }) })),
  post('/api/klan/dizilim', (b) => dizilimAyarla(b.db, { ...k(b), secim: b.govde?.secim })),
  post('/api/klan/emir', (b) => emirleriVer(b.db, { ...k(b), emirler: b.govde?.emirler })),
  post('/api/klan/takviye', (b) => takviye(b.db, {
    ...k(b), maymunId: tamSayi(b.govde, 'maymunId', { min: 1 }), cephe: tamSayi(b.govde, 'cephe', { min: 0, max: 2 }), sira: b.govde?.sira === 'arka' ? 'arka' : 'on',
  })),
];
