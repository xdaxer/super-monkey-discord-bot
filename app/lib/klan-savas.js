/**
 * Klan savaşı motoru (saf: veritabanı ve Discord'a dokunmaz, durum nesnesini değiştirir).
 *
 * Kurallar (docs/para.md "Klan savaşı"):
 * - 3 cephe; her birim bir cephede, ön ya da arka sırada. Ön sırada canlı birim
 *   varken arka sıraya vurulamaz. Arka sıra %70 hasar alır, %85 hasar verir.
 * - Taraflar sırayla oynar (önce saldıran). Sırası gelen tarafın her birimine
 *   sahibi emir verir: saldır (hedef), savun, koru (dost), hazırlan, yetenek.
 *   Emir vermeyenin birimi o tur boş geçer. Birimler hıza göre sırayla çözülür.
 * - Bir cephede tek taraf kalınca cephe onundur. 2 cephe alan kazanır; tur
 *   sınırında cepheler kalan can oranıyla dağıtılır.
 * - Yetenek yalnız Mitik kartlarda (ve onlardan yapılan Paragon'da, %50 güçlü).
 *   Orduda en çok 2 yetenekli birim olur. Şans yok: her sonuç önceden hesaplanabilir.
 */

import { kartGetir } from './kasalar.js';

export const CEPHE_ADLARI = ['Orman', 'Liman', 'Köy'];
export const TUR_SINIRI = 16; // iki tarafın toplam yarım turu (8'er)
export const ENFAZLA_YETENEKLI = 2;
export const SEVIYE_SINIRI = 10;
export const SEVIYE_ARTISI = 0.02;

/** Nadirlik başına güç puanı (atak + savunma). Dar aralık: simülasyonda geniş aralık nadirliği tek belirleyici yaptı. */
const PUAN = {
  siradan: 24, nadir: 25, destansi: 26, efsanevi: 27, mitik: 28,
};
const ARKA_ALINAN = 0.7;
const ARKA_VERILEN = 0.85;
const SAVUN_CARPANI = 1.6;
const HAZIR_CARPANI = 2;

export const YETENEKLER = {
  'kart-bloonarius_elite': { kod: 'kalkan', ad: 'Balon kalkanı', aciklama: 'Aynı cephedeki bir dostu canının %15\'i kadar iyileştirir (bekleme 3 tur).', aktif: true },
  'kart-lych_elite': { kod: 'emme', ad: 'Can emme', aciklama: 'Verdiği hasarın %25\'i kadar iyileşir (kalıcı).', aktif: false },
  'kart-vortex_elite': { kod: 'sersem', ad: 'Sersemletme', aciklama: 'Yarım hasarla vurur; hedef bir sonraki turunda hareket edemez, hazırlığı bozulur (bekleme 4 tur).', aktif: true },
  'kart-dreadbloon_elite': { kod: 'zirh', ad: 'Zırh', aciklama: 'Aldığı ilk vuruşun %80\'ini zırh emer (kalıcı).', aktif: false },
  'kart-phayze_elite': { kod: 'gizlen', ad: 'Görünmezlik', aciklama: 'Vurur ve rakibin iki turu boyunca hedef alınamaz; tarafının hazırlıkları rakipten gizlenir (bekleme 4 tur).', aktif: true },
  'kart-blasta_elite': { kod: 'isi', ad: 'Isı birikimi', aciklama: 'Her turunda ısınır; ısı dolunca cephedeki bütün rakiplere %60 hasarla vurur, sonraki turunu dinlenerek geçirir.', aktif: true },
  'kart-RGB_Balon': { kod: 'renk', ad: 'Renk değişimi', aciklama: 'Atak ya da savunma moduna geçer: puanının %62\'si o yana kayar.', aktif: true },
};

function ozet(kimlik) {
  let h = 2166136261;
  for (const c of kimlik) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Kartın yetenek tanımı: Mitik kartın kendisi ya da Paragon'u. */
export function yetenekBul(kimlik) {
  const kart = kartGetir(kimlik);
  if (!kart) return null;
  const temel = kart.paragon ? kart.temelKimlik : (kart.temelKimlik ?? kimlik);
  const y = YETENEKLER[temel] ?? null;
  return y ? { ...y, guclu: Boolean(kart.paragon) } : null;
}

/** Bir kartın savaş değerleri (seviye dahil). Hız ve atak/savunma oranı karta özgü ve sabittir. */
export function birimDegerleri(kimlik, seviye = 0) {
  const kart = kartGetir(kimlik);
  if (!kart) return null;
  const nadirlik = kart.paragon ? kart.temelNadirlik : kart.nadirlik;
  const puan = (PUAN[nadirlik] ?? 24) + (kart.parlak ? 1 : 0) + (kart.paragon ? 2 : 0);
  const h = ozet(kart.temelKimlik ?? kimlik);
  const oran = 0.35 + ((h % 1000) / 1000) * 0.3; // %35-65 atak
  const carpan = 1 + SEVIYE_ARTISI * Math.min(SEVIYE_SINIRI, seviye);
  const atk = Math.round(puan * oran * carpan * 10) / 10;
  const def = Math.round(puan * (1 - oran) * carpan * 10) / 10;
  return {
    ad: kart.ad,
    nadirlik,
    atk,
    def,
    maxCan: Math.round(100 + 3 * def),
    hiz: 1 + (Math.floor(h / 1000) % 20),
    guc: Math.round((atk + def) * 10) / 10,
    yetenek: yetenekBul(kimlik),
  };
}

const canli = (s, f) => s.birimler.filter((b) => b.can > 0 && (!f || f(b)));
const karsi = (t) => (t === 'saldiran' ? 'savunan' : 'saldiran');

function kaydet(s, metin) {
  s.gunluk.push({ tur: s.tur, metin });
  if (s.gunluk.length > 80) s.gunluk.splice(0, s.gunluk.length - 80);
}

/**
 * Savaşı başlatır. `ordular`: { saldiran: [{maymunId, kart, seviye, sahip, cephe, sira}], savunan: [...] }.
 */
export function savasBaslat(ordular, { simdi = Date.now(), turSuresi }) {
  const s = {
    tur: 1, sira: 'saldiran', sinir: TUR_SINIRI, siraBitis: simdi + turSuresi, birimler: [], emirler: {},
    takviye: { saldiran: 0, savunan: 0 }, takviyeTuru: null, gunluk: [], cepheler: [null, null, null], sayac: 0,
  };
  for (const taraf of ['saldiran', 'savunan']) {
    for (const o of ordular[taraf] ?? []) birimEkle(s, taraf, o);
  }
  kaydet(s, 'Savaş başladı. İlk hamle saldıran klanda.');
  cepheleriDenetle(s);
  return s;
}

export function birimEkle(s, taraf, o) {
  const d = birimDegerleri(o.kart, o.seviye);
  s.sayac += 1;
  const b = {
    id: `b${s.sayac}`, taraf, maymunId: o.maymunId, kart: o.kart, ad: d.ad, nadirlik: d.nadirlik, sahip: String(o.sahip),
    cephe: o.cephe, sira: o.sira === 'arka' ? 'arka' : 'on', atk: d.atk, def: d.def, temelAtk: d.atk, temelDef: d.def,
    can: d.maxCan, maxCan: d.maxCan, hiz: d.hiz, yetenek: d.yetenek,
    savun: false, koru: null, hazir: false, sersem: 0, bekle: 0, zirh: d.yetenek?.kod === 'zirh' ? 1 : 0, isi: 0, gorunmez: 0, mod: null,
  };
  s.birimler.push(b);
  return b;
}

/** Bir tarafın gözünden hedef alınabilen rakipler (aynı cephe). */
export function hedefler(s, b) {
  const rakip = canli(s, (x) => x.taraf !== b.taraf && x.cephe === b.cephe);
  const gorunur = rakip.filter((x) => !x.gorunmez);
  const havuz = gorunur.length ? gorunur : rakip;
  const on = havuz.filter((x) => x.sira === 'on');
  return on.length ? on : havuz;
}

/** Rakibin görebileceği durum: gizlenen tarafın hazırlıkları saklanır. */
export function gorunum(s, bakanTaraf) {
  const gizli = canli(s, (x) => x.taraf !== bakanTaraf && x.yetenek?.kod === 'gizlen' && x.gorunmez > 0).length > 0;
  return {
    ...s,
    emirler: Object.fromEntries(Object.entries(s.emirler).filter(([id]) => s.birimler.find((b) => b.id === id)?.taraf === bakanTaraf)),
    birimler: s.birimler.map((b) => (b.taraf !== bakanTaraf && gizli ? { ...b, hazir: false, isi: 0 } : b)),
  };
}

/** Emir doğrulayıp kaydeder. */
export function emirVer(s, {
  taraf, kullaniciId, birimId, eylem, hedef = null,
}) {
  if (s.bitti) return { ok: false, sebep: 'Savaş bitti.' };
  if (s.sira !== taraf) return { ok: false, sebep: 'Sıra rakipte.' };
  const b = s.birimler.find((x) => x.id === birimId);
  if (!b || b.taraf !== taraf || b.can <= 0) return { ok: false, sebep: 'Birim bulunamadı.' };
  if (b.sahip !== String(kullaniciId)) return { ok: false, sebep: 'Bu birime yalnız onu orduya koyan emir verir.' };
  if (b.sersem > 0) return { ok: false, sebep: 'Birim sersem, bu tur hareket edemez.' };
  if (eylem === 'saldir') {
    if (!hedefler(s, b).some((x) => x.id === hedef)) return { ok: false, sebep: 'Bu hedefe vurulamaz (ön sıra ya da görünmezlik).' };
  } else if (eylem === 'koru') {
    const d = s.birimler.find((x) => x.id === hedef);
    if (!d || d.taraf !== taraf || d.id === b.id || d.can <= 0 || d.cephe !== b.cephe) return { ok: false, sebep: 'Yalnız aynı cephedeki bir dostu koruyabilirsin.' };
  } else if (eylem === 'yetenek') {
    const y = b.yetenek;
    if (!y?.aktif) return { ok: false, sebep: 'Bu birimin kullanılabilir yeteneği yok.' };
    if (b.bekle > 0) return { ok: false, sebep: `Yetenek ${b.bekle} tur sonra hazır.` };
    if (y.kod === 'isi' && b.isi < 1) return { ok: false, sebep: 'Isı henüz dolmadı.' };
    if (y.kod === 'kalkan') {
      const d = s.birimler.find((x) => x.id === hedef);
      if (!d || d.taraf !== taraf || d.can <= 0 || d.cephe !== b.cephe) return { ok: false, sebep: 'Kalkan aynı cephedeki bir dosta verilir.' };
    }
    if ((y.kod === 'sersem' || y.kod === 'gizlen') && !hedefler(s, b).some((x) => x.id === hedef)) return { ok: false, sebep: 'Geçersiz hedef.' };
    if (y.kod === 'renk' && !['atak', 'savunma'].includes(hedef)) return { ok: false, sebep: 'Mod atak ya da savunma olmalı.' };
  } else if (!['savun', 'hazirlan'].includes(eylem)) {
    return { ok: false, sebep: 'Geçersiz eylem.' };
  }
  s.emirler[b.id] = { eylem, hedef };
  return { ok: true };
}

/** Sırası gelen tarafta emir bekleyen birim kalmadıysa tur çözülebilir. `uyeler`: tarafın şu anki üyeleri. */
export function turHazirMi(s, uyeler) {
  const bekleyen = canli(s, (b) => b.taraf === s.sira && b.sersem === 0 && uyeler.has(b.sahip) && !s.emirler[b.id]);
  return bekleyen.length === 0;
}

function vur(s, b, h, carpan = 1) {
  let a = b.atk * carpan * (b.hazir ? HAZIR_CARPANI : 1) * (b.sira === 'arka' ? ARKA_VERILEN : 1);
  if (b.hazir) b.hazir = false;
  const koruyan = h.koru ? s.birimler.find((x) => x.id === h.koru && x.can > 0) : null;
  const g = koruyan ?? h;
  const d = g.def * (g.savun ? SAVUN_CARPANI : 1);
  let x = (a * 60) / (30 + d) * (g.sira === 'arka' ? ARKA_ALINAN : 1);
  if (g.zirh > 0) {
    g.zirh -= 1;
    x *= b.yetenek?.guclu ? 0.1 : 0.2;
  }
  x = Math.round(x * 10) / 10;
  g.can = Math.max(0, Math.round((g.can - x) * 10) / 10);
  if (b.yetenek?.kod === 'emme') b.can = Math.min(b.maxCan, Math.round((b.can + x * (b.yetenek.guclu ? 0.375 : 0.25)) * 10) / 10);
  kaydet(s, `${b.ad} → ${g.ad}${koruyan ? ` (${h.ad} yerine)` : ''}: ${x} hasar${g.can <= 0 ? ', düştü' : ''}.`);
  a = x;
  return a;
}

function cepheleriDenetle(s) {
  for (let c = 0; c < 3; c += 1) {
    if (s.cepheler[c]) continue;
    const sa = canli(s, (b) => b.cephe === c && b.taraf === 'saldiran').length;
    const sv = canli(s, (b) => b.cephe === c && b.taraf === 'savunan').length;
    if (sa > 0 && sv === 0) s.cepheler[c] = 'saldiran';
    else if (sv > 0 && sa === 0) s.cepheler[c] = 'savunan';
    else continue;
    if (s.birimler.some((b) => b.cephe === c)) kaydet(s, `${CEPHE_ADLARI[c]} cephesi ${s.cepheler[c] === 'saldiran' ? 'saldıranın' : 'savunanın'}.`);
  }
  for (const t of ['saldiran', 'savunan']) {
    if (s.cepheler.filter((x) => x === t).length >= 2) return bitir(s, t, 'iki cephe');
  }
  if (canli(s, (b) => b.taraf === 'saldiran').length === 0) return bitir(s, 'savunan', 'ordu kalmadı');
  if (canli(s, (b) => b.taraf === 'savunan').length === 0) return bitir(s, 'saldiran', 'ordu kalmadı');
  return null;
}

function bitir(s, kazanan, neden) {
  s.bitti = true;
  s.kazanan = kazanan;
  s.neden = neden;
  kaydet(s, `Savaş bitti: ${kazanan === 'saldiran' ? 'saldıran' : 'savunan'} klan kazandı (${neden}).`);
  return kazanan;
}

const oran = (s, c, t) => {
  const l = s.birimler.filter((b) => b.cephe === c && b.taraf === t);
  const top = l.reduce((x, b) => x + b.maxCan, 0);
  return top ? l.reduce((x, b) => x + b.can, 0) / top : 0;
};

/** Sırası gelen tarafın emirlerini çözer, sırayı rakibe geçirir. Bitiş varsa `s.kazanan` dolar. */
export function turCoz(s, { simdi = Date.now(), turSuresi }) {
  if (s.bitti) return s;
  const t = s.sira;
  const benim = canli(s, (b) => b.taraf === t).sort((a, b) => b.hiz - a.hiz || a.id.localeCompare(b.id));
  // Kendi turunun başında: önceki savun/koru biter, ısı birikir, bekleme azalır.
  for (const b of benim) {
    b.savun = false;
    b.koru = null;
    if (b.bekle > 0) b.bekle -= 1;
    if (b.yetenek?.kod === 'isi') b.isi = Math.min(1, b.isi + (b.yetenek.guclu ? 0.34 : 0.25));
  }
  for (const b of canli(s, (x) => x.taraf === t)) if (b.gorunmez > 0) b.gorunmez -= 1;

  for (const b of benim) {
    if (b.can <= 0) continue;
    if (b.sersem > 0) {
      b.sersem -= 1;
      kaydet(s, `${b.ad} sersem, turu geçti.`);
      continue;
    }
    const e = s.emirler[b.id];
    if (!e) continue;
    const hedef = s.birimler.find((x) => x.id === e.hedef);
    if (e.eylem === 'saldir') {
      if (hedef?.can > 0 && hedefler(s, b).includes(hedef)) vur(s, b, hedef);
      else {
        const yedek = hedefler(s, b)[0];
        if (yedek) vur(s, b, yedek);
      }
    } else if (e.eylem === 'savun') {
      b.savun = true;
      kaydet(s, `${b.ad} savunmaya geçti.`);
    } else if (e.eylem === 'hazirlan') {
      b.hazir = true;
      kaydet(s, `${b.ad} hazırlanıyor (sonraki saldırısı 2 kat).`);
    } else if (e.eylem === 'koru' && hedef?.can > 0) {
      hedef.koru = b.id;
      kaydet(s, `${b.ad}, ${hedef.ad}'i koruyor.`);
    } else if (e.eylem === 'yetenek') {
      const y = b.yetenek;
      const g = y.guclu ? 1.5 : 1;
      if (y.kod === 'kalkan' && hedef?.can > 0) {
        const art = Math.round(hedef.maxCan * 0.15 * g);
        hedef.can = Math.min(hedef.maxCan, hedef.can + art);
        b.bekle = 3;
        kaydet(s, `${b.ad}, ${hedef.ad}'e kalkan verdi (+${art} can).`);
      } else if (y.kod === 'sersem' && hedef?.can > 0) {
        vur(s, b, hedef, 0.5);
        hedef.sersem = 1;
        hedef.hazir = false;
        b.bekle = y.guclu ? 3 : 4;
      } else if (y.kod === 'gizlen') {
        if (hedef?.can > 0) vur(s, b, hedef);
        b.gorunmez = y.guclu ? 3 : 2;
        b.bekle = 4;
        kaydet(s, `${b.ad} görünmez oldu.`);
      } else if (y.kod === 'isi') {
        for (const r of canli(s, (x) => x.taraf !== t && x.cephe === b.cephe)) vur(s, b, r, 0.6 * g);
        b.isi = 0;
        b.sersem = 1;
      } else if (y.kod === 'renk') {
        const top = b.temelAtk + b.temelDef;
        const pay = y.guclu ? 0.68 : 0.62;
        b.mod = e.hedef;
        b.atk = Math.round(top * (e.hedef === 'atak' ? pay : 1 - pay) * 10) / 10;
        b.def = Math.round((top - b.atk) * 10) / 10;
        kaydet(s, `${b.ad} ${e.hedef} moduna geçti.`);
      }
    }
    if (cepheleriDenetle(s)) break;
  }
  s.emirler = Object.fromEntries(Object.entries(s.emirler).filter(([id]) => s.birimler.find((b) => b.id === id)?.taraf !== t));
  if (!s.bitti) {
    s.tur += 1;
    s.sira = karsi(t);
    s.siraBitis = simdi + turSuresi;
    if (s.tur > s.sinir) sinirdaBitir(s);
  }
  return s;
}

function sinirdaBitir(s) {
  const say = { saldiran: 0, savunan: 0 };
  for (let c = 0; c < 3; c += 1) {
    let sahip = s.cepheler[c];
    if (!sahip) {
      const a = oran(s, c, 'saldiran');
      const v = oran(s, c, 'savunan');
      sahip = a > v ? 'saldiran' : v > a ? 'savunan' : null;
    }
    if (sahip) say[sahip] += 1;
  }
  const toplam = (t) => canli(s, (b) => b.taraf === t).reduce((x, b) => x + b.can, 0)
    / Math.max(1, s.birimler.filter((b) => b.taraf === t).reduce((x, b) => x + b.maxCan, 0));
  let k = say.saldiran > say.savunan ? 'saldiran' : say.savunan > say.saldiran ? 'savunan' : null;
  if (!k) k = toplam('saldiran') > toplam('savunan') ? 'saldiran' : 'savunan';
  bitir(s, k, 'tur sınırı');
}

/** Sırası gelen tarafa takviye: yedek havuzundan bir maymun cepheye girer. Tur başına bir kez. */
export function takviyeGonder(s, taraf, o) {
  if (s.bitti || s.sira !== taraf) return { ok: false, sebep: 'Takviye yalnız kendi sıranda gönderilir.' };
  if (s.takviyeTuru === s.tur) return { ok: false, sebep: 'Bu tur zaten takviye gönderildi.' };
  if (s.birimler.some((b) => b.maymunId === o.maymunId)) return { ok: false, sebep: 'Bu maymun zaten savaşta.' };
  if (s.cepheler[o.cephe]) return { ok: false, sebep: 'Düşmüş cepheye takviye gönderilemez.' };
  if (birimDegerleri(o.kart).yetenek && s.birimler.filter((b) => b.taraf === taraf && b.yetenek).length >= ENFAZLA_YETENEKLI) {
    return { ok: false, sebep: `Orduda en çok ${ENFAZLA_YETENEKLI} yetenekli (Mitik) maymun olabilir.` };
  }
  s.takviyeTuru = s.tur;
  s.takviye[taraf] += 1;
  const b = birimEkle(s, taraf, o);
  kaydet(s, `Takviye: ${b.ad} ${CEPHE_ADLARI[b.cephe]} cephesine girdi.`);
  return { ok: true, birim: b };
}
