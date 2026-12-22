import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { acVeritabani } from '../lib/db.js';
import { DAVET_SURE_MS, satrancKur } from '../servisler/satranc.js';

const G = 'g1';
const A = '100';
const B = '200';
const C = '300';
const T0 = 1_000_000;

let servis = null;

afterEach(() => {
  servis?.durdur();
  servis = null;
});

function kur(db = acVeritabani(':memory:')) {
  const zaman = { t: T0 };
  servis = satrancKur({
    db,
    guildId: G,
    oturumlar: { dogrula: (x) => x },
    simdi: () => zaman.t,
    zamanlayici: false,
  });
  return { db, zaman, servis };
}

function baglan(s, zaman, kullaniciId = null) {
  const gelen = [];
  const b = {
    ws: {
      readyState: 1,
      send: (m) => gelen.push(JSON.parse(m)),
      close() {},
      terminate() {},
    },
    kullaniciId: null,
    gecikme: null,
    izledikleri: new Set(),
    sonCevap: zaman.t,
  };
  if (kullaniciId) s._mesajIsle(b, JSON.stringify({ t: 'giris', d: { oturum: kullaniciId } }));
  return { b, gelen };
}

function msg(s, bag, t, d) {
  s._mesajIsle(bag.b, JSON.stringify({ t, d }));
}

function son(gelen, tur) {
  return [...gelen].reverse().find((m) => m.t === tur);
}

function turler(gelen, tur) {
  return gelen.filter((m) => m.t === tur);
}

function oyna(s, beyaz, siyah, oyunId, uciler, a0 = 1) {
  let a = a0;
  let ply = s._odalar.get(oyunId).oyun.hamleler.length;
  for (const u of uciler) {
    const kim = ply % 2 === 0 ? beyaz : siyah;
    msg(s, kim, 'hamle', {
      oyun: oyunId, u, ply, a, b: 0,
    });
    ply += 1;
    a += 1;
  }
  return a;
}

function oyunAc(s, {
  gonderenId = A, alanId = B, dk = 5, artis = 3, renk = 'beyaz',
} = {}) {
  const ac = s.davetAc({
    gonderenId, alanId, dk, artis, renk,
  });
  assert.equal(ac.ok, true, ac.hata);
  const kabul = s.davetKabul({ id: ac.davet.id, kullaniciId: alanId });
  assert.equal(kabul.ok, true, kabul.hata);
  return kabul.oyun;
}

function izle(s, bag, oyunId) {
  msg(s, bag, 'izle', { oyun: oyunId });
}

describe('satranç giris', () => {
  it('giriş olmadan izle ve hamle yok sayılır', () => {
    const { servis: s, zaman } = kur();
    const bag = baglan(s, zaman);
    msg(s, bag, 'izle', { oyun: 'x' });
    msg(s, bag, 'hamle', {
      oyun: 'x', u: 'e2e4', ply: 0, a: 1,
    });
    assert.equal(bag.gelen.length, 0);
    assert.equal(bag.b.kullaniciId, null);
  });

  it('yanlış belirteçte giris-hata', () => {
    const { servis: s, zaman } = kur();
    const bag = baglan(s, zaman);
    msg(s, bag, 'giris', { oturum: null });
    assert.equal(bag.gelen.length, 1);
    assert.equal(bag.gelen[0].t, 'giris-hata');
    assert.equal(bag.b.kullaniciId, null);
  });

  it('geçerli giriş hazir döner', () => {
    const { servis: s, zaman } = kur();
    const bag = baglan(s, zaman, A);
    assert.equal(bag.gelen[0].t, 'hazir');
    assert.equal(bag.gelen[0].d.ben, A);
    assert.equal(bag.b.kullaniciId, A);
  });
});

describe('satranç davet', () => {
  it('kendini davet reddedilir', () => {
    const { servis: s } = kur();
    const r = s.davetAc({
      gonderenId: A, alanId: A, dk: 5, artis: 3,
    });
    assert.equal(r.ok, false);
    assert.equal(r.hata, 'Kendini davet edemezsin.');
  });

  it('geçersiz süre 2+1 reddedilir', () => {
    const { servis: s } = kur();
    const r = s.davetAc({
      gonderenId: A, alanId: B, dk: 2, artis: 1,
    });
    assert.equal(r.ok, false);
    assert.equal(r.hata, 'Bu süre seçeneği yok.');
  });

  it('aynı üyeye ikinci davet reddedilir', () => {
    const { servis: s } = kur();
    assert.equal(s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    }).ok, true);
    const r = s.davetAc({
      gonderenId: A, alanId: B, dk: 3, artis: 2,
    });
    assert.equal(r.ok, false);
    assert.equal(r.hata, 'Bu üyeye zaten bekleyen bir davetin var.');
  });

  it('6. giden davet reddedilir', () => {
    const { servis: s } = kur();
    for (let i = 0; i < 5; i += 1) {
      const r = s.davetAc({
        gonderenId: A, alanId: String(400 + i), dk: 5, artis: 3,
      });
      assert.equal(r.ok, true, r.hata);
    }
    const r = s.davetAc({
      gonderenId: A, alanId: '499', dk: 5, artis: 3,
    });
    assert.equal(r.ok, false);
    assert.match(r.hata, /En çok 5/);
  });

  it('davetKabul yanlış kişi reddedilir', () => {
    const { servis: s } = kur();
    const ac = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    });
    const r = s.davetKabul({ id: ac.davet.id, kullaniciId: C });
    assert.equal(r.ok, false);
    assert.equal(r.hata, 'Bu davet artık geçerli değil.');
  });

  it("renk 'beyaz' ise gönderen beyaz olur, iki tarafa basladi gider, davet silinir", () => {
    const { servis: s, zaman } = kur();
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    a.gelen.length = 0;
    b.gelen.length = 0;
    const ac = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3, renk: 'beyaz',
    });
    const kabul = s.davetKabul({ id: ac.davet.id, kullaniciId: B });
    assert.equal(kabul.ok, true);
    const oyun = s._odalar.get(kabul.oyun).oyun;
    assert.equal(oyun.beyazId, A);
    assert.equal(oyun.siyahId, B);
    assert.equal(son(a.gelen, 'basladi').d.oyun, kabul.oyun);
    assert.equal(son(b.gelen, 'basladi').d.oyun, kabul.oyun);
    assert.equal(s.lobi(A).giden.length, 0);
    assert.equal(s.lobi(B).gelen.length, 0);
    assert.equal(s.davetKabul({ id: ac.davet.id, kullaniciId: B }).ok, false);
  });

  it('süreli oyunu olan yeni davet açamaz', () => {
    const { servis: s } = kur();
    oyunAc(s);
    const r = s.davetAc({
      gonderenId: A, alanId: C, dk: 5, artis: 3,
    });
    assert.equal(r.ok, false);
    assert.equal(r.hata, 'Süren bir oyunun var; önce onu bitir.');
  });

  it('davetKapat gönderen ve alan için çalışır, üçüncü kişi reddedilir', () => {
    const { servis: s } = kur();
    const d1 = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    });
    assert.equal(s.davetKapat({ id: d1.davet.id, kullaniciId: A }).ok, true);

    const d2 = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    });
    assert.equal(s.davetKapat({ id: d2.davet.id, kullaniciId: B }).ok, true);

    const d3 = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    });
    const ucuncu = s.davetKapat({ id: d3.davet.id, kullaniciId: C });
    assert.equal(ucuncu.ok, false);
    assert.equal(ucuncu.hata, 'Bu davet artık geçerli değil.');
    assert.equal(s.lobi(A).giden.length, 1);
  });

  it('davet 10 dk sonra tik ile silinir ve taraflara lobi gider', () => {
    const { servis: s, zaman } = kur();
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3,
    });
    assert.equal(s.lobi(A).giden.length, 1);
    a.gelen.length = 0;
    b.gelen.length = 0;
    zaman.t += DAVET_SURE_MS + 1;
    s.tik();
    assert.equal(s.lobi(A).giden.length, 0);
    assert.equal(s.lobi(B).gelen.length, 0);
    assert.equal(son(a.gelen, 'lobi').t, 'lobi');
    assert.equal(son(b.gelen, 'lobi').t, 'lobi');
  });
});

describe('satranç oda ve hamle', () => {
  it('izle tam durum (oyun) gönderir', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    a.gelen.length = 0;
    izle(s, a, oyunId);
    const o = son(a.gelen, 'oyun');
    assert.ok(o);
    assert.equal(o.oyun, oyunId);
    assert.equal(o.d.id, oyunId);
    assert.equal(o.d.durum, 'basladi');
    assert.deepEqual(o.d.hamleler, []);
    assert.equal(o.d.beyazId, A);
    assert.equal(o.d.siyahId, B);
    assert.ok(o.d.saat);
    assert.ok(o.d.oyuncular.white);
    assert.ok('v' in o);
  });

  it('hamle ack döner, odaya hamle yayılır, v her olayda 1 artar', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    const oda = s._odalar.get(oyunId);
    const v0 = oda.v;
    a.gelen.length = 0;
    b.gelen.length = 0;
    msg(s, a, 'hamle', {
      oyun: oyunId, u: 'e2e4', ply: 0, a: 11,
    });
    assert.equal(son(a.gelen, 'ack').d, 11);
    const ha = son(a.gelen, 'hamle');
    const hb = son(b.gelen, 'hamle');
    assert.ok(ha);
    assert.ok(hb);
    assert.equal(ha.d.u, 'e2e4');
    assert.equal(ha.d.ply, 0);
    assert.equal(ha.v, v0 + 1);
    assert.equal(hb.v, v0 + 1);
    assert.equal(oda.v, v0 + 1);
    assert.deepEqual(oda.oyun.hamleler, ['e2e4']);
  });

  it('aynı hamle aynı ply ile tekrar gelince yalnız ack (hamle sayısı artmaz)', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    msg(s, a, 'hamle', {
      oyun: oyunId, u: 'e2e4', ply: 0, a: 1,
    });
    a.gelen.length = 0;
    b.gelen.length = 0;
    msg(s, a, 'hamle', {
      oyun: oyunId, u: 'e2e4', ply: 0, a: 2,
    });
    assert.equal(son(a.gelen, 'ack').d, 2);
    assert.equal(turler(a.gelen, 'hamle').length, 0);
    assert.equal(turler(b.gelen, 'hamle').length, 0);
    assert.deepEqual(s._odalar.get(oyunId).oyun.hamleler, ['e2e4']);
  });

  it("yanlış ply'de ack ve tam durum", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    izle(s, a, oyunId);
    a.gelen.length = 0;
    msg(s, a, 'hamle', {
      oyun: oyunId, u: 'e2e4', ply: 3, a: 9,
    });
    assert.equal(son(a.gelen, 'ack').d, 9);
    const o = son(a.gelen, 'oyun');
    assert.ok(o);
    assert.deepEqual(o.d.hamleler, []);
    assert.deepEqual(s._odalar.get(oyunId).oyun.hamleler, []);
  });

  it('sıra dışı hamlede hata', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const b = baglan(s, zaman, B);
    izle(s, b, oyunId);
    b.gelen.length = 0;
    msg(s, b, 'hamle', {
      oyun: oyunId, u: 'e7e5', ply: 0, a: 1,
    });
    assert.equal(son(b.gelen, 'ack').d, 1);
    assert.equal(son(b.gelen, 'hata').d.sebep, 'Sıra sende değil.');
    assert.deepEqual(s._odalar.get(oyunId).oyun.hamleler, []);
  });
});

describe('satranç bitiş', () => {
  it("pes sonrası durum olayında durum 'bitti'", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    a.gelen.length = 0;
    b.gelen.length = 0;
    msg(s, a, 'pes', { oyun: oyunId });
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'pes');
    assert.equal(d.d.sonuc.kazanan, 'black');
    assert.equal(son(b.gelen, 'durum').d.durum, 'bitti');
  });

  it("iptal sonrası durum olayında durum 'bitti'", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    izle(s, a, oyunId);
    a.gelen.length = 0;
    msg(s, a, 'iptal', { oyun: oyunId });
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'iptal');
    assert.equal(d.d.sonuc.kazanan, null);
  });

  it('beraberlik teklif + kabul oyunu bitirir', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    a.gelen.length = 0;
    msg(s, a, 'beraberlik', { oyun: oyunId, evet: true });
    assert.equal(son(a.gelen, 'durum').d.beraberlikTeklifi, 'white');
    assert.equal(s._odalar.get(oyunId).oyun.durum, 'basladi');
    b.gelen.length = 0;
    msg(s, b, 'beraberlik', { oyun: oyunId, evet: true });
    const d = son(b.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'beraberlik');
  });

  it("tik ile süre bitince oyun biter ('sure')", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s, { dk: 1, artis: 0 });
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    a.gelen.length = 0;
    zaman.t += 70_000;
    s.tik();
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'sure');
    assert.equal(d.d.sonuc.kazanan, 'black');
  });

  it("ilk hamle süresi dolunca 'ilkHamle'", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s, { dk: 5, artis: 3 });
    const a = baglan(s, zaman, A);
    izle(s, a, oyunId);
    a.gelen.length = 0;
    zaman.t += 25_000;
    s.tik();
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'ilkHamle');
  });
});

describe('satranç kopma', () => {
  it("iki hamleden sonra siyah birak eder; 6 sn sonra terk, süre dolmadan zafer hata, 60 sn sonra zafer 'terk'", () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s, { dk: 5, artis: 3 });
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    a.gelen.length = 0;
    msg(s, b, 'birak', { oyun: oyunId });
    zaman.t += 6_000;
    s.tik();
    const terk = son(a.gelen, 'terk');
    assert.ok(terk);
    assert.equal(terk.d.renk, 'black');
    a.gelen.length = 0;
    msg(s, a, 'zafer', { oyun: oyunId });
    assert.equal(son(a.gelen, 'hata').d.sebep, 'Rakibin henüz oyundan ayrılmış sayılmıyor.');
    assert.equal(s._odalar.get(oyunId).oyun.durum, 'basladi');
    zaman.t += 54_000;
    s.tik();
    a.gelen.length = 0;
    msg(s, a, 'zafer', { oyun: oyunId });
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'terk');
    assert.equal(d.d.sonuc.kazanan, 'white');
  });

  it('bye sonrası kopma süresi 10 sn', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s, { dk: 5, artis: 3 });
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    msg(s, b, 'bye', {});
    a.gelen.length = 0;
    msg(s, b, 'birak', { oyun: oyunId });
    const terk = son(a.gelen, 'terk');
    assert.ok(terk);
    assert.equal(terk.d.renk, 'black');
    assert.equal(terk.d.kalan, 10_000);
    a.gelen.length = 0;
    msg(s, a, 'zafer', { oyun: oyunId });
    assert.equal(son(a.gelen, 'hata').t, 'hata');
    zaman.t += 10_000;
    s.tik();
    a.gelen.length = 0;
    msg(s, a, 'zafer', { oyun: oyunId });
    const d = son(a.gelen, 'durum');
    assert.equal(d.d.durum, 'bitti');
    assert.equal(d.d.sonuc.sebep, 'terk');
    assert.equal(d.d.sonuc.kazanan, 'white');
  });
});

describe('satranç rövanş, lobi, yükleme', () => {
  it('iki taraf rovans evet deyince yeni oyun açılır, renkler yer değiştirir', () => {
    const { servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    msg(s, a, 'pes', { oyun: oyunId });
    a.gelen.length = 0;
    b.gelen.length = 0;
    msg(s, a, 'rovans', { oyun: oyunId, evet: true });
    assert.equal(son(a.gelen, 'durum').d.rovans, 'white');
    a.gelen.length = 0;
    b.gelen.length = 0;
    msg(s, b, 'rovans', { oyun: oyunId, evet: true });
    const rv = son(a.gelen, 'rovans');
    assert.ok(rv);
    assert.equal(rv.d.yeni, son(b.gelen, 'rovans').d.yeni);
    const yeni = s._odalar.get(rv.d.yeni).oyun;
    assert.equal(yeni.beyazId, B);
    assert.equal(yeni.siyahId, A);
    assert.equal(s._odalar.get(oyunId).oyun.rovansOyun, rv.d.yeni);
    assert.equal(son(a.gelen, 'basladi').d.oyun, rv.d.yeni);
    assert.equal(son(b.gelen, 'basladi').d.oyun, rv.d.yeni);
  });

  it('lobi gelen/giden/benim/son alanları doğru', () => {
    const { servis: s, zaman } = kur();
    const ac = s.davetAc({
      gonderenId: A, alanId: B, dk: 5, artis: 3, renk: 'beyaz',
    });
    const la = s.lobi(A);
    const lb = s.lobi(B);
    assert.equal(la.giden.length, 1);
    assert.equal(la.gelen.length, 0);
    assert.equal(la.benim.length, 0);
    assert.equal(la.son.length, 0);
    assert.equal(la.giden[0].id, ac.davet.id);
    assert.equal(la.giden[0].alan.id, B);
    assert.equal(lb.gelen.length, 1);
    assert.equal(lb.giden.length, 0);
    assert.equal(lb.gelen[0].gonderen.id, A);

    const kabul = s.davetKabul({ id: ac.davet.id, kullaniciId: B });
    const oyunId = kabul.oyun;
    const la2 = s.lobi(A);
    assert.equal(la2.giden.length, 0);
    assert.equal(la2.benim.length, 1);
    assert.equal(la2.benim[0].id, oyunId);
    assert.equal(la2.benim[0].hamle, 0);
    assert.equal(la2.son.length, 0);
    assert.equal(s.lobi(C).canli.length, 1);

    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5']);
    msg(s, a, 'pes', { oyun: oyunId });
    const la3 = s.lobi(A);
    assert.equal(la3.benim.length, 0);
    assert.equal(la3.son.length, 1);
    assert.equal(la3.son[0].id, oyunId);
    assert.equal(la3.son[0].durum, 'bitti');
    assert.equal(la3.son[0].hamle, 2);
  });

  it('aynı db ile ikinci satrancKur süren oyunu yükler, hamle sayısı korunur', () => {
    const { db, servis: s, zaman } = kur();
    const oyunId = oyunAc(s);
    const a = baglan(s, zaman, A);
    const b = baglan(s, zaman, B);
    izle(s, a, oyunId);
    izle(s, b, oyunId);
    oyna(s, a, b, oyunId, ['e2e4', 'e7e5', 'g1f3']);
    assert.equal(s._odalar.get(oyunId).oyun.hamleler.length, 3);
    s.durdur();
    const { servis: s2 } = kur(db);
    const oda = s2._odalar.get(oyunId);
    assert.ok(oda);
    assert.equal(oda.oyun.durum, 'basladi');
    assert.deepEqual(oda.oyun.hamleler, ['e2e4', 'e7e5', 'g1f3']);
    assert.equal(oda.oyun.beyazId, A);
    assert.equal(oda.oyun.siyahId, B);
  });
});
