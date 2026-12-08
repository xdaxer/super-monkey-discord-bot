import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { acVeritabani } from '../lib/db.js';
import { esyaDus, esyaEkle } from '../lib/envanter.js';
import { parlakKimlik } from '../lib/kasalar.js';
import { vitrin, vitrinAyarla, vitrinKaydi } from '../lib/profil.js';

const G = 'g1';
const K = '100000000000000001';
const db = () => acVeritabani(':memory:');
const basarimVer = (d, kimlik) => d
  .prepare('INSERT INTO basarimlar (guild_id, kullanici_id, basarim, zaman) VALUES (?, ?, ?, ?)')
  .run(G, K, kimlik, 1);

describe('profil vitrini', () => {
  it('boşken boş döner', () => {
    assert.deepEqual(vitrin(db(), G, K), { kartlar: [], basarimlar: [] });
  });

  it('sahip olunan kartları ve kazanılan başarımları sırasıyla kaydeder', () => {
    const d = db();
    esyaEkle(d, G, K, 'kart-quincy');
    esyaEkle(d, G, K, parlakKimlik('kart-quincy'));
    basarimVer(d, 'koleksiyon-15');
    const r = vitrinAyarla(d, {
      guildId: G, kullaniciId: K, kartlar: [parlakKimlik('kart-quincy'), 'kart-quincy'], basarimlar: ['koleksiyon-15'],
    });
    assert.equal(r.ok, true);
    assert.deepEqual(r.vitrin.kartlar.map((k) => k.kimlik), [parlakKimlik('kart-quincy'), 'kart-quincy']);
    assert.equal(r.vitrin.kartlar[0].parlak, true);
    assert.equal(r.vitrin.basarimlar[0].ad, 'Koleksiyoncu');
  });

  it('sahip olunmayan kartı, kazanılmamış başarımı, kopyayı ve fazlasını reddeder', () => {
    const d = db();
    esyaEkle(d, G, K, 'kart-quincy');
    const ayarla = (o) => vitrinAyarla(d, { guildId: G, kullaniciId: K, ...o });
    assert.equal(ayarla({ kartlar: ['kart-gwendolin'] }).ok, false);
    assert.equal(ayarla({ kartlar: ['olmayan'] }).ok, false);
    assert.equal(ayarla({ basarimlar: ['koleksiyon-15'] }).ok, false);
    assert.equal(ayarla({ kartlar: ['kart-quincy', 'kart-quincy'] }).ok, false);
    assert.equal(ayarla({ kartlar: ['a', 'b', 'c', 'd'] }).ok, false);
    assert.equal(ayarla({ kartlar: 'kart-quincy' }).ok, false);
    assert.deepEqual(vitrinKaydi(d, G, K), { kartlar: [], basarimlar: [] });
  });

  it('verilmeyen alan korunur, boş dizi temizler', () => {
    const d = db();
    esyaEkle(d, G, K, 'kart-quincy');
    basarimVer(d, 'koleksiyon-15');
    vitrinAyarla(d, { guildId: G, kullaniciId: K, kartlar: ['kart-quincy'], basarimlar: ['koleksiyon-15'] });
    vitrinAyarla(d, { guildId: G, kullaniciId: K, kartlar: [] });
    assert.deepEqual(vitrinKaydi(d, G, K), { kartlar: [], basarimlar: ['koleksiyon-15'] });
  });

  it('elden çıkan kart gösterimde atlanır, geri gelince yeniden görünür', () => {
    const d = db();
    esyaEkle(d, G, K, 'kart-quincy');
    vitrinAyarla(d, { guildId: G, kullaniciId: K, kartlar: ['kart-quincy'] });
    esyaDus(d, G, K, 'kart-quincy');
    assert.deepEqual(vitrin(d, G, K).kartlar, []);
    esyaEkle(d, G, K, 'kart-quincy');
    assert.equal(vitrin(d, G, K).kartlar.length, 1);
  });
});
