/**
 * Satranç oyununun saf kuralları (DB ve ağdan bağımsız). Kurallar `chessops`
 * kütüphanesinden (Lichess'in istemcide kullandığı), oyun akışı Lichess'in
 * round modülünden (Finisher, Drawer, Game.abortable, timeForFirstMove) uyarlandı.
 *
 * Oyun düz bir nesnedir ve JSON olarak saklanır; tahta pozisyonu hamle
 * listesinden yeniden kurulur (`pozisyon`). Değiştiren fonksiyonlar oyunu
 * yerinde günceller ve `{ok, hata?, olay?}` döner.
 *
 * Sonuç sebepleri: mat, pat, yetersiz, tekrar, elli, sure, pes, terk,
 * beraberlik, iptal, ilkHamle.
 */

import { Chess } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { parseUci } from 'chessops/util';

import {
  adim, baslat, calisiyorMu, durdur, hiz, karsi, saatOlustur, sureDolduMu,
} from './saat.js';

/** Lichess timeForFirstMove (turnuva dışı): hıza göre sn. */
const ILK_HAMLE_SN = {
  ultraBullet: 15, bullet: 20, blitz: 25, rapid: 30, classical: 35,
};
/** Lichess Game.maxPlies: sınırsız oyun saldırı yüzeyi olur. */
export const EN_COK_YARIM_HAMLE = 600;

/** İzinli süreler: [başlangıç dk, artış sn]. */
export const SURELER = [[1, 0], [3, 2], [5, 3], [10, 5], [15, 10]];
export const sureGecerliMi = (dk, artis) => SURELER.some(([d, a]) => d === dk && a === artis);

export function oyunOlustur({
  id, beyazId, siyahId, dk, artis, simdi,
}) {
  const oyun = {
    id,
    beyazId,
    siyahId,
    dk,
    artis,
    hiz: hiz(dk * 60, artis),
    durum: 'basladi',
    sonuc: null,
    hamleler: [],
    sanlar: [],
    hamleZamanlari: [],
    saat: saatOlustur(dk * 60, artis),
    olusturma: simdi,
    sonHamle: simdi,
    bitis: null,
    beraberlikTeklifi: null,
    rovans: null,
    blur: { white: 0, black: 0 },
    pozisyonSayilari: {},
  };
  sayaclariKur(oyun);
  return oyun;
}

export const renkOf = (oyun, kullaniciId) => {
  if (oyun.beyazId === kullaniciId) return 'white';
  if (oyun.siyahId === kullaniciId) return 'black';
  return null;
};
export const oyuncuId = (oyun, renk) => (renk === 'white' ? oyun.beyazId : oyun.siyahId);
export const siradaki = (oyun) => (oyun.hamleler.length % 2 === 0 ? 'white' : 'black');
export const bittiMi = (oyun) => oyun.durum === 'bitti';
export const ikisiOynadiMi = (oyun) => oyun.hamleler.length >= 2;
export const iptalEdilebilirMi = (oyun) => !bittiMi(oyun) && oyun.hamleler.length < 2;

/** Hamle listesinden pozisyonu kurar. */
export function pozisyon(oyun) {
  const pos = Chess.default();
  for (const u of oyun.hamleler) pos.play(parseUci(u));
  return pos;
}

/** Üç kez tekrar için pozisyon anahtarı: FEN'in ilk dört alanı (taşlar, sıra, rok, geçerken alma). */
const tekrarAnahtari = (pos) => makeFen(pos.toSetup()).split(' ').slice(0, 4).join(' ');

function bitir(oyun, simdi, kazanan, sebep) {
  oyun.durum = 'bitti';
  oyun.sonuc = { kazanan, sebep };
  oyun.bitis = simdi;
  oyun.saat = durdur(oyun.saat, simdi);
  oyun.beraberlikTeklifi = null;
  return { ok: true, olay: 'bitti' };
}

/** Hamle sonrası kendiliğinden biten durumlar. */
function sonucKontrol(oyun, pos, simdi) {
  const s = pos.outcome();
  if (s) {
    if (s.winner) return bitir(oyun, simdi, s.winner, 'mat');
    return bitir(oyun, simdi, null, pos.isStalemate() ? 'pat' : 'yetersiz');
  }
  if ((oyun.pozisyonSayilari[tekrarAnahtari(pos)] ?? 0) >= 3) return bitir(oyun, simdi, null, 'tekrar');
  if (pos.halfmoves >= 100) return bitir(oyun, simdi, null, 'elli');
  if (oyun.hamleler.length >= EN_COK_YARIM_HAMLE) return bitir(oyun, simdi, null, 'beraberlik');
  return null;
}

/**
 * Hamle. `uci` (ör. "e2e4", terfi "e7e8q"). `gecikme`: sunucunun ölçtüğü ağ
 * gecikmesi; `blur`: oyuncu hamleden önce sekmeden çıktı mı.
 */
export function hamleYap(oyun, {
  kullaniciId, uci, simdi, gecikme = 0, blur = false,
}) {
  if (bittiMi(oyun)) return { ok: false, hata: 'Oyun bitti.' };
  const renk = renkOf(oyun, kullaniciId);
  if (!renk) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
  if (renk !== siradaki(oyun)) return { ok: false, hata: 'Sıra sende değil.' };
  const hamle = typeof uci === 'string' && uci.length <= 5 ? parseUci(uci) : undefined;
  const pos = pozisyon(oyun);
  if (!hamle || !pos.isLegal(hamle)) return { ok: false, hata: 'Geçersiz hamle.' };

  const sonuc = adim(oyun.saat, simdi, { gecikme });
  oyun.saat = sonuc.saat;
  if (sonuc.sureBitti) {
    const kazanan = pos.hasInsufficientMaterial(karsi(renk)) ? null : karsi(renk);
    return bitir(oyun, simdi, kazanan, 'sure');
  }

  const san = makeSan(pos, hamle);
  pos.play(hamle);
  oyun.hamleler.push(uci);
  oyun.sanlar.push(san);
  oyun.hamleZamanlari.push(simdi - oyun.sonHamle);
  oyun.sonHamle = simdi;
  if (blur) oyun.blur[renk] += 1;
  // Rakibin teklifi hamleyle düşmez (Lichess'te de böyle); kendi teklifin düşer.
  if (oyun.beraberlikTeklifi === renk) oyun.beraberlikTeklifi = null;
  const anahtar = tekrarAnahtari(pos);
  oyun.pozisyonSayilari[anahtar] = (oyun.pozisyonSayilari[anahtar] ?? 0) + 1;

  // Saat, iki taraf da ilk hamlesini yapınca başlar (Lichess: StartClock).
  if (oyun.hamleler.length === 2 && !calisiyorMu(oyun.saat)) oyun.saat = baslat(oyun.saat, simdi);

  return sonucKontrol(oyun, pos, simdi) ?? { ok: true, olay: 'hamle', san };
}

/** Bot yeniden başladığında pozisyon sayaçlarını hamlelerden yeniden kurar. */
export function sayaclariKur(oyun) {
  const pos = Chess.default();
  const sayilar = { [tekrarAnahtari(pos)]: 1 };
  for (const u of oyun.hamleler) {
    pos.play(parseUci(u));
    const k = tekrarAnahtari(pos);
    sayilar[k] = (sayilar[k] ?? 0) + 1;
  }
  oyun.pozisyonSayilari = sayilar;
}

export function pesEt(oyun, { kullaniciId, simdi }) {
  if (bittiMi(oyun)) return { ok: false, hata: 'Oyun bitti.' };
  const renk = renkOf(oyun, kullaniciId);
  if (!renk) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
  if (iptalEdilebilirMi(oyun)) return bitir(oyun, simdi, null, 'iptal');
  return bitir(oyun, simdi, karsi(renk), 'pes');
}

export function iptalEt(oyun, { kullaniciId, simdi }) {
  if (!renkOf(oyun, kullaniciId)) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
  if (!iptalEdilebilirMi(oyun)) return { ok: false, hata: 'İlk iki hamleden sonra iptal edilemez.' };
  return bitir(oyun, simdi, null, 'iptal');
}

/** Beraberlik teklifi ya da kabulü. Rakip zaten teklif ettiyse oyun berabere biter. */
export function beraberlik(oyun, { kullaniciId, evet, simdi }) {
  if (bittiMi(oyun)) return { ok: false, hata: 'Oyun bitti.' };
  const renk = renkOf(oyun, kullaniciId);
  if (!renk) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
  if (!ikisiOynadiMi(oyun)) return { ok: false, hata: 'Beraberlik ilk iki hamleden sonra teklif edilir.' };
  if (!evet) {
    if (oyun.beraberlikTeklifi === karsi(renk)) oyun.beraberlikTeklifi = null;
    return { ok: true, olay: 'teklif' };
  }
  if (oyun.beraberlikTeklifi === karsi(renk)) return bitir(oyun, simdi, null, 'beraberlik');
  oyun.beraberlikTeklifi = renk;
  return { ok: true, olay: 'teklif' };
}

/**
 * Süre kontrolü (sunucu tiki ya da bir oyuncunun bildirimi). `bildirenId`
 * süresi biten oyuncunun kendisiyse tolerans tanınmaz.
 */
export function bayrakKontrol(oyun, { simdi, bildirenId = null }) {
  if (bittiMi(oyun)) return null;
  const renk = oyun.saat.sira;
  const tolerans = bildirenId === null || renkOf(oyun, bildirenId) !== renk;
  if (!sureDolduMu(oyun.saat, renk, simdi, { tolerans })) return null;
  // Lichess Finisher.outOfTime: rakip beraberlik teklif etmişse berabere,
  // rakip mat edemeyecek durumdaysa berabere.
  if (oyun.beraberlikTeklifi === karsi(renk)) return bitir(oyun, simdi, null, 'beraberlik');
  const kazanan = pozisyon(oyun).hasInsufficientMaterial(karsi(renk)) ? null : karsi(renk);
  return bitir(oyun, simdi, kazanan, 'sure');
}

/** İlk hamle süresi (ms) doldu mu; dolduysa oyun iptal olur (Lichess: noStart, turnuva dışı). */
export function ilkHamleKontrol(oyun, { simdi }) {
  if (bittiMi(oyun) || ikisiOynadiMi(oyun)) return null;
  if (simdi - oyun.sonHamle < ilkHamleSuresiMs(oyun)) return null;
  return bitir(oyun, simdi, null, 'ilkHamle');
}

export const ilkHamleSuresiMs = (oyun) => ILK_HAMLE_SN[oyun.hiz] * 1000;

/** Rakibi uzun süre kopuk kalan oyuncu zafer ya da beraberlik ister (Lichess: forceResign / forceDraw). */
export function terkSonucu(oyun, { kullaniciId, beraberlikIste = false, simdi }) {
  if (bittiMi(oyun)) return { ok: false, hata: 'Oyun bitti.' };
  const renk = renkOf(oyun, kullaniciId);
  if (!renk) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
  if (beraberlikIste) return bitir(oyun, simdi, null, 'beraberlik');
  return bitir(oyun, simdi, renk, 'terk');
}

/** Oyunun istemciye giden tam görünümü (saat ayrıca eklenir). */
export function oyunOzeti(oyun) {
  return {
    id: oyun.id,
    beyazId: oyun.beyazId,
    siyahId: oyun.siyahId,
    dk: oyun.dk,
    artis: oyun.artis,
    hiz: oyun.hiz,
    durum: oyun.durum,
    sonuc: oyun.sonuc,
    hamleler: oyun.hamleler,
    sanlar: oyun.sanlar,
    fen: makeFen(pozisyon(oyun).toSetup()),
    beraberlikTeklifi: oyun.beraberlikTeklifi,
    rovans: oyun.rovans,
    olusturma: oyun.olusturma,
    sonHamle: oyun.sonHamle,
    ilkHamleSuresi: ikisiOynadiMi(oyun) ? null : ilkHamleSuresiMs(oyun),
  };
}
