/**
 * /envanter goster görünümü: OwO'nun `zoo` düzeninden esinlenildi — her
 * nadirlik bir satır grubu, kartlar emoji + küçük üst simge sayı, sahip
 * olunmayanlar ❔⁰⁰; altta koleksiyon puanı ve nadirlik başına sayım.
 * Saf fonksiyonlar: emoji çözücü dışarıdan verilir.
 */

import {
  KART_NADIRLIKLERI, kartDegeri, kartGetir, KARTLAR, NADIRLIK_SIRASI, NADIRLIKLER, PARAGON, paragonKimlik, parlakKimlik,
} from './kasalar.js';

const KUCUK = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
/** Bir satırdaki kart sayısı; sonraki satırlar girintiyle hizalanır. */
export const SATIR_BASINA = 7;
/** Girinti: nadirlik simgesi + boşluk genişliğinde görünmez karakterler. */
const GIRINTI = '⠀⠀⠀ ';
export const BOS = '❔';
/** Parlak kart sahibi olunan hücrenin sayısının yanındaki işaret. */
export const PARLAK_ISARETI = '✨';

/** 12 → "¹²"; `basamak` kadar sıfırla doldurur (OwO'daki gibi hizalı sütunlar). */
export function kucukSayi(sayi, basamak = String(sayi).length) {
  return String(Math.max(0, Math.trunc(sayi))).padStart(basamak, '0').split('').map((r) => KUCUK[r]).join('');
}

/** Nadirlik baş harfi (OwO'nun C-/U-/R- sayımı gibi). */
export const KISALTMA = {
  paragon: 'P', mitik: 'M', efsanevi: 'E', destansi: 'D', nadir: 'N', siradan: 'S',
};

/**
 * Kart ızgarası: her nadirlik için `simge   kart¹ kart⁰ …` satırları.
 * @param {Record<string, number>} sahip envanter (kimlik → adet)
 * @param {(kart: object) => string} emoji
 */
export function kartIzgarasi(sahip, emoji) {
  const enBuyuk = Math.max(0, ...KARTLAR.map((k) => sahip[k.kimlik] ?? 0));
  const basamak = Math.max(2, String(enBuyuk).length);

  const gruplar = NADIRLIK_SIRASI.map((nadirlik) => {
    const hucreler = KARTLAR.filter((k) => k.nadirlik === nadirlik).map((k) => {
      const n = sahip[k.kimlik] ?? 0;
      const parlak = sahip[parlakKimlik(k.kimlik)] ?? 0;
      const paragon = sahip[paragonKimlik(k.kimlik)] ?? 0;
      // Sayı normal kopyaları gösterir (birleştirmeye girenler); ✨ parlak sürümü olduğunu belirtir.
      // Yalnız Paragon sürümü olan kart da "var" sayılır (aşağıda Paragon satırında görünür).
      return `${n + parlak + paragon > 0 ? emoji(k) : BOS}${kucukSayi(n, basamak)}${parlak > 0 ? PARLAK_ISARETI : ''}`;
    });
    return satirDiz(NADIRLIKLER[nadirlik].simge, hucreler);
  });
  // Paragon satırı yalnız sahip olunan Paragonları gösterir (63 boş hücre ızgarayı ikiye katlamasın).
  const paragonlar = KARTLAR
    .map((k) => kartGetir(paragonKimlik(k.kimlik)))
    .filter((p) => (sahip[p.kimlik] ?? 0) > 0)
    .map((p) => `${emoji(p)}${kucukSayi(sahip[p.kimlik], basamak)}`);
  if (paragonlar.length > 0) gruplar.push(satirDiz(NADIRLIKLER[PARAGON].simge, paragonlar));
  return gruplar.join('\n');
}

function satirDiz(simge, hucreler) {
  const satirlar = [];
  for (let i = 0; i < hucreler.length; i += SATIR_BASINA) satirlar.push(hucreler.slice(i, i + SATIR_BASINA).join(' '));
  return `${simge}   ${satirlar.join(`\n${GIRINTI}`)}`;
}

/** Koleksiyon puanı (kartların toplam satış değeri; parlak 5, Paragon 3 katıyla) ve "P-0, M-0, E-1, …" sayımı. */
export function puanSatiri(sahip) {
  let puan = 0;
  const sayim = Object.fromEntries(KART_NADIRLIKLERI.map((n) => [n, 0]));
  for (const [kimlik, n] of Object.entries(sahip)) {
    const k = kartGetir(kimlik);
    if (!k) continue;
    puan += n * kartDegeri(k);
    sayim[k.nadirlik] += n;
  }
  const dizi = [...KART_NADIRLIKLERI].reverse().map((n) => `${KISALTMA[n]}-${sayim[n]}`).join(', ');
  return { puan, sayim, metin: dizi };
}
