import { Layers, Package, WalletCards } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Gorsel } from '@/components/Gorsel.jsx';
import {
  Cubuk, KartGorsel, KartKaro, Sekmeler, Tutar,
} from './ortak.jsx';
import {
  KASALAR, SETLER, esyaBul, kartCek, nadirlikBul, nadirlikler, nesne, temelKartlar, useDemo,
} from './durum.js';

const HUCRE = 128; const ARA = 10; const HEDEF = 34;

function Makara({ kasa, kilit, onBitir }) {
  const [seri, setSeri] = useState(() => Array.from({ length: 12 }, () => kartCek(kasa)));
  const [kayma, setKayma] = useState(0);
  const [doner, setDoner] = useState(false);
  const kap = useRef(null); const zaman = useRef(null);
  useEffect(() => () => clearTimeout(zaman.current), []);
  useEffect(() => {
    if (!kilit) return;
    // `kilit` = düşecek kart kimliği: şeridi kur, geçişle hedefe kaydır.
    const yeni = Array.from({ length: 44 }, () => kartCek(kasa)); yeni[HEDEF] = kilit;
    setSeri(yeni); setKayma(0); setDoner(false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const w = kap.current?.clientWidth ?? 600;
      setKayma(HEDEF * (HUCRE + ARA) - w / 2 + HUCRE / 2 + (Math.random() - 0.5) * HUCRE * 0.6); setDoner(true);
    }));
    zaman.current = setTimeout(() => { setDoner(false); onBitir(kilit); }, 4300);
  }, [kilit]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dm-makara" ref={kap}>
      <div className="dm-makara-serit" style={{ transform: `translateX(${-kayma}px)`, transition: doner ? 'transform 3.8s cubic-bezier(0.1, 0.72, 0.12, 1)' : 'none', gap: ARA }}>
        {seri.map((k, i) => { const n = nesne(k); const nd = nadirlikBul(n?.nadirlik); return (<div key={`${k}-${i}`} className="dm-hucre" style={{ width: HUCRE, '--n': nd.renk }}><KartGorsel kimlik={k} boyut={56} /><span className="dm-hucre-ad">{n?.ad}</span><span className="dm-hucre-n">{nd.ad}</span></div>); })}
      </div>
      <span className="dm-makara-isaret" aria-hidden />
    </div>
  );
}

function Kasalar() {
  const s = useDemo();
  const [secili, setSecili] = useState('ahsap');
  const [hedef, setHedef] = useState(null);
  const [sonuc, setSonuc] = useState(null);
  const kasa = KASALAR.find((k) => k.kimlik === secili);
  const meşgul = hedef !== null;
  const ac = () => { if (meşgul) return; const k = useDemo.getState().kasaAcTek(secili); if (!k) return; setSonuc(null); setHedef(k); };
  const bitti = (k) => { useDemo.getState().kartTeslim(k, kasa.ad); setSonuc(k); setHedef(null); };
  return (
    <div className="dm-sayfa-ic">
      <section className="dm-kutu dm-kasa">
        <div className="dm-kasalar-sec">
          {KASALAR.map((k) => { const e = esyaBul(k.esya); return (
            <button key={k.kimlik} type="button" className={`dm-kasa-sec ${secili === k.kimlik ? 'dm-kasa-secili' : ''}`} onClick={() => !meşgul && setSecili(k.kimlik)} aria-pressed={secili === k.kimlik}>
              <Gorsel g={e?.gorsel} boyut={40} /><span>{k.ad}</span><b className="dm-mono">×{s.kasalar[k.kimlik]}</b>
            </button>); })}
        </div>
        <div className="dm-kasa-ust"><p className="dm-soluk">Seçili kasa: <b>{kasa.ad}</b>. Kasan yoksa Mağaza'dan al.</p><button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={meşgul || !s.kasalar[secili]} onClick={ac}><Package />{meşgul ? 'Açılıyor' : 'Kasayı aç'}</button></div>
        <Makara kasa={kasa} kilit={hedef} onBitir={bitti} />
        <div className="dm-sonuc" aria-live="polite">{sonuc ? <>Çıkan: <b style={{ color: nadirlikBul(nesne(sonuc)?.nadirlik).renk }}>{nesne(sonuc)?.ad}</b> ({nadirlikBul(nesne(sonuc)?.nadirlik).ad}), değeri <Tutar n={nesne(sonuc)?.deger ?? 0} />.</> : <span className="dm-soluk">Sonuç burada görünür.</span>}</div>
        <ul className="dm-olasilik">{Object.entries(kasa.agirlik).map(([n, a]) => <li key={n}><span className="dm-nokta" style={{ background: nadirlikBul(n).renk }} />{nadirlikBul(n).ad}<b className="dm-mono">%{a}</b></li>)}</ul>
      </section>
    </div>
  );
}

function Kartlar() {
  const s = useDemo();
  const [filtre, setFiltre] = useState('hepsi');
  const sahip = Object.keys(s.kartlar).filter((k) => s.kartlar[k] > 0);
  const gorunen = sahip.filter((k) => filtre === 'hepsi' || nesne(k)?.nadirlik === filtre);
  const [odak, setOdak] = useState(null);
  const sec = odak && s.kartlar[odak] > 0 ? odak : null;
  const n = nesne(sec);
  return (
    <div className="dm-sayfa-ic">
      <div className="dm-filtre"><button type="button" aria-pressed={filtre === 'hepsi'} onClick={() => setFiltre('hepsi')}>Hepsi</button>{nadirlikler().map((nd) => <button key={nd.kimlik} type="button" aria-pressed={filtre === nd.kimlik} onClick={() => setFiltre(nd.kimlik)}><span className="dm-nokta" style={{ background: nd.renk }} />{nd.ad}</button>)}<button type="button" className="dm-dugme dm-kucuk dm-sag" onClick={() => useDemo.getState().kopyalariSat()}>Fazla kopyaları sat</button></div>
      {gorunen.length === 0 && <p className="dm-bos">Bu filtrede kart yok. Kasa açarak kart topla.</p>}
      <div className="dm-izgara-esya">{gorunen.map((k) => <KartKaro key={k} kimlik={k} adet={s.kartlar[k]} secili={sec === k} onClick={() => setOdak(k)} />)}</div>
      {sec && n && (
        <section className="dm-kutu dm-detay">
          <KartGorsel kimlik={sec} boyut={96} />
          <div><h2 className="dm-orta">{n.ad}</h2><p className="dm-soluk">{nadirlikBul(n.nadirlik).ad} · elinde <b className="dm-mono">{s.kartlar[sec]}</b> adet · değeri <Tutar n={n.deger} /></p>
            <div className="dm-grup dm-bosluk">
              <button type="button" className="dm-dugme" onClick={() => useDemo.getState().kartSat(sec, 1)}>1 tane sat <Tutar n={n.deger} /></button>
              {s.kartlar[sec] > 1 && <button type="button" className="dm-dugme" onClick={() => useDemo.getState().kartSat(sec, s.kartlar[sec])}>Hepsini sat</button>}
              {sec.startsWith('kart-') && <button type="button" className="dm-dugme dm-dugme-ana" disabled={s.kartlar[sec] < 3} onClick={() => useDemo.getState().paragonYap(sec)}>Paragon yap ({Math.min(3, s.kartlar[sec])}/3)</button>}
            </div></div>
        </section>
      )}
    </div>
  );
}

function Setler() {
  const s = useDemo();
  return (
    <section className="dm-kutu dm-tablo">
      {SETLER.map((st) => {
        const hepsi = temelKartlar().filter((k) => k.nadirlik === st.nadirlik); const var_ = hepsi.filter((k) => s.kartlar[k.kimlik] > 0).length;
        const tam = var_ === hepsi.length && hepsi.length > 0;
        return (
          <article key={st.kimlik} className="dm-satir dm-satir-gorev">
            <div className="dm-satir-ad"><h3>{st.ad}</h3><p>{nadirlikBul(st.nadirlik).ad} kartların hepsini topla</p></div>
            <div className="dm-gorev-ilerleme"><Cubuk oran={hepsi.length ? var_ / hepsi.length : 0} renk={nadirlikBul(st.nadirlik).renk} /><span className="dm-mono">{var_} / {hepsi.length}</span></div>
            <button type="button" className={`dm-dugme dm-kucuk ${tam && !s.setAlindi[st.kimlik] ? 'dm-dugme-ana' : ''}`} disabled={!tam || s.setAlindi[st.kimlik]} onClick={() => useDemo.getState().setAl(st)}>{s.setAlindi[st.kimlik] ? 'Alındı' : <>Ödül <Tutar n={st.odul} /></>}</button>
          </article>
        );
      })}
    </section>
  );
}

export default function Envanter() {
  const kasaSayisi = useDemo((s) => Object.values(s.kasalar).reduce((t, a) => t + a, 0));
  const [sekme, setSekme] = useState('kasalar');
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'kasalar', ad: 'Kasalar', ikon: Package, rozet: kasaSayisi || null }, { deger: 'kartlar', ad: 'Kartlar', ikon: WalletCards }, { deger: 'setler', ad: 'Setler', ikon: Layers }]} deger={sekme} degisti={setSekme} />
      {sekme === 'kasalar' && <Kasalar />}
      {sekme === 'kartlar' && <Kartlar />}
      {sekme === 'setler' && <Setler />}
    </div>
  );
}
