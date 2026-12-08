import { useState } from 'react';

import { Grafik, KartGorsel, Tutar, saat, sayi } from './ortak.jsx';
import { HISSELER, useDemo } from './durum.js';

export default function Borsa() {
  const s = useDemo();
  const [sembol, setSembol] = useState(HISSELER[0].sembol);
  const h = HISSELER.find((x) => x.sembol === sembol);
  const gecmis = s.fiyatGecmis[sembol]; const f = s.fiyat[sembol];
  const sahip = s.hisse[sembol] ?? 0; const maliyet = s.maliyet[sembol] ?? 0;
  const kar = sahip ? (f - maliyet) * sahip : 0;
  const renk = f >= gecmis[0] ? 'var(--dm-yaprak)' : 'var(--dm-domates)';
  const portfoy = HISSELER.filter((x) => (s.hisse[x.sembol] ?? 0) > 0);
  const degisim = (x) => { const g = s.fiyatGecmis[x.sembol]; return ((g.at(-1) - g.at(-2)) / g.at(-2)) * 100; };
  return (
    <div className="dm-sayfa">
      <div className="dm-hisse-liste" role="tablist">
        {HISSELER.map((x) => (
          <button key={x.sembol} type="button" role="tab" aria-selected={x.sembol === sembol} className="dm-hisse" onClick={() => setSembol(x.sembol)}>
            <KartGorsel kimlik={x.kart} boyut={28} /><b className="dm-mono">{x.sembol}</b>
            <span className="dm-mono">{sayi(s.fiyat[x.sembol], 2)}</span>
            <span className={`dm-mono dm-kucuk-yazi ${degisim(x) >= 0 ? 'dm-art' : 'dm-eksi'}`}>{degisim(x) >= 0 ? '+' : '−'}%{sayi(Math.abs(degisim(x)), 2)}</span>
          </button>
        ))}
      </div>
      <section className="dm-kahraman">
        <div><p className="dm-ust-etiket">{h.ad}</p><div className="dm-dev dm-dev-orta">{sayi(f, 2)}</div></div>
        <dl className="dm-rakamlar">
          <div><dt>Elindeki hisse</dt><dd>{sahip}</dd></div>
          <div><dt>Ortalama maliyet</dt><dd>{sahip ? sayi(maliyet, 2) : '—'}</dd></div>
          <div><dt>Kâr / zarar</dt><dd><Tutar n={Math.round(kar)} isaret className={kar >= 0 ? 'dm-art' : 'dm-eksi'} /></dd></div>
        </dl>
      </section>
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>{h.sembol}, son 80 saniye</h2><span className="dm-mono">sahte piyasa</span></header><Grafik degerler={gecmis} renk={renk} bicim={(v) => sayi(v, 0)} etiketSol="80 sn önce" /></section>
      <section className="dm-kutu dm-islem">
        <div><h2 className="dm-kucuk-baslik">Al</h2><div className="dm-grup">{[1, 10, 'max'].map((n) => <button key={n} type="button" className="dm-dugme dm-dugme-ana" disabled={Math.round((n === 'max' ? 1 : n) * f) > s.bakiye} onClick={() => useDemo.getState().hisseAl(sembol, n)}>{n === 'max' ? 'Hepsi' : `${n} hisse`}</button>)}</div></div>
        <div><h2 className="dm-kucuk-baslik">Sat</h2><div className="dm-grup">{[1, 10, 'max'].map((n) => <button key={n} type="button" className="dm-dugme" disabled={sahip < 1} onClick={() => useDemo.getState().hisseSat(sembol, n)}>{n === 'max' ? 'Hepsi' : `${n} hisse`}</button>)}</div></div>
      </section>
      <div className="dm-iki">
        <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Portföy</h2></header>{portfoy.length === 0 && <p className="dm-bos">Henüz hissen yok.</p>}<ul className="dm-liste dm-liste-2">{portfoy.map((x) => <li key={x.sembol}><span className="dm-liste-metin"><b className="dm-mono">{x.sembol}</b> · {s.hisse[x.sembol]} adet</span><Tutar n={Math.round(s.hisse[x.sembol] * s.fiyat[x.sembol])} /></li>)}</ul></section>
        <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Haberler</h2></header>{s.haberler.length === 0 && <p className="dm-bos">Piyasa sakin.</p>}<ul className="dm-liste dm-liste-2">{s.haberler.map((n) => <li key={n.id}><span className="dm-liste-metin"><b className="dm-mono">{n.sembol}</b> {n.metin} <span className="dm-mono dm-soluk">{saat(n.zaman)}</span></span><span className={`dm-mono ${n.yuzde >= 0 ? 'dm-art' : 'dm-eksi'}`}>{n.yuzde >= 0 ? '+' : '−'}%{Math.abs(n.yuzde * 100)}</span></li>)}</ul></section>
      </div>
    </div>
  );
}
