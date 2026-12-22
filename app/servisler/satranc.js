/**
 * Satranç sunucusu: davetler, süren oyunlar ve canlı bağlantı (WebSocket).
 * Kurallar lib/satranc/'tadır; burası oyunları bellekte tutar, her değişikliği
 * DB'ye yazar ve bağlı istemcilere yayar. Yapı Lichess'in round modülünden
 * uyarlandı (RoundAsyncActor, RoundSocket, lila-ws):
 *
 * - Oyun başına tek "oda". Mesaj işleyicileri eşzamanlıdır (içinde await yok),
 *   bu yüzden bir oyunun mesajları sırayla işlenir; yarış durumu çıkmaz.
 * - Gecikme sunucuda ölçülür: her bağlantıya 2 sn'de bir ping gider, dönüş
 *   süresinin yarısının ortalaması saatin gecikme telafisine verilir. İstemcinin
 *   bildirdiği gecikmeye güvenilmez.
 * - Hamle onaylıdır: istemci `a` kimliğiyle yollar, onay (`ack`) gelene kadar
 *   yeniden yollar. Aynı hamle iki kez gelirse yalnız onaylanır.
 * - Odaya giden her olay artan bir sürüm (`v`) taşır; istemci boşluk görürse
 *   tam durumu yeniden ister (`izle`).
 * - Kopma: iki taraf da oynadıktan sonra bir oyuncu kopar, rakibi bağlıysa
 *   taban 30 sn × hız çarpanı (blitz 2, rapid 4) sonra rakibe "zafer iste"
 *   hakkı doğar. Sekmeyi bilerek kapatana (`bye`) 10 sn.
 *
 * Protokol (JSON): istemci → `{t, d}`, sunucu → `{t, oyun?, v?, d}`.
 *   giris {oturum} → hazir {ben}      izle {oyun} → oyun {tam durum}
 *   hamle {oyun, u, ply, a, b}         → ack {a} + odaya hamle
 *   pes | iptal {oyun}  beraberlik {oyun, evet}  zafer {oyun, beraberlik?}
 *   bayrak {oyun}  rovans {oyun, evet}  birak {oyun}  bye  P {z}
 *   sunucu ayrıca: p {z} (ping), lobi (davet listesi değişti), hata {sebep}
 */

import { randomBytes } from 'node:crypto';

import { WebSocketServer } from 'ws';

import {
  bayrakKontrol, beraberlik, bittiMi, hamleYap, ikisiOynadiMi, ilkHamleKontrol, iptalEt, oyunOlustur, oyunOzeti,
  pesEt, renkOf, sayaclariKur, sureGecerliMi, terkSonucu,
} from '../lib/satranc/oyun.js';
import { devamEttir, karsi, saatOzeti } from '../lib/satranc/saat.js';
import { uyeOzeti } from '../web/gorsel.js';

export const WS_YOLU = '/api/satranc/ws';
export const DAVET_SURE_MS = 10 * 60_000;
const KOPMA_TABAN_MS = 30_000;
const BILEREK_KOPMA_MS = 10_000;
const KOPMA_CARPAN = {
  ultraBullet: 1, bullet: 1, blitz: 2, rapid: 4, classical: 10,
};
const PING_MS = 2000;
const OLU_BAGLANTI_MS = 12_000;
const TIK_MS = 500;
const MESAJ_SINIRI = 30; // saniyede
const GIDEN_DAVET_SINIRI = 5;
const SON_OYUN_SAYISI = 10;

let aktif = null;
/** Çalışan servis (web rotaları kullanır); kurulmadıysa null. */
export const satrancServisi = () => aktif;

/**
 * @param {object} o
 * @param {import('node:sqlite').DatabaseSync} o.db
 * @param {string} o.guildId
 * @param {{dogrula(belirtec: string|null): string|null}} o.oturumlar
 */
export function satrancKur({
  db, guildId, oturumlar, client = null, logger = console, simdi = () => Date.now(), zamanlayici = true,
}) {
  /** oyunId → oda */
  const odalar = new Map();
  /** kullaniciId → Set<bağlantı> */
  const kullaniciBaglantilari = new Map();

  const guild = () => client?.guilds?.cache?.get(guildId) ?? null;
  const oyuncu = (id) => uyeOzeti(guild(), id);

  // ── Kalıcılık ───────────────────────────────────────────────────────────

  const kaydetSorgu = db.prepare(`INSERT INTO satranc_oyunlari (id, guild_id, beyaz_id, siyah_id, durum, veri, olusturma, bitis)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET durum = excluded.durum, veri = excluded.veri, bitis = excluded.bitis`);
  function kaydet(oyun) {
    kaydetSorgu.run(oyun.id, guildId, oyun.beyazId, oyun.siyahId, oyun.durum, JSON.stringify(oyun), oyun.olusturma, oyun.bitis);
  }

  function odaAc(oyun) {
    const oda = {
      oyun,
      v: 0,
      izleyiciler: new Set(),
      cevrimdisi: { white: oyun.olusturma, black: oyun.olusturma },
      bilerek: { white: false, black: false },
      terk: null,
    };
    odalar.set(oyun.id, oda);
    return oda;
  }

  // Bot yeniden başladıysa süren oyunlar kaldığı yerden sürer; kesinti süresi saatten düşülmez.
  for (const satir of db.prepare("SELECT veri FROM satranc_oyunlari WHERE guild_id = ? AND durum = 'basladi'").all(guildId)) {
    try {
      const oyun = JSON.parse(satir.veri);
      oyun.saat = devamEttir(oyun.saat, simdi());
      if (!ikisiOynadiMi(oyun)) oyun.sonHamle = simdi();
      sayaclariKur(oyun);
      odaAc(oyun);
    } catch (e) {
      logger.error('Satranç: oyun yüklenemedi:', e.message);
    }
  }

  // ── Yayın ───────────────────────────────────────────────────────────────

  function gonder(b, mesaj) {
    if (b.ws.readyState === 1) b.ws.send(JSON.stringify(mesaj));
  }

  function kullaniciyaGonder(kullaniciId, mesaj) {
    for (const b of kullaniciBaglantilari.get(kullaniciId) ?? []) gonder(b, mesaj);
  }

  function odayaYay(oda, t, d) {
    oda.v += 1;
    const mesaj = JSON.stringify({
      t, oyun: oda.oyun.id, v: oda.v, d,
    });
    for (const b of oda.izleyiciler) if (b.ws.readyState === 1) b.ws.send(mesaj);
  }

  function tamDurum(oda) {
    const { oyun } = oda;
    return {
      ...oyunOzeti(oyun),
      saat: saatOzeti(oyun.saat, simdi()),
      oyuncular: { white: oyuncu(oyun.beyazId), black: oyuncu(oyun.siyahId) },
      terk: terkGorunumu(oda),
      cevrimici: { white: cevrimiciMi(oda, 'white'), black: cevrimiciMi(oda, 'black') },
      zaman: simdi(),
    };
  }

  function tamDurumGonder(b, oda) {
    gonder(b, {
      t: 'oyun', oyun: oda.oyun.id, v: oda.v, d: tamDurum(oda),
    });
  }

  /** Durum değişti (hamle dışı): odaya tam durum yay. */
  function durumYay(oda) {
    odayaYay(oda, 'durum', tamDurum(oda));
  }

  function oyunBitti(oda) {
    kaydet(oda.oyun);
    oda.terk = null;
    durumYay(oda);
  }

  // ── Varlık ve kopma ─────────────────────────────────────────────────────

  function cevrimiciMi(oda, renk) {
    const id = renk === 'white' ? oda.oyun.beyazId : oda.oyun.siyahId;
    for (const b of oda.izleyiciler) if (b.kullaniciId === id) return true;
    return false;
  }

  function varlikGuncelle(oda) {
    for (const renk of ['white', 'black']) {
      const on = cevrimiciMi(oda, renk);
      if (on) {
        oda.cevrimdisi[renk] = null;
        oda.bilerek[renk] = false;
      } else {
        oda.cevrimdisi[renk] ??= simdi();
      }
    }
  }

  function kopmaSuresi(oda, renk) {
    return oda.bilerek[renk] ? BILEREK_KOPMA_MS : KOPMA_TABAN_MS * (KOPMA_CARPAN[oda.oyun.hiz] ?? 1);
  }

  /** Kopuk oyuncu ve rakibinin zafer isteyebileceği ana kalan süre; yoksa null. */
  function terkHesapla(oda) {
    const { oyun } = oda;
    if (bittiMi(oyun) || !ikisiOynadiMi(oyun)) return null;
    for (const renk of ['white', 'black']) {
      const since = oda.cevrimdisi[renk];
      if (since === null || !cevrimiciMi(oda, karsi(renk))) continue;
      const son = since + kopmaSuresi(oda, renk);
      // Kısa kopmalar (5 sn altı) gösterilmez (Lichess showMillisToGone).
      if (!oda.bilerek[renk] && simdi() - since < 5000) continue;
      return { renk, son };
    }
    return null;
  }

  const terkGorunumu = (oda) => (oda.terk ? { renk: oda.terk.renk, kalan: Math.max(0, oda.terk.son - simdi()) } : null);

  function terkGuncelle(oda) {
    const yeni = terkHesapla(oda);
    const eski = oda.terk;
    const degisti = (yeni?.renk ?? null) !== (eski?.renk ?? null) || (yeni && eski && Math.abs(yeni.son - eski.son) > 1000);
    oda.terk = yeni;
    if (degisti) odayaYay(oda, 'terk', terkGorunumu(oda));
  }

  // ── Mesaj işleme ────────────────────────────────────────────────────────

  function odaBul(b, oyunId) {
    const oda = typeof oyunId === 'string' ? odalar.get(oyunId) : null;
    if (oda) return oda;
    gonder(b, { t: 'hata', d: { sebep: 'Oyun bulunamadı ya da bitti.', oyun: oyunId } });
    return null;
  }

  function izle(b, oyunId) {
    if (typeof oyunId !== 'string' || oyunId.length > 20) return;
    const oda = odalar.get(oyunId);
    if (!oda) {
      // Biten oyun: DB'den salt okunur görünüm.
      const satir = db.prepare('SELECT veri FROM satranc_oyunlari WHERE id = ? AND guild_id = ?').get(oyunId, guildId);
      if (!satir) {
        gonder(b, { t: 'hata', d: { sebep: 'Oyun bulunamadı.', oyun: oyunId } });
        return;
      }
      const oyun = JSON.parse(satir.veri);
      gonder(b, {
        t: 'oyun',
        oyun: oyunId,
        v: 0,
        d: {
          ...oyunOzeti(oyun),
          saat: saatOzeti(oyun.saat, simdi()),
          oyuncular: { white: oyuncu(oyun.beyazId), black: oyuncu(oyun.siyahId) },
          terk: null,
          cevrimici: { white: false, black: false },
          zaman: simdi(),
        },
      });
      return;
    }
    if (!oda.izleyiciler.has(b)) {
      const once = { white: cevrimiciMi(oda, 'white'), black: cevrimiciMi(oda, 'black') };
      oda.izleyiciler.add(b);
      b.izledikleri.add(oyunId);
      varlikGuncelle(oda);
      tamDurumGonder(b, oda);
      if (renkOf(oda.oyun, b.kullaniciId)) varlikYay(oda, once);
      terkGuncelle(oda);
    } else {
      tamDurumGonder(b, oda);
    }
  }

  function varlikYay(oda, once) {
    const simdiki = { white: cevrimiciMi(oda, 'white'), black: cevrimiciMi(oda, 'black') };
    if (simdiki.white !== once.white || simdiki.black !== once.black) odayaYay(oda, 'cevrimici', simdiki);
  }

  function birak(b, oyunId) {
    const oda = odalar.get(oyunId);
    b.izledikleri.delete(oyunId);
    if (!oda || !oda.izleyiciler.has(b)) return;
    const once = { white: cevrimiciMi(oda, 'white'), black: cevrimiciMi(oda, 'black') };
    oda.izleyiciler.delete(b);
    varlikGuncelle(oda);
    varlikYay(oda, once);
    terkGuncelle(oda);
  }

  function hamle(b, d) {
    const oda = odaBul(b, d?.oyun);
    if (!oda) return;
    const { oyun } = oda;
    const ply = Number(d.ply);
    const a = d.a;
    // Yeniden gönderim: hamle zaten işlendiyse yalnız onayla.
    if (Number.isInteger(ply) && ply < oyun.hamleler.length && oyun.hamleler[ply] === d.u) {
      gonder(b, { t: 'ack', d: a });
      return;
    }
    if (ply !== oyun.hamleler.length || bittiMi(oyun)) {
      gonder(b, { t: 'ack', d: a });
      tamDurumGonder(b, oda);
      return;
    }
    const s = hamleYap(oyun, {
      kullaniciId: b.kullaniciId, uci: d.u, simdi: simdi(), gecikme: b.gecikme, blur: d.b === 1,
    });
    gonder(b, { t: 'ack', d: a });
    if (!s.ok) {
      gonder(b, { t: 'hata', d: { sebep: s.hata, oyun: oyun.id } });
      tamDurumGonder(b, oda);
      return;
    }
    kaydet(oyun);
    if (oyun.sonuc?.sebep === 'sure' && oyun.hamleler.length === ply) {
      // Hamle süre dolduktan sonra geldi: sayılmadı.
      oyunBitti(oda);
      return;
    }
    odayaYay(oda, 'hamle', {
      u: d.u,
      san: oyun.sanlar.at(-1),
      ply,
      saat: saatOzeti(oyun.saat, simdi()),
      beraberlikTeklifi: oyun.beraberlikTeklifi,
      durum: oyun.durum,
      sonuc: oyun.sonuc,
      sonHamle: oyun.sonHamle,
      ilkHamleSuresi: oyunOzeti(oyun).ilkHamleSuresi,
      zaman: simdi(),
    });
    if (bittiMi(oyun)) oda.terk = null;
  }

  /** Durumu değiştiren basit eylemler (pes, iptal, beraberlik, zafer). */
  function eylem(b, d, f) {
    const oda = odaBul(b, d?.oyun);
    if (!oda) return;
    const s = f(oda);
    if (!s) return;
    if (!s.ok) {
      gonder(b, { t: 'hata', d: { sebep: s.hata, oyun: oda.oyun.id } });
      return;
    }
    if (bittiMi(oda.oyun)) oyunBitti(oda);
    else {
      kaydet(oda.oyun);
      durumYay(oda);
    }
  }

  function zafer(b, d) {
    eylem(b, d, (oda) => {
      const renk = renkOf(oda.oyun, b.kullaniciId);
      if (!renk) return { ok: false, hata: 'Bu oyunda oyuncu değilsin.' };
      const t = terkHesapla(oda);
      if (!t || t.renk !== karsi(renk) || simdi() < t.son) return { ok: false, hata: 'Rakibin henüz oyundan ayrılmış sayılmıyor.' };
      return terkSonucu(oda.oyun, { kullaniciId: b.kullaniciId, beraberlikIste: d.beraberlik === true, simdi: simdi() });
    });
  }

  function rovans(b, d) {
    const oda = odaBul(b, d?.oyun);
    if (!oda) return;
    const { oyun } = oda;
    const renk = renkOf(oyun, b.kullaniciId);
    if (!renk || !bittiMi(oyun) || oyun.rovansOyun) return;
    if (!d.evet) {
      oyun.rovans = null;
      kaydet(oyun);
      durumYay(oda);
      return;
    }
    if (oyun.rovans === karsi(renk)) {
      if (suren(oyun.beyazId) || suren(oyun.siyahId)) {
        gonder(b, { t: 'hata', d: { sebep: 'Oyunculardan birinin süren bir oyunu var.', oyun: oyun.id } });
        return;
      }
      const yeni = oyunBaslat({
        beyazId: oyun.siyahId, siyahId: oyun.beyazId, dk: oyun.dk, artis: oyun.artis,
      });
      oyun.rovans = null;
      oyun.rovansOyun = yeni.id;
      kaydet(oyun);
      odayaYay(oda, 'rovans', { yeni: yeni.id });
      return;
    }
    oyun.rovans = renk;
    kaydet(oyun);
    durumYay(oda);
  }

  function mesajIsle(b, ham) {
    let m;
    try {
      m = JSON.parse(ham);
    } catch {
      return;
    }
    if (!m || typeof m.t !== 'string') return;
    const d = m.d ?? {};
    if (m.t === 'P') {
      const rtt = simdi() - Number(d.z);
      if (rtt >= 0 && rtt < 10_000) b.gecikme = b.gecikme === null ? rtt / 2 : b.gecikme * 0.7 + (rtt / 2) * 0.3;
      b.sonCevap = simdi();
      return;
    }
    if (!b.kullaniciId) {
      if (m.t !== 'giris') return;
      const id = oturumlar.dogrula(typeof d.oturum === 'string' ? d.oturum : null);
      if (!id) {
        gonder(b, { t: 'giris-hata', d: {} });
        b.ws.close(4001, 'oturum');
        return;
      }
      b.kullaniciId = id;
      if (!kullaniciBaglantilari.has(id)) kullaniciBaglantilari.set(id, new Set());
      kullaniciBaglantilari.get(id).add(b);
      gonder(b, { t: 'hazir', d: { ben: id } });
      return;
    }
    const simdiZ = simdi();
    switch (m.t) {
      case 'izle': return izle(b, d.oyun);
      case 'birak': return birak(b, d.oyun);
      case 'hamle': return hamle(b, d);
      case 'pes': return eylem(b, d, (oda) => pesEt(oda.oyun, { kullaniciId: b.kullaniciId, simdi: simdiZ }));
      case 'iptal': return eylem(b, d, (oda) => iptalEt(oda.oyun, { kullaniciId: b.kullaniciId, simdi: simdiZ }));
      case 'beraberlik': return eylem(b, d, (oda) => beraberlik(oda.oyun, { kullaniciId: b.kullaniciId, evet: d.evet === true, simdi: simdiZ }));
      case 'bayrak': return eylem(b, d, (oda) => bayrakKontrol(oda.oyun, { simdi: simdiZ, bildirenId: b.kullaniciId }));
      case 'zafer': return zafer(b, d);
      case 'rovans': return rovans(b, d);
      case 'bye':
        for (const id of b.izledikleri) {
          const oda = odalar.get(id);
          const renk = oda && renkOf(oda.oyun, b.kullaniciId);
          if (renk) oda.bilerek[renk] = true;
        }
        return undefined;
      default: return undefined;
    }
  }

  function baglantiKapandi(b) {
    for (const id of [...b.izledikleri]) birak(b, id);
    const set = kullaniciBaglantilari.get(b.kullaniciId);
    set?.delete(b);
    if (set?.size === 0) kullaniciBaglantilari.delete(b.kullaniciId);
  }

  // ── WebSocket ───────────────────────────────────────────────────────────

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const baglantilar = new Set();

  wss.on('connection', (ws) => {
    const b = {
      ws, kullaniciId: null, gecikme: null, izledikleri: new Set(), sonCevap: simdi(), mesajSayisi: 0, pencere: simdi(),
    };
    baglantilar.add(b);
    ws.on('message', (veri) => {
      const z = simdi();
      if (z - b.pencere > 1000) {
        b.pencere = z;
        b.mesajSayisi = 0;
      }
      b.mesajSayisi += 1;
      if (b.mesajSayisi > MESAJ_SINIRI) {
        ws.close(4008, 'hiz');
        return;
      }
      try {
        mesajIsle(b, veri.toString());
      } catch (e) {
        logger.error('Satranç mesajı işlenemedi:', e);
      }
    });
    ws.on('close', () => {
      baglantilar.delete(b);
      baglantiKapandi(b);
    });
    ws.on('error', () => {});
  });

  /** http sunucusunun 'upgrade' olayı; yol bizim değilse soketi kapatır. */
  function upgrade(istek, soket, bas) {
    const yol = new URL(istek.url, 'http://yerel').pathname;
    if (yol !== WS_YOLU) {
      soket.destroy();
      return;
    }
    wss.handleUpgrade(istek, soket, bas, (ws) => wss.emit('connection', ws, istek));
  }

  // ── Zamanlayıcılar ──────────────────────────────────────────────────────

  function tik() {
    const z = simdi();
    for (const oda of odalar.values()) {
      const { oyun } = oda;
      if (!bittiMi(oyun)) {
        const s = bayrakKontrol(oyun, { simdi: z }) ?? ilkHamleKontrol(oyun, { simdi: z });
        if (s?.ok) oyunBitti(oda);
        else terkGuncelle(oda);
      }
      // Biten oyunun odası, rövanş için 10 dk açık kalır.
      if (bittiMi(oyun) && z - oyun.bitis > 10 * 60_000) {
        for (const b of oda.izleyiciler) b.izledikleri.delete(oyun.id);
        odalar.delete(oyun.id);
      }
    }
    davetleriTemizle(z);
  }

  function pingAt() {
    const z = simdi();
    for (const b of baglantilar) {
      if (z - b.sonCevap > OLU_BAGLANTI_MS) {
        b.ws.terminate();
        continue;
      }
      gonder(b, { t: 'p', d: { z } });
    }
  }

  const sayaclar = zamanlayici ? [setInterval(tik, TIK_MS), setInterval(pingAt, PING_MS)] : [];
  for (const s of sayaclar) s.unref?.();

  // ── Davetler ve lobi ────────────────────────────────────────────────────

  function suren(kullaniciId) {
    for (const oda of odalar.values()) if (!bittiMi(oda.oyun) && renkOf(oda.oyun, kullaniciId)) return oda.oyun;
    return null;
  }

  function oyunBaslat({
    beyazId, siyahId, dk, artis,
  }) {
    let id;
    do id = randomBytes(6).toString('base64url'); while (odalar.has(id));
    const oyun = oyunOlustur({
      id, beyazId, siyahId, dk, artis, simdi: simdi(),
    });
    kaydet(oyun);
    odaAc(oyun);
    for (const k of [beyazId, siyahId]) kullaniciyaGonder(k, { t: 'basladi', d: { oyun: id } });
    return oyun;
  }

  const davetSatiri = (r) => ({
    id: r.id,
    gonderen: oyuncu(r.gonderen_id),
    alan: oyuncu(r.alan_id),
    dk: r.dk,
    artis: r.artis,
    renk: r.renk,
    olusturma: r.olusturma,
    bitis: r.olusturma + DAVET_SURE_MS,
  });

  function davetleriTemizle(z) {
    const eski = db.prepare('SELECT gonderen_id, alan_id FROM satranc_davetleri WHERE guild_id = ? AND olusturma < ?')
      .all(guildId, z - DAVET_SURE_MS);
    if (eski.length === 0) return;
    db.prepare('DELETE FROM satranc_davetleri WHERE guild_id = ? AND olusturma < ?').run(guildId, z - DAVET_SURE_MS);
    for (const r of eski) for (const k of [r.gonderen_id, r.alan_id]) kullaniciyaGonder(k, { t: 'lobi', d: {} });
  }

  function davetAc({
    gonderenId, alanId, dk, artis, renk = 'rastgele',
  }) {
    if (gonderenId === alanId) return { ok: false, hata: 'Kendini davet edemezsin.' };
    if (!sureGecerliMi(dk, artis)) return { ok: false, hata: 'Bu süre seçeneği yok.' };
    if (!['rastgele', 'beyaz', 'siyah'].includes(renk)) return { ok: false, hata: 'Geçersiz renk.' };
    if (suren(gonderenId)) return { ok: false, hata: 'Süren bir oyunun var; önce onu bitir.' };
    const giden = db.prepare('SELECT COUNT(*) AS n FROM satranc_davetleri WHERE guild_id = ? AND gonderen_id = ?').get(guildId, gonderenId).n;
    if (giden >= GIDEN_DAVET_SINIRI) return { ok: false, hata: `En çok ${GIDEN_DAVET_SINIRI} bekleyen davetin olabilir.` };
    const ayni = db.prepare('SELECT id FROM satranc_davetleri WHERE guild_id = ? AND gonderen_id = ? AND alan_id = ?').get(guildId, gonderenId, alanId);
    if (ayni) return { ok: false, hata: 'Bu üyeye zaten bekleyen bir davetin var.' };
    const r = db.prepare(`INSERT INTO satranc_davetleri (guild_id, gonderen_id, alan_id, dk, artis, renk, olusturma)
      VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`).get(guildId, gonderenId, alanId, dk, artis, renk, simdi());
    kullaniciyaGonder(alanId, { t: 'lobi', d: {} });
    return { ok: true, davet: davetSatiri(r) };
  }

  const davetGetir = (id) => db.prepare('SELECT * FROM satranc_davetleri WHERE id = ? AND guild_id = ?').get(id, guildId);
  const davetSil = (r) => {
    db.prepare('DELETE FROM satranc_davetleri WHERE id = ?').run(r.id);
    for (const k of [r.gonderen_id, r.alan_id]) kullaniciyaGonder(k, { t: 'lobi', d: {} });
  };

  function davetKabul({ id, kullaniciId, rastgele = Math.random }) {
    const r = davetGetir(id);
    if (!r || r.alan_id !== kullaniciId) return { ok: false, hata: 'Bu davet artık geçerli değil.' };
    if (simdi() - r.olusturma > DAVET_SURE_MS) {
      davetSil(r);
      return { ok: false, hata: 'Davetin süresi dolmuş.' };
    }
    if (suren(kullaniciId)) return { ok: false, hata: 'Süren bir oyunun var; önce onu bitir.' };
    if (suren(r.gonderen_id)) return { ok: false, hata: 'Davet edenin şu an süren bir oyunu var.' };
    const gonderenBeyaz = r.renk === 'beyaz' || (r.renk === 'rastgele' && rastgele() < 0.5);
    davetSil(r);
    const oyun = oyunBaslat({
      beyazId: gonderenBeyaz ? r.gonderen_id : r.alan_id,
      siyahId: gonderenBeyaz ? r.alan_id : r.gonderen_id,
      dk: r.dk,
      artis: r.artis,
    });
    return { ok: true, oyun: oyun.id };
  }

  /** Reddet (alan) ya da geri çek (gönderen). */
  function davetKapat({ id, kullaniciId }) {
    const r = davetGetir(id);
    if (!r || (r.alan_id !== kullaniciId && r.gonderen_id !== kullaniciId)) return { ok: false, hata: 'Bu davet artık geçerli değil.' };
    davetSil(r);
    return { ok: true };
  }

  function lobi(kullaniciId) {
    const z = simdi();
    const davetler = db.prepare('SELECT * FROM satranc_davetleri WHERE guild_id = ? AND (gonderen_id = ? OR alan_id = ?) AND olusturma >= ? ORDER BY id DESC')
      .all(guildId, kullaniciId, kullaniciId, z - DAVET_SURE_MS);
    const oyunOzetiKisa = (oyun) => ({
      id: oyun.id,
      beyaz: oyuncu(oyun.beyazId),
      siyah: oyuncu(oyun.siyahId),
      dk: oyun.dk,
      artis: oyun.artis,
      durum: oyun.durum,
      sonuc: oyun.sonuc,
      hamle: oyun.hamleler.length,
      bitis: oyun.bitis,
    });
    const surenler = [...odalar.values()].filter((o) => !bittiMi(o.oyun)).map((o) => o.oyun);
    const son = db.prepare(`SELECT veri FROM satranc_oyunlari WHERE guild_id = ? AND durum = 'bitti' AND (beyaz_id = ? OR siyah_id = ?)
      ORDER BY bitis DESC LIMIT ?`).all(guildId, kullaniciId, kullaniciId, SON_OYUN_SAYISI).map((s) => JSON.parse(s.veri));
    return {
      gelen: davetler.filter((r) => r.alan_id === kullaniciId).map(davetSatiri),
      giden: davetler.filter((r) => r.gonderen_id === kullaniciId).map(davetSatiri),
      benim: surenler.filter((o) => renkOf(o, kullaniciId)).map(oyunOzetiKisa),
      canli: surenler.filter((o) => !renkOf(o, kullaniciId)).slice(0, 10).map(oyunOzetiKisa),
      son: son.map(oyunOzetiKisa),
      simdi: z,
    };
  }

  function durdur() {
    for (const s of sayaclar) clearInterval(s);
    for (const b of baglantilar) b.ws.terminate();
    wss.close();
    if (aktif === servis) aktif = null;
  }

  const servis = {
    upgrade, davetAc, davetKabul, davetKapat, lobi, suren, durdur, tik,
    /** Testler için. */
    _odalar: odalar,
    _mesajIsle: mesajIsle,
  };
  aktif = servis;
  return servis;
}
