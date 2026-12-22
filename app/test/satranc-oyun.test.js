import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  bayrakKontrol, beraberlik, hamleYap, ilkHamleKontrol, iptalEt, oyunOlustur, oyunOzeti,
  pesEt, sayaclariKur, terkSonucu,
} from '../lib/satranc/oyun.js';
import { kotaKazanc } from '../lib/satranc/saat.js';

const BEYAZ = '100';
const SIYAH = '200';
const T0 = 1_000_000;
const BASLANGIC_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function yeni({ dk = 5, artis = 3, simdi = T0 } = {}) {
  return oyunOlustur({ id: 'o1', beyazId: BEYAZ, siyahId: SIYAH, dk, artis, simdi });
}

function oyna(oyun, uciler, simdi = T0 + 1) {
  let son;
  let t = simdi;
  for (const uci of uciler) {
    const kisi = oyun.hamleler.length % 2 === 0 ? BEYAZ : SIYAH;
    son = hamleYap(oyun, { kullaniciId: kisi, uci, simdi: t });
    assert.ok(son.ok, `${uci}: ${son.hata}`);
    t += 1;
  }
  return son;
}

describe('satranç hamle ve sonuç', () => {
  it('aptal matı siyah kazanır, sebep mat', () => {
    const oyun = yeni();
    const son = oyna(oyun, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.durum, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'mat');
    assert.equal(oyun.sonuc.kazanan, 'black');
  });

  it('geçersiz hamle, sıra dışı hamle ve oyuncu olmayanın hamlesi reddedilir', () => {
    const oyun = yeni();
    const once = [...oyun.hamleler];
    assert.equal(hamleYap(oyun, { kullaniciId: BEYAZ, uci: 'e2e5', simdi: T0 + 1 }).hata, 'Geçersiz hamle.');
    assert.equal(hamleYap(oyun, { kullaniciId: SIYAH, uci: 'e7e5', simdi: T0 + 1 }).hata, 'Sıra sende değil.');
    assert.equal(
      hamleYap(oyun, { kullaniciId: '300', uci: 'e2e4', simdi: T0 + 1 }).hata,
      'Bu oyunda oyuncu değilsin.',
    );
    assert.deepEqual(oyun.hamleler, once);
    assert.ok(hamleYap(oyun, { kullaniciId: BEYAZ, uci: 'e2e4', simdi: T0 + 1 }).ok);
    assert.equal(hamleYap(oyun, { kullaniciId: BEYAZ, uci: 'd2d4', simdi: T0 + 2 }).hata, 'Sıra sende değil.');
    assert.deepEqual(oyun.hamleler, ['e2e4']);
  });

  it('terfi hamlesi kabul edilir ve SAN bxa8=Q ile biter', () => {
    const oyun = yeni();
    const son = oyna(oyun, ['a2a4', 'h7h6', 'a4a5', 'h6h5', 'a5a6', 'h5h4', 'a6b7', 'h4h3', 'b7a8q']);
    assert.equal(son.ok, true);
    assert.equal(oyun.hamleler.at(-1), 'b7a8q');
    assert.ok(oyun.sanlar.at(-1).endsWith('bxa8=Q'));
  });

  it('Sam Loyd dizisi pat ile biter, kazanan yok', () => {
    const oyun = yeni();
    const dizi = [
      'e2e3', 'a7a5', 'd1h5', 'a8a6', 'h5a5', 'h7h5', 'h2h4', 'a6h6', 'a5c7',
      'f7f6', 'c7d7', 'e8f7', 'd7b7', 'd8d3', 'b7b8', 'd3h7', 'b8c8', 'f7g6', 'c8e6',
    ];
    const son = oyna(oyun, dizi);
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'pat');
    assert.equal(oyun.sonuc.kazanan, null);
  });

  it('üç kez tekrar beraberliktir', () => {
    const oyun = yeni();
    const son = oyna(oyun, ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']);
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'tekrar');
    assert.equal(oyun.sonuc.kazanan, null);
  });
});

describe('satranç saat ve iptal', () => {
  it('saat ikinci yarım hamlede başlar', () => {
    const oyun = yeni();
    assert.equal(oyun.saat.baslangic, null);
    oyna(oyun, ['e2e4'], T0 + 1);
    assert.equal(oyun.saat.baslangic, null);
    oyna(oyun, ['e7e5'], T0 + 2);
    assert.equal(typeof oyun.saat.baslangic, 'number');
    assert.equal(oyun.saat.baslangic, T0 + 2);
  });

  it('ilk iki hamleden önce pes iptaldir', () => {
    const bos = yeni();
    const s1 = pesEt(bos, { kullaniciId: BEYAZ, simdi: T0 + 1 });
    assert.equal(s1.olay, 'bitti');
    assert.equal(bos.sonuc.sebep, 'iptal');
    assert.equal(bos.sonuc.kazanan, null);

    const bir = yeni();
    oyna(bir, ['e2e4']);
    const s2 = pesEt(bir, { kullaniciId: SIYAH, simdi: T0 + 2 });
    assert.equal(bir.sonuc.sebep, 'iptal');
    assert.equal(bir.sonuc.kazanan, null);
  });

  it('iki hamleden sonra pes eden kaybeder, rakip kazanır', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    const son = pesEt(oyun, { kullaniciId: BEYAZ, simdi: T0 + 10 });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'pes');
    assert.equal(oyun.sonuc.kazanan, 'black');
  });

  it('iptalEt üçüncü yarım hamlede reddedilir', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    const son = iptalEt(oyun, { kullaniciId: BEYAZ, simdi: T0 + 10 });
    assert.equal(son.ok, false);
    assert.equal(son.hata, 'İlk iki hamleden sonra iptal edilemez.');
    assert.equal(oyun.durum, 'basladi');
  });
});

describe('satranç beraberlik', () => {
  it('beraberlik ilk iki hamleden önce reddedilir', () => {
    const oyun = yeni();
    const son = beraberlik(oyun, { kullaniciId: BEYAZ, evet: true, simdi: T0 + 1 });
    assert.equal(son.ok, false);
    assert.equal(son.hata, 'Beraberlik ilk iki hamleden sonra teklif edilir.');
    oyna(oyun, ['e2e4']);
    assert.equal(beraberlik(oyun, { kullaniciId: SIYAH, evet: true, simdi: T0 + 2 }).ok, false);
  });

  it('teklif ve rakip kabulü beraberlikle biter', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    const teklif = beraberlik(oyun, { kullaniciId: BEYAZ, evet: true, simdi: T0 + 10 });
    assert.equal(teklif.ok, true);
    assert.equal(teklif.olay, 'teklif');
    assert.equal(oyun.beraberlikTeklifi, 'white');
    const kabul = beraberlik(oyun, { kullaniciId: SIYAH, evet: true, simdi: T0 + 11 });
    assert.equal(kabul.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'beraberlik');
    assert.equal(oyun.sonuc.kazanan, null);
  });

  it('evet false rakibin teklifini siler', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    beraberlik(oyun, { kullaniciId: BEYAZ, evet: true, simdi: T0 + 10 });
    const red = beraberlik(oyun, { kullaniciId: SIYAH, evet: false, simdi: T0 + 11 });
    assert.equal(red.ok, true);
    assert.equal(oyun.beraberlikTeklifi, null);
    assert.equal(oyun.durum, 'basladi');
  });
});

describe('satranç süre ve terk', () => {
  it('1+0 oyunda kota payı dolmadan bayrakKontrol null döner', () => {
    const oyun = yeni({ dk: 1, artis: 0 });
    oyna(oyun, ['e2e4', 'e7e5'], T0 + 1);
    const bas = oyun.saat.baslangic;
    const pay = Math.min(oyun.saat.white.kota, 2000);
    assert.equal(bayrakKontrol(oyun, { simdi: bas + 60_000 + pay - 1 }), null);
    assert.equal(oyun.durum, 'basladi');
  });

  it('1+0 oyunda süre ve kota payı dolunca rakip kazanır', () => {
    const oyun = yeni({ dk: 1, artis: 0 });
    oyna(oyun, ['e2e4', 'e7e5'], T0 + 1);
    const bas = oyun.saat.baslangic;
    const pay = Math.min(oyun.saat.white.kota, 2000);
    const son = bayrakKontrol(oyun, { simdi: bas + 60_000 + pay });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'sure');
    assert.equal(oyun.sonuc.kazanan, 'black');
  });

  it('süresi biten oyuncu kendi bayrağını bildirirse tolerans yok', () => {
    const oyun = yeni({ dk: 1, artis: 0 });
    oyna(oyun, ['e2e4', 'e7e5'], T0 + 1);
    const bas = oyun.saat.baslangic;
    assert.equal(bayrakKontrol(oyun, { simdi: bas + 60_000 - 1, bildirenId: BEYAZ }), null);
    const son = bayrakKontrol(oyun, { simdi: bas + 60_000, bildirenId: BEYAZ });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'sure');
    assert.equal(oyun.sonuc.kazanan, 'black');
  });

  it('rakip beraberlik teklifliyken süre biterse beraberlik', () => {
    const oyun = yeni({ dk: 1, artis: 0 });
    oyna(oyun, ['e2e4', 'e7e5'], T0 + 1);
    beraberlik(oyun, { kullaniciId: SIYAH, evet: true, simdi: T0 + 10 });
    const bas = oyun.saat.baslangic;
    const pay = Math.min(oyun.saat.white.kota, 2000);
    const son = bayrakKontrol(oyun, { simdi: bas + 60_000 + pay });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'beraberlik');
    assert.equal(oyun.sonuc.kazanan, null);
  });

  it('ilkHamleKontrol 5+3 te 24999 ms null, 25 sn ilkHamle', () => {
    const oyun = yeni({ dk: 5, artis: 3 });
    assert.equal(ilkHamleKontrol(oyun, { simdi: T0 + 24_999 }), null);
    const son = ilkHamleKontrol(oyun, { simdi: T0 + 25_000 });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'ilkHamle');
    assert.equal(oyun.sonuc.kazanan, null);
  });

  it('terkSonucu zafer verir', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    const son = terkSonucu(oyun, { kullaniciId: BEYAZ, simdi: T0 + 10 });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'terk');
    assert.equal(oyun.sonuc.kazanan, 'white');
  });

  it('terkSonucu beraberlik isteği beraberliktir', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5']);
    const son = terkSonucu(oyun, { kullaniciId: SIYAH, beraberlikIste: true, simdi: T0 + 10 });
    assert.equal(son.olay, 'bitti');
    assert.equal(oyun.sonuc.sebep, 'beraberlik');
    assert.equal(oyun.sonuc.kazanan, null);
  });
});

describe('satranç özet ve sayaç', () => {
  it('oyunOzeti başlangıçta standart FEN verir, iki hamleden sonra ilkHamleSuresi null', () => {
    const oyun = yeni({ dk: 5, artis: 3 });
    const ozet0 = oyunOzeti(oyun);
    assert.equal(ozet0.fen, BASLANGIC_FEN);
    assert.equal(ozet0.ilkHamleSuresi, 25_000);
    oyna(oyun, ['e2e4', 'e7e5']);
    const ozet = oyunOzeti(oyun);
    assert.equal(ozet.ilkHamleSuresi, null);
  });

  it('sayaclariKur pozisyon sayılarını aynı bırakır', () => {
    const oyun = yeni();
    oyna(oyun, ['e2e4', 'e7e5', 'g1f3']);
    const once = structuredClone(oyun.pozisyonSayilari);
    sayaclariKur(oyun);
    assert.deepEqual(oyun.pozisyonSayilari, once);
  });

  it('1+0 kota kazancı Lichess formülüyle uyumludur', () => {
    const oyun = yeni({ dk: 1, artis: 0 });
    assert.equal(kotaKazanc(60, 0), Math.min(1000, (60 + 40 * 0) * 4 + 150));
    assert.equal(oyun.saat.white.kota, kotaKazanc(60, 0) * 3);
  });
});
