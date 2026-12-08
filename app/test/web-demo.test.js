import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  sahteIstemci, sahteUye, TEST_DIGER, TEST_KULLANICI, testSunucusu,
} from '../web/test-yardimci.js';

async function sunucuyla(fn) {
  const s = await testSunucusu({
    istemci: sahteIstemci([sahteUye(TEST_KULLANICI, 'Test', { yonetici: true }), sahteUye(TEST_DIGER, 'Diger')]),
  });
  try {
    await fn(s);
  } finally {
    await s.kapat();
  }
}

describe('web API: demo modu aralığı', () => {
  it('ayarlanmamışken sınırsız (0, 0); /api/ben aralığı verir', () => sunucuyla(async (s) => {
    const r = await s.istek('GET', '/api/ben');
    assert.deepEqual(r.veri.demo, { baslangic: 0, bitis: 0 });
  }));

  it('yönetici aralığı yazar; herkes /api/ben ile okur', () => sunucuyla(async (s) => {
    const baslangic = Date.UTC(2026, 10, 25);
    const bitis = Date.UTC(2026, 10, 30);
    const r = await s.istek('POST', '/api/yonetim/demo', { baslangic, bitis });
    assert.equal(r.durum, 200);
    assert.deepEqual(r.veri.demo, { baslangic, bitis });
    assert.deepEqual((await s.istek('GET', '/api/ben')).veri.demo, { baslangic, bitis });
    assert.deepEqual((await s.digerIstek('GET', '/api/ben')).veri.demo, { baslangic, bitis });
  }));

  it('null aralığı temizler; bitiş başlangıçtan önce olamaz; geçersiz zaman reddedilir', () => sunucuyla(async (s) => {
    await s.istek('POST', '/api/yonetim/demo', { baslangic: 5000, bitis: 9000 });
    assert.deepEqual((await s.istek('POST', '/api/yonetim/demo', { baslangic: null, bitis: null })).veri.demo, { baslangic: 0, bitis: 0 });
    const ters = await s.istek('POST', '/api/yonetim/demo', { baslangic: 9000, bitis: 5000 });
    assert.equal(ters.durum, 400);
    assert.match(ters.veri.sebep, /Bitiş/);
    assert.equal((await s.istek('POST', '/api/yonetim/demo', { baslangic: 'yarın' })).durum, 400);
  }));

  it('yönetici olmayan aralığı değiştiremez', () => sunucuyla(async (s) => {
    const r = await s.digerIstek('POST', '/api/yonetim/demo', { baslangic: 5000, bitis: 9000 });
    assert.equal(r.durum, 403);
    assert.deepEqual((await s.istek('GET', '/api/ben')).veri.demo, { baslangic: 0, bitis: 0 });
  }));
});
