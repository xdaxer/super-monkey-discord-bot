import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { acVeritabani } from '../lib/db.js';
import { bakiye, ekle, TURLER } from '../lib/ekonomi.js';
import { adet, esyaEkle } from '../lib/envanter.js';
import {
  birimDegerleri, emirVer, hedefler, savasBaslat, turCoz, turHazirMi,
} from '../lib/klan-savas.js';
import {
  ayril, basvur, basvuruYanitla, ciftlikAl, dizilimAyarla, emirleriVer, HAZIRLIK_MS, klanGetir, klanKur, maymunBagisla, maymunlar,
  muzBagisla, saldiriAc, savasIlerlet, seviyeBas, TUR_SURESI, uyeAt, uyeKlani, uyeler,
} from '../lib/klan.js';

const G = 'g1';
const [A, B, C, D, E] = ['100000000000000001', '100000000000000002', '100000000000000003', '100000000000000004', '100000000000000005'];
const T = 1_800_000_000_000;
const para = (db, u, n) => ekle(db, { guildId: G, kullaniciId: u, miktar: n, tur: TURLER.yonetici });
const kur = (db, u, ad, etiket) => klanKur(db, { guildId: G, kullaniciId: u, ad, etiket, simdi: T });

describe('klan: kurma ve üyelik', () => {
  it('75k ile kurulur, ad/etiket benzersiz, 4 kişi sınırı, davet+istek eşleşmesi', () => {
    const db = acVeritabani(':memory:');
    assert.equal(kur(db, A, 'Maymunlar', 'MK').ok, false);
    para(db, A, 80_000);
    const r = kur(db, A, 'Maymunlar', 'MK');
    assert.equal(r.ok, true);
    assert.equal(bakiye(db, G, A), 5_000);
    para(db, B, 80_000);
    assert.equal(kur(db, B, 'maymunlar', 'XX').ok, false);
    assert.equal(basvur(db, { guildId: G, kullaniciId: B, klanId: r.klan.id, simdi: T }).katildi, false);
    assert.equal(basvuruYanitla(db, { guildId: G, kullaniciId: A, klanId: r.klan.id, adayId: B, kabul: true, simdi: T }).katildi, true);
    for (const u of [C, D]) basvur(db, { guildId: G, kullaniciId: A, hedefId: u, simdi: T });
    basvuruYanitla(db, { guildId: G, kullaniciId: C, klanId: r.klan.id, kabul: true, simdi: T });
    basvuruYanitla(db, { guildId: G, kullaniciId: D, klanId: r.klan.id, kabul: true, simdi: T });
    assert.equal(uyeler(db, r.klan.id).length, 4);
    assert.equal(basvur(db, { guildId: G, kullaniciId: E, klanId: r.klan.id, simdi: T }).ok, false);
  });

  it('lider ayrılınca en eskiye geçer, atılan 24 saat bekler, son üye çıkınca dağılır', () => {
    const db = acVeritabani(':memory:');
    para(db, A, 80_000);
    const { klan } = kur(db, A, 'Klan1', 'KL');
    basvur(db, { guildId: G, kullaniciId: A, hedefId: B, simdi: T });
    basvuruYanitla(db, { guildId: G, kullaniciId: B, klanId: klan.id, kabul: true, simdi: T + 1 });
    basvur(db, { guildId: G, kullaniciId: A, hedefId: C, simdi: T });
    basvuruYanitla(db, { guildId: G, kullaniciId: C, klanId: klan.id, kabul: true, simdi: T + 2 });
    assert.equal(uyeAt(db, { guildId: G, kullaniciId: A, hedefId: C, simdi: T }).ok, true);
    assert.equal(basvur(db, { guildId: G, kullaniciId: A, hedefId: C, simdi: T + 1000 }).ok, false);
    ayril(db, { guildId: G, kullaniciId: A, simdi: T });
    assert.equal(klanGetir(db, klan.id).lider_id, B);
    esyaEkle(db, G, B, 'kart-quincy');
    maymunBagisla(db, { guildId: G, kullaniciId: B, kart: 'kart-quincy', simdi: T });
    assert.equal(ayril(db, { guildId: G, kullaniciId: B, simdi: T }).dagildi, true);
    assert.equal(klanGetir(db, klan.id), null);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM klan_maymunlari').get().n, 0);
  });
});

describe('klan: hazine ve ordu', () => {
  it('bağış sınırı, kart bağışı geri alınamaz, çiftlik ve seviye hazineden', () => {
    const db = acVeritabani(':memory:');
    para(db, A, 200_000);
    const { klan } = kur(db, A, 'Hazine', 'HZ');
    assert.equal(muzBagisla(db, { guildId: G, kullaniciId: A, miktar: 50_000, simdi: T }).ok, true);
    assert.equal(muzBagisla(db, { guildId: G, kullaniciId: A, miktar: 100, simdi: T }).ok, false);
    esyaEkle(db, G, A, 'kart-quincy');
    assert.equal(maymunBagisla(db, { guildId: G, kullaniciId: A, kart: 'kart-quincy', simdi: T }).ok, true);
    assert.equal(adet(db, G, A, 'kart-quincy'), 0);
    assert.equal(maymunBagisla(db, { guildId: G, kullaniciId: A, kart: 'kart-quincy', simdi: T }).ok, false);
    assert.equal(ciftlikAl(db, { guildId: G, kullaniciId: A, simdi: T }).ok, true);
    const m = maymunlar(db, klan.id)[0];
    assert.equal(seviyeBas(db, { guildId: G, kullaniciId: A, maymunId: m.id, simdi: T }).ok, true);
    assert.equal(maymunlar(db, klan.id)[0].seviye, 1);
    assert.equal(klanGetir(db, klan.id).hazine, 50_000 - 25_000 - 4_000);
  });
});

describe('klan-savas motoru', () => {
  it('değerler karta özgü ve sabit; mitik yetenekli, parlak +1 puan', () => {
    const a = birimDegerleri('kart-quincy');
    assert.deepEqual(a, birimDegerleri('kart-quincy'));
    assert.equal(birimDegerleri('kart-vortex_elite').yetenek.kod, 'sersem');
    assert.equal(birimDegerleri('parlak:kart-quincy').guc - a.guc > 0.5, true);
  });

  it('ön sıra arkayı korur; emir doğrulama; tur çözülür, sıra geçer', () => {
    const s = savasBaslat({
      saldiran: [{ maymunId: 1, kart: 'kart-quincy', sahip: A, cephe: 0, sira: 'on' }],
      savunan: [
        { maymunId: 2, kart: 'kart-quincy', sahip: B, cephe: 0, sira: 'on' },
        { maymunId: 3, kart: 'kart-quincy', sahip: B, cephe: 0, sira: 'arka' },
      ],
    }, { simdi: T, turSuresi: 1000 });
    const [sa, on, arka] = s.birimler;
    assert.deepEqual(hedefler(s, sa).map((x) => x.id), [on.id]);
    assert.equal(emirVer(s, { taraf: 'saldiran', kullaniciId: A, birimId: sa.id, eylem: 'saldir', hedef: arka.id }).ok, false);
    assert.equal(emirVer(s, { taraf: 'saldiran', kullaniciId: B, birimId: sa.id, eylem: 'savun' }).ok, false);
    assert.equal(turHazirMi(s, new Set([A])), false);
    assert.equal(emirVer(s, { taraf: 'saldiran', kullaniciId: A, birimId: sa.id, eylem: 'saldir', hedef: on.id }).ok, true);
    assert.equal(turHazirMi(s, new Set([A])), true);
    turCoz(s, { simdi: T, turSuresi: 1000 });
    assert.ok(on.can < on.maxCan);
    assert.equal(s.sira, 'savunan');
    assert.equal(s.tur, 2);
  });

  it('cephe boşsa diğer tarafa geçer; iki cephe alan kazanır', () => {
    const s = savasBaslat({
      saldiran: [0, 1].map((c) => ({ maymunId: c, kart: 'kart-quincy', sahip: A, cephe: c })),
      savunan: [{ maymunId: 9, kart: 'kart-quincy', sahip: B, cephe: 2 }],
    }, { simdi: T, turSuresi: 1000 });
    assert.equal(s.bitti, true);
    assert.equal(s.kazanan, 'saldiran');
  });

  it('tur sınırında biter', () => {
    const s = savasBaslat({
      saldiran: [{ maymunId: 1, kart: 'kart-quincy', sahip: A, cephe: 0 }],
      savunan: [{ maymunId: 2, kart: 'kart-quincy', sahip: B, cephe: 0 }],
    }, { simdi: T, turSuresi: 1000 });
    for (let i = 0; i < 20 && !s.bitti; i += 1) turCoz(s, { simdi: T, turSuresi: 1000 });
    assert.equal(s.bitti, true);
    assert.equal(s.neden, 'tur sınırı');
  });
});

describe('klan savaşı uçtan uca', () => {
  it('saldırı, dizilim, emirler, ödüller ve kalkan', () => {
    const db = acVeritabani(':memory:');
    para(db, A, 300_000);
    para(db, B, 300_000);
    const k1 = kur(db, A, 'Birinci', 'BIR').klan;
    const k2 = kur(db, B, 'Ikinci', 'IKI').klan;
    for (const [u, k] of [[A, k1], [B, k2]]) {
      muzBagisla(db, { guildId: G, kullaniciId: u, miktar: 50_000, simdi: T });
      for (const kart of ['kart-quincy', 'kart-obyn']) {
        esyaEkle(db, G, u, kart);
        maymunBagisla(db, { guildId: G, kullaniciId: u, kart, simdi: T });
      }
      if (k === k2) ciftlikAl(db, { guildId: G, kullaniciId: u, simdi: T });
    }
    const r = saldiriAc(db, { guildId: G, kullaniciId: A, hedefKlanId: k2.id, simdi: T });
    assert.equal(r.ok, true);
    assert.equal(saldiriAc(db, { guildId: G, kullaniciId: A, hedefKlanId: k2.id, simdi: T }).ok, false);
    const m1 = maymunlar(db, k1.id);
    assert.equal(dizilimAyarla(db, { guildId: G, kullaniciId: A, secim: m1.map((m) => ({ maymunId: m.id, cephe: 0, sira: 'on' })) }).ok, true);
    let savas = db.prepare('SELECT * FROM klan_savaslari').get();
    savasIlerlet(db, savas, T + HAZIRLIK_MS);
    savas = db.prepare('SELECT * FROM klan_savaslari').get();
    assert.equal(savas.durum, 'suruyor');
    const s = JSON.parse(savas.durum_json);
    const benim = s.birimler.filter((x) => x.taraf === 'saldiran');
    const rakip = s.birimler.find((x) => x.taraf === 'savunan' && x.cephe === 0) ?? null;
    const emirler = benim.map((x) => (rakip && hedefler(s, x).length ? { birimId: x.id, eylem: 'saldir', hedef: hedefler(s, x)[0].id } : { birimId: x.id, eylem: 'savun' }));
    assert.equal(emirleriVer(db, { guildId: G, kullaniciId: A, emirler, simdi: T + HAZIRLIK_MS + 1 }).ok, true);
    // Süreler dolarak sona kadar ilerlet
    let t = T + HAZIRLIK_MS;
    for (let i = 0; i < 40; i += 1) {
      savas = db.prepare('SELECT * FROM klan_savaslari').get();
      if (savas.durum === 'bitti') break;
      t += TUR_SURESI + 1;
      savasIlerlet(db, savas, t);
    }
    savas = db.prepare('SELECT * FROM klan_savaslari').get();
    assert.equal(savas.durum, 'bitti');
    const kaybeden = klanGetir(db, savas.kazanan_id === k1.id ? k2.id : k1.id);
    assert.ok(kaybeden.kalkan_bitis > t);
    const ozet = JSON.parse(savas.ozet_json);
    assert.ok(ozet.calinan > 0);
    if (kaybeden.id === k2.id) assert.equal(kaybeden.ciftlik, 0);
    assert.equal(uyeKlani(db, G, A).id, k1.id);
  });
});
