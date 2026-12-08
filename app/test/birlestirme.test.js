import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BIRLESTIRME_ADEDI, birlestir, birlestirilebilirMi, toptanBirlestir, toptanBirlestirOnizleme,
} from '../lib/birlestirme.js';
import { acVeritabani } from '../lib/db.js';
import { bakiye } from '../lib/ekonomi.js';
import {
  adet, envanter, esyaEkle, serbestEnvanter,
} from '../lib/envanter.js';
import {
  hediyeEdilirMi, hediyeEt, kartDegeri, KARTLAR, KASA_ICERIKLERI, kartGetir, kartMi, kartSat, kasaAc, kasaBeklenen, kasaVer,
  koleksiyon, NADIRLIK_SIRASI, NADIRLIKLER, PARAGON, PARAGON_ADEDI, paragonKimlik, paragonMi, PARLAK_BEKLENEN_CARPAN,
  PARLAK_CARPANI, parlakKimlik, toptanOnizleme, toptanSat,
} from '../lib/kasalar.js';
import { kartIzgarasi, puanSatiri } from '../lib/envanter-gorunum.js';
import { esyaGetir } from '../lib/esyalar.js';
import { setIlerlemesi, SETLER } from '../lib/setler.js';

const G = 'g1';
const A = '100';
const B = '200';

const db0 = () => acVeritabani(':memory:');
const sira = (...d) => {
  let i = 0;
  return () => d[i++];
};

function secici(kasa, eslesir) {
  const icerik = KASA_ICERIKLERI[kasa];
  const toplam = icerik.reduce((t, o) => t + o.agirlik, 0);
  let birikmis = 0;
  for (const o of icerik) {
    if (eslesir(o)) return (birikmis + o.agirlik / 2) / toplam;
    birikmis += o.agirlik;
  }
  throw new Error('ödül yok');
}

describe('parlak kartlar', () => {
  it('kimlik, ad ve değer: normalin 5 katı', () => {
    const p = kartGetir(parlakKimlik('kart-quincy'));
    assert.ok(kartMi('parlak:kart-quincy'));
    assert.equal(p.parlak, true);
    assert.equal(p.ad, '✨ Quincy');
    assert.equal(p.emojiAdi, 'btd_quincy');
    assert.equal(kartDegeri(p), 6_000 * PARLAK_CARPANI);
    assert.equal(kartDegeri(kartGetir('kart-quincy')), 6_000);
    assert.equal(kartGetir('parlak:kart-yok'), null);
    assert.ok(hediyeEdilirMi('parlak:kart-quincy'));
  });

  it('kasadan %1 ihtimalle parlak çıkar (yeni kart sayımı normal sürümle ortak)', () => {
    const db = db0();
    for (let i = 0; i < 3; i += 1) kasaVer(db, { guildId: G, kullaniciId: A, kasa: 'kasa-elmas', tur: 'test' });
    const destansi = secici('kasa-elmas', (o) => o.nadirlik === 'destansi');
    // 0,005 < 0,01: parlak
    const p = kasaAc(db, { guildId: G, kullaniciId: A, kasa: 'kasa-elmas', rastgele: sira(destansi, 0, 0.005) });
    assert.equal(p.sonuc.kimlik, 'parlak:kart-quincy');
    assert.equal(p.sonuc.parlak, true);
    assert.equal(p.sonuc.yeniKart, true);
    // 0,01 ve üstü: normal; parlak sürüm zaten var → YENİ değil
    const n = kasaAc(db, { guildId: G, kullaniciId: A, kasa: 'kasa-elmas', rastgele: sira(destansi, 0, 0.01) });
    assert.equal(n.sonuc.kimlik, 'kart-quincy');
    assert.equal(n.sonuc.parlak, undefined);
    assert.equal(n.sonuc.yeniKart, false);
    assert.equal(adet(db, G, A, 'parlak:kart-quincy'), 1);
  });

  it('satış 5 katı; hediye ve toptan satış parlak kartı da kapsar', () => {
    const db = db0();
    esyaEkle(db, G, A, 'parlak:kart-dart_monkey', 2);
    esyaEkle(db, G, A, 'kart-dart_monkey', 1);
    const s = kartSat(db, { guildId: G, kullaniciId: A, kimlik: 'parlak:kart-dart_monkey' });
    assert.equal(s.tutar, 2_000);
    assert.equal(bakiye(db, G, A), 2_000);
    const h = hediyeEt(db, { guildId: G, gonderenId: A, aliciId: B, kimlik: 'parlak:kart-dart_monkey' });
    assert.equal(h.ok, true);
    assert.equal(adet(db, G, B, 'parlak:kart-dart_monkey'), 1);
    esyaEkle(db, G, A, 'parlak:kart-dart_monkey', 1);
    assert.deepEqual(toptanOnizleme(envanter(db, G, A)), { adet: 2, tutar: 2_400 });
    assert.deepEqual(toptanSat(db, { guildId: G, kullaniciId: A }), { adet: 2, tutar: 2_400 });
  });

  it('koleksiyon puanı ve sayımı parlak değeriyle; farklı kart tekrar sayılmaz', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-quincy');
    esyaEkle(db, G, A, 'parlak:kart-quincy');
    esyaEkle(db, G, A, 'parlak:kart-lych');
    const k = koleksiyon(db, G, A);
    assert.equal(k.farkli, 2);
    assert.equal(k.kartSayisi, 3);
    assert.equal(k.deger, 6_000 + 30_000 + 125_000);
    const { puan, sayim } = puanSatiri(envanter(db, G, A));
    assert.equal(puan, k.deger);
    assert.equal(sayim.destansi, 2);
  });

  it('ızgarada parlak sahibi ✨ ile işaretlenir; yalnız parlak varsa kart ❔ değil', () => {
    const izgara = kartIzgarasi({ 'parlak:kart-quincy': 1, 'kart-lych': 2 }, (k) => `[${k.kimlik}]`);
    assert.ok(izgara.includes('[kart-quincy]⁰⁰✨'));
    assert.ok(izgara.includes('[kart-lych]⁰²'));
    assert.ok(!izgara.includes('[kart-lych]⁰²✨'));
  });

  it('set normal ya da parlak sürümle tamamlanır', () => {
    const set = SETLER.find((s) => s.kimlik === 'bosslar');
    const sahip = Object.fromEntries(set.kartlar.map((k, i) => [i % 2 ? parlakKimlik(k) : k, 1]));
    assert.equal(setIlerlemesi(sahip, set).tamam, true);
  });

  it('kasa beklenen değeri parlak payıyla %4 artar ve fiyatın altında kalır', () => {
    assert.ok(Math.abs(PARLAK_BEKLENEN_CARPAN - 1.04) < 1e-12);
    for (const k of ['kasa-ahsap', 'kasa-demir', 'kasa-altin', 'kasa-elmas']) {
      assert.ok(kasaBeklenen(k).tum < esyaGetir(k).fiyat, k);
    }
  });
});

describe('Paragon kartlar', () => {
  it('kimlik, ad, nadirlik ve değer: kaynak kartın 3 katı; kasadan çıkmaz', () => {
    const p = kartGetir(paragonKimlik('kart-quincy'));
    assert.ok(kartMi('paragon:kart-quincy'));
    assert.ok(paragonMi('paragon:kart-quincy'));
    assert.equal(p.paragon, true);
    assert.equal(p.nadirlik, PARAGON);
    assert.equal(p.temelNadirlik, 'destansi');
    assert.equal(p.temelKimlik, 'kart-quincy');
    assert.equal(p.ad, 'Paragon Quincy');
    assert.equal(p.emojiAdi, 'btd_quincy');
    assert.equal(kartDegeri(p), 6_000 * PARAGON_ADEDI);
    assert.equal(kartGetir('paragon:kart-yok'), null);
    assert.equal(kartGetir('paragon:parlak:kart-quincy'), null);
    assert.equal(hediyeEdilirMi('paragon:kart-quincy'), false); // kalıcı, devredilemez
    assert.ok(!NADIRLIK_SIRASI.includes(PARAGON));
    for (const icerik of Object.values(KASA_ICERIKLERI)) {
      assert.ok(icerik.every((o) => o.nadirlik !== PARAGON));
    }
  });

  it('koleksiyon: Paragon kartı sahip sayar, ayrı Paragon kademesi, farklı sayıma tekrar girmez', () => {
    const db = db0();
    esyaEkle(db, G, A, 'paragon:kart-quincy');
    esyaEkle(db, G, A, 'kart-lych');
    const k = koleksiyon(db, G, A);
    assert.equal(k.farkli, 2);
    assert.equal(k.paragon, 1);
    assert.deepEqual(k.kademeler.find((x) => x.nadirlik === PARAGON), { nadirlik: PARAGON, sahip: 1, toplam: KARTLAR.length });
    assert.equal(k.deger, 18_000 + 25_000);
    const { puan, sayim, metin } = puanSatiri(envanter(db, G, A));
    assert.equal(puan, k.deger);
    assert.equal(sayim.paragon, 1);
    assert.ok(metin.startsWith('P-1, M-0'));
  });

  it('ızgarada Paragon ayrı satırda; yalnız Paragon varsa kart ❔ değil', () => {
    const izgara = kartIzgarasi({ 'paragon:kart-quincy': 2 }, (k) => `[${k.kimlik}]`);
    assert.ok(izgara.includes('[kart-quincy]⁰⁰'));
    assert.ok(izgara.includes(`${NADIRLIKLER.paragon.simge}   [paragon:kart-quincy]⁰²`));
    assert.ok(!kartIzgarasi({ 'kart-quincy': 1 }, (k) => `[${k.kimlik}]`).includes(NADIRLIKLER.paragon.simge));
  });

  it('normal set Paragon sürümle de tamamlanır; Paragon seti yalnız Paragonla', () => {
    const set = SETLER.find((s) => s.kimlik === 'bosslar');
    const pset = SETLER.find((s) => s.kimlik === 'paragon-bosslar');
    const yalnizParagon = Object.fromEntries(set.kartlar.map((k) => [paragonKimlik(k), 1]));
    assert.equal(setIlerlemesi(yalnizParagon, set).tamam, true);
    assert.equal(setIlerlemesi(yalnizParagon, pset).tamam, true);
    const yalnizNormal = Object.fromEntries(set.kartlar.map((k) => [k, 3]));
    assert.equal(setIlerlemesi(yalnizNormal, pset).sahip, 0);
  });
});

describe('birleştirme (3 kopya → Paragon)', () => {
  it('normal kartlar birleşir; parlak ve Paragon birleşmez', () => {
    assert.equal(BIRLESTIRME_ADEDI, 3);
    assert.equal(birlestirilebilirMi('kart-lych_elite'), true);
    assert.equal(birlestirilebilirMi('kart-dart_monkey'), true);
    assert.equal(birlestirilebilirMi('parlak:kart-quincy'), false);
    assert.equal(birlestirilebilirMi('paragon:kart-quincy'), false);
    assert.equal(birlestirilebilirMi('kart-yok'), false);
  });

  it('3 kopya → aynı kartın Paragonu; değer korunur, eşya defterine birlestir', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-lych_elite', 4);
    const once = koleksiyon(db, G, A).deger;
    const s = birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-lych_elite' });
    assert.equal(s.ok, true);
    assert.equal(s.harcanan, 3);
    assert.equal(s.sonuclar[0].kart.kimlik, 'paragon:kart-lych_elite');
    assert.equal(s.sonuclar[0].kart.nadirlik, PARAGON);
    assert.equal(s.yeniKart, 1);
    assert.equal(adet(db, G, A, 'kart-lych_elite'), 1);
    assert.equal(adet(db, G, A, 'paragon:kart-lych_elite'), 1);
    assert.equal(koleksiyon(db, G, A).deger, once);
    const defter = db.prepare("SELECT esya, adet FROM esya_hareketleri WHERE tur = 'birlestir' ORDER BY id").all();
    assert.deepEqual(defter.map((d) => [d.esya, d.adet]), [['kart-lych_elite', -3], ['paragon:kart-lych_elite', 1]]);
  });

  it('yetersiz kopya, parlak, Paragon ve geçersiz adet reddedilir; hiçbir şey yazılmaz', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-dart_monkey', 2);
    esyaEkle(db, G, A, 'parlak:kart-quincy', 9);
    esyaEkle(db, G, A, 'paragon:kart-quincy', 9);
    const dene = (kimlik, kac) => birlestir(db, { guildId: G, kullaniciId: A, kimlik, adet: kac });
    assert.equal(dene('kart-dart_monkey', 1).ok, false);
    assert.equal(dene('parlak:kart-quincy', 1).ok, false);
    assert.equal(dene('paragon:kart-quincy', 1).ok, false);
    assert.equal(dene('kart-yok', 1).ok, false);
    assert.equal(dene('kart-dart_monkey', 0).ok, false);
    assert.equal(adet(db, G, A, 'kart-dart_monkey'), 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM esya_hareketleri WHERE tur = 'birlestir'").get().n, 0);
  });

  it('adet: 7 kopyadan 2 Paragon; ikinci kez yeni sayılmaz', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-dart_monkey', 7);
    const s = birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-dart_monkey', adet: 2 });
    assert.equal(s.ok, true);
    assert.equal(s.sonuclar[0].kac, 2);
    assert.equal(s.yeniKart, 1);
    assert.equal(adet(db, G, A, 'paragon:kart-dart_monkey'), 2);
    assert.equal(adet(db, G, A, 'kart-dart_monkey'), 1);
    esyaEkle(db, G, A, 'kart-dart_monkey', 2);
    assert.equal(birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-dart_monkey' }).yeniKart, 0);
  });

  it('çalışmaya kilitli maymun kopyası harcanmaz', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-quincy', 3);
    db.prepare('INSERT INTO calismalar (guild_id, kullanici_id, maymun) VALUES (?, ?, ?)').run(G, A, 'kart-quincy');
    assert.equal(birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy' }).ok, false);
    assert.deepEqual(toptanBirlestirOnizleme(serbestEnvanter(db, G, A)), { birlestirme: 0, harcanan: 0 });
    esyaEkle(db, G, A, 'kart-quincy', 1);
    assert.equal(birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy' }).ok, true);
    assert.equal(adet(db, G, A, 'kart-quincy'), 1);
  });

  it('toptan: her kartın serbest kopyaları 3\'lü gruplara bölünür, parlak/Paragon dokunulmaz', () => {
    const db = db0();
    esyaEkle(db, G, A, 'kart-dart_monkey', 7); // 2 Paragon, 1 kalır
    esyaEkle(db, G, A, 'kart-boomerang', 2); // 0
    esyaEkle(db, G, A, 'kart-lych_elite', 3); // 1 Paragon, 0 kalır
    esyaEkle(db, G, A, 'parlak:kart-wizard', 9);
    esyaEkle(db, G, A, 'paragon:kart-wizard', 4);
    assert.deepEqual(toptanBirlestirOnizleme(serbestEnvanter(db, G, A)), { birlestirme: 3, harcanan: 9 });
    const s = toptanBirlestir(db, { guildId: G, kullaniciId: A });
    assert.equal(s.birlestirme, 3);
    assert.equal(s.harcanan, 9);
    assert.equal(s.yeniKart, 2);
    assert.equal(adet(db, G, A, 'kart-dart_monkey'), 1);
    assert.equal(adet(db, G, A, 'paragon:kart-dart_monkey'), 2);
    assert.equal(adet(db, G, A, 'kart-boomerang'), 2);
    assert.equal(adet(db, G, A, 'kart-lych_elite'), 0);
    assert.equal(adet(db, G, A, 'paragon:kart-lych_elite'), 1);
    assert.equal(adet(db, G, A, 'parlak:kart-wizard'), 9);
    assert.equal(adet(db, G, A, 'paragon:kart-wizard'), 4);
  });
});
