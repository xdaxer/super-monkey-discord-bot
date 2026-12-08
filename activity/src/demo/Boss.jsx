import { Crosshair } from 'lucide-react';
import { useState } from 'react';

import { Cubuk, KartGorsel, Tutar, sayi, sureMetni } from './ortak.jsx';
import { useDemo } from './durum.js';

export default function Boss() {
  const s = useDemo();
  const b = s.boss;
  const [son, setSon] = useState(null);
  const bekle = Math.max(0, 1200 - (Date.now() - b.sonVurus));
  const vur = () => { const r = useDemo.getState().vur(); if (r) setSon({ ...r, id: Date.now() }); };
  const sira = [{ ad: 'Sen', hasar: b.ben, ben: true }, ...b.diger].sort((x, y) => y.hasar - x.hasar);
  const toplam = sira.reduce((t, x) => t + x.hasar, 0) || 1;
  return (
    <div className="dm-sayfa">
      <section className="dm-kutu dm-boss">
        <div className="dm-boss-sahne">
          <div className={`dm-boss-resim ${b.elit ? "dm-boss-elit" : ""}`} key={`r${son?.id}`}><KartGorsel kimlik={b.kart} boyut={176} /></div>
          {son && <span key={`h${son.id}`} className={`dm-hasar dm-mono ${son.kritik ? 'dm-hasar-kritik' : ''}`}>−{sayi(son.hasar)}{son.kritik && ' kritik'}</span>}
        </div>
        <div className="dm-boss-bilgi">
          <p className="dm-ust-etiket">{b.elit ? 'Elit boss' : 'Boss'}</p>
          <h2 className="dm-orta">{b.ad}</h2>
          <div className="dm-can"><Cubuk oran={b.can / b.maks} renk="var(--dm-domates)" /><span className="dm-mono">{sayi(Math.ceil(b.can))} / {sayi(b.maks)}</span></div>
          {b.bitti
            ? <div className="dm-boss-son"><b>Boss yenildi.</b><p>Payına düşen: <Tutar n={b.bitti.odul} className="dm-art" /> ({sayi(b.bitti.pay * 100, 0)}% katkı)</p><p className="dm-soluk">Yenisi {sureMetni(Math.max(0, 8000 - (Date.now() - b.bitti.zaman)))} sonra geliyor.</p></div>
            : <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk" disabled={bekle > 0} onClick={vur}><Crosshair />{bekle > 0 ? 'Hazırlanıyor' : 'Vur'}</button>}
          <p className="dm-soluk dm-kucuk-yazi">Herkes birlikte vurur. Ne kadar vurursan, ödülden o kadar pay alırsın. Seviyen ve kadronun gücü hasarı artırır.</p>
        </div>
      </section>
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Hasar sıralaması</h2></header>
        <ol className="dm-sira">{sira.map((x, i) => <li key={x.ad} className={x.ben ? 'dm-ben' : ''}><span className="dm-mono dm-sira-no">{String(i + 1).padStart(2, '0')}</span><span className="dm-sira-ad">{x.ad}</span><span className="dm-sira-cubuk"><i style={{ width: `${(x.hasar / toplam) * 100}%` }} /></span><span className="dm-mono">{sayi(x.hasar)}</span></li>)}</ol>
      </section>
    </div>
  );
}
