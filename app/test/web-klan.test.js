import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ekle, TURLER } from '../lib/ekonomi.js';
import { esyaEkle } from '../lib/envanter.js';
import { TEST_GUILD, TEST_KULLANICI, testSunucusu } from '../web/test-yardimci.js';

describe('web: /api/klan', () => {
  it('klansız görünüm, kurma, bağış ve ordu', async () => {
    const s = await testSunucusu();
    try {
      let r = await s.istek('GET', '/api/klan');
      assert.equal(r.durum, 200);
      assert.equal(r.veri.klan, null);
      assert.equal((await s.istek('POST', '/api/klan/kur', { ad: 'Deneme', etiket: 'DN' })).durum, 400);
      ekle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_KULLANICI, miktar: 100_000, tur: TURLER.yonetici });
      r = await s.istek('POST', '/api/klan/kur', { ad: 'Deneme', etiket: 'DN' });
      assert.equal(r.durum, 200);
      assert.equal(r.veri.klan.lider, true);
      esyaEkle(s.db, TEST_GUILD, TEST_KULLANICI, 'kart-quincy');
      r = await s.istek('POST', '/api/klan/maymun-bagis', { kart: 'kart-quincy' });
      assert.equal(r.veri.klan.maymunlar.length, 1);
      r = await s.istek('POST', '/api/klan/bagis', { miktar: 1_000 });
      assert.equal(r.veri.klan.hazine, 1_000);
      assert.equal((await s.istek('POST', '/api/klan/saldir', { hedefKlanId: 999 })).durum, 400);
    } finally {
      await s.kapat();
    }
  });
});
