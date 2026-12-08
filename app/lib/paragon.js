/**
 * Paragon gücü (2026-11-07, kullanıcı seçimi): Paragon kart kalıcı, devredilemez
 * ve güç veren bir karttır.
 *
 *  - Derece: envanterdeki adet Paragon'un derecesidir (1–100). Elde Paragon
 *    varken aynı karttan her 3 kopya derecesini 1 artırır (lib/birlestirme.js).
 *  - Paragon maymun: kule/kahraman Paragon'u /calis'te çalışır ve sefere gider.
 *    Direnç oranı +1, çalışma ve sefer muzuna nadirliğe ve dereceye göre bonus.
 *    Deneyim ve yükseltme yolları normal kartla ortaktır (lib/maymun.js).
 *  - Boss: her Paragon saldırı hasarına +%1, her ek derece +%0,1 katar (en çok
 *    +%100; lib/boss.js).
 *  - Prestijde silinmez; satılamaz, hediye/takas edilemez, pazara konamaz.
 *
 * Sayılar docs/para.md "Paragon ve birleştirme" bölümüyle birebir aynıdır.
 */

import {
  KARTLAR, kartGetir, NADIRLIKLER, paragonKimlik, paragonMi,
} from './kasalar.js';

export const DERECE_TAVANI = 100;

/**
 * Paragon maymunun direnç oranına eklenen (normal nadirlik oranının üstüne).
 * 2026-11-07'de +3'ten +1'e indi (parlakla aynı): direnç enerji maliyetini de
 * düşürdüğü için muz bonusuyla çarpılıyor, en çok kazanan iki oyuncuda aynı
 * enerjiden ×1,37 muz çıkıyordu; +1 ile ~×1,24.
 */
export const PARAGON_ORAN_EKI = 1;

/**
 * Paragon maymunun kazanç bonusu (yüzde): kaynak kartın nadirliğine göre
 * taban + her ek derece için artış. Derece 100: Sıradan %19,9, Nadir %34,8,
 * Destansı %54,7. Ucuz kopyalı kart ucuz bonus verir.
 */
export const MAYMUN_KAZANC = Object.freeze({
  siradan: { taban: 10, derece: 0.1 },
  nadir: { taban: 15, derece: 0.2 },
  destansi: { taban: 25, derece: 0.3 },
});

/** Boss hasar bonusu (yüzde): Paragon başına, ek derece başına ve tavan. */
export const BOSS_PARAGON_YUZDE = 1;
export const BOSS_DERECE_YUZDE = 0.1;
export const BOSS_TAVAN_YUZDE = 100;

/** Envanterdeki Paragon'un derecesi (yoksa 0). */
export function derece(sahip, kimlik) {
  return Math.min(DERECE_TAVANI, Math.max(0, sahip[kimlik] ?? 0));
}

/** Paragon maymunun çalışma/sefer muzu bonusu (0–1 oran); Paragon maymun değilse 0. */
export function maymunKazanci(kart, d) {
  if (!kart?.paragon || d < 1) return 0;
  const k = MAYMUN_KAZANC[kart.temelNadirlik];
  if (!k) return 0;
  return Math.round((k.taban + k.derece * (Math.min(d, DERECE_TAVANI) - 1)) * 10) / 1000;
}

/** Boss hasar bonusu (yüzde, en çok BOSS_TAVAN_YUZDE): her Paragon + ek dereceleri. */
export function bossBonusuYuzde(sahip) {
  let yuzde = 0;
  for (const k of KARTLAR) {
    const d = derece(sahip, paragonKimlik(k.kimlik));
    if (d > 0) yuzde += BOSS_PARAGON_YUZDE + BOSS_DERECE_YUZDE * (d - 1);
  }
  return Math.min(BOSS_TAVAN_YUZDE, Math.round(yuzde * 10) / 10);
}

/**
 * Envanterdeki Paragonların özeti (Activity ve komutlar için):
 * [{ kimlik, ad, derece, temelNadirlik, maymunYuzde }]. `maymunMu` (lib/maymun.js)
 * verilirse balon Paragonlarının maymun bonusu gösterilmez.
 */
export function paragonlar(sahip, maymunMu = () => true) {
  return KARTLAR
    .map((k) => kartGetir(paragonKimlik(k.kimlik)))
    .filter((p) => derece(sahip, p.kimlik) > 0)
    .map((p) => {
      const d = derece(sahip, p.kimlik);
      const kazanc = maymunMu(p.kimlik) ? maymunKazanci(p, d) : 0;
      return {
        kimlik: p.kimlik,
        ad: p.ad,
        derece: d,
        temelNadirlik: p.temelNadirlik,
        temelNadirlikAd: NADIRLIKLER[p.temelNadirlik].ad,
        maymunYuzde: kazanc > 0 ? Math.round(kazanc * 1000) / 10 : null,
      };
    });
}

export { paragonMi };
