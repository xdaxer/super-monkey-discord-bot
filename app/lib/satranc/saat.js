/**
 * Satranç saati. Lichess'in saatinden (scalachess Clock.scala + LagTracker.scala)
 * uyarlandı; birimler santisaniye yerine milisaniye.
 *
 * - Süreyi sunucu tutar: hamlenin süresi sunucu saatiyle ölçülür, istemcinin
 *   söylediği süreye güvenilmez.
 * - Gecikme telafisi kotayla yapılır: her oyuncunun bir kotası vardır, ölçülen
 *   ağ gecikmesi bu kotadan karşılanıp süresine geri verilir. Kota her hamlede
 *   `kotaKazanc` kadar dolar, `kotaTavan`'ı aşamaz. Böylece kötü bağlantılı
 *   oyuncu sürekli süre kaybetmez, "gecikmem var" diyen de sınırsız süre kazanamaz.
 * - Artış yalnız süre bitmeden yapılan hamleye eklenir.
 * - Saat, iki taraf da ilk hamlesini yapana kadar çalışmaz (`baslat`).
 *
 * Saat düz bir nesnedir (JSON'a yazılır); fonksiyonlar kopyasını döner.
 */

export const RENKLER = ['white', 'black'];
export const karsi = (renk) => (renk === 'white' ? 'black' : 'white');

/** Lichess: tahmini toplam süre = başlangıç + 40 × artış (sn). */
export const tahminiToplamSn = (limitSn, artisSn) => limitSn + 40 * artisSn;

/** Lichess hız sınıfları (chess.Speed); eşikler tahmini toplam süreye göre. */
export function hiz(limitSn, artisSn) {
  const t = tahminiToplamSn(limitSn, artisSn);
  if (t < 30) return 'ultraBullet';
  if (t < 180) return 'bullet';
  if (t < 480) return 'blitz';
  if (t < 1500) return 'rapid';
  return 'classical';
}

/** Lichess maxQuotaGainFor: min(100, toplamSn*2/5 + 15) santisaniye; burada ×10 ile ms. */
export const kotaKazanc = (limitSn, artisSn) => Math.min(1000, tahminiToplamSn(limitSn, artisSn) * 4 + 150);

/** Rakip bayrak bildirdiğinde tanınan en büyük tolerans (Lichess: 2 sn). */
export const BAYRAK_TOLERANS_MS = 2000;

export function saatOlustur(limitSn, artisSn) {
  const kazanc = kotaKazanc(limitSn, artisSn);
  const oyuncu = () => ({
    kalan: limitSn * 1000,
    kota: kazanc * 3,
    telafiToplam: 0,
    hamle: 0,
  });
  return {
    limitSn,
    artisSn,
    kotaKazanc: kazanc,
    kotaTavan: kazanc * 7,
    sira: 'white',
    baslangic: null,
    white: oyuncu(),
    black: oyuncu(),
  };
}

const kopya = (s) => ({ ...s, white: { ...s.white }, black: { ...s.black } });

export const calisiyorMu = (s) => s.baslangic !== null;

/** Saati başlatır (sıradaki oyuncunun süresi akmaya başlar). */
export function baslat(s, simdi) {
  if (calisiyorMu(s)) return s;
  return { ...kopya(s), baslangic: simdi };
}

/** Saati durdurur; sıradakinin geçen süresi düşülür (oyun bitince). */
export function durdur(s, simdi) {
  if (!calisiyorMu(s)) return s;
  const y = kopya(s);
  y[y.sira].kalan = Math.max(0, y[y.sira].kalan - Math.max(0, simdi - y.baslangic));
  y.baslangic = null;
  return y;
}

/** O anki kalan süre (ms, negatif olmaz). */
export function kalan(s, renk, simdi) {
  const o = s[renk];
  const akan = s.sira === renk && calisiyorMu(s) ? Math.max(0, simdi - s.baslangic) : 0;
  return Math.max(0, o.kalan - akan);
}

/**
 * Süresi doldu mu. `tolerans`: rakip ya da sunucu bildirdiğinde oyuncunun
 * kotasından en çok 2 sn tanınır; oyuncu kendi bayrağını bildirirse tolerans yok.
 */
export function sureDolduMu(s, renk, simdi, { tolerans = true } = {}) {
  if (s.sira !== renk || !calisiyorMu(s)) return s[renk].kalan <= 0;
  const gecen = Math.max(0, simdi - s.baslangic);
  const pay = tolerans ? Math.min(s[renk].kota, BAYRAK_TOLERANS_MS) : 0;
  return s[renk].kalan <= Math.max(0, gecen - pay);
}

/**
 * Sıradaki oyuncu hamle yaptı. `gecikme`: sunucunun ölçtüğü ağ gecikmesi (ms).
 * Dönüş: `{saat, telafi, sureBitti}`. `sureBitti` true ise hamle süre dolduktan
 * sonra geldi: saat durur, hamle sayılmamalıdır.
 */
export function adim(s, simdi, { gecikme = 0 } = {}) {
  const y = kopya(s);
  const o = y[y.sira];
  if (!calisiyorMu(y)) {
    y.sira = karsi(y.sira);
    return { saat: y, telafi: 0, sureBitti: false };
  }
  const gecen = Math.max(0, simdi - y.baslangic);
  const bildirilen = Math.min(Math.max(0, gecikme), gecen);
  const telafi = Math.min(bildirilen, o.kota);
  o.kota = Math.min(o.kota + y.kotaKazanc - telafi, y.kotaTavan);
  o.telafiToplam += telafi;
  o.hamle += 1;
  const hamleSure = Math.max(0, gecen - telafi);
  if (hamleSure >= o.kalan) {
    o.kalan = 0;
    y.baslangic = null;
    return { saat: y, telafi, sureBitti: true };
  }
  o.kalan = o.kalan - hamleSure + y.artisSn * 1000;
  y.sira = karsi(y.sira);
  y.baslangic = simdi;
  return { saat: y, telafi, sureBitti: false };
}

/** Bot yeniden başladığında: kesinti süresi oyunculardan düşülmesin. */
export function devamEttir(s, simdi) {
  return calisiyorMu(s) ? { ...kopya(s), baslangic: simdi } : s;
}

/** İstemciye giden görünüm. */
export function saatOzeti(s, simdi) {
  return {
    white: kalan(s, 'white', simdi),
    black: kalan(s, 'black', simdi),
    sira: s.sira,
    calisiyor: calisiyorMu(s),
  };
}
