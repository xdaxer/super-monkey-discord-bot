import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ayarYaz } from '../lib/ayarlar.js';
import { bakiye, ekle } from '../lib/ekonomi.js';
import { etkinlikFiyati } from '../lib/etkinlik.js';
import { kullaniciGetir } from '../lib/seviye.js';
import { uyelikCarpani } from '../lib/uyelik-carpan.js';
import { BASLANGIC_PARA, hesapYeterliMi, sanalKimlik } from '../lib/yarisma.js';
import { TEST_GUILD, TEST_KULLANICI, testSunucusu } from '../web/test-yardimci.js';

const E = { basliklar: { 'x-etkinlik': '1' } };
const GUN = 86_400_000;

async function sunucuyla(fn) {
  const s = await testSunucusu();
  try { await fn(s); } finally { await s.kapat(); }
}
const zamanla = (s, baslangic, bitis) => {
  ayarYaz(s.db, TEST_GUILD, 'yarisma.baslangic', baslangic);
  ayarYaz(s.db, TEST_GUILD, 'yarisma.bitis', bitis);
};

describe('etkinlik yarışması', () => {
  it('tanımsızken etkinlik isteği reddedilir', () => sunucuyla(async (s) => {
    const r = await s.istek('GET', '/api/ozet', undefined, E);
    assert.equal(r.durum, 403);
  }));

  it('açıkken ayrı bakiye: 1000 ile başlar, ana bakiye değişmez', () => sunucuyla(async (s) => {
    ekle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_KULLANICI, miktar: 50_000, tur: 'test' });
    zamanla(s, Date.now() - GUN, Date.now() + GUN);
    const r = await s.istek('GET', '/api/ozet', undefined, E);
    assert.equal(r.durum, 200);
    assert.equal(bakiye(s.db, sanalKimlik(TEST_GUILD), TEST_KULLANICI), BASLANGIC_PARA);
    await s.istek('GET', '/api/ozet', undefined, E);
    assert.equal(bakiye(s.db, sanalKimlik(TEST_GUILD), TEST_KULLANICI), BASLANGIC_PARA, 'ikinci kez verilmez');
    assert.equal(bakiye(s.db, TEST_GUILD, TEST_KULLANICI), 50_000);
  }));

  it('gönderme, pazar, kredi kapalı; kumar açık', () => sunucuyla(async (s) => {
    zamanla(s, Date.now() - GUN, Date.now() + GUN);
    for (const [y, yol] of [['POST', '/api/gonder'], ['GET', '/api/pazar'], ['POST', '/api/kredi/al']]) {
      const r = await s.istek(y, yol, y === 'GET' ? undefined : {}, E);
      assert.equal(r.durum, 403, yol);
    }
    assert.equal((await s.istek('GET', '/api/kumar', undefined, E)).durum, 200);
  }));

  it('bitince salt okunur; sıralama sanal sunucudan gelir', () => sunucuyla(async (s) => {
    zamanla(s, Date.now() - GUN, Date.now() + GUN);
    await s.istek('GET', '/api/ozet', undefined, E);
    zamanla(s, Date.now() - 2 * GUN, Date.now() - 1000);
    assert.equal((await s.istek('POST', '/api/gunluk', {}, E)).durum, 403);
    assert.equal((await s.istek('GET', '/api/ozet', undefined, E)).durum, 200);
    const y = await s.istek('GET', '/api/yarisma');
    assert.equal(y.durum, 200);
    assert.equal(y.veri.bitti, true);
    assert.equal(y.veri.katilimci, 1);
    assert.equal(y.veri.satirlar[0].deger, BASLANGIC_PARA);
  }));

  it('yeni hesap katılamaz', () => {
    const yeni = String((BigInt(Date.now() - 1_420_070_400_000) << 22n));
    assert.equal(hesapYeterliMi(yeni), false);
    assert.equal(hesapYeterliMi(TEST_KULLANICI), true);
  });

  it('yarışmada kasa 1.2 kat pahalı, ana modda aynı', () => sunucuyla(async (s) => {
    const kasa = { fiyat: 1000, tur: 'kasa' };
    assert.equal(etkinlikFiyati(s.db, TEST_GUILD, kasa).fiyat, 1000);
    assert.equal(etkinlikFiyati(s.db, sanalKimlik(TEST_GUILD), kasa).fiyat, 1200);
    assert.equal(etkinlikFiyati(s.db, sanalKimlik(TEST_GUILD), { fiyat: 1000, tur: 'iksir' }).fiyat, 1000);
  }));

  it('yarışmada herkes 30. seviye sayılır', () => sunucuyla(async (s) => {
    assert.equal(kullaniciGetir(s.db, sanalKimlik(TEST_GUILD), TEST_KULLANICI).seviye, 30);
    assert.equal(kullaniciGetir(s.db, TEST_GUILD, TEST_KULLANICI).seviye, 0);
  }));

  it('yarışmada Katıl buff yok', () => sunucuyla(async (s) => {
    assert.equal(uyelikCarpani(s.db, sanalKimlik(TEST_GUILD), TEST_KULLANICI), 1);
  }));
});
