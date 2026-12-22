import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { olaylariBagla } from '../lib/events.js';

/** on/once çağrılarını ve bağlanan işleyiciyi saklayan sahte istemci. */
function sahteClient() {
  const kayit = { on: [], once: [] };
  return {
    kayit,
    on(ad, fn) { kayit.on.push({ ad, fn }); },
    once(ad, fn) { kayit.once.push({ ad, fn }); },
  };
}

/** logger.error argümanları aynen durur; hata nesnesi kaybolmaz. */
function sahteLogger() {
  const kayit = { error: [] };
  return {
    kayit,
    error: (...args) => kayit.error.push(args),
  };
}

function olay(ustune) {
  return {
    name: 'messageCreate',
    once: false,
    execute() {},
    gerekliIntent: [],
    yol: 'events/ornek.js',
    ...ustune,
  };
}

describe('olayları bağlama', () => {
  it('once olmayan olay client.on ile, once olan client.once ile bağlanır', () => {
    const client = sahteClient();

    const atlanan = olaylariBagla(client, [
      olay({ name: 'messageCreate', once: false, yol: 'events/mesaj.js' }),
      olay({ name: 'ready', once: true, yol: 'events/hazir.js' }),
    ]);

    assert.deepEqual(atlanan, []);
    assert.deepEqual(client.kayit.on.map((k) => k.ad), ['messageCreate']);
    assert.deepEqual(client.kayit.once.map((k) => k.ad), ['ready']);
  });

  it('eksik intent\'li olay bağlanmaz ve { yol, olay, eksik } döner', () => {
    const client = sahteClient();

    const atlanan = olaylariBagla(client, [
      olay({
        name: 'guildMemberAdd',
        once: true,
        gerekliIntent: ['GuildMembers'],
        yol: 'events/uye.js',
      }),
    ], []);

    assert.equal(client.kayit.on.length, 0);
    assert.equal(client.kayit.once.length, 0);
    assert.deepEqual(atlanan, [{
      yol: 'events/uye.js',
      olay: 'guildMemberAdd',
      eksik: ['GuildMembers'],
    }]);
  });

  it('birden çok intentten yalnız eksik olanlar listelenir', () => {
    const client = sahteClient();

    const atlanan = olaylariBagla(client, [
      olay({
        name: 'messageCreate',
        gerekliIntent: ['GuildMembers', 'GuildMessages', 'MessageContent'],
        yol: 'events/mesaj.js',
      }),
      olay({
        name: 'ready',
        gerekliIntent: ['Guilds'],
        yol: 'events/hazir.js',
      }),
    ], ['GuildMessages', 'Guilds']);

    assert.deepEqual(atlanan, [{
      yol: 'events/mesaj.js',
      olay: 'messageCreate',
      eksik: ['GuildMembers', 'MessageContent'],
    }]);
    assert.deepEqual(client.kayit.on.map((k) => k.ad), ['ready']);
    assert.equal(client.kayit.once.length, 0);
  });

  it('argümanlar execute\'a aynen geçer', async () => {
    const client = sahteClient();
    const gelen = [];
    const birinci = { id: 'mesaj-1' };
    const ikinci = ['ek'];

    olaylariBagla(client, [
      olay({
        execute(...args) { gelen.push(args); },
      }),
    ]);

    await client.kayit.on[0].fn(birinci, ikinci, undefined);

    assert.equal(gelen.length, 1);
    assert.equal(gelen[0].length, 3);
    assert.equal(gelen[0][0], birinci);
    assert.equal(gelen[0][1], ikinci);
    assert.equal(gelen[0][2], undefined);
  });

  it('senkron execute hatası dışarı sızmaz ve logger.error\'a yazılır', async () => {
    const client = sahteClient();
    const logger = sahteLogger();
    const hata = new Error('senkron patlama');

    olaylariBagla(client, [
      olay({
        name: 'interactionCreate',
        yol: 'events/etkilesim.js',
        execute() { throw hata; },
      }),
    ], [], logger);

    await assert.doesNotReject(() => client.kayit.on[0].fn('arg'));
    assert.equal(logger.kayit.error.length, 1);
    assert.deepEqual(logger.kayit.error[0], [
      'events/etkilesim.js (interactionCreate) hata verdi:',
      hata,
    ]);
  });

  it('async execute hatası dışarı sızmaz ve logger.error\'a yazılır', async () => {
    const client = sahteClient();
    const logger = sahteLogger();
    const hata = new Error('async patlama');

    olaylariBagla(client, [
      olay({
        name: 'messageDelete',
        yol: 'events/silinen.js',
        async execute() { throw hata; },
      }),
    ], [], logger);

    await assert.doesNotReject(() => client.kayit.on[0].fn());
    assert.equal(logger.kayit.error.length, 1);
    assert.equal(logger.kayit.error[0][0], 'events/silinen.js (messageDelete) hata verdi:');
    assert.equal(logger.kayit.error[0][1], hata);
  });
});
