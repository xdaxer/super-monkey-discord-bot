import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BAYRAK_TOLERANS_MS,
  adim,
  baslat,
  calisiyorMu,
  devamEttir,
  durdur,
  hiz,
  kalan,
  kotaKazanc,
  saatOlustur,
  sureDolduMu,
} from '../lib/satranc/saat.js';

const T0 = 1_000_000;

function calisanSaat(limitSn, artisSn, simdi = T0) {
  return baslat(saatOlustur(limitSn, artisSn), simdi);
}

describe('kotaKazanc ve hız sınıfları', () => {
  // Argümanlar saniye: oyunlar dk*60 verir (lib/satranc/oyun.js).
  it('kotaKazanc = min(1 sn, (limit + 40×artış)×4 + 150 ms) (Lichess: santisaniye ×2/5 + 15)', () => {
    assert.equal(kotaKazanc(30, 0), 270);
    assert.equal(kotaKazanc(60, 0), 390);
    assert.equal(kotaKazanc(180, 2), 1000);
    assert.equal(kotaKazanc(300, 3), 1000);
    assert.equal(kotaKazanc(600, 5), 1000);
    assert.equal(kotaKazanc(900, 10), 1000);
  });

  it('hız sınıfı tahmini toplam süreye göre seçilir', () => {
    assert.equal(hiz(15, 0), 'ultraBullet');
    assert.equal(hiz(60, 0), 'bullet');
    assert.equal(hiz(180, 2), 'blitz');
    assert.equal(hiz(300, 3), 'blitz');
    assert.equal(hiz(600, 5), 'rapid');
    assert.equal(hiz(900, 10), 'rapid');
    assert.equal(hiz(1800, 0), 'classical');
  });
});

describe('saatOlustur', () => {
  it('başlangıç süre, kota, tavan ve sıra değerlerini kurar', () => {
    const kazanc = kotaKazanc(3, 2);
    const s = saatOlustur(3, 2);
    assert.equal(s.limitSn, 3);
    assert.equal(s.artisSn, 2);
    assert.equal(s.kotaKazanc, kazanc);
    assert.equal(s.kotaTavan, kazanc * 7);
    assert.equal(s.sira, 'white');
    assert.equal(s.baslangic, null);
    assert.equal(calisiyorMu(s), false);
    for (const renk of ['white', 'black']) {
      assert.equal(s[renk].kalan, 3000);
      assert.equal(s[renk].kota, kazanc * 3);
      assert.equal(s[renk].telafiToplam, 0);
      assert.equal(s[renk].hamle, 0);
    }
  });
});

describe('adim', () => {
  it('başlatılmadan süre düşmez, yalnız sırayı çevirir', () => {
    const s = saatOlustur(3, 2);
    const { saat, telafi, sureBitti } = adim(s, T0 + 5000, { gecikme: 200 });
    assert.equal(sureBitti, false);
    assert.equal(telafi, 0);
    assert.equal(saat.sira, 'black');
    assert.equal(saat.baslangic, null);
    assert.equal(saat.white.kalan, 3000);
    assert.equal(saat.black.kalan, 3000);
    assert.equal(saat.white.hamle, 0);
    const ikinci = adim(saat, T0 + 9000);
    assert.equal(ikinci.saat.sira, 'white');
    assert.equal(ikinci.saat.white.kalan, 3000);
    assert.equal(ikinci.saat.black.kalan, 3000);
  });

  it('geçen süre düşülür ve artış eklenir', () => {
    const s = calisanSaat(3, 2);
    const { saat, telafi, sureBitti } = adim(s, T0 + 500);
    assert.equal(sureBitti, false);
    assert.equal(telafi, 0);
    assert.equal(saat.white.kalan, 3000 - 500 + 2000);
    assert.equal(saat.black.kalan, 3000);
    assert.equal(saat.sira, 'black');
    assert.equal(saat.baslangic, T0 + 500);
    assert.equal(saat.white.hamle, 1);
  });

  it('gecikme telafisi kotayla sınırlıdır', () => {
    const s = calisanSaat(3, 2);
    const kota0 = s.white.kota;
    const gecen = 2000;
    const { saat, telafi, sureBitti } = adim(s, T0 + gecen, { gecikme: 50_000 });
    assert.equal(sureBitti, false);
    assert.equal(telafi, kota0);
    assert.equal(saat.white.telafiToplam, kota0);
    const hamleSure = gecen - kota0;
    assert.equal(saat.white.kalan, 3000 - hamleSure + 2000);
    assert.equal(saat.white.kota, s.kotaKazanc);
  });

  it('kota tavanı 20 hamlelik döngüde aşılmaz', () => {
    let s = calisanSaat(3, 2);
    const tavan = s.kotaTavan;
    let simdi = T0;
    for (let i = 0; i < 40; i += 1) {
      simdi += 50;
      const { saat, sureBitti } = adim(s, simdi);
      assert.equal(sureBitti, false);
      s = saat;
    }
    assert.equal(s.white.hamle, 20);
    assert.equal(s.black.hamle, 20);
    assert.equal(s.white.kota, tavan);
    assert.equal(s.black.kota, tavan);
    assert.ok(s.white.kota <= tavan);
    assert.ok(s.black.kota <= tavan);
  });

  it('telafi geçen süreyi aşamaz', () => {
    const s = calisanSaat(5, 3);
    const { saat, telafi } = adim(s, T0 + 80, { gecikme: 10_000 });
    assert.equal(telafi, 80);
    assert.equal(saat.white.telafiToplam, 80);
    assert.equal(saat.white.kalan, 5000 - 0 + 3000);
  });

  it('süre aşılınca sureBitti, kalan 0, artış eklenmez, saat durur', () => {
    const s = calisanSaat(3, 2);
    const { saat, telafi, sureBitti } = adim(s, T0 + 3000);
    assert.equal(sureBitti, true);
    assert.equal(telafi, 0);
    assert.equal(saat.white.kalan, 0);
    assert.equal(saat.black.kalan, 3000);
    assert.equal(saat.baslangic, null);
    assert.equal(calisiyorMu(saat), false);
    assert.equal(saat.sira, 'white');
  });

  it('süre bir milisaniye kala artış eklenir, eşitlikte biter', () => {
    const s = calisanSaat(1, 0);
    const kala = adim(s, T0 + 999);
    assert.equal(kala.sureBitti, false);
    assert.equal(kala.saat.white.kalan, 1);
    const esit = adim(calisanSaat(1, 0), T0 + 1000);
    assert.equal(esit.sureBitti, true);
    assert.equal(esit.saat.white.kalan, 0);
    assert.equal(esit.saat.baslangic, null);
  });
});

describe('sureDolduMu', () => {
  it('toleranssız sınırın bir ms altı dolmamış, üstü dolmuş sayılır', () => {
    const s = calisanSaat(15, 10);
    assert.equal(sureDolduMu(s, 'white', T0 + 14_999, { tolerans: false }), false);
    assert.equal(sureDolduMu(s, 'white', T0 + 15_000, { tolerans: false }), true);
    assert.equal(sureDolduMu(s, 'white', T0 + 15_001, { tolerans: false }), true);
  });

  it('toleranslı bayrak min(kota, 2000) ms pay verir; sınırın altı/üstü ayrılır', () => {
    const s = calisanSaat(15, 10);
    assert.ok(s.white.kota > BAYRAK_TOLERANS_MS);
    const pay = Math.min(s.white.kota, BAYRAK_TOLERANS_MS);
    assert.equal(pay, 2000);
    const esik = 15_000 + pay;
    assert.equal(sureDolduMu(s, 'white', T0 + esik - 1, { tolerans: true }), false);
    assert.equal(sureDolduMu(s, 'white', T0 + esik, { tolerans: true }), true);
    assert.equal(sureDolduMu(s, 'white', T0 + esik + 1, { tolerans: true }), true);
    assert.equal(sureDolduMu(s, 'white', T0 + 15_001, { tolerans: true }), false);
    assert.equal(sureDolduMu(s, 'white', T0 + 15_001, { tolerans: false }), true);
  });

  it('kota 2000 ms tavanından küçükse tolerans kotayla sınırlanır', () => {
    const s = calisanSaat(1, 0);
    const pay = Math.min(s.white.kota, BAYRAK_TOLERANS_MS);
    assert.equal(pay, s.white.kota);
    assert.ok(pay < BAYRAK_TOLERANS_MS);
    const esik = 1000 + pay;
    assert.equal(sureDolduMu(s, 'white', T0 + esik - 1), false);
    assert.equal(sureDolduMu(s, 'white', T0 + esik), true);
  });
});

describe('durdur, devamEttir ve kalan', () => {
  it('durdur geçen süreyi düşer ve saati durdurur', () => {
    const s = calisanSaat(3, 2);
    const d = durdur(s, T0 + 400);
    assert.equal(d.baslangic, null);
    assert.equal(d.white.kalan, 2600);
    assert.equal(d.black.kalan, 3000);
    assert.equal(kalan(d, 'white', T0 + 9000), 2600);
  });

  it('devamEttir kesinti süresini düşmez', () => {
    const s = calisanSaat(3, 2);
    const d = devamEttir(s, T0 + 8000);
    assert.equal(d.baslangic, T0 + 8000);
    assert.equal(kalan(d, 'white', T0 + 8100), 2900);
    assert.equal(kalan(s, 'white', T0 + 8100), 0);
  });

  it('kalan negatif olmaz', () => {
    const s = calisanSaat(1, 0);
    assert.equal(kalan(s, 'white', T0 + 50_000), 0);
    const d = durdur(s, T0 + 50_000);
    assert.equal(d.white.kalan, 0);
    assert.equal(kalan(d, 'white', T0 + 90_000), 0);
  });
});
