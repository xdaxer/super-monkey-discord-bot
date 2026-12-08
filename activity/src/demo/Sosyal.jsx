import { ArrowLeftRight, Grid3x3, Swords } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { KartGorsel, KartKaro, Sekmeler, Tutar } from './ortak.jsx';
import { nesne, tamRastgele, temelKartlar, useDemo } from './durum.js';

const RAKIPLER = ['Eylül', 'Kerem', 'Ece', 'Baran', 'Mina'];

function Duello() {
  const [rakip, setRakip] = useState(RAKIPLER[0]);
  const [bahis, setBahis] = useState('1000');
  const [durum, setDurum] = useState({ doner: false, ben: 0, o: 0, sonuc: null });
  const [gecmis, setGecmis] = useState([]);
  const baslat = () => {
    const b = Number(bahis);
    if (!(b >= 1) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari');
    setDurum({ doner: true, ben: 0, o: 0, sonuc: null });
    const iv = setInterval(() => setDurum((d) => ({ ...d, ben: tamRastgele(1, 100), o: tamRastgele(1, 100) })), 70);
    setTimeout(() => {
      clearInterval(iv);
      const ben = tamRastgele(1, 100); const o = tamRastgele(1, 100);
      const kazandi = ben > o; const berabere = ben === o;
      useDemo.getState().bahisOde(kazandi ? Math.round(b * 1.9) : berabere ? b : 0, `Düello: ${rakip}`, b);
      setDurum({ doner: false, ben, o, sonuc: berabere ? 'berabere' : kazandi ? 'kazandi' : 'kaybetti', b });
      setGecmis((g) => [{ id: Date.now(), rakip, ben, o, sonuc: berabere ? 'berabere' : kazandi ? 'kazandi' : 'kaybetti', b }, ...g].slice(0, 5));
    }, 1200);
  };
  return (
    <div className="dm-iki">
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Meydan oku</h2></header>
        <div className="dm-rakipler" role="radiogroup" aria-label="Rakip">
          {RAKIPLER.map((r) => <button key={r} type="button" role="radio" aria-checked={rakip === r} className={`dm-rakip ${rakip === r ? 'dm-rakip-secili' : ''}`} onClick={() => setRakip(r)}><Avatar uye={{ ad: r }} boyut={36} />{r}</button>)}
        </div>
        <div className="dm-satir-girdi dm-bosluk"><input className="dm-girdi dm-mono" inputMode="numeric" value={bahis} onChange={(e) => setBahis(e.target.value.replace(/\D/g, ''))} aria-label="Bahis" /><button type="button" className="dm-dugme dm-dugme-ana" disabled={durum.doner} onClick={baslat}><Swords />Düelloya gir</button></div>
        <div className="dm-duello" aria-live="polite">
          <div><span className="dm-ust-etiket">Sen</span><b className="dm-dev-orta2 dm-mono">{durum.ben || '—'}</b></div>
          <span className="dm-soluk">karşı</span>
          <div><span className="dm-ust-etiket">{rakip}</span><b className="dm-dev-orta2 dm-mono">{durum.o || '—'}</b></div>
        </div>
        <p className="dm-sonuc">{durum.sonuc === 'kazandi' ? <>Kazandın: <Tutar n={Math.round(durum.b * 0.9)} isaret className="dm-art" /></> : durum.sonuc === 'kaybetti' ? <>Kaybettin: <Tutar n={-durum.b} isaret className="dm-eksi" /></> : durum.sonuc === 'berabere' ? 'Berabere, bahis iade.' : <span className="dm-soluk">Yüksek sayı atan kazanır (1 - 100).</span>}</p>
      </section>
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Geçmiş</h2></header>
        {gecmis.length === 0 && <p className="dm-bos">Henüz düello yok.</p>}
        <ul className="dm-liste dm-liste-2">{gecmis.map((g) => <li key={g.id}><span className="dm-liste-metin">{g.rakip}: <b className="dm-mono">{g.ben}</b> - <b className="dm-mono">{g.o}</b></span><span className={g.sonuc === 'kazandi' ? 'dm-art' : g.sonuc === 'kaybetti' ? 'dm-eksi' : 'dm-soluk'}>{{ kazandi: 'Kazandın', kaybetti: 'Kaybettin', berabere: 'Berabere' }[g.sonuc]}</span></li>)}</ul>
      </section>
    </div>
  );
}

/* ---------- XOX ---------- */
const HATLAR = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const kazanan = (t) => { for (const [a, b, c] of HATLAR) if (t[a] && t[a] === t[b] && t[a] === t[c]) return t[a]; return t.every(Boolean) ? 'b' : null; };
function minimax(t, oyuncu) {
  const k = kazanan(t);
  if (k === 'O') return 1; if (k === 'X') return -1; if (k === 'b') return 0;
  const skorlar = t.map((h, i) => (h ? null : minimax(t.map((v, j) => (j === i ? oyuncu : v)), oyuncu === 'O' ? 'X' : 'O')));
  const gecerliSkor = skorlar.filter((x) => x !== null);
  return oyuncu === 'O' ? Math.max(...gecerliSkor) : Math.min(...gecerliSkor);
}
function aiHamle(t) {
  if (Math.random() < 0.25) { const bos = t.map((h, i) => (h ? null : i)).filter((x) => x !== null); return bos[Math.floor(Math.random() * bos.length)]; }
  let en = -2; let secim = 0;
  t.forEach((h, i) => { if (h) return; const s = minimax(t.map((v, j) => (j === i ? 'O' : v)), 'X'); if (s > en) { en = s; secim = i; } });
  return secim;
}
function Xox() {
  const [bahis, setBahis] = useState('500');
  const [oyun, setOyun] = useState(null);
  const basla = () => { const b = Number(bahis); if (!(b >= 1) || !useDemo.getState().bahisDus(b)) return useDemo.getState().bil('Geçersiz bahis', 'uyari'); setOyun({ t: Array(9).fill(null), b, bitti: null }); };
  const bitir = (t, b, k) => { useDemo.getState().bahisOde(k === 'X' ? b * 2 : k === 'b' ? b : 0, `XOX: ${k === 'X' ? 'kazandın' : k === 'b' ? 'berabere' : 'kaybettin'}`, b); setOyun({ t, b, bitti: k }); };
  const oyna = (i) => {
    if (!oyun || oyun.bitti || oyun.t[i]) return;
    let t = oyun.t.map((v, j) => (j === i ? 'X' : v));
    let k = kazanan(t); if (k) return bitir(t, oyun.b, k);
    t = t.map((v, j) => (j === aiHamle(t) ? 'O' : v));
    k = kazanan(t); if (k) return bitir(t, oyun.b, k);
    return setOyun({ ...oyun, t });
  };
  const aktif = oyun && !oyun.bitti;
  return (
    <section className="dm-kutu dm-oyun">
      <div className="dm-xox" aria-label="XOX tahtası">{(oyun?.t ?? Array(9).fill(null)).map((v, i) => <button key={i} type="button" disabled={!aktif || Boolean(v)} onClick={() => oyna(i)} className={`dm-xox-hucre ${v === 'X' ? 'dm-xox-x' : ''}`} aria-label={`Hücre ${i + 1}`}>{v}</button>)}</div>
      <div className="dm-oyun-yan">
        <div className="dm-satir-girdi"><input className="dm-girdi dm-mono" inputMode="numeric" value={bahis} disabled={aktif} onChange={(e) => setBahis(e.target.value.replace(/\D/g, ''))} aria-label="Bahis" /><button type="button" className="dm-dugme dm-dugme-ana" disabled={aktif} onClick={basla}>Yeni oyun</button></div>
        <p className="dm-sonuc" aria-live="polite">{oyun?.bitti ? (oyun.bitti === 'X' ? <>Kazandın: <Tutar n={oyun.b} isaret className="dm-art" /></> : oyun.bitti === 'b' ? 'Berabere, bahis iade.' : <>Kaybettin: <Tutar n={-oyun.b} isaret className="dm-eksi" /></>) : <span className="dm-soluk">Sen X'sin. Üçünü yan yana getiren kazanır.</span>}</p>
      </div>
    </section>
  );
}

/* ---------- Takas ---------- */
function Takas() {
  const s = useDemo();
  const [ver, setVer] = useState(null);
  const [al, setAl] = useState(null);
  const [kisi, setKisi] = useState(RAKIPLER[0]);
  const sahip = Object.keys(s.kartlar).filter((k) => k.startsWith('kart-') && s.kartlar[k] > 0);
  const hedef = ver ? temelKartlar().filter((k) => k.nadirlik === nesne(ver)?.nadirlik && k.kimlik !== ver).slice(0, 10) : [];
  const gonder = () => { if (!ver || !al) return; useDemo.getState().takasTeklif(ver, al, kisi); setVer(null); setAl(null); };
  return (
    <div className="dm-sayfa-ic">
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Takas teklifi</h2></header>
        <p className="dm-ust-etiket">1. Vereceğin kart</p>
        <div className="dm-izgara-esya dm-secici">{sahip.map((k) => <KartKaro key={k} kimlik={k} kucuk secili={ver === k} onClick={() => { setVer(k); setAl(null); }} />)}</div>
        {ver && <><p className="dm-ust-etiket dm-bosluk">2. İstediğin aynı nadirlikte kart</p><div className="dm-izgara-esya dm-secici">{hedef.map((k) => <KartKaro key={k.kimlik} kimlik={k.kimlik} kucuk secili={al === k.kimlik} onClick={() => setAl(k.kimlik)} />)}</div></>}
        <div className="dm-satir-girdi dm-bosluk"><select className="dm-girdi" value={kisi} onChange={(e) => setKisi(e.target.value)} aria-label="Takas edilecek üye">{RAKIPLER.map((r) => <option key={r}>{r}</option>)}</select><button type="button" className="dm-dugme dm-dugme-ana" disabled={!ver || !al} onClick={gonder}><ArrowLeftRight />Teklif gönder</button></div>
      </section>
      <section className="dm-iki">
        <div className="dm-kutu"><header className="dm-kutu-baslik"><h2>Bekleyen</h2></header>{s.takas.length === 0 && <p className="dm-bos">Bekleyen teklif yok.</p>}<ul className="dm-liste dm-liste-2">{s.takas.map((t) => <li key={t.id}><KartGorsel kimlik={t.ver} boyut={32} /><span className="dm-liste-metin">{nesne(t.ver)?.ad} karşılığı {nesne(t.al)?.ad}</span><span className="dm-soluk">{t.kisi} yanıtlıyor</span></li>)}</ul></div>
        <div className="dm-kutu"><header className="dm-kutu-baslik"><h2>Geçmiş</h2></header>{s.takasGecmis.length === 0 && <p className="dm-bos">Henüz takas yok.</p>}<ul className="dm-liste dm-liste-2">{s.takasGecmis.map((t) => <li key={t.id}><KartGorsel kimlik={t.kabul ? t.al : t.ver} boyut={32} /><span className="dm-liste-metin">{t.kisi}: {nesne(t.ver)?.ad} ve {nesne(t.al)?.ad}</span><span className={t.kabul ? 'dm-art' : 'dm-eksi'}>{t.kabul ? 'Kabul' : 'Red'}</span></li>)}</ul></div>
      </section>
    </div>
  );
}

export default function Sosyal() {
  const [sekme, setSekme] = useState('duello');
  const bekleyen = useDemo((s) => s.takas.length);
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'duello', ad: 'Düello', ikon: Swords }, { deger: 'xox', ad: 'XOX', ikon: Grid3x3 }, { deger: 'takas', ad: 'Takas', ikon: ArrowLeftRight, rozet: bekleyen || null }]} deger={sekme} degisti={setSekme} />
      {sekme === 'duello' && <Duello />}
      {sekme === 'xox' && <Xox />}
      {sekme === 'takas' && <Takas />}
    </div>
  );
}
