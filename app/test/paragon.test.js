import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sistemAyarla } from '../lib/ayarlar.js';
import { birlestir, toptanBirlestir } from '../lib/birlestirme.js';
import { HASAR_TABAN, kartGucu, saldiriGucu } from '../lib/boss.js';
import { acVeritabani } from '../lib/db.js';
import { ekle, TURLER } from '../lib/ekonomi.js';
import { adet, envanter, esyaEkle } from '../lib/envanter.js';
import {
  hediyeEdilirMi, hediyeEt, kartSat, kopyalariSat, toptanOnizleme, toptanSat,
} from '../lib/kasalar.js';
import {
  deneyimKimligi, direncOrani, maymunBilgisi, maymunKilitle, maymunMu, xpVer,
} from '../lib/maymun.js';
import {
  bossBonusuYuzde, DERECE_TAVANI, maymunKazanci, paragonlar,
} from '../lib/paragon.js';
import { alimIstegiAc, ilanAc } from '../lib/pazar.js';
import { prestijYap } from '../lib/prestij.js';
import { seferGonder } from '../lib/sefer.js';
import { setOduluAl } from '../lib/setler.js';
import { takaslanirMi } from '../lib/takas.js';

const G = 'g1';
const A = '100';
const B = '200';

function hazir() {
  const db = acVeritabani(':memory:');
  sistemAyarla(db, G, 'ekonomi', true);
  return db;
}

describe('Paragon derecesi', () => {
  it('ilk 3 kopya Paragon (derece 1), sonraki her 3 kopya +1 derece', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'kart-quincy', 9);
    const ilk = birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy' });
    assert.equal(ilk.sonuclar[0].derece, 1);
    assert.equal(ilk.yeniKart, 1);
    const sonra = birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy', adet: 2 });
    assert.deepEqual([sonra.sonuclar[0].onceki, sonra.sonuclar[0].derece, sonra.yeniKart], [1, 3, 0]);
    assert.equal(adet(db, G, A, 'paragon:kart-quincy'), 3);
  });

  it('derece 100\'ü geçmez; toptan da tavanda durur', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'paragon:kart-quincy', DERECE_TAVANI - 1);
    esyaEkle(db, G, A, 'kart-quincy', 9);
    assert.equal(birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy', adet: 2 }).ok, false);
    const t = toptanBirlestir(db, { guildId: G, kullaniciId: A });
    assert.equal(t.birlestirme, 1);
    assert.equal(adet(db, G, A, 'paragon:kart-quincy'), DERECE_TAVANI);
    assert.equal(adet(db, G, A, 'kart-quincy'), 6);
    const tavan = birlestir(db, { guildId: G, kullaniciId: A, kimlik: 'kart-quincy' });
    assert.equal(tavan.ok, false);
    assert.match(tavan.sebep, /en yüksek derecede/);
  });
});

describe('Paragon devredilemez', () => {
  it('satılamaz, hediye/takas edilemez, toptan ve kopya satışına girmez', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'paragon:kart-quincy', 4);
    esyaEkle(db, G, A, 'kart-dart_monkey', 2);
    assert.equal(kartSat(db, { guildId: G, kullaniciId: A, kimlik: 'paragon:kart-quincy' }).ok, false);
    assert.equal(hediyeEdilirMi('paragon:kart-quincy'), false);
    assert.equal(takaslanirMi('paragon:kart-quincy'), false);
    assert.equal(hediyeEt(db, {
      guildId: G, gonderenId: A, aliciId: B, kimlik: 'paragon:kart-quincy',
    }).ok, false);
    assert.deepEqual(toptanOnizleme(envanter(db, G, A)), { adet: 2, tutar: 800 });
    assert.equal(kopyalariSat(db, { guildId: G, kullaniciId: A }).adet, 1);
    assert.equal(toptanSat(db, { guildId: G, kullaniciId: A }).adet, 1);
    assert.equal(adet(db, G, A, 'paragon:kart-quincy'), 4);
  });

  it('pazarda ilan ve alım isteği açılamaz', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'paragon:kart-quincy', 1);
    const ilan = ilanAc(db, {
      guildId: G, saticiId: A, kimlik: 'paragon:kart-quincy', fiyat: 18_000,
    });
    assert.equal(ilan.ok, false);
    const istek = alimIstegiAc(db, {
      guildId: G, aliciId: B, kimlik: 'paragon:kart-quincy', fiyat: 18_000,
    });
    assert.equal(istek.ok, false);
  });
});

describe('Paragon maymun', () => {
  it('kule/kahraman Paragon\'u maymundur; balon ve boss Paragon\'u değildir', () => {
    assert.equal(maymunMu('paragon:kart-dart_monkey'), true);
    assert.equal(maymunMu('paragon:kart-quincy'), true);
    assert.equal(maymunMu('paragon:kart-camo'), false);
    assert.equal(maymunMu('paragon:kart-lych'), false);
    assert.equal(direncOrani('paragon:kart-quincy'), direncOrani('kart-quincy') + 1);
  });

  it('kazanç bonusu nadirliğe ve dereceye göre', () => {
    const p = (k) => ({ paragon: true, temelNadirlik: k });
    assert.equal(maymunKazanci(p('siradan'), 1), 0.1);
    assert.equal(maymunKazanci(p('destansi'), 1), 0.25);
    assert.equal(maymunKazanci(p('destansi'), 100), 0.547);
    assert.equal(maymunKazanci(p('nadir'), 100), 0.348);
    assert.equal(maymunKazanci({ paragon: false }, 5), 0);
  });

  it('deneyim ve yükseltme normal kartla ortak; bonus etki.kazanc\'a eklenir', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'kart-quincy', 1);
    esyaEkle(db, G, A, 'paragon:kart-quincy', 11);
    xpVer(db, G, A, 'kart-quincy', 50);
    db.prepare("UPDATE maymun_deneyim SET yukseltme = '2-0-0' WHERE kart = 'kart-quincy'").run();
    assert.equal(deneyimKimligi('paragon:kart-quincy'), 'kart-quincy');
    const normal = maymunBilgisi(db, G, A, 'kart-quincy');
    const pg = maymunBilgisi(db, G, A, 'paragon:kart-quincy');
    assert.equal(pg.xp, normal.xp);
    assert.deepEqual(pg.yollar, [2, 0, 0]);
    assert.equal(pg.derece, 11);
    assert.equal(pg.paragonKazanc, 0.28);
    assert.ok(Math.abs(pg.etki.kazanc - (normal.etki.kazanc + 0.28)) < 1e-9);
    xpVer(db, G, A, 'paragon:kart-quincy', 5);
    assert.equal(maymunBilgisi(db, G, A, 'kart-quincy').xp, normal.xp + 5);
  });

  it('Paragon tek maymundur: derece kaç olursa olsun aynı anda tek işte', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'paragon:kart-quincy', 5);
    assert.equal(maymunKilitle(db, { guildId: G, kullaniciId: A, kimlik: 'paragon:kart-quincy' }).ok, true);
    const s = seferGonder(db, {
      guildId: G, kullaniciId: A, kimlik: 'paragon:kart-quincy', sure: 'kisa',
    });
    assert.equal(s.ok, false);
  });
});

describe('Paragon boss bonusu', () => {
  it('her Paragon +%1, her ek derece +%0,1; en çok +%100', () => {
    assert.equal(bossBonusuYuzde({}), 0);
    assert.equal(bossBonusuYuzde({ 'paragon:kart-quincy': 1, 'paragon:kart-lych': 11 }), 3);
    assert.equal(bossBonusuYuzde({ 'paragon:kart-quincy': 1, 'kart-lych': 50 }), 1);
    const bes = Object.fromEntries(['quincy', 'lych', 'ace', 'sub', 'ninja'].map((k) => [`paragon:kart-${k}`, 100]));
    assert.equal(bossBonusuYuzde(bes), 54.5); // 5 × (1 + 99 × 0,1)
    const on = { ...bes, ...Object.fromEntries(['adora', 'psi', 'etienne', 'sauda', 'obyn'].map((k) => [`paragon:kart-${k}`, 100])) };
    assert.equal(bossBonusuYuzde(on), 100);
  });

  it('saldırı gücü taban + kart gücünü yüzdeyle artırır', () => {
    const sahip = { 'paragon:kart-quincy': 1, 'paragon:kart-lych': 11 };
    const g = kartGucu(sahip);
    assert.equal(saldiriGucu(sahip), Math.round((HASAR_TABAN + g) * 1.03 - HASAR_TABAN));
    assert.equal(saldiriGucu({ 'kart-quincy': 1 }), kartGucu({ 'kart-quincy': 1 }));
  });

  it('özet: derece, maymun bonusu (balonda yok)', () => {
    const liste = paragonlar({ 'paragon:kart-quincy': 2, 'paragon:kart-camo': 1 }, maymunMu);
    assert.deepEqual(liste.map((p) => [p.kimlik, p.derece, p.maymunYuzde]), [
      ['paragon:kart-quincy', 2, 25.3],
      ['paragon:kart-camo', 1, null],
    ]);
  });
});

describe('Paragon ve prestij', () => {
  it('Paragon silinmez; Paragonların tamamladığı setlerin ödül kaydı korunur, diğerleri silinir', () => {
    const db = hazir();
    const elit = ['bloonarius_elite', 'lych_elite', 'vortex_elite', 'dreadbloon_elite', 'phayze_elite', 'blasta_elite'];
    for (const k of elit) esyaEkle(db, G, A, `paragon:kart-${k}`, 2);
    for (const k of ['sub', 'buccaneer', 'ace', 'heli', 'mortar', 'dartling', 'desperado']) esyaEkle(db, G, A, `kart-${k}`, 1);
    for (const set of ['elit-bosslar', 'paragon-elit-bosslar', 'askeri-kuleler']) {
      assert.equal(setOduluAl(db, { guildId: G, kullaniciId: A, setKimligi: set }).ok, true, set);
    }
    ekle(db, {
      guildId: G, kullaniciId: A, miktar: 100_000, tur: TURLER.calis, simdi: Date.now() - 1000,
    });
    const p = prestijYap(db, { guildId: G, kullaniciId: A });
    assert.equal(p.ok, true, p.sebep);
    for (const k of elit) assert.equal(adet(db, G, A, `paragon:kart-${k}`), 2);
    assert.equal(adet(db, G, A, 'kart-sub'), 0);
    const kalan = db.prepare('SELECT set_kimligi FROM set_oduller WHERE kullanici_id = ? ORDER BY 1').all(A).map((r) => r.set_kimligi);
    assert.deepEqual(kalan, ['elit-bosslar', 'paragon-elit-bosslar']);
    // Paragonların tamamladığı set ödülü ikinci kez alınamaz.
    assert.equal(setOduluAl(db, { guildId: G, kullaniciId: A, setKimligi: 'elit-bosslar' }).ok, false);
  });

  it('çalışan Paragon maymun prestijde derece kaybetmez', () => {
    const db = hazir();
    esyaEkle(db, G, A, 'paragon:kart-quincy', 4);
    maymunKilitle(db, { guildId: G, kullaniciId: A, kimlik: 'paragon:kart-quincy' });
    ekle(db, {
      guildId: G, kullaniciId: A, miktar: 100_000, tur: TURLER.calis, simdi: Date.now() - 1000,
    });
    assert.equal(prestijYap(db, { guildId: G, kullaniciId: A }).ok, true);
    assert.equal(adet(db, G, A, 'paragon:kart-quincy'), 4);
  });
});
