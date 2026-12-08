import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { esyaEkle } from '../lib/envanter.js';
import {
  TEST_DIGER, TEST_GUILD, TEST_KULLANICI, testSunucusu,
} from '../web/test-yardimci.js';

async function sunucuyla(fn) {
  const s = await testSunucusu();
  try {
    await fn(s);
  } finally {
    await s.kapat();
  }
}

describe('web: /api/profil', () => {
  it('kendi profilinde seçenekler gelir, vitrin kaydedilir', () => sunucuyla(async (s) => {
    esyaEkle(s.db, TEST_GUILD, TEST_KULLANICI, 'kart-quincy');
    s.db.prepare('INSERT INTO basarimlar VALUES (?, ?, ?, ?)').run(TEST_GUILD, TEST_KULLANICI, 'set-1', 5);
    const { durum, veri } = await s.istek('GET', '/api/profil');
    assert.equal(durum, 200);
    assert.equal(veri.kendisi, true);
    assert.deepEqual(veri.secenekler.kartlar.map((k) => k.kimlik), ['kart-quincy']);
    assert.deepEqual(veri.secenekler.basarimlar.map((x) => x.kimlik), ['set-1']);

    const k = await s.istek('POST', '/api/profil/vitrin', { kartlar: ['kart-quincy'], basarimlar: ['set-1'] });
    assert.equal(k.durum, 200);
    assert.deepEqual(k.veri.vitrin.kartlar.map((x) => x.kimlik), ['kart-quincy']);
    assert.equal((await s.istek('POST', '/api/profil/vitrin', { kartlar: ['kart-obyn'] })).durum, 400);
  }));

  it('başka üyenin profili seçeneksiz gelir; geçersiz kimlik 400', () => sunucuyla(async (s) => {
    esyaEkle(s.db, TEST_GUILD, TEST_DIGER, 'kart-quincy');
    const { durum, veri } = await s.istek('GET', `/api/profil?kullanici=${TEST_DIGER}`);
    assert.equal(durum, 200);
    assert.equal(veri.kendisi, false);
    assert.equal(veri.secenekler, undefined);
    assert.equal(veri.koleksiyon.farkli, 1);
    assert.equal((await s.istek('GET', '/api/profil?kullanici=abc')).durum, 400);
  }));
});
