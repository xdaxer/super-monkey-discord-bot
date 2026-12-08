import {
  Bomb, CircleDot, Club, Flag, Coins, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Diamond, Gem, Heart, Layers, Spade, Banana,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { KartGorsel, Sekmeler, Tutar, sayi } from './ortak.jsx';
import { tamRastgele, useDemo } from './durum.js';

/* ---------- Ortak bahis girişi ---------- */
function Bahis({ deger, degisti, kilit }) {
  const bakiye = useDemo((s) => s.bakiye);
  const ayarla = (n) => degisti(String(Math.max(1, Math.min(Math.floor(n), Math.floor(bakiye)))));
  return (
    <div className="dm-bahis">
      <label className="dm-ust-etiket" htmlFor="dm-bahis">Bahis</label>
      <div className="dm-satir-girdi">
        <input id="dm-bahis" className="dm-girdi dm-mono" inputMode="numeric" value={deger} disabled={kilit} onChange={(e) => degisti(e.target.value.replace(/\D/g, ''))} />
        <button type="button" className="dm-dugme dm-kucuk" disabled={kilit} onClick={() => ayarla(Number(deger) / 2)}>½</button>
        <button type="button" className="dm-dugme dm-kucuk" disabled={kilit} onClick={() => ayarla(Number(deger) * 2)}>×2</button>
        <button type="button" className="dm-dugme dm-kucuk" disabled={kilit} onClick={() => ayarla(bakiye)}>Hepsi</button>
      </div>
    </div>
  );
}
const gecerli = (b) => Number(b) >= 1;

/* ---------- Yazı tura ---------- */
function YaziTura() {
  const [bahis, setBahis] = useState('500');
  const [secim, setSecim] = useState('yazi');
  const [durum, setDurum] = useState({ donuyor: false, sonuc: null, aci: 0 });
  const at = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    const yazi = Math.random() < 0.5;
    const kazandi = (secim === 'yazi') === yazi;
    setDurum((d) => ({ donuyor: true, sonuc: null, aci: d.aci + 1800 + (yazi ? 0 : 180) - (d.aci % 360) }));
    setTimeout(() => {
      useDemo.getState().bahisOde(kazandi ? b * 2 : 0, `Yazı tura: ${kazandi ? 'kazandın' : 'kaybettin'}`, b);
      setDurum((d) => ({ ...d, donuyor: false, sonuc: { kazandi, yazi, b } }));
    }, 1300);
  };
  return (
    <div className="dm-oyun">
      <div className="dm-madeni-sahne"><div className="dm-madeni" style={{ transform: `rotateY(${durum.aci}deg)` }}><span className="dm-madeni-yuz"><Banana /></span><span className="dm-madeni-yuz dm-madeni-arka">T</span></div></div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={durum.donuyor} />
        <div className="dm-grup" role="radiogroup" aria-label="Seçim">
          {[['yazi', 'Yazı'], ['tura', 'Tura']].map(([k, ad]) => <button key={k} type="button" role="radio" aria-checked={secim === k} className={`dm-dugme ${secim === k ? 'dm-dugme-ana' : ''}`} onClick={() => setSecim(k)}>{ad}</button>)}
        </div>
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={durum.donuyor} onClick={at}>{durum.donuyor ? 'Dönüyor' : 'Madeni parayı at'}</button>
        <p className="dm-sonuc" aria-live="polite">{durum.sonuc ? (durum.sonuc.kazandi ? <>Kazandın: <Tutar n={durum.sonuc.b} isaret className="dm-art" /></> : <>Kaybettin: <Tutar n={-durum.sonuc.b} isaret className="dm-eksi" /></>) : <span className="dm-soluk">Kazanırsan bahsin ikiye katlanır.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- Zar ---------- */
const ZARLAR = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];
function Zar() {
  const [bahis, setBahis] = useState('500');
  const [z, setZ] = useState({ ben: [1, 1], kasa: [1, 1], donuyor: false, sonuc: null });
  const at = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    setZ((x) => ({ ...x, donuyor: true, sonuc: null }));
    const iv = setInterval(() => setZ((x) => ({ ...x, ben: [tamRastgele(1, 6), tamRastgele(1, 6)], kasa: [tamRastgele(1, 6), tamRastgele(1, 6)] })), 90);
    setTimeout(() => {
      clearInterval(iv);
      const ben = [tamRastgele(1, 6), tamRastgele(1, 6)]; const kasa = [tamRastgele(1, 6), tamRastgele(1, 6)];
      const a = ben[0] + ben[1]; const k = kasa[0] + kasa[1];
      const kod = a > k ? 'k' : a < k ? 'y' : 'b';
      useDemo.getState().bahisOde(kod === 'k' ? b * 2 : kod === 'b' ? b : 0, `Zar: ${kod === 'k' ? 'kazandın' : kod === 'b' ? 'berabere' : 'kaybettin'}`, b);
      setZ({ ben, kasa, donuyor: false, sonuc: { kod, b } });
    }, 1100);
  };
  const El = ({ ad, v }) => (<div className="dm-zar-el"><span className="dm-ust-etiket">{ad}</span><div>{v.map((d, i) => { const Z = ZARLAR[d - 1]; return <Z key={i} className="dm-zar" />; })}</div><b className="dm-mono">{v[0] + v[1]}</b></div>);
  return (
    <div className="dm-oyun">
      <div className="dm-zar-sahne"><El ad="Sen" v={z.ben} /><span className="dm-soluk">karşı</span><El ad="Kurpiyer" v={z.kasa} /></div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={z.donuyor} />
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={z.donuyor} onClick={at}>Zarları at</button>
        <p className="dm-sonuc" aria-live="polite">{z.sonuc ? (z.sonuc.kod === 'k' ? <>Kazandın: <Tutar n={z.sonuc.b} isaret className="dm-art" /></> : z.sonuc.kod === 'b' ? 'Berabere, bahsin iade edildi.' : <>Kaybettin: <Tutar n={-z.sonuc.b} isaret className="dm-eksi" /></>) : <span className="dm-soluk">Toplamı yüksek olan kazanır, beraberlikte iade.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- Slot ---------- */
const SLOT_KARTLAR = ['kart-dart_monkey', 'kart-wizard', 'kart-super_monkey', 'kart-quincy', 'kart-ddt', 'kart-bloonarius'];
function Slot() {
  const [bahis, setBahis] = useState('500');
  const [makara, setMakara] = useState([0, 1, 2]);
  const [durum, setDurum] = useState({ donuyor: false, sonuc: null });
  const zaman = useRef([]);
  useEffect(() => () => zaman.current.forEach(clearInterval), []);
  const cevir = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    setDurum({ donuyor: true, sonuc: null });
    const son = [0, 1, 2].map(() => (Math.random() < 0.12 ? 5 : tamRastgele(0, 4)));
    const durdu = [false, false, false];
    const iv = setInterval(() => setMakara((m) => m.map((v, i) => (durdu[i] ? son[i] : tamRastgele(0, 5)))), 80);
    zaman.current.push(iv);
    [700, 1100, 1500].forEach((t, i) => setTimeout(() => {
      durdu[i] = true;
      setMakara((m) => { const y = [...m]; y[i] = son[i]; return y; });
      if (i === 2) { clearInterval(iv); bitir(son, b); }
    }, t));
  };
  const bitir = (s, b) => {
    const [x, y, z] = s;
    let carpan = 0;
    if (x === y && y === z) carpan = x === 5 ? 25 : 8;
    else if (x === y || y === z || x === z) carpan = 1.5;
    useDemo.getState().bahisOde(Math.round(b * carpan), `Slot: ${carpan ? `${carpan}x` : 'kaybettin'}`, b);
    setDurum({ donuyor: false, sonuc: { carpan, b } });
  };
  return (
    <div className="dm-oyun">
      <div className="dm-slot">
        {makara.map((m, i) => <div key={i} className={`dm-slot-makara ${durum.donuyor ? 'dm-slot-doner' : ''}`}><KartGorsel kimlik={SLOT_KARTLAR[m]} boyut={72} /></div>)}
      </div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={durum.donuyor} />
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={durum.donuyor} onClick={cevir}>{durum.donuyor ? 'Dönüyor' : 'Çevir'}</button>
        <p className="dm-sonuc" aria-live="polite">{durum.sonuc ? (durum.sonuc.carpan ? <>Kazandın ({durum.sonuc.carpan}x): <Tutar n={Math.round(durum.sonuc.b * durum.sonuc.carpan - durum.sonuc.b)} isaret className="dm-art" /></> : <>Kaybettin: <Tutar n={-durum.sonuc.b} isaret className="dm-eksi" /></>) : <span className="dm-soluk">Üç aynı: 8x, üç Bloonarius: 25x, iki aynı: 1,5x.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- Mines ---------- */
const KARE = 25;
function Mines() {
  const [bahis, setBahis] = useState('500');
  const [mayin, setMayin] = useState(3);
  const [oyun, setOyun] = useState(null);
  const carpan = (acik, m) => { let c = 1; for (let k = 0; k < acik; k += 1) c *= (KARE - k) / (KARE - m - k); return c * 0.97; };
  const basla = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    const m = new Set(); while (m.size < mayin) m.add(tamRastgele(0, KARE - 1));
    setOyun({ b, m, acik: new Set(), bitti: null });
  };
  const ac = (i) => {
    if (!oyun || oyun.bitti || oyun.acik.has(i)) return;
    if (oyun.m.has(i)) { useDemo.getState().bahisOde(0, 'Mines: mayına bastın', oyun.b); setOyun({ ...oyun, acik: new Set([...oyun.acik, i]), bitti: 'kaybetti' }); return; }
    const acik = new Set([...oyun.acik, i]);
    if (acik.size === KARE - mayin) { const t = Math.round(oyun.b * carpan(acik.size, mayin)); useDemo.getState().bahisOde(t, 'Mines: hepsi açıldı', oyun.b); setOyun({ ...oyun, acik, bitti: 'kazandi', t }); } else setOyun({ ...oyun, acik });
  };
  const cek = () => { const t = Math.round(oyun.b * carpan(oyun.acik.size, mayin)); useDemo.getState().bahisOde(t, 'Mines: çekildi', oyun.b); setOyun({ ...oyun, bitti: 'kazandi', t }); };
  const aktif = oyun && !oyun.bitti;
  const guncel = oyun ? carpan(oyun.acik.size, mayin) : 1;
  return (
    <div className="dm-oyun">
      <div className="dm-mines" aria-label="Mayın tarlası">
        {Array.from({ length: KARE }, (_, i) => {
          const a = oyun?.acik.has(i); const goster = oyun?.bitti && oyun.m.has(i);
          return <button key={i} type="button" disabled={!aktif || a} onClick={() => ac(i)} className={`dm-kare ${a && !oyun.m.has(i) ? 'dm-kare-guvenli' : ''} ${(a || goster) && oyun.m.has(i) ? 'dm-kare-mayin' : ''}`} aria-label={`Kare ${i + 1}`}>{(a || goster) ? (oyun.m.has(i) ? <Bomb /> : <Gem />) : null}</button>;
        })}
      </div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={aktif} />
        <label className="dm-ust-etiket" htmlFor="dm-mayin">Mayın sayısı: <b className="dm-mono">{mayin}</b></label>
        <input id="dm-mayin" type="range" min="1" max="10" value={mayin} disabled={aktif} onChange={(e) => setMayin(Number(e.target.value))} className="dm-aralik" />
        {aktif
          ? <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={oyun.acik.size === 0} onClick={cek}>Çek <Tutar n={Math.round(oyun.b * guncel)} /></button>
          : <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" onClick={basla}>Oyuna başla</button>}
        <p className="dm-sonuc" aria-live="polite">{aktif ? <>Çarpan <b className="dm-mono">×{sayi(guncel, 2)}</b></> : oyun?.bitti === 'kaybetti' ? <span className="dm-eksi">Mayına bastın.</span> : oyun?.bitti === 'kazandi' ? <>Çekildi: <Tutar n={oyun.t} className="dm-art" /></> : <span className="dm-soluk">Güvenli kareleri aç, istediğin an çek.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- Blackjack ---------- */
const TAKIM = [Spade, Heart, Diamond, Club];
const DEGERLER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const deste = () => { const d = []; for (let t = 0; t < 4; t += 1) for (let v = 0; v < 13; v += 1) d.push({ t, v }); return d.sort(() => Math.random() - 0.5); };
const puan = (el) => { let t = 0; let as = 0; for (const k of el) { if (k.v === 0) { as += 1; t += 11; } else t += Math.min(10, k.v + 1); } while (t > 21 && as) { t -= 10; as -= 1; } return t; };
function Kagit({ k, gizli }) {
  if (gizli) return <div className="dm-iskambil dm-iskambil-gizli" />;
  const T = TAKIM[k.t];
  return <div className={`dm-iskambil ${k.t === 1 || k.t === 2 ? 'dm-kirmizi' : ''}`}><b>{DEGERLER[k.v]}</b><T aria-hidden /></div>;
}
function Blackjack() {
  const [bahis, setBahis] = useState('500');
  const [o, setO] = useState(null);
  const basla = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    const d = deste(); const ben = [d.pop(), d.pop()]; const kasa = [d.pop(), d.pop()];
    const yeni = { d, ben, kasa, b, bitti: null };
    if (puan(ben) === 21) return bitir({ ...yeni }, 'blackjack');
    setO(yeni);
  };
  const bitir = (x, kod) => {
    const carpan = { blackjack: 2.5, kazandi: 2, berabere: 1, kaybetti: 0 }[kod];
    useDemo.getState().bahisOde(Math.round(x.b * carpan), `Blackjack: ${kod}`, x.b);
    setO({ ...x, bitti: kod });
  };
  const cek = () => {
    const d = [...o.d]; const ben = [...o.ben, d.pop()];
    if (puan(ben) > 21) return bitir({ ...o, d, ben }, 'kaybetti');
    return setO({ ...o, d, ben });
  };
  const dur = () => {
    const d = [...o.d]; const kasa = [...o.kasa];
    while (puan(kasa) < 17) kasa.push(d.pop());
    const a = puan(o.ben); const k = puan(kasa);
    bitir({ ...o, d, kasa }, k > 21 || a > k ? 'kazandi' : a === k ? 'berabere' : 'kaybetti');
  };
  const aktif = o && !o.bitti;
  const ad = { blackjack: 'Blackjack, 3:2 ödeme', kazandi: 'Kazandın', berabere: 'Berabere, iade', kaybetti: 'Kaybettin' };
  return (
    <div className="dm-oyun">
      <div className="dm-masa">
        <div><span className="dm-ust-etiket">Kurpiyer {o && !aktif ? <b className="dm-mono">{puan(o.kasa)}</b> : ''}</span><div className="dm-el">{o ? o.kasa.map((k, i) => <Kagit key={i} k={k} gizli={aktif && i === 1} />) : <div className="dm-iskambil dm-iskambil-bos" />}</div></div>
        <div><span className="dm-ust-etiket">Sen {o ? <b className="dm-mono">{puan(o.ben)}</b> : ''}</span><div className="dm-el">{o ? o.ben.map((k, i) => <Kagit key={i} k={k} />) : <div className="dm-iskambil dm-iskambil-bos" />}</div></div>
      </div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={aktif} />
        {aktif
          ? <div className="dm-grup"><button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" onClick={cek}>Kart çek</button><button type="button" className="dm-dugme dm-buyuk" onClick={dur}>Dur</button></div>
          : <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" onClick={basla}>Dağıt</button>}
        <p className="dm-sonuc" aria-live="polite">{o?.bitti ? <b className={o.bitti === 'kaybetti' ? 'dm-eksi' : o.bitti === 'berabere' ? '' : 'dm-art'}>{ad[o.bitti]}</b> : <span className="dm-soluk">21'e en yakın el kazanır. Kurpiyer 17'de durur.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- Rulet ---------- */
const KIRMIZI = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const RENK_AD = (n) => (n === 0 ? 'yeşil' : KIRMIZI.has(n) ? 'kırmızı' : 'siyah');
const RULET_BAHIS = [
  { k: 'kirmizi', ad: 'Kırmızı', c: 2, kazan: (n) => n > 0 && KIRMIZI.has(n) },
  { k: 'siyah', ad: 'Siyah', c: 2, kazan: (n) => n > 0 && !KIRMIZI.has(n) },
  { k: 'tek', ad: 'Tek', c: 2, kazan: (n) => n > 0 && n % 2 === 1 },
  { k: 'cift', ad: 'Çift', c: 2, kazan: (n) => n > 0 && n % 2 === 0 },
  { k: 'a', ad: '1 - 12', c: 3, kazan: (n) => n >= 1 && n <= 12 },
  { k: 'b', ad: '13 - 24', c: 3, kazan: (n) => n >= 13 && n <= 24 },
  { k: 'c', ad: '25 - 36', c: 3, kazan: (n) => n >= 25 },
  { k: 'sifir', ad: 'Sıfır', c: 36, kazan: (n) => n === 0 },
];
function Rulet() {
  const [bahis, setBahis] = useState('500');
  const [secim, setSecim] = useState('kirmizi');
  const [d, setD] = useState({ doner: false, sayi: null, aci: 0, sonuc: null });
  const [gecmis, setGecmis] = useState([]);
  const cevir = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    const n = tamRastgele(0, 36); const t = RULET_BAHIS.find((x) => x.k === secim); const kazandi = t.kazan(n);
    setD((x) => ({ ...x, doner: true, sonuc: null, aci: x.aci + 1440 + n * (360 / 37) - (x.aci % 360) }));
    setTimeout(() => {
      useDemo.getState().bahisOde(kazandi ? b * t.c : 0, `Rulet ${n} (${RENK_AD(n)}): ${kazandi ? 'kazandın' : 'kaybettin'}`, b);
      setD((x) => ({ ...x, doner: false, sayi: n, sonuc: { kazandi, b, c: t.c } })); setGecmis((g) => [n, ...g].slice(0, 12));
    }, 2200);
  };
  return (
    <div className="dm-oyun">
      <div className="dm-rulet-sahne">
        <div className="dm-rulet-kap">
          <div className="dm-rulet" style={{ transform: `rotate(${-d.aci}deg)` }}>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 30}deg)` }} />)}</div>
          <div className={`dm-rulet-sonuc dm-rulet-${d.sayi === null ? 'yok' : RENK_AD(d.sayi)}`}>{d.doner ? '…' : d.sayi ?? '—'}</div>
        </div>
        <ul className="dm-gecmis-top">{gecmis.map((n, i) => <li key={i} className={`dm-rulet-${RENK_AD(n)} dm-mono`}>{n}</li>)}</ul>
      </div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={d.doner} />
        <div className="dm-grup" role="radiogroup" aria-label="Bahis türü">{RULET_BAHIS.map((x) => <button key={x.k} type="button" role="radio" aria-checked={secim === x.k} className={`dm-dugme dm-kucuk ${secim === x.k ? 'dm-dugme-ana' : ''}`} onClick={() => setSecim(x.k)}>{x.ad} <span className="dm-mono">{x.c}x</span></button>)}</div>
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={d.doner} onClick={cevir}>{d.doner ? 'Dönüyor' : 'Çarkı çevir'}</button>
        <p className="dm-sonuc" aria-live="polite">{d.sonuc ? (d.sonuc.kazandi ? <>Kazandın ({d.sonuc.c}x): <Tutar n={d.sonuc.b * (d.sonuc.c - 1)} isaret className="dm-art" /></> : <>Kaybettin: <Tutar n={-d.sonuc.b} isaret className="dm-eksi" /></>) : <span className="dm-soluk">Avrupa ruleti: 0 - 36.</span>}</p>
      </div>
    </div>
  );
}

/* ---------- At yarışı (BTD maymunları yarışır) ---------- */
const YARISCILAR = [['kart-dart_monkey', 'Dart', 2.5], ['kart-super_monkey', 'Süper', 3.5], ['kart-ninja', 'Ninja', 4], ['kart-wizard', 'Büyücü', 5.5], ['kart-ddt', 'D.D.T.', 8]];
function AtYarisi() {
  const [bahis, setBahis] = useState('500');
  const [secim, setSecim] = useState(0);
  const [pist, setPist] = useState([0, 0, 0, 0, 0]);
  const [durum, setDurum] = useState({ kosuyor: false, sonuc: null });
  const zaman = useRef(null);
  useEffect(() => () => clearInterval(zaman.current), []);
  const basla = () => {
    const b = Number(bahis);
    if (!gecerli(bahis) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    setDurum({ kosuyor: true, sonuc: null }); setPist([0, 0, 0, 0, 0]);
    const guc = YARISCILAR.map((y) => 1 / y[2] + 0.05);
    zaman.current = setInterval(() => {
      setPist((p) => {
        const y = p.map((v, i) => v + Math.random() * guc[i] * 2.4);
        const bitis = y.findIndex((v) => v >= 100);
        if (bitis !== -1) {
          clearInterval(zaman.current);
          const en = y.indexOf(Math.max(...y)); const kazandi = en === secim;
          useDemo.getState().bahisOde(kazandi ? Math.round(b * YARISCILAR[secim][2]) : 0, `At yarışı: ${YARISCILAR[en][1]} kazandı`, b);
          setDurum({ kosuyor: false, sonuc: { kazandi, en, b, c: YARISCILAR[secim][2] } });
        }
        return y.map((v) => Math.min(100, v));
      });
    }, 120);
  };
  return (
    <div className="dm-oyun">
      <div className="dm-pist" aria-label="Yarış pisti">
        {YARISCILAR.map(([k, ad, c], i) => (
          <div key={k} className={`dm-serit ${secim === i ? 'dm-serit-secili' : ''}`}>
            <span className="dm-serit-ad dm-mono">{ad}</span>
            <div className="dm-serit-yol"><span className="dm-yarisci" style={{ left: `${pist[i] * 0.88}%` }}><KartGorsel kimlik={k} boyut={36} /></span><i className="dm-bitis" /></div>
            <span className="dm-mono dm-soluk">{c}x</span>
          </div>
        ))}
      </div>
      <div className="dm-oyun-yan">
        <Bahis deger={bahis} degisti={setBahis} kilit={durum.kosuyor} />
        <div className="dm-grup" role="radiogroup" aria-label="Yarışçı">{YARISCILAR.map(([, ad], i) => <button key={ad} type="button" role="radio" aria-checked={secim === i} disabled={durum.kosuyor} className={`dm-dugme dm-kucuk ${secim === i ? 'dm-dugme-ana' : ''}`} onClick={() => setSecim(i)}>{ad}</button>)}</div>
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={durum.kosuyor} onClick={basla}>{durum.kosuyor ? 'Yarış sürüyor' : 'Yarışı başlat'}</button>
        <p className="dm-sonuc" aria-live="polite">{durum.sonuc ? <>{YARISCILAR[durum.sonuc.en][1]} kazandı. {durum.sonuc.kazandi ? <>Kazancın: <Tutar n={Math.round(durum.sonuc.b * (durum.sonuc.c - 1))} isaret className="dm-art" /></> : <>Kaybettin: <Tutar n={-durum.sonuc.b} isaret className="dm-eksi" /></>}</> : <span className="dm-soluk">Bir maymun seç. Oranı yüksek olan yavaş ama büyük öder.</span>}</p>
      </div>
    </div>
  );
}

const OYUNLAR = [
  { deger: 'yazitura', ad: 'Yazı tura', ikon: Coins, Bilesen: YaziTura },
  { deger: 'zar', ad: 'Zar', ikon: Dice5, Bilesen: Zar },
  { deger: 'slot', ad: 'Slot', ikon: Layers, Bilesen: Slot },
  { deger: 'mines', ad: 'Mines', ikon: Bomb, Bilesen: Mines },
  { deger: 'blackjack', ad: 'Blackjack', ikon: Spade, Bilesen: Blackjack },
  { deger: 'rulet', ad: 'Rulet', ikon: CircleDot, Bilesen: Rulet },
  { deger: 'yaris', ad: 'At yarışı', ikon: Flag, Bilesen: AtYarisi },
];

export default function Kumarhane() {
  const [oyun, setOyun] = useState('yazitura');
  const O = OYUNLAR.find((x) => x.deger === oyun).Bilesen;
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={OYUNLAR} deger={oyun} degisti={setOyun} />
      <section className="dm-kutu"><O key={oyun} /></section>
      <p className="dm-dipnot dm-soluk">Sahte muzla oynanan demo oyunlardır. Gerçek para ya da gerçek ödül yoktur.</p>
    </div>
  );
}
