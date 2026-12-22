import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAKS_PRESTIJ } from '../lib/prestij-carpan.js';
import {
  PRESTIJ_SEVIYELERI, prestijRolAdi, prestijRolAnahtari, prestijRoluVer,
} from '../lib/prestij-rol.js';

/** seviye → rol kimliği. Tanımsız seviye ayarı yok sayılır. */
function ayarOku(seviyeRol) {
  return (anahtar) => {
    const es = /^prestij\.rol\.(\d+)$/.exec(anahtar);
    if (!es) return null;
    return seviyeRol[Number(es[1])] ?? null;
  };
}

/**
 * Discord üyesi gibi duran sahte nesne.
 * `sunucu` null ise bakılan her rol vardır ve editable'dır;
 * aksi halde yalnız verilen kimlikler döner.
 */
function sahteUye({ uyeRolleri = [], sunucu = null, addHata = null, cacheYok = false } = {}) {
  const cagri = { add: [], remove: [] };
  const cache = new Map(uyeRolleri.map((id) => [id, { id }]));
  return {
    cagri,
    guild: {
      roles: {
        cache: {
          get(id) {
            if (sunucu === null) return { id, editable: true };
            return sunucu[id];
          },
        },
      },
    },
    roles: cacheYok ? {} : {
      cache,
      async add(id, sebep) {
        cagri.add.push({ id, sebep });
        if (addHata) throw addHata;
        cache.set(id, { id });
      },
      async remove(idler, sebep) {
        cagri.remove.push({ idler: [...idler], sebep });
      },
    },
  };
}

describe('prestij rol biçimi', () => {
  it('anahtar prestij.rol.<seviye> biçimindedir', () => {
    assert.equal(prestijRolAnahtari(1), 'prestij.rol.1');
    assert.equal(prestijRolAnahtari(3), 'prestij.rol.3');
    assert.equal(prestijRolAnahtari(MAKS_PRESTIJ), `prestij.rol.${MAKS_PRESTIJ}`);
  });

  it('ad yıldız, Prestij ve seviye içerir', () => {
    assert.equal(prestijRolAdi(1), '🌟 Prestij 1');
    assert.equal(prestijRolAdi(7), '🌟 Prestij 7');
    assert.equal(prestijRolAdi(MAKS_PRESTIJ), `🌟 Prestij ${MAKS_PRESTIJ}`);
  });

  it('seviye listesi 1..MAKS_PRESTIJ aralığıdır ve dondurulmuştur', () => {
    const beklenen = Array.from({ length: MAKS_PRESTIJ }, (_, i) => i + 1);
    assert.deepEqual([...PRESTIJ_SEVIYELERI], beklenen);
    assert.equal(Object.isFrozen(PRESTIJ_SEVIYELERI), true);

    let firlatti = false;
    try {
      PRESTIJ_SEVIYELERI.push(MAKS_PRESTIJ + 1);
    } catch (error) {
      firlatti = error instanceof TypeError;
    }
    if (PRESTIJ_SEVIYELERI.length > beklenen.length) PRESTIJ_SEVIYELERI.pop();

    assert.equal(firlatti, true);
    assert.deepEqual([...PRESTIJ_SEVIYELERI], beklenen);
  });
});

describe('prestij rolü verme', () => {
  it('rol ayarı yoksa null döner', async () => {
    const uye = sahteUye();
    assert.equal(await prestijRoluVer(uye, 1, () => null), null);
    assert.equal(await prestijRoluVer(uye, 1, () => undefined), null);
    assert.equal(uye.cagri.add.length, 0);
    assert.equal(uye.cagri.remove.length, 0);
  });

  it('üye ya da roles.cache yoksa null döner', async () => {
    const oku = () => 'rol-1';
    assert.equal(await prestijRoluVer(null, 1, oku), null);
    assert.equal(await prestijRoluVer(undefined, 2, oku), null);
    assert.equal(await prestijRoluVer({}, 3, oku), null);
    assert.equal(await prestijRoluVer({ roles: {} }, 4, oku), null);
    assert.equal(await prestijRoluVer({ roles: { cache: null } }, 5, oku), null);
    assert.equal(await prestijRoluVer(sahteUye({ cacheYok: true }), 1, oku), null);
  });

  it('rol sunucuda yoksa null döner ve hiçbir çağrı yapılmaz', async () => {
    const uye = sahteUye({
      uyeRolleri: ['rol-1'],
      sunucu: {},
    });

    assert.equal(await prestijRoluVer(uye, 2, ayarOku({ 1: 'rol-1', 2: 'rol-2' })), null);
    assert.deepEqual(uye.cagri.add, []);
    assert.deepEqual(uye.cagri.remove, []);
  });

  it('rol editable değilse null döner ve hiçbir çağrı yapılmaz', async () => {
    const uye = sahteUye({
      uyeRolleri: ['rol-1', 'rol-4'],
      sunucu: { 'rol-4': { id: 'rol-4', editable: false } },
    });

    assert.equal(await prestijRoluVer(uye, 4, ayarOku({ 1: 'rol-1', 4: 'rol-4' })), null);
    assert.deepEqual(uye.cagri.add, []);
    assert.deepEqual(uye.cagri.remove, []);
  });

  it('rolü verir ve kimliğini döndürür', async () => {
    const uye = sahteUye();

    const kimlik = await prestijRoluVer(uye, 3, ayarOku({ 3: 'rol-3' }));

    assert.equal(kimlik, 'rol-3');
    assert.deepEqual(uye.cagri.add, [{ id: 'rol-3', sebep: 'Prestij rolü' }]);
  });

  it('üyede zaten varsa yeniden eklenmez', async () => {
    const uye = sahteUye({ uyeRolleri: ['rol-3'] });

    const kimlik = await prestijRoluVer(uye, 3, ayarOku({ 3: 'rol-3' }));

    assert.equal(kimlik, 'rol-3');
    assert.deepEqual(uye.cagri.add, []);
    assert.deepEqual(uye.cagri.remove, []);
  });

  it('yalnız üyede bulunan diğer prestij rollerini tek çağrıda kaldırır', async () => {
    const uye = sahteUye({ uyeRolleri: ['rol-1', 'rol-6', 'baska-rol'] });
    const seviyeRol = { 1: 'rol-1', 2: 'rol-2', 3: 'rol-3', 6: 'rol-6' };

    const kimlik = await prestijRoluVer(uye, 3, ayarOku(seviyeRol));

    assert.equal(kimlik, 'rol-3');
    assert.deepEqual(uye.cagri.add, [{ id: 'rol-3', sebep: 'Prestij rolü' }]);
    assert.equal(uye.cagri.remove.length, 1);
    assert.deepEqual(uye.cagri.remove[0], {
      idler: ['rol-1', 'rol-6'],
      sebep: 'Prestij rolü',
    });
  });

  it('kaldırılacak prestij rolü yoksa remove çağrılmaz', async () => {
    const uye = sahteUye({ uyeRolleri: ['baska-rol'] });

    await prestijRoluVer(uye, 2, ayarOku({ 1: 'rol-1', 2: 'rol-2', 3: 'rol-3' }));

    assert.deepEqual(uye.cagri.add, [{ id: 'rol-2', sebep: 'Prestij rolü' }]);
    assert.deepEqual(uye.cagri.remove, []);
  });

  it('add hata verirse null döner', async () => {
    const uye = sahteUye({ addHata: new Error('Missing Permissions') });

    assert.equal(await prestijRoluVer(uye, 1, ayarOku({ 1: 'rol-1', 2: 'rol-2' })), null);
    assert.equal(uye.cagri.add.length, 1);
    assert.deepEqual(uye.cagri.remove, []);
  });

  it('sebep add ve remove çağrılarına iletilir', async () => {
    const uye = sahteUye({ uyeRolleri: ['rol-1', 'rol-5'] });
    const sebep = 'prestij yükseldi';

    const kimlik = await prestijRoluVer(
      uye,
      4,
      ayarOku({ 1: 'rol-1', 4: 'rol-4', 5: 'rol-5' }),
      sebep,
    );

    assert.equal(kimlik, 'rol-4');
    assert.deepEqual(uye.cagri.add, [{ id: 'rol-4', sebep }]);
    assert.deepEqual(uye.cagri.remove, [{ idler: ['rol-1', 'rol-5'], sebep }]);
  });
});
