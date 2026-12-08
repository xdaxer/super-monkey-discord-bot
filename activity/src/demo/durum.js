import { create } from 'zustand';

import { useUygulama } from '@/lib/store.js';

/*
 * Demo ekonomisi: tamamen istemcide, sahte veriyle. Gerçek bakiyeye, API'ye ya da
 * veritabanına hiçbir şey yazmaz; sekme kapanınca sıfırlanır. Kart görselleri,
 * nadirlikler ve mağaza eşyaları gerçek katalogdan (BTD maymunları, balonlar,
 * bosslar) gelir; yalnız sayılar ve zamanlar hızlandırılmış ve uydurmadır.
 */

/* ---------- Katalog erişimi ---------- */
const katalog = () => useUygulama.getState().katalog;
export const nesne = (kimlik) => katalog()?.kartlarHarita.get(kimlik) ?? katalog()?.esyalarHarita.get(kimlik) ?? null;
export const nadirlikler = () => katalog()?.nadirlikler ?? [];
export const nadirlikBul = (k) => nadirlikler().find((n) => n.kimlik === k) ?? { kimlik: k, ad: k, renk: '#99aab5', deger: 0 };
export const temelKartlar = () => (katalog()?.kartlar ?? []).filter((k) => k.kimlik.startsWith('kart-'));
export const tumEsyalar = () => katalog()?.esyalar ?? [];
export const esyaBul = (kimlik) => tumEsyalar().find((e) => e.kimlik === kimlik) ?? null;
const kartlarIn = (nadirlik) => temelKartlar().filter((k) => k.nadirlik === nadirlik);

/* ---------- Sabitler ---------- */
export const rastgele = (a, b) => a + Math.random() * (b - a);
export const tamRastgele = (a, b) => Math.floor(rastgele(a, b + 1));
export const sec = (dizi) => dizi[Math.floor(Math.random() * dizi.length)];
const SN = 1000;

export const KASALAR = [
  { kimlik: 'ahsap', esya: 'kasa-ahsap', ad: 'Ahşap Kasa', agirlik: { siradan: 62, nadir: 30, destansi: 7, efsanevi: 1 } },
  { kimlik: 'demir', esya: 'kasa-demir', ad: 'Demir Kasa', agirlik: { siradan: 30, nadir: 45, destansi: 20, efsanevi: 5 } },
  { kimlik: 'altin', esya: 'kasa-altin', ad: 'Altın Kasa', agirlik: { nadir: 25, destansi: 50, efsanevi: 22, mitik: 3 } },
  { kimlik: 'elmas', esya: 'kasa-elmas', ad: 'Elmas Kasa', agirlik: { destansi: 30, efsanevi: 55, mitik: 15 } },
];
export const kasaBul = (k) => KASALAR.find((x) => x.kimlik === k);

export const YOLLAR = [
  { ad: 'Üretim', adimlar: ['Artırılmış Üretim', 'Daha Fazla Üretim', 'Muz Plantasyonu', 'Araştırma Tesisi', 'Muz Merkezi'] },
  { ad: 'Değer', adimlar: ['Uzun Ömürlü Muzlar', 'Değerli Muzlar', 'Maymun Bankası', 'IMF Kredisi', 'Maymun Ekonomisi'] },
  { ad: 'Ticaret', adimlar: ['Kolay Toplama', 'Muz Kurtarma', 'Pazar Yeri', 'Merkez Pazar', 'Maymun Borsası'] },
];
export const kuleKodu = (a) => (a.yol === 0 ? '000' : a.yol === 1 ? `${a.seviye}00` : a.yol === 2 ? `0${a.seviye}0` : `00${a.seviye}`);
const ARSA_SEVIYE = [1, 3, 6, 10];
const arsaHiz = (a) => 1 + a.seviye * a.seviye * 0.55;
const yukseltBedeli = (a) => Math.round(800 * 2.2 ** a.seviye);
export const arsaYukseltBedeli = yukseltBedeli;
export const arsaHizi = arsaHiz;
export const ARSA_ACMA = ARSA_SEVIYE;
const ARSA_FIYAT = [0, 5000, 25000, 90000];
export const arsaFiyati = (i) => ARSA_FIYAT[i] ?? 200000;

export const HISSELER = [
  { sembol: 'MUZC', ad: 'Muz Çiftliği A.Ş.', temel: 200, oynak: 0.008, kart: 'kart-banana_farm' },
  { sembol: 'MAYK', ad: 'Maymun Köyü Holding', temel: 500, oynak: 0.011, kart: 'kart-village' },
  { sembol: 'DART', ad: 'Dart Savunma', temel: 300, oynak: 0.015, kart: 'kart-dart_monkey' },
  { sembol: 'BALN', ad: 'Balon Patlatma Sanayi', temel: 150, oynak: 0.018, kart: 'kart-lead' },
  { sembol: 'SIML', ad: 'Simya Laboratuvarları', temel: 400, oynak: 0.022, kart: 'kart-alchemist' },
  { sembol: 'SMTK', ad: 'Süper Maymun Teknoloji', temel: 1000, oynak: 0.03, kart: 'kart-super_monkey' },
];
const HABERLER = [
  ['Yeni boss sezonu açıldı', 0.05], ['Balon üretimi aksadı', -0.04], ['Muz hasadı rekor kırdı', 0.06],
  ['Maymun grevi sürüyor', -0.05], ['Ar-Ge bütçesi artırıldı', 0.04], ['Denetim soruşturması başladı', -0.06],
];

export const BOSSLAR = [
  { kimlik: 'bloonarius', ad: 'Bloonarius', can: 1.0 },
  { kimlik: 'lych', ad: 'Lych', can: 1.1 },
  { kimlik: 'vortex', ad: 'Vortex', can: 1.2 },
  { kimlik: 'dreadbloon', ad: 'Dreadbloon', can: 1.3 },
  { kimlik: 'phayze', ad: 'Phayze', can: 1.4 },
  { kimlik: 'blastapopoulos', ad: 'Blastapopoulos', can: 1.5 },
];
const BOSS_CAN = 60_000;
const KOMSULAR = ['Eylül', 'Kerem', 'Ece', 'Baran', 'Mina', 'Tolga', 'Selin', 'Oğuz'];

export const GOREVLER = [
  { kimlik: 'calis', ad: 'Üç kez çalış', alan: 'calis', hedef: 3, odul: 600 },
  { kimlik: 'kasa', ad: 'Bir kasa aç', alan: 'kasa', hedef: 1, odul: 900 },
  { kimlik: 'boss', ad: 'Boss\'a beş kez vur', alan: 'vur', hedef: 5, odul: 1200 },
  { kimlik: 'topla', ad: 'Çiftlikten üç kez topla', alan: 'topla', hedef: 3, odul: 700 },
  { kimlik: 'islem', ad: 'Borsada bir işlem yap', alan: 'islem', hedef: 1, odul: 800 },
  { kimlik: 'sefer', ad: 'Bir maymunu sefere gönder', alan: 'sefer', hedef: 1, odul: 1000 },
];
export const BASARIMLAR = [
  { kimlik: 'b1', ad: 'İlk kazanç', aciklama: 'Toplam 10.000 muz kazan', alan: 'kazanc', hedef: 10_000, odul: 1500 },
  { kimlik: 'b2', ad: 'Koleksiyoncu', aciklama: '15 farklı kart topla', alan: 'koleksiyon', hedef: 15, odul: 5000 },
  { kimlik: 'b3', ad: 'Kasa avcısı', aciklama: '10 kasa aç', alan: 'kasa', hedef: 10, odul: 4000 },
  { kimlik: 'b4', ad: 'Boss kesici', aciklama: 'Boss\'a 100 kez vur', alan: 'vur', hedef: 100, odul: 6000 },
  { kimlik: 'b5', ad: 'Çiftlik baronu', aciklama: 'Çiftlikten 25 kez topla', alan: 'topla', hedef: 25, odul: 3000 },
  { kimlik: 'b6', ad: 'Kumarbaz', aciklama: 'Kumarhanede 20 el oyna', alan: 'kumar', hedef: 20, odul: 3500 },
  { kimlik: 'b7', ad: 'Yatırımcı', aciklama: 'Borsada 10 işlem yap', alan: 'islem', hedef: 10, odul: 3000 },
  { kimlik: 'b8', ad: 'Paragon', aciklama: 'Bir Paragon kart oluştur', alan: 'paragon', hedef: 1, odul: 10_000 },
];
export const SETLER = [
  { kimlik: 's1', ad: 'Sıradan set', nadirlik: 'siradan', odul: 6000 },
  { kimlik: 's2', ad: 'Nadir set', nadirlik: 'nadir', odul: 15_000 },
  { kimlik: 's3', ad: 'Efsanevi set', nadirlik: 'efsanevi', odul: 50_000 },
];

/* ---------- Durum ---------- */
let sayac = 0;
const yeniId = () => `i${Date.now()}-${sayac++}`;

function hisseSerisi(h) {
  let f = h.temel;
  return Array.from({ length: 80 }, () => { f *= 1 + (Math.random() - 0.5) * h.oynak * 2 + (h.temel - f) * 0.0005; return f; });
}

function botIlanlari() {
  const kartlar = temelKartlar();
  if (!kartlar.length) return [];
  return Array.from({ length: 9 }, () => {
    const k = sec(kartlar);
    return { id: yeniId(), kimlik: k.kimlik, satici: sec(KOMSULAR), fiyat: Math.round(nadirlikBul(k.nadirlik).deger * rastgele(0.85, 1.35)), bot: true };
  });
}

function yeniBoss(elit = false) {
  const t = sec(BOSSLAR);
  const kart = elit ? `kart-${t.kimlik === 'blastapopoulos' ? 'blasta' : t.kimlik}_elite` : `kart-${t.kimlik}`;
  const maks = Math.round(BOSS_CAN * t.can * (elit ? 2.2 : 1));
  return {
    kimlik: t.kimlik, ad: elit ? `Elit ${t.ad}` : t.ad, kart, elit, can: maks, maks, ben: 0,
    diger: KOMSULAR.slice(0, 5).map((ad) => ({ ad, hasar: 0 })), sonVurus: 0, bitti: null, yeniden: 0,
  };
}

const kasaHazir = () => ({ ahsap: 1, demir: 0, altin: 0, elmas: 0 });
const BASLANGIC_KARTLAR = ['kart-dart_monkey', 'kart-dart_monkey', 'kart-boomerang', 'kart-ice_monkey', 'kart-wizard', 'kart-quincy'];

const ilkDurum = () => {
  const kartlar = {};
  BASLANGIC_KARTLAR.forEach((k) => { kartlar[k] = (kartlar[k] ?? 0) + 1; });
  const seri = Object.fromEntries(HISSELER.map((h) => [h.sembol, hisseSerisi(h)]));
  return {
    bakiye: 25_000, xp: 0, enerji: 100, enerjiSon: Date.now(),
    gunluk: { son: 0, seri: 2 },
    kartlar, kasalar: kasaHazir(),
    etki: { xp: 0, ciftlik: 0 }, rozetler: [], renkRolu: null, roller: [], seriKoruyucu: 0,
    kadro: [{ kimlik: 'kart-quincy', seviye: 3, xp: 0, sefer: null }, { kimlik: 'kart-dart_monkey', seviye: 1, xp: 0, sefer: null }],
    arsalar: [{ yol: 0, seviye: 0, birikmis: 0 }],
    fiyat: Object.fromEntries(HISSELER.map((h) => [h.sembol, seri[h.sembol].at(-1)])),
    fiyatGecmis: seri, hisse: {}, maliyet: {}, haberler: [],
    mevduat: null, kredi: null, piyango: { bilet: 0, bitis: Date.now() + 90 * SN, havuz: 8000, gecmis: [] },
    prestij: { seviye: 0, emek: 0 },
    boss: yeniBoss(false),
    ilanlar: botIlanlari(), benimIlanlar: [], takas: [], takasGecmis: [],
    istat: { kazanc: 0, calis: 0, kasa: 0, vur: 0, topla: 0, islem: 0, kumar: 0, sefer: 0, paragon: 0, sat: 0 },
    gorevAlindi: {}, basarimAlindi: {}, setAlindi: {}, promo: {},
    promoKodlar: { MUZ2026: { odul: 2500, limit: 100, kullanan: 37 }, BTD: { odul: 1000, limit: 500, kullanan: 212 }, PATLAT: { odul: 1800, limit: 50, kullanan: 12 } },
    satislar: [], uzak: [{ ad: 'Oğuz', sebep: 'Otomatik denetim: şüpheli işlem', zaman: Date.now() - 3_600_000 }],
    gecmis: Array.from({ length: 60 }, (_, i) => 25_000 - (59 - i) * 4),
    olaylar: [], bildirimler: [],
    sistem: { ekonomi: true, grev: false, bossOtomatik: true, promo: true },
  };
};

const kes = (d, n) => d.slice(-n);
const seviyeHesapla = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
export const seviyeIlerleme = (xp) => {
  const s = seviyeHesapla(xp);
  const ilk = 60 * (s - 1) ** 2;
  const son = 60 * s ** 2;
  return { seviye: s, oran: (xp - ilk) / (son - ilk) };
};
export const cokluCarpan = (s) => 1 + s.prestij.seviye * 0.25;
export const bonusYuzde = (e) => Number(/\+%(\d+)/.exec(e?.aciklama ?? '')?.[1] ?? 0);
export const rozetBonus = (s) => s.rozetler.reduce((t, k) => t + bonusYuzde(esyaBul(k)), 0);
export const PRESTIJ_ESIK = (s) => 40_000 * (s.prestij.seviye + 1);
export const kartDegeri = (kimlik) => nesne(kimlik)?.deger ?? 0;
export const servet = (s) => {
  const kart = Object.entries(s.kartlar).reduce((t, [k, a]) => t + kartDegeri(k) * a, 0);
  const hisse = Object.entries(s.hisse).reduce((t, [k, a]) => t + a * (s.fiyat[k] ?? 0), 0);
  return Math.round(s.bakiye + kart + hisse + (s.mevduat?.tutar ?? 0) - (s.kredi?.kalan ?? 0));
};
export const saniyeBasi = (s) => s.arsalar.reduce((t, a) => t + arsaHiz(a), 0) * cokluCarpan(s) * (s.etki.ciftlik > Date.now() ? 1.5 : 1);
export const koleksiyon = (s) => Object.keys(s.kartlar).filter((k) => k.startsWith('kart-') && s.kartlar[k] > 0).length;
export const istatDeger = (s, alan) => (alan === 'koleksiyon' ? koleksiyon(s) : s.istat[alan] ?? 0);

const olayEkle = (s, metin, tutar = 0) => [{ id: yeniId(), metin, tutar, zaman: Date.now() }, ...s.olaylar].slice(0, 40);
const say = (s, alan, n = 1) => ({ ...s.istat, [alan]: (s.istat[alan] ?? 0) + n });
const kazan = (s, n) => ({ ...s.istat, kazanc: s.istat.kazanc + Math.max(0, n) });

function nadirlikCek(agirlik) {
  const toplam = Object.values(agirlik).reduce((t, a) => t + a, 0);
  let r = Math.random() * toplam;
  for (const [k, a] of Object.entries(agirlik)) { r -= a; if (r <= 0) return k; }
  return Object.keys(agirlik)[0];
}
export function kartCek(kasa) {
  const n = nadirlikCek(kasa.agirlik);
  const k = sec(kartlarIn(n).length ? kartlarIn(n) : temelKartlar());
  const parlak = Math.random() < 0.01 && nesne(`parlak:${k.kimlik}`);
  return parlak ? `parlak:${k.kimlik}` : k.kimlik;
}
export const rastgeleKart = () => sec(temelKartlar())?.kimlik;

export const useDemo = create((set, get) => {
  const bil = (metin, tur = 'bilgi') => {
    const id = yeniId();
    set((s) => ({ bildirimler: [...s.bildirimler, { id, metin, tur }].slice(-4) }));
    setTimeout(() => set((s) => ({ bildirimler: s.bildirimler.filter((b) => b.id !== id) })), 3200);
  };
  const xpEkle = (s, n) => {
    const yeni = s.xp + n * (s.etki.xp > Date.now() ? 2 : 1);
    if (seviyeHesapla(yeni) > seviyeHesapla(s.xp)) setTimeout(() => bil(`Seviye ${seviyeHesapla(yeni)} oldu, bir Ahşap Kasa kazandın`, 'basari'), 0);
    return yeni;
  };
  const kasaVer = (s, kimlik, n = 1) => ({ ...s.kasalar, [kimlik]: (s.kasalar[kimlik] ?? 0) + n });
  const kartVer = (s, kimlik, n = 1) => ({ ...s.kartlar, [kimlik]: (s.kartlar[kimlik] ?? 0) + n });

  return {
    ...ilkDurum(),
    bil,
    sifirla: () => set(ilkDurum()),

    /* ----- Zaman: saniyede bir ----- */
    tik: () => set((s) => {
      const simdi = Date.now();
      const dep = {};
      // Enerji: iki saniyede bir puan.
      let { enerji, enerjiSon } = s;
      if (enerji < 100 && simdi - enerjiSon >= 2000) { const k = Math.floor((simdi - enerjiSon) / 2000); enerji = Math.min(100, enerji + k); enerjiSon += k * 2000; } else if (enerji >= 100) enerjiSon = simdi;
      // Çiftlik
      const carpan = cokluCarpan(s) * (s.etki.ciftlik > simdi ? 1.5 : 1);
      const arsalar = s.arsalar.map((a) => ({ ...a, birikmis: a.birikmis + arsaHiz(a) * carpan }));
      // Borsa
      const fiyat = {}; const fiyatGecmis = {};
      for (const h of HISSELER) {
        const f = s.fiyat[h.sembol];
        const yeni = Math.max(h.temel * 0.3, Math.min(h.temel * 3, f * (1 + (Math.random() - 0.5) * h.oynak * 2 + (h.temel - f) * 0.0005)));
        fiyat[h.sembol] = yeni; fiyatGecmis[h.sembol] = kes([...s.fiyatGecmis[h.sembol], yeni], 80);
      }
      let haberler = s.haberler;
      if (Math.random() < 0.04) {
        const h = sec(HISSELER); const [metin, yuzde] = sec(HABERLER);
        fiyat[h.sembol] *= 1 + yuzde;
        haberler = [{ id: yeni_id(), sembol: h.sembol, yuzde, metin, zaman: simdi }, ...haberler].slice(0, 8);
      }
      // Mevduat ve kredi faizi (hızlandırılmış)
      const mevduat = s.mevduat ? { ...s.mevduat, tutar: s.mevduat.tutar * 1.0006 } : null;
      const kredi = s.kredi ? { ...s.kredi, kalan: s.kredi.kalan * 1.001 } : null;
      // Piyango çekilişi
      let piyango = s.piyango; let bakiye = s.bakiye; let olaylar = s.olaylar; let istat = s.istat;
      if (simdi >= piyango.bitis) {
        const toplamBilet = piyango.bilet + 40;
        const benKazandi = Math.random() < piyango.bilet / toplamBilet;
        const kazanan = benKazandi ? 'Sen' : sec(KOMSULAR);
        if (benKazandi) { bakiye += piyango.havuz; istat = kazan({ ...s, istat }, piyango.havuz); setTimeout(() => bil(`Piyangoyu kazandın: ${piyango.havuz.toLocaleString('tr-TR')} muz`, 'basari'), 0); olaylar = olayEkle({ olaylar }, 'Piyango ikramiyesi', piyango.havuz); }
        piyango = { bilet: 0, bitis: simdi + 90 * SN, havuz: 8000, gecmis: [{ id: yeni_id(), kazanan, tutar: piyango.havuz }, ...piyango.gecmis].slice(0, 5) };
      }
      // Seferler
      const kadro = s.kadro.map((m) => {
        if (m.sefer && simdi >= m.sefer.bitis) {
          const odul = m.sefer.odul;
          bakiye += odul; istat = kazan({ ...s, istat }, odul);
          setTimeout(() => bil(`${nesne(m.kimlik)?.ad ?? 'Maymun'} seferden döndü: +${odul.toLocaleString('tr-TR')} muz`, 'basari'), 0);
          olaylar = olayEkle({ olaylar }, `${nesne(m.kimlik)?.ad ?? 'Maymun'} seferden döndü`, odul);
          const xp = m.xp + 40; const seviye = m.seviye + (xp >= 100 ? 1 : 0);
          return { ...m, sefer: null, xp: xp >= 100 ? xp - 100 : xp, seviye };
        }
        return m;
      });
      // Boss: komşular vurur
      let boss = s.boss;
      if (!boss.bitti && s.sistem.bossOtomatik) {
        const vurulan = boss.diger.map((d) => ({ ...d, hasar: d.hasar + (Math.random() < 0.7 ? tamRastgele(120, 480) : 0) }));
        const toplam = vurulan.reduce((t, d) => t + d.hasar, 0) - boss.diger.reduce((t, d) => t + d.hasar, 0);
        boss = { ...boss, diger: vurulan, can: Math.max(0, boss.can - toplam) };
        if (boss.can <= 0) {
          const pay = boss.ben / Math.max(1, boss.ben + vurulan.reduce((t, d) => t + d.hasar, 0));
          const odul = Math.round(40_000 * pay * cokluCarpan(s));
          bakiye += odul; istat = kazan({ ...s, istat }, odul);
          boss = { ...boss, bitti: { odul, zaman: simdi, pay } }; olaylar = olayEkle({ olaylar }, `${boss.ad} yenildi`, odul);
          setTimeout(() => bil(odul > 0 ? `${boss.ad} yenildi. Payına ${odul.toLocaleString('tr-TR')} muz düştü` : `${boss.ad} yenildi`, 'basari'), 0);
        }
      } else if (boss.bitti && simdi - boss.bitti.zaman > 8000) boss = yeniBoss(Math.random() < 0.25);
      // Pazar: botlar ilanlarını alır
      let benimIlanlar = s.benimIlanlar; let ilanlar = s.ilanlar;
      if (benimIlanlar.length && Math.random() < 0.12) {
        const i = benimIlanlar[0]; bakiye += i.fiyat; istat = kazan({ ...s, istat }, i.fiyat);
        benimIlanlar = benimIlanlar.slice(1); olaylar = olayEkle({ olaylar }, `${nesne(i.kimlik)?.ad} pazarda satıldı`, i.fiyat);
        setTimeout(() => bil(`${nesne(i.kimlik)?.ad} satıldı: +${i.fiyat.toLocaleString('tr-TR')} muz`, 'basari'), 0);
      }
      if (Math.random() < 0.05 && ilanlar.length < 12) ilanlar = [...botIlanlari().slice(0, 1), ...ilanlar];
      return {
        enerji, enerjiSon, arsalar, fiyat, fiyatGecmis, haberler, mevduat, kredi, piyango, kadro, boss, benimIlanlar, ilanlar, bakiye, olaylar, istat,
        gecmis: kes([...s.gecmis, bakiye], 60), ...dep,
      };
    }),

    /* ----- Cüzdan ----- */
    calis: () => {
      const s = get();
      if (s.enerji < 10) return bil('Enerjin yetmiyor, biraz bekle', 'uyari');
      const kazanc = Math.round((120 + seviyeHesapla(s.xp) * 15) * cokluCarpan(s) * (1 + rozetBonus(s) / 100) * rastgele(0.9, 1.15));
      set((x) => ({ enerji: x.enerji - 10, bakiye: x.bakiye + kazanc, xp: xpEkle(x, 10), istat: { ...kazan(x, kazanc), calis: x.istat.calis + 1 }, prestij: { ...x.prestij, emek: x.prestij.emek + kazanc }, olaylar: olayEkle(x, 'Çalıştın', kazanc) }));
      bil(`Çalıştın: +${kazanc.toLocaleString('tr-TR')} muz`, 'basari');
    },
    enerjiDoldur: () => { const s = get(); const e = esyaBul('enerji-totemi'); const f = e?.fiyat ?? 200; if (s.bakiye < f) return bil('Yeterli muzun yok', 'uyari'); set((x) => ({ bakiye: x.bakiye - f, enerji: 100, olaylar: olayEkle(x, 'Enerji Totemi', -f) })); return bil('Enerjin doldu', 'basari'); },
    gunlukAl: () => {
      const s = get();
      if (Date.now() - s.gunluk.son < 25 * SN) return bil('Günlük ödül henüz hazır değil', 'uyari');
      const seri = s.gunluk.seri + 1; const odul = Math.round((500 + seri * 150) * cokluCarpan(s));
      set((x) => ({ bakiye: x.bakiye + odul, gunluk: { son: Date.now(), seri }, kasalar: seri % 7 === 0 ? kasaVer(x, 'ahsap') : x.kasalar, xp: xpEkle(x, 15), istat: kazan(x, odul), prestij: { ...x.prestij, emek: x.prestij.emek + odul }, olaylar: olayEkle(x, 'Günlük ödül', odul) }));
      bil(seri % 7 === 0 ? `Günlük ödül: +${odul} muz ve bir Ahşap Kasa` : `Günlük ödül: +${odul.toLocaleString('tr-TR')} muz`, 'basari');
    },
    gonder: (ad, miktar) => {
      const s = get();
      if (!(miktar > 0) || miktar > s.bakiye) return bil('Geçersiz miktar', 'uyari');
      set((x) => ({ bakiye: x.bakiye - miktar, olaylar: olayEkle(x, `${ad} üyesine gönderildi`, -miktar) }));
      return bil(`${ad} üyesine ${miktar.toLocaleString('tr-TR')} muz gönderdin`, 'basari');
    },
    promoKullan: (kod) => {
      const s = get(); const k = kod.trim().toUpperCase();
      const kod_ = s.promoKodlar[k];
      if (!s.sistem.promo || !kod_) return bil('Geçersiz promo kodu', 'uyari');
      if (s.promo[k]) return bil('Bu kodu zaten kullandın', 'uyari');
      if (kod_.kullanan >= kod_.limit) return bil('Bu kodun kullanım hakkı bitti', 'uyari');
      set((x) => ({ bakiye: x.bakiye + kod_.odul, promo: { ...x.promo, [k]: true }, promoKodlar: { ...x.promoKodlar, [k]: { ...kod_, kullanan: kod_.kullanan + 1 } }, istat: kazan(x, kod_.odul), olaylar: olayEkle(x, `Promo ${k}`, kod_.odul) }));
      return bil(`Promo kodu: +${kod_.odul.toLocaleString('tr-TR')} muz`, 'basari');
    },

    /* ----- Görev / başarım / set ----- */
    gorevAl: (g) => { const s = get(); if (s.gorevAlindi[g.kimlik] || istatDeger(s, g.alan) < g.hedef) return; set((x) => ({ bakiye: x.bakiye + g.odul, gorevAlindi: { ...x.gorevAlindi, [g.kimlik]: true }, xp: xpEkle(x, 20), istat: kazan(x, g.odul), prestij: { ...x.prestij, emek: x.prestij.emek + g.odul }, olaylar: olayEkle(x, `Görev: ${g.ad}`, g.odul) })); bil(`Görev ödülü: +${g.odul.toLocaleString('tr-TR')} muz`, 'basari'); },
    basarimAl: (b) => { const s = get(); if (s.basarimAlindi[b.kimlik] || istatDeger(s, b.alan) < b.hedef) return; set((x) => ({ bakiye: x.bakiye + b.odul, basarimAlindi: { ...x.basarimAlindi, [b.kimlik]: true }, istat: kazan(x, b.odul), olaylar: olayEkle(x, `Başarım: ${b.ad}`, b.odul) })); bil(`Başarım: ${b.ad}`, 'basari'); },
    setAl: (st) => { set((x) => ({ bakiye: x.bakiye + st.odul, setAlindi: { ...x.setAlindi, [st.kimlik]: true }, olaylar: olayEkle(x, `Set ödülü: ${st.ad}`, st.odul) })); bil(`${st.ad} tamamlandı: +${st.odul.toLocaleString('tr-TR')} muz`, 'basari'); },

    /* ----- Kasalar ve kartlar ----- */
    kasaAcTek: (kasaKimlik) => {
      const s = get();
      if ((s.kasalar[kasaKimlik] ?? 0) < 1) return null;
      const kart = kartCek(kasaBul(kasaKimlik));
      set((x) => ({ kasalar: kasaVer(x, kasaKimlik, -1), istat: say(x, 'kasa'), xp: xpEkle(x, 8) }));
      return kart;
    },
    kartTeslim: (kimlik, kasaAd) => set((x) => ({ kartlar: kartVer(x, kimlik), olaylar: olayEkle(x, `${kasaAd}: ${nesne(kimlik)?.ad ?? kimlik}`) })),
    kartSat: (kimlik, adet = 1) => {
      const s = get(); const n = Math.min(adet, s.kartlar[kimlik] ?? 0);
      if (n < 1) return;
      const tutar = kartDegeri(kimlik) * n;
      set((x) => ({ kartlar: { ...x.kartlar, [kimlik]: x.kartlar[kimlik] - n }, bakiye: x.bakiye + tutar, istat: { ...kazan(x, tutar), sat: x.istat.sat + n }, olaylar: olayEkle(x, `${nesne(kimlik)?.ad} satıldı`, tutar) }));
      bil(`${nesne(kimlik)?.ad} satıldı: +${tutar.toLocaleString('tr-TR')} muz`, 'basari');
    },
    kopyalariSat: () => {
      const s = get(); let tutar = 0; const yeni = { ...s.kartlar }; let n = 0;
      for (const [k, a] of Object.entries(s.kartlar)) if (k.startsWith('kart-') && a > 1 && a < 3 + 0) { tutar += kartDegeri(k) * (a - 1); n += a - 1; yeni[k] = 1; }
      if (!n) return bil('Satılacak fazla kopya yok', 'uyari');
      set((x) => ({ kartlar: yeni, bakiye: x.bakiye + tutar, istat: kazan(x, tutar), olaylar: olayEkle(x, `${n} fazla kopya satıldı`, tutar) }));
      return bil(`${n} kopya satıldı: +${tutar.toLocaleString('tr-TR')} muz`, 'basari');
    },
    paragonYap: (kimlik) => {
      const s = get(); const p = `paragon:${kimlik}`;
      if ((s.kartlar[kimlik] ?? 0) < 3 || !nesne(p)) return;
      set((x) => ({ kartlar: { ...kartVer({ kartlar: { ...x.kartlar, [kimlik]: x.kartlar[kimlik] - 3 } }, p) }, istat: say(x, 'paragon'), olaylar: olayEkle(x, `${nesne(kimlik)?.ad} Paragon oldu`) }));
      bil(`${nesne(kimlik)?.ad} Paragon oldu`, 'basari');
    },

    /* ----- Maymunlar ----- */
    kadroyaAl: (kimlik) => set((s) => (s.kadro.some((m) => m.kimlik === kimlik) || s.kadro.length >= 5 ? s : { kadro: [...s.kadro, { kimlik, seviye: 1, xp: 0, sefer: null }] })),
    kadrodanCikar: (kimlik) => set((s) => ({ kadro: s.kadro.filter((m) => m.kimlik !== kimlik || m.sefer) })),
    seferGonder: (kimlik, sure) => {
      const s = get(); const m = s.kadro.find((x) => x.kimlik === kimlik);
      if (!m || m.sefer) return;
      const odul = Math.round(sure * (14 + m.seviye * 4) * cokluCarpan(s));
      set((x) => ({ kadro: x.kadro.map((y) => (y === m ? { ...y, sefer: { bitis: Date.now() + sure * SN, sure, odul } } : y)), istat: say(x, 'sefer'), xp: xpEkle(x, 6) }));
      bil(`${nesne(kimlik)?.ad} sefere çıktı`, 'bilgi');
    },

    /* ----- Çiftlik ----- */
    arsaTopla: (i) => {
      const s = get();
      const hedef = i === undefined ? s.arsalar.map((_, j) => j) : [i];
      const tutar = Math.floor(hedef.reduce((t, j) => t + s.arsalar[j].birikmis, 0));
      if (tutar < 1) return;
      set((x) => ({ bakiye: x.bakiye + tutar, arsalar: x.arsalar.map((a, j) => (hedef.includes(j) ? { ...a, birikmis: a.birikmis - Math.floor(a.birikmis) } : a)), istat: { ...kazan(x, tutar), topla: x.istat.topla + 1 }, prestij: { ...x.prestij, emek: x.prestij.emek + tutar }, olaylar: olayEkle(x, 'Çiftlikten toplandı', tutar) }));
    },
    arsaYukselt: (i, yol) => {
      const s = get(); const a = s.arsalar[i]; const bedel = yukseltBedeli(a);
      if (a.seviye >= 5) return; if (s.bakiye < bedel) return bil('Yeterli muzun yok', 'uyari');
      const yeniYol = a.yol === 0 ? yol : a.yol;
      set((x) => ({ bakiye: x.bakiye - bedel, arsalar: x.arsalar.map((y, j) => (j === i ? { ...y, yol: yeniYol, seviye: y.seviye + 1 } : y)), xp: xpEkle(x, 12), olaylar: olayEkle(x, `Arsa ${i + 1} yükseltildi`, -bedel) }));
    },
    arsaAc: () => {
      const s = get(); const f = arsaFiyati(s.arsalar.length);
      if (s.arsalar.length >= 4) return; if (s.bakiye < f) return bil('Yeterli muzun yok', 'uyari');
      set((x) => ({ bakiye: x.bakiye - f, arsalar: [...x.arsalar, { yol: 0, seviye: 0, birikmis: 0 }], olaylar: olayEkle(x, 'Yeni arsa', -f) }));
    },

    /* ----- Kumar ----- */
    kumarSonuc: (bahis, kazanc, metin) => {
      const s = get(); if (bahis > s.bakiye) return false;
      set((x) => ({ bakiye: x.bakiye - bahis + kazanc, istat: say(x, 'kumar'), olaylar: olayEkle(x, metin, kazanc - bahis) }));
      return true;
    },
    bahisDus: (bahis) => { if (bahis > get().bakiye || bahis < 1) return false; set((x) => ({ bakiye: x.bakiye - bahis })); return true; },
    bahisOde: (kazanc, metin, bahis = 0) => set((x) => ({ bakiye: x.bakiye + kazanc, istat: say(x, 'kumar'), olaylar: olayEkle(x, metin, kazanc - bahis) })),

    /* ----- Boss ----- */
    vur: () => {
      const s = get(); const simdi = Date.now();
      if (s.boss.bitti || simdi - s.boss.sonVurus < 1200) return null;
      const kritik = Math.random() < 0.12;
      const guc = 180 + seviyeHesapla(s.xp) * 14 + s.kadro.reduce((t, m) => t + m.seviye * 12, 0);
      const hasar = Math.round(guc * rastgele(0.8, 1.2) * (kritik ? 2.5 : 1));
      set((x) => ({ boss: { ...x.boss, can: Math.max(0, x.boss.can - hasar), ben: x.boss.ben + hasar, sonVurus: simdi }, istat: say(x, 'vur'), xp: xpEkle(x, 4) }));
      if (get().boss.can <= 0 && !get().boss.bitti) {
        const b = get().boss; const pay = b.ben / Math.max(1, b.ben + b.diger.reduce((t, d) => t + d.hasar, 0));
        const odul = Math.round(40_000 * pay * cokluCarpan(get()));
        set((x) => ({ bakiye: x.bakiye + odul + 5000, boss: { ...x.boss, bitti: { odul: odul + 5000, zaman: Date.now(), pay, sonVurus: true } }, istat: kazan(x, odul + 5000), olaylar: olayEkle(x, `${b.ad}: son vuruş`, odul + 5000) }));
        bil(`Son vuruşu sen yaptın: +${(odul + 5000).toLocaleString('tr-TR')} muz`, 'basari');
      }
      return { hasar, kritik };
    },
    bossCagir: (elit = false) => set({ boss: yeniBoss(elit) }),

    /* ----- Mağaza ----- */
    satinAl: (kimlik, adet = 1) => {
      const s = get(); const e = esyaBul(kimlik);
      if (!e || e.fiyat == null) return bil('Bu eşya satılmaz', 'uyari');
      const bedel = e.fiyat * adet;
      if (s.bakiye < bedel) return bil('Yeterli muzun yok', 'uyari');
      const patch = { bakiye: s.bakiye - bedel, olaylar: olayEkle(s, `${e.ad} alındı`, -bedel), satislar: [{ id: yeniId(), ad: e.ad, adet, tutar: bedel, zaman: Date.now() }, ...s.satislar].slice(0, 30) };
      if (e.tur === 'kasa') patch.kasalar = kasaVer(s, kimlik.replace('kasa-', ''), adet);
      else if (e.tur === 'rozet') { if (s.rozetler.includes(kimlik)) return bil('Bu rozet zaten sende', 'uyari'); patch.rozetler = [...s.rozetler, kimlik]; }
      else if (kimlik === 'xp-iksiri') patch.etki = { ...s.etki, xp: Math.max(Date.now(), s.etki.xp) + 120 * SN };
      else if (kimlik === 'muz-ciftligi') patch.etki = { ...s.etki, ciftlik: Math.max(Date.now(), s.etki.ciftlik) + 120 * SN };
      else if (e.tur === 'enerji') patch.enerji = 100;
      else if (e.tur === 'stok') patch.seriKoruyucu = Math.min(3, s.seriKoruyucu + adet);
      set(patch); return bil(`${e.ad} satın alındı`, 'basari');
    },
    renkAl: (renk) => { const s = get(); const f = s.renkRolu ? 2500 : 25_000; if (s.bakiye < f) return bil('Yeterli muzun yok', 'uyari'); set((x) => ({ bakiye: x.bakiye - f, renkRolu: renk, olaylar: olayEkle(x, 'Renk rolü', -f) })); return bil('Renk rolün güncellendi', 'basari'); },
    rolAl: (ad, fiyat) => { const s = get(); if (s.roller.includes(ad)) return bil('Bu rol zaten sende', 'uyari'); if (s.bakiye < fiyat) return bil('Yeterli muzun yok', 'uyari'); set((x) => ({ bakiye: x.bakiye - fiyat, roller: [...x.roller, ad], olaylar: olayEkle(x, `Rol: ${ad}`, -fiyat) })); return bil(`${ad} rolü alındı`, 'basari'); },

    /* ----- Pazar ----- */
    pazardanAl: (id) => {
      const s = get(); const i = s.ilanlar.find((x) => x.id === id);
      if (!i) return; if (s.bakiye < i.fiyat) return bil('Yeterli muzun yok', 'uyari');
      set((x) => ({ bakiye: x.bakiye - i.fiyat, ilanlar: x.ilanlar.filter((y) => y.id !== id), kartlar: kartVer(x, i.kimlik), olaylar: olayEkle(x, `${nesne(i.kimlik)?.ad} pazardan alındı`, -i.fiyat) }));
      bil(`${nesne(i.kimlik)?.ad} alındı`, 'basari');
    },
    ilanVer: (kimlik, fiyat) => {
      const s = get(); if ((s.kartlar[kimlik] ?? 0) < 1 || !(fiyat > 0)) return;
      set((x) => ({ kartlar: { ...x.kartlar, [kimlik]: x.kartlar[kimlik] - 1 }, benimIlanlar: [...x.benimIlanlar, { id: yeniId(), kimlik, fiyat, satici: 'Sen' }] }));
      bil('İlan yayında', 'bilgi');
    },
    ilanGeriAl: (id) => set((x) => { const i = x.benimIlanlar.find((y) => y.id === id); return i ? { benimIlanlar: x.benimIlanlar.filter((y) => y.id !== id), kartlar: kartVer(x, i.kimlik) } : x; }),

    /* ----- Takas ----- */
    takasTeklif: (verKimlik, alKimlik, kisi) => {
      const s = get(); if ((s.kartlar[verKimlik] ?? 0) < 1) return;
      set((x) => ({ kartlar: { ...x.kartlar, [verKimlik]: x.kartlar[verKimlik] - 1 }, takas: [...x.takas, { id: yeniId(), ver: verKimlik, al: alKimlik, kisi, bitis: Date.now() + 3000 }] }));
      setTimeout(() => {
        const x = get(); const t = x.takas.find((y) => y.ver === verKimlik && y.kisi === kisi);
        if (!t) return;
        const kabul = Math.random() < 0.7;
        set((z) => ({ takas: z.takas.filter((y) => y.id !== t.id), kartlar: kabul ? kartVer(z, alKimlik) : kartVer(z, verKimlik), takasGecmis: [{ id: yeniId(), ver: verKimlik, al: alKimlik, kisi, kabul }, ...z.takasGecmis].slice(0, 6) }));
        bil(kabul ? `${kisi} takası kabul etti` : `${kisi} takası reddetti`, kabul ? 'basari' : 'uyari');
      }, 3000);
    },

    /* ----- Borsa ----- */
    hisseAl: (sembol, n) => {
      const s = get(); const f = s.fiyat[sembol]; const adet = n === 'max' ? Math.floor(s.bakiye / f) : n; const bedel = Math.round(adet * f);
      if (adet < 1 || bedel > s.bakiye) return bil('Yeterli muzun yok', 'uyari');
      const eski = s.hisse[sembol] ?? 0;
      set((x) => ({ bakiye: x.bakiye - bedel, hisse: { ...x.hisse, [sembol]: eski + adet }, maliyet: { ...x.maliyet, [sembol]: ((x.maliyet[sembol] ?? 0) * eski + adet * f) / (eski + adet) }, istat: say(x, 'islem'), xp: xpEkle(x, 3), olaylar: olayEkle(x, `${adet} ${sembol} alındı`, -bedel) }));
      return true;
    },
    hisseSat: (sembol, n) => {
      const s = get(); const sahip = s.hisse[sembol] ?? 0; const adet = n === 'max' ? sahip : Math.min(n, sahip);
      if (adet < 1) return; const tutar = Math.round(adet * s.fiyat[sembol]);
      set((x) => ({ bakiye: x.bakiye + tutar, hisse: { ...x.hisse, [sembol]: sahip - adet }, istat: { ...kazan(x, 0), islem: x.istat.islem + 1 }, olaylar: olayEkle(x, `${adet} ${sembol} satıldı`, tutar) }));
    },

    /* ----- Banka ----- */
    mevduatYatir: (tutar) => { const s = get(); if (s.mevduat || !(tutar > 0) || tutar > s.bakiye) return bil('Geçersiz tutar', 'uyari'); set((x) => ({ bakiye: x.bakiye - tutar, mevduat: { tutar, ilk: tutar, baslangic: Date.now() }, olaylar: olayEkle(x, 'Mevduat açıldı', -tutar) })); return bil('Mevduat açıldı, faiz işliyor', 'basari'); },
    mevduatCek: () => { const s = get(); if (!s.mevduat) return; const t = Math.round(s.mevduat.tutar); set((x) => ({ bakiye: x.bakiye + t, mevduat: null, istat: kazan(x, t - Math.round(x.mevduat.ilk)), olaylar: olayEkle(x, 'Mevduat çekildi', t) })); bil(`Mevduat çekildi: +${t.toLocaleString('tr-TR')} muz`, 'basari'); },
    krediAl: (tutar) => { const s = get(); if (s.kredi || !(tutar > 0) || tutar > 30_000) return bil('En çok 30.000 muz kredi alınır', 'uyari'); set((x) => ({ bakiye: x.bakiye + tutar, kredi: { anapara: tutar, kalan: tutar, baslangic: Date.now() }, olaylar: olayEkle(x, 'Kredi alındı', tutar) })); return bil('Kredi hesabına yattı', 'bilgi'); },
    krediOde: (tutar) => { const s = get(); if (!s.kredi) return; const t = Math.min(Math.round(tutar), Math.ceil(s.kredi.kalan), Math.floor(s.bakiye)); if (t < 1) return bil('Yeterli muzun yok', 'uyari'); set((x) => { const kalan = x.kredi.kalan - t; return { bakiye: x.bakiye - t, kredi: kalan < 1 ? null : { ...x.kredi, kalan }, olaylar: olayEkle(x, 'Kredi ödemesi', -t) }; }); return bil('Ödeme yapıldı', 'basari'); },
    biletAl: (n) => { const s = get(); const f = 500 * n; if (s.bakiye < f || s.piyango.bilet + n > 40) return bil('Bilet alınamadı', 'uyari'); set((x) => ({ bakiye: x.bakiye - f, piyango: { ...x.piyango, bilet: x.piyango.bilet + n, havuz: x.piyango.havuz + Math.round(f * 0.8) }, olaylar: olayEkle(x, `${n} piyango bileti`, -f) })); return bil(`${n} bilet alındı`, 'bilgi'); },

    /* ----- Prestij ----- */
    prestijYap: () => {
      const s = get(); if (s.prestij.emek < PRESTIJ_ESIK(s)) return bil('Henüz yeterli emek gelirin yok', 'uyari');
      if (s.mevduat || s.benimIlanlar.length) return bil('Kilitli varlıkların var: mevduat ya da pazar ilanı', 'uyari');
      const fresh = ilkDurum();
      set({ ...fresh, rozetler: s.rozetler, prestij: { seviye: s.prestij.seviye + 1, emek: 0 }, kasalar: { ...fresh.kasalar, elmas: 1 }, bakiye: 10_000 + Math.round(s.arsalar.reduce((t, a) => t + 800 * (2.2 ** a.seviye), 0) / 2), olaylar: olayEkle(s, `Prestij ${s.prestij.seviye + 1}`) });
      return bil(`Prestij ${s.prestij.seviye + 1}: kazançların ×${(1 + (s.prestij.seviye + 1) * 0.25).toLocaleString('tr-TR')}`, 'basari');
    },

    /* ----- Yönetim ----- */
    promoOlustur: (kod, odul, limit) => { const k = kod.trim().toUpperCase(); if (!k || !(odul > 0) || get().promoKodlar[k]) return bil('Kod boş ya da zaten var', 'uyari'); set((x) => ({ promoKodlar: { ...x.promoKodlar, [k]: { odul, limit, kullanan: 0 } } })); return bil(`${k} oluşturuldu`, 'basari'); },
    promoSil: (k) => set((x) => { const y = { ...x.promoKodlar }; delete y[k]; return { promoKodlar: y }; }),
    uzaklastir: (ad, sebep) => { if (!ad.trim() || get().uzak.some((u) => u.ad === ad.trim())) return bil('Üye boş ya da zaten uzaklaştırılmış', 'uyari'); set((x) => ({ uzak: [{ ad: ad.trim(), sebep: sebep || 'Sebep belirtilmedi', zaman: Date.now() }, ...x.uzak] })); return bil(`${ad.trim()} uzaklaştırıldı`, 'bilgi'); },
    uzaktanCikar: (ad) => set((x) => ({ uzak: x.uzak.filter((u) => u.ad !== ad) })),
    ilanKaldir: (id) => set((x) => ({ ilanlar: x.ilanlar.filter((i) => i.id !== id) })),
    sistemAyar: (alan) => set((s) => ({ sistem: { ...s.sistem, [alan]: !s.sistem[alan] } })),
  };
});
const yeni_id = yeniId;
