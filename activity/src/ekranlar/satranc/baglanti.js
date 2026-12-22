/**
 * Satranç canlı bağlantısı (app/servisler/satranc.js ile konuşur). Uygulama
 * boyunca tek WebSocket; ekranlar `dinle(fn)` ile olaylara abone olur.
 *
 * Lichess'in istemci soketinden (ui/lib/src/socket.ts) alınanlar:
 * - Onaylı mesaj: hamle `a` kimliğiyle gider, `ack` gelene kadar 1,2 sn'de bir
 *   yeniden yollanır; bağlantı yeniden kurulunca da.
 * - Sürüm: odadan gelen her olay `v` taşır; boşluk görülürse tam durum istenir.
 * - Sekme kapanırken `bye`: sunucu bilerek ayrıldığını bilir (10 sn kuralı).
 * Ayrıca sunucunun pingine (`p`) hemen cevap verilir; sunucu gecikmeyi bundan ölçer.
 */

import { oturumAl, yenidenGirisYap } from '@/lib/api.js';

const dinleyiciler = new Set();
const bekleyenler = new Map(); // a → mesaj
const surumler = new Map(); // oyunId → son v
const izlenen = new Set();
let ws = null;
let hazir = false;
let sonrakiA = 1;
let deneme = 0;
let yenidenSayac = null;
let durum = 'kapali';

function yay(m) {
  for (const f of dinleyiciler) f(m);
}

function durumAyarla(d) {
  durum = d;
  yay({ t: '_durum', d });
}

function hamGonder(m) {
  if (ws?.readyState === 1 && hazir) {
    ws.send(JSON.stringify(m));
    return true;
  }
  return false;
}

function baglan() {
  if (ws && ws.readyState <= 1) return;
  clearTimeout(yenidenSayac);
  durumAyarla('baglaniyor');
  const protokol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${protokol}://${window.location.host}/api/satranc/ws`);
  hazir = false;
  ws.onopen = () => {
    ws.send(JSON.stringify({ t: 'giris', d: { oturum: oturumAl() } }));
  };
  ws.onmessage = async (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.t === 'p') {
      ws.send(JSON.stringify({ t: 'P', d: m.d }));
      return;
    }
    if (m.t === 'giris-hata') {
      await yenidenGirisYap().catch(() => {});
      return;
    }
    if (m.t === 'hazir') {
      hazir = true;
      deneme = 0;
      durumAyarla('acik');
      for (const id of izlenen) hamGonder({ t: 'izle', d: { oyun: id } });
      for (const b of bekleyenler.values()) hamGonder(b);
      yay(m);
      return;
    }
    if (m.t === 'ack') {
      bekleyenler.delete(m.d);
      return;
    }
    if (m.oyun && typeof m.v === 'number') {
      if (m.t === 'oyun') surumler.set(m.oyun, m.v);
      else {
        const once = surumler.get(m.oyun);
        if (once !== undefined && m.v <= once) return;
        if (once !== undefined && m.v > once + 1) {
          hamGonder({ t: 'izle', d: { oyun: m.oyun } });
          return;
        }
        surumler.set(m.oyun, m.v);
      }
    }
    yay(m);
  };
  ws.onclose = () => {
    hazir = false;
    ws = null;
    durumAyarla('kapali');
    if (dinleyiciler.size === 0) return;
    deneme += 1;
    yenidenSayac = setTimeout(baglan, Math.min(8000, 500 * 2 ** Math.min(deneme, 4)));
  };
}

setInterval(() => {
  for (const b of bekleyenler.values()) hamGonder(b);
}, 1200);

window.addEventListener('pagehide', () => hamGonder({ t: 'bye' }));

/** Olaylara abone olur; ilk abonede bağlantı kurulur. Dönüş: aboneliği bırak. */
export function dinle(fn) {
  dinleyiciler.add(fn);
  baglan();
  fn({ t: '_durum', d: durum });
  return () => dinleyiciler.delete(fn);
}

export function izle(oyunId) {
  izlenen.add(oyunId);
  surumler.delete(oyunId);
  hamGonder({ t: 'izle', d: { oyun: oyunId } });
}

export function birak(oyunId) {
  izlenen.delete(oyunId);
  surumler.delete(oyunId);
  hamGonder({ t: 'birak', d: { oyun: oyunId } });
}

/** Onaylı gönderim (hamle). */
export function onayliGonder(t, d) {
  const a = sonrakiA;
  sonrakiA += 1;
  const m = { t, d: { ...d, a } };
  bekleyenler.set(a, m);
  hamGonder(m);
}

/** Onaysız gönderim (pes, beraberlik, bayrak...). Bağlantı yoksa false. */
export const gonder = (t, d) => hamGonder({ t, d });
