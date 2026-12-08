import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ayarYaz } from '../lib/ayarlar.js';
import { ekle } from '../lib/ekonomi.js';
import { etkinlikYonetimiMi, gercekMi, sanalKimlik } from '../lib/yarisma.js';
import {
  sahteIstemci, sahteUye, TEST_DIGER, TEST_GUILD, TEST_KULLANICI, testSunucusu,
} from '../web/test-yardimci.js';

const E = { basliklar: { 'x-etkinlik': '1' } };

describe('yönetici paneli etkinlik modunda', () => {
  it('veri yolları sanal, ayar yolları gerçek sunucuda', () => {
    for (const y of ['/api/yonetim/panel', '/api/yonetim/hareketler', '/api/yonetim/satislar', '/api/yonetim/uye/1', '/api/yonetim/muz', '/api/yonetim/kullanim', '/api/yonetim/grev', '/api/yonetim/yoklama', '/api/yonetim/etkinlik', '/api/yonetim/etkinlik/bitir']) {
      assert.ok(etkinlikYonetimiMi(y), y);
      assert.ok(!gercekMi(y), y);
    }
    for (const y of ['/api/yonetim', '/api/yonetim/yarisma', '/api/yonetim/boss', '/api/yonetim/duyuru', '/api/yonetim/uzaklastirma']) assert.ok(gercekMi(y), y);
  });

  it('üye ayrıntısı yarışma hareketlerini gösterir, yöneticiye hesap açmaz', async () => {
    const s = await testSunucusu({ istemci: sahteIstemci([sahteUye(TEST_KULLANICI, 'Y', { yonetici: true }), sahteUye(TEST_DIGER, 'D')]) });
    try {
      const simdi = Date.now();
      ayarYaz(s.db, TEST_GUILD, 'yarisma.baslangic', simdi - 1000);
      ayarYaz(s.db, TEST_GUILD, 'yarisma.bitis', simdi + 86_400_000);
      ekle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_DIGER, miktar: 500, tur: 'test-ana' });
      ekle(s.db, { guildId: sanalKimlik(TEST_GUILD), kullaniciId: TEST_DIGER, miktar: 77, tur: 'test-yarisma' });
      const ana = await s.istek('GET', `/api/yonetim/uye/${TEST_DIGER}`);
      const yar = await s.istek('GET', `/api/yonetim/uye/${TEST_DIGER}`, undefined, E);
      assert.equal(ana.durum, 200);
      assert.equal(yar.durum, 200);
      assert.ok(ana.veri.hareketler.some((h) => h.tur === 'test-ana'));
      assert.ok(yar.veri.hareketler.some((h) => h.tur === 'test-yarisma'));
      assert.ok(!yar.veri.hareketler.some((h) => h.tur === 'test-ana'));
      const panel = await s.istek('GET', '/api/yonetim/panel', undefined, E);
      assert.equal(panel.durum, 200);
      const kendi = s.db.prepare('SELECT 1 FROM bakiyeler WHERE guild_id = ? AND kullanici_id = ?').get(sanalKimlik(TEST_GUILD), TEST_KULLANICI);
      assert.equal(kendi, undefined);
    } finally { await s.kapat(); }
  });
});
