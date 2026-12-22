import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { ayarYaz, sistemAyarla } from '../lib/ayarlar.js';
import { basarimlariKontrolEt, BASARIMLAR } from '../lib/basarimlar.js';
import { dakikaMetni } from '../lib/bicim.js';
import { acVeritabani } from '../lib/db.js';
import { bakiye } from '../lib/ekonomi.js';
import { uzaklastir } from '../lib/ekonomi-uzak.js';
import { envanter } from '../lib/envanter.js';
import {
  dakikaEkle, duyuruKaydet, duyurulacakHafta, gunlukDakika, haftalikDakika, oturumaYaz, oturumBaslat, oturumBitir,
  oturumGetir, oturumlariSifirla, saatOdulu, sesSiralamaAcikMi, toplamDakika,
} from '../lib/ses-sure.js';
import { olaylar, sesDurumuDegisti } from '../events/ses-sure.js';
import { degerMetni, haftaBaslangici, kendiSirasi, siralama } from '../lib/siralamalar.js';
import { sesKatilimcilari, sesXpAlanlar } from '../lib/seviye.js';
import { basarimMesaji, birTur, oturumBitti } from '../servisler/ses-sure.js';
import {
  TEST_DIGER, TEST_GUILD, TEST_KULLANICI, testSunucusu,
} from '../web/test-yardimci.js';

const G = 'g1';
const DK = 60_000;
const GUN = 86_400_000;
// Çarşamba 2026-12-09 12:00 TR
const T0 = Date.UTC(2026, 11, 9, 9);

const k = (kullaniciId, kanalId = 's1') => ({ kullaniciId, kanalId });
const sessiz = { error() {}, warn() {}, log() {} };

beforeEach(() => oturumlariSifirla());

describe('dakikaMetni', () => {
  it('dakika ve saat biçimi', () => {
    assert.equal(dakikaMetni(0), '0 dk');
    assert.equal(dakikaMetni(45), '45 dk');
    assert.equal(dakikaMetni(180), '3 sa');
    assert.equal(dakikaMetni(725), '12 sa 5 dk');
    assert.equal(dakikaMetni(72_270), '1.204 sa 30 dk');
    assert.equal(dakikaMetni(-3), '0 dk');
  });
});

describe('sesKatilimcilari', () => {
  const d = (kanalId, kullaniciId, ek = {}) => ({ kanalId, kullaniciId, bot: false, sagir: false, susturulmus: false, ...ek });

  it('ses XP kurallarıyla aynı kişileri kanallarıyla verir', () => {
    const durumlar = [d('s1', 'a'), d('s1', 'b', { susturulmus: true }), d('s2', 'c'), d('afk', 'x'), d('afk', 'y')];
    assert.deepEqual(sesKatilimcilari(durumlar, { afkKanalId: 'afk' }), [k('a'), k('b')]);
    assert.deepEqual(sesXpAlanlar(durumlar, { afkKanalId: 'afk' }), ['a', 'b']);
  });
});

describe('veritabanı', () => {
  it('günlük tavan kırpar; gün, hafta ve toplam ayrı sayılır', () => {
    const db = acVeritabani(':memory:');
    assert.equal(dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 5, simdi: T0, tavan: 8 }), 5);
    assert.equal(dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 5, simdi: T0, tavan: 8 }), 3);
    assert.equal(dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 1, simdi: T0, tavan: 8 }), 0);
    assert.equal(gunlukDakika(db, G, 'a', T0), 8);
    // Ertesi gün tavan yeniden açılır; tavan 0 = sınırsız.
    assert.equal(dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 100, simdi: T0 + GUN, tavan: 0 }), 100);
    // Geçen hafta (Pazartesi öncesi).
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 50, simdi: T0 - 7 * GUN });
    assert.equal(haftalikDakika(db, G, 'a', T0), 108);
    assert.equal(toplamDakika(db, G, 'a'), 158);
  });

  it('sıralamalar: haftalık yalnız bu hafta, toplam hepsi; hariç tutulan yok', () => {
    const db = acVeritabani(':memory:');
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 30, simdi: T0 });
    dakikaEkle(db, { guildId: G, kullaniciId: 'b', dakika: 90, simdi: T0 });
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 500, simdi: T0 - 7 * GUN });
    dakikaEkle(db, { guildId: G, kullaniciId: 'y', dakika: 999, simdi: T0 });
    const haric = ['y'];
    assert.deepEqual(siralama(db, G, 'ses', { simdi: T0, haric }).map((s) => [s.kullanici_id, s.deger]), [['b', 90], ['a', 30]]);
    assert.deepEqual(siralama(db, G, 'sesToplam', { simdi: T0, haric }).map((s) => [s.kullanici_id, s.deger]), [['a', 530], ['b', 90]]);
    // Geçen haftanın sorgusu bu haftayı karıştırmaz (Pazartesi duyurusu).
    const gecen = haftaBaslangici(T0) - 7 * GUN;
    assert.deepEqual(siralama(db, G, 'ses', { simdi: gecen, haric }).map((s) => [s.kullanici_id, s.deger]), [['a', 500]]);
    assert.equal(kendiSirasi(db, G, 'ses', 'a', { simdi: T0, haric }).sira, 2);
    assert.equal(degerMetni('ses', { deger: 90 }, String), '**1 sa 30 dk**');
  });

  it('sesSiralamaAcikMi seviye sistemine ve ayara bağlı', () => {
    const db = acVeritabani(':memory:');
    assert.equal(sesSiralamaAcikMi(db, G), false, 'seviye sistemi varsayılan kapalı');
    sistemAyarla(db, G, 'seviye', true);
    assert.equal(sesSiralamaAcikMi(db, G), true);
    ayarYaz(db, G, 'seviye.sesSiralama', false);
    assert.equal(sesSiralamaAcikMi(db, G), false);
  });

  it('haftalık duyuru: yalnız haftanın ilk 2 günü ve bir kez', () => {
    const db = acVeritabani(':memory:');
    const pazartesi = haftaBaslangici(T0) + 7 * GUN + DK;
    const gecen = haftaBaslangici(T0);
    assert.equal(duyurulacakHafta(db, G, pazartesi), gecen);
    duyuruKaydet(db, G, gecen, pazartesi);
    assert.equal(duyurulacakHafta(db, G, pazartesi + 3_600_000), null);
    assert.equal(duyurulacakHafta(db, G, T0), null, 'Çarşamba duyuru yok');
  });
});

describe('ses başarımları', () => {
  it('saat eşikleri 10 / 100 / 500 / 1000, ödüller artarak', () => {
    const ses = BASARIMLAR.filter((b) => b.kategori === 'ses');
    assert.deepEqual(ses.map((b) => [b.kimlik, b.hedef, b.olcut]), [
      ['ses-10', 10, 'sesSaat'], ['ses-100', 100, 'sesSaat'], ['ses-500', 500, 'sesSaat'], ['ses-1000', 1_000, 'sesSaat'],
    ]);
    for (let i = 1; i < ses.length; i += 1) assert.ok(ses[i].odul.muz > ses[i - 1].odul.muz);
  });

  it('kategori süzgeci yalnız ses başarımlarına bakar, ödülü bir kez verir', () => {
    const db = acVeritabani(':memory:');
    sistemAyarla(db, G, 'ekonomi', true);
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 600, simdi: T0 });
    assert.deepEqual(basarimlariKontrolEt(db, G, 'a', T0, { kategori: 'ses' }).map((y) => y.tanim.kimlik), ['ses-10']);
    assert.equal(bakiye(db, G, 'a'), 10_000);
    assert.deepEqual(basarimlariKontrolEt(db, G, 'a', T0, { kategori: 'ses' }), [], 'bir kez verilir');
    // Süzgeçsiz kontrol de aynı başarımı ikinci kez vermez.
    assert.ok(!basarimlariKontrolEt(db, G, 'a', T0).some((y) => y.tanim.kategori === 'ses'));
  });

  it('kategori süzgeci başka kategorideki hazır başarımı vermez', () => {
    const db = acVeritabani(':memory:');
    sistemAyarla(db, G, 'ekonomi', true);
    // 50.000 muz biriktir (servet) koşulu sağlanmış ama ses turu ona dokunmamalı.
    db.prepare('INSERT INTO bakiyeler (guild_id, kullanici_id, bakiye) VALUES (?, ?, ?)').run(G, 'a', 60_000);
    assert.deepEqual(basarimlariKontrolEt(db, G, 'a', T0, { kategori: 'ses' }), []);
    assert.ok(basarimlariKontrolEt(db, G, 'a', T0).some((y) => y.tanim.kimlik === 'servet-50k'));
  });

  it('tebrik mesajı yalnız kazananı etiketler', () => {
    const [tanim] = BASARIMLAR.filter((b) => b.kimlik === 'ses-100');
    const m = basarimMesaji('42', [{ tanim }]);
    assert.match(m.content, /^<@42> seste \*\*100 saati\*\* doldurdu: \*\*Mikrofon Ustası\*\*/);
    assert.match(m.content, /Altın Kasa/);
    assert.deepEqual(m.allowedMentions, { parse: [], users: ['42'] });
  });
});

describe('saat ödülü', () => {
  it('ekonomi açıksa ayardaki muzu yazar; kapalı, 0 ya da uzaklaştırılmışsa yazmaz', () => {
    const db = acVeritabani(':memory:');
    assert.equal(saatOdulu(db, { guildId: G, kullaniciId: 'a', simdi: T0 }), 0, 'ekonomi kapalı');
    sistemAyarla(db, G, 'ekonomi', true);
    assert.equal(saatOdulu(db, { guildId: G, kullaniciId: 'a', simdi: T0 }), 10_000);
    ayarYaz(db, G, 'seviye.sesSaatlikMuz', 2_500);
    assert.equal(saatOdulu(db, { guildId: G, kullaniciId: 'a', simdi: T0 }), 2_500);
    ayarYaz(db, G, 'seviye.sesSaatlikMuz', 0);
    assert.equal(saatOdulu(db, { guildId: G, kullaniciId: 'a', simdi: T0 }), 0);
    ayarYaz(db, G, 'seviye.sesSaatlikMuz', 10_000);
    uzaklastir(db, { guildId: G, kullaniciId: 'b', sebep: 'test', yetkiliId: 'y', yetkililer: [] });
    assert.equal(saatOdulu(db, { guildId: G, kullaniciId: 'b', simdi: T0 }), 0);
    assert.equal(bakiye(db, G, 'a'), 12_500);
  });
});

describe('oturumlar', () => {
  it('girişte açılır, tur yazar, çıkışta süreyle kapanır', () => {
    oturumBaslat(G, 'a', T0);
    oturumBaslat(G, 'a', T0 + 5 * DK); // açıksa dokunmaz
    oturumaYaz(G, 'a', { dakika: 1, muz: 10_000 }, T0 + DK);
    oturumaYaz(G, 'a', { dakika: 1 }, T0 + 2 * DK);
    const o = oturumBitir(G, 'a', T0 + 30 * DK);
    assert.deepEqual([o.sureDk, o.sayilanDk, o.muz], [30, 2, 10_000]);
    assert.equal(oturumGetir(G, 'a'), null);
    assert.equal(oturumBitir(G, 'a', T0), null);
  });

  it('girişi görülmeyen oturum (bot yeniden başladı) ilk sayılan dakikadan başlar', () => {
    oturumaYaz(G, 'a', { dakika: 1 }, T0);
    assert.equal(oturumBitir(G, 'a', T0 + 9 * DK).sureDk, 10);
  });
});

describe('sesten çıkınca DM', () => {
  const acik = () => {
    const db = acVeritabani(':memory:');
    sistemAyarla(db, G, 'seviye', true);
    sistemAyarla(db, G, 'ekonomi', true);
    return db;
  };
  const guild = { id: G, name: 'Sunucu' };

  it('özet: süre, sayılan, kazanç, bugünkü sınır ve sıradaki başarım', async () => {
    const db = acik();
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 130, simdi: T0 });
    oturumBaslat(G, 'a', T0 - 140 * DK);
    oturumaYaz(G, 'a', { dakika: 130, muz: 20_000 }, T0);
    const giden = [];
    const sonuc = await oturumBitti(guild, 'a', { db, simdi: T0, logger: sessiz, gonder: async (v) => giden.push(v) });
    assert.equal(sonuc, true);
    const metin = giden[0].embeds[0].data.description;
    assert.match(giden[0].embeds[0].data.title, /Sunucu — ses özeti/);
    assert.match(metin, /Seste \*\*2 sa 20 dk\*\* kaldın, \*\*2 sa 10 dk\*\* sayıldı/);
    assert.match(metin, /Kazandığın: \*\*20\.000/);
    assert.match(metin, /Sonraki saat ödülüne \*\*50 dk\*\*/);
    assert.match(metin, /Bugün sayılan: \*\*2 sa 10 dk\*\* \/ 16 sa/);
    assert.match(metin, /sıradaki başarım \*\*Muhabbet Sever\*\* \(10 saat\)/);
    assert.equal(oturumGetir(G, 'a'), null);
  });

  it('kısa ve ödülsüz oturum, kapalı ayar ve kapalı DM sessiz geçer', async () => {
    const db = acik();
    const giden = [];
    const gonder = async (v) => giden.push(v);
    oturumaYaz(G, 'a', { dakika: 9 }, T0);
    assert.equal(await oturumBitti(guild, 'a', { db, simdi: T0, gonder }), false, '10 dk altı');

    oturumaYaz(G, 'a', { dakika: 30 }, T0);
    ayarYaz(db, G, 'seviye.sesDm', false);
    assert.equal(await oturumBitti(guild, 'a', { db, simdi: T0, gonder }), false, 'ayar kapalı');
    ayarYaz(db, G, 'seviye.sesDm', true);

    oturumaYaz(G, 'a', { dakika: 30 }, T0);
    const uyarilar = [];
    const kapali = async () => { const e = new Error('Cannot send messages to this user'); e.code = 50007; throw e; };
    assert.equal(await oturumBitti(guild, 'a', { db, simdi: T0, gonder: kapali, logger: { warn: (m) => uyarilar.push(m) } }), false);
    assert.equal(uyarilar.length, 0, 'DM kapalı üye günlüğü doldurmaz');
    assert.equal(giden.length, 0);
  });

  it('olay: giriş açar, kanal değiştirmek sürdürür, çıkış DM yollar; bot yok sayılır', async () => {
    assert.equal(olaylar[0].name, 'voiceStateUpdate');
    const db = acik();
    const ayar = { db, simdi: T0, logger: sessiz };
    const giden = [];
    const uye = { user: { bot: false }, send: async (v) => giden.push(v) };
    const durum = (channelId, member = uye) => ({ id: 'a', guild: { id: G, name: 'Sunucu' }, channelId, member });
    await sesDurumuDegisti(durum(null), durum('s1'), ayar);
    assert.ok(oturumGetir(G, 'a'));
    await sesDurumuDegisti(durum('s1'), durum('s2'), ayar);
    await sesDurumuDegisti(durum('s2'), durum('afk'), ayar);
    assert.ok(oturumGetir(G, 'a'), 'kanal değiştirmek ve AFK kanalına taşınmak oturumu bitirmez');
    oturumaYaz(G, 'a', { dakika: 45 }, T0);
    await sesDurumuDegisti(durum('afk'), durum(null), ayar);
    assert.equal(oturumGetir(G, 'a'), null, 'çıkış oturumu kapatır');
    assert.equal(giden.length, 1);
    assert.match(giden[0].embeds[0].data.description, /\*\*45 dk\*\* sayıldı/);

    const botUye = { user: { bot: true }, send: async () => assert.fail('bota DM yok') };
    await sesDurumuDegisti(durum(null, botUye), durum('s1', botUye), ayar);
    assert.equal(oturumGetir(G, 'a'), null);
  });
});

describe('servis turu', () => {
  function sahteGuild({ durumlar, afk = 'afk' }) {
    const gonderilen = [];
    const kanal = (id) => ({
      id,
      isTextBased: () => true,
      send: async (veri) => { gonderilen.push({ kanal: id, ...veri }); return { id: `m${gonderilen.length}` }; },
    });
    const kanallar = new Map(['s1', 's2', 'afk', 'duyuru'].map((id) => [id, kanal(id)]));
    const guild = {
      id: G,
      name: 'Sunucu',
      afkChannelId: afk,
      channels: { cache: kanallar },
      voiceStates: {
        cache: new Map(durumlar.map((d) => [d.id, {
          id: d.id, channelId: d.kanal, selfDeaf: false, serverDeaf: false, selfMute: false, serverMute: false,
          member: { user: { bot: Boolean(d.bot) } }, ...d.ek,
        }])),
      },
    };
    return { client: { guilds: { cache: new Map([[G, guild]]) } }, gonderilen };
  }

  const acik = () => {
    const db = acVeritabani(':memory:');
    sistemAyarla(db, G, 'seviye', true);
    sistemAyarla(db, G, 'ekonomi', true);
    return db;
  };

  it('kanal kurallarından geçeni sayar; AFK kanalı ve bot sayılmaz, kanala mesaj atılmaz', async () => {
    const db = acik();
    const { client, gonderilen } = sahteGuild({
      durumlar: [{ id: 'a', kanal: 's1' }, { id: 'b', kanal: 's1' }, { id: 'c', kanal: 'afk' }, { id: 'bot', kanal: 's1', bot: true }],
    });
    for (let i = 0; i < 120; i += 1) await birTur(client, { db, guildId: G, simdi: T0 + i * DK, logger: sessiz });
    assert.equal(gunlukDakika(db, G, 'a', T0), 120);
    assert.equal(gunlukDakika(db, G, 'c', T0), 0, 'AFK kanalı sayılmaz');
    assert.equal(gunlukDakika(db, G, 'bot', T0), 0);
    assert.equal(gonderilen.length, 0, 'saat ödülü kanala yazılmaz');
    assert.equal(bakiye(db, G, 'a'), 20_000, 'iki saat, saat başına 10.000');
    assert.equal(bakiye(db, G, 'c'), 0);
    const hareket = db.prepare("SELECT tur, miktar FROM ekonomi_hareketleri WHERE kullanici_id = 'a'").all();
    assert.deepEqual(hareket.map((h) => [h.tur, h.miktar]), [['ses', 10_000], ['ses', 10_000]]);
    assert.equal(oturumGetir(G, 'a').sayilanDk, 120);
    assert.equal(oturumGetir(G, 'a').muz, 20_000);
  });

  it('günlük tavan sayımı keser; kapalıyken hiçbir şey yapmaz', async () => {
    const db = acVeritabani(':memory:');
    const { client } = sahteGuild({ durumlar: [{ id: 'a', kanal: 's1' }, { id: 'b', kanal: 's1' }] });
    assert.deepEqual(await birTur(client, { db, guildId: G, simdi: T0, logger: sessiz }), { sayilan: 0 });
    sistemAyarla(db, G, 'seviye', true);
    ayarYaz(db, G, 'seviye.sesGunlukDk', 2);
    for (let i = 0; i < 5; i += 1) await birTur(client, { db, guildId: G, simdi: T0 + i * DK, logger: sessiz });
    assert.equal(gunlukDakika(db, G, 'a', T0), 2);
  });

  it('kulaklığı kapalı ve herkesin susturulduğu kanal sayılmaz', async () => {
    const db = acik();
    const { client } = sahteGuild({
      durumlar: [
        { id: 'a', kanal: 's1', ek: { selfMute: true } }, { id: 'b', kanal: 's1', ek: { selfMute: true } },
        { id: 'c', kanal: 's2' }, { id: 'd', kanal: 's2', ek: { selfDeaf: true } },
      ],
    });
    await birTur(client, { db, guildId: G, simdi: T0, logger: sessiz });
    for (const kisi of ['a', 'b', 'c', 'd']) assert.equal(gunlukDakika(db, G, kisi, T0), 0, kisi);
  });

  it('10. saati dolduran dakikada saat ödülü ve başarım; başarım ses kanalında duyurulur, uzaklaştırılana hiçbiri', async () => {
    const db = acik();
    uzaklastir(db, { guildId: G, kullaniciId: 'b', sebep: 'test', yetkiliId: 'y', yetkililer: [] });
    for (const kisi of ['a', 'b']) dakikaEkle(db, { guildId: G, kullaniciId: kisi, dakika: 599, simdi: T0 - GUN });
    const { client, gonderilen } = sahteGuild({ durumlar: [{ id: 'a', kanal: 's1' }, { id: 'b', kanal: 's1' }] });

    await birTur(client, { db, guildId: G, simdi: T0, logger: sessiz });
    assert.equal(toplamDakika(db, G, 'a'), 600);
    assert.equal(bakiye(db, G, 'a'), 20_000, '10.000 saat ödülü + 10.000 başarım');
    assert.equal(bakiye(db, G, 'b'), 0, 'uzaklaştırılan ödül almaz');
    assert.equal(toplamDakika(db, G, 'b'), 600, 'dakikası yine sayılır');
    assert.equal(gonderilen.length, 1);
    assert.equal(gonderilen[0].kanal, 's1');
    assert.deepEqual(gonderilen[0].allowedMentions.users, ['a']);

    // Sonraki tam saat yalnız saat ödülü getirir; yeni başarım ya da mesaj yok.
    for (let i = 1; i <= 61; i += 1) await birTur(client, { db, guildId: G, simdi: T0 + i * DK, logger: sessiz });
    assert.equal(bakiye(db, G, 'a'), 30_000);
    assert.equal(gonderilen.length, 1);
    assert.deepEqual(oturumGetir(G, 'a').basarimlar.map((t) => t.kimlik), ['ses-10']);
  });

  it('100. saat: 10 ve 100 saat başarımları birlikte, Altın Kasa ile', async () => {
    const db = acik();
    dakikaEkle(db, { guildId: G, kullaniciId: 'a', dakika: 100 * 60 - 1, simdi: T0 - GUN });
    const { client, gonderilen } = sahteGuild({ durumlar: [{ id: 'a', kanal: 's1' }, { id: 'b', kanal: 's1' }] });
    await birTur(client, { db, guildId: G, simdi: T0, logger: sessiz });
    assert.equal(bakiye(db, G, 'a'), 120_000, 'saat ödülü + 10 saat + 100 saat');
    assert.equal(envanter(db, G, 'a')['kasa-altin'], 1);
    assert.equal(gonderilen[0].content.split('\n').length, 2);
  });

  it('Pazartesi geçen haftayı bir kez duyurur, ilk 3\'ü etiketler', async () => {
    const db = acik();
    ayarYaz(db, G, 'seviye.sesDuyuruKanal', 'duyuru');
    for (const [kisi, dk] of [['a', 300], ['b', 200], ['c', 100], ['d', 50]]) {
      dakikaEkle(db, { guildId: G, kullaniciId: kisi, dakika: dk, simdi: T0 });
    }
    const { client, gonderilen } = sahteGuild({ durumlar: [] });
    const pazartesi = haftaBaslangici(T0) + 7 * GUN + DK;
    await birTur(client, { db, guildId: G, simdi: pazartesi, logger: sessiz });
    await birTur(client, { db, guildId: G, simdi: pazartesi + DK, logger: sessiz });
    const duyurular = gonderilen.filter((g) => g.kanal === 'duyuru');
    assert.equal(duyurular.length, 1);
    assert.deepEqual(duyurular[0].allowedMentions.users, ['a', 'b', 'c']);
    assert.match(duyurular[0].embeds[0].data.description, /5 sa/);
  });
});

describe('web: ses sıralaması ve başarımları', () => {
  async function sunucuyla(fn) {
    const s = await testSunucusu();
    try {
      await fn(s);
    } finally {
      await s.kapat();
    }
  }

  it('ses türleri seviye kapalıyken listede yok ve reddedilir', () => sunucuyla(async (s) => {
    const { veri } = await s.istek('GET', '/api/siralama');
    assert.ok(!veri.turler.some((t) => t.kimlik === 'ses'));
    assert.equal((await s.istek('GET', '/api/siralama?tur=ses')).durum, 400);
  }));

  it('haftalık ses: satırlar, hafta başlangıcı ve kural notu', () => sunucuyla(async (s) => {
    sistemAyarla(s.db, TEST_GUILD, 'seviye', true);
    dakikaEkle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_DIGER, dakika: 95 });
    dakikaEkle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_KULLANICI, dakika: 40 });
    const { durum, veri } = await s.istek('GET', '/api/siralama?tur=ses');
    assert.equal(durum, 200);
    assert.deepEqual(veri.turler.map((t) => t.kimlik).slice(-2), ['ses', 'sesToplam']);
    assert.deepEqual(veri.satirlar.map((r) => [r.uye.id, r.deger]), [[TEST_DIGER, 95], [TEST_KULLANICI, 40]]);
    assert.equal(veri.satirlar[0].degerMetni, '**1 sa 35 dk**');
    assert.ok(veri.haftaBaslangic > 0);
    assert.match(veri.dipnot, /AFK kanalı/);
    const toplam = await s.istek('GET', '/api/siralama?tur=sesToplam');
    assert.equal(toplam.veri.haftaBaslangic, null);
    assert.match(toplam.veri.dipnot, /tek başına/);
  }));

  it('başarımlar ekranında Ses kategorisi ve ilerleme saat olarak', () => sunucuyla(async (s) => {
    dakikaEkle(s.db, { guildId: TEST_GUILD, kullaniciId: TEST_KULLANICI, dakika: 7 * 60 + 30 });
    const { veri } = await s.istek('GET', '/api/basarimlar');
    const ses = veri.kategoriler.find((kat) => kat.kimlik === 'ses');
    assert.equal(ses.toplam, 4);
    const ilk = ses.basarimlar.find((b) => b.kimlik === 'ses-10');
    assert.equal(ilk.deger, 7);
  }));
});
