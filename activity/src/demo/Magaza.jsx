import {
  Award, FlaskConical, Package, Palette, ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';

import { Gorsel } from '@/components/Gorsel.jsx';
import { Sekmeler, Tutar } from './ortak.jsx';
import { tumEsyalar, useDemo } from './durum.js';

const duz = (m = '') => m.replaceAll('**', '').replaceAll('`', '');
const RENKLER = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#e84393', '#ecf0f1', '#95a5a6', '#fd79a8', '#00cec9'];
const ROLLER = [{ ad: 'Bloons Ustası', fiyat: 15_000 }, { ad: 'Kule Mimarı', fiyat: 22_000 }, { ad: 'Boss Avcısı', fiyat: 35_000 }, { ad: 'Muz Baronu', fiyat: 60_000 }];

function Urun({ e, ek }) {
  const s = useDemo();
  const sahip = e.tur === 'rozet' && s.rozetler.includes(e.kimlik);
  const satilmaz = e.fiyat == null;
  return (
    <article className="dm-urun">
      <div className="dm-urun-resim"><Gorsel g={e.gorsel} boyut={56} /></div>
      <h3>{e.ad}</h3>
      <p className="dm-soluk dm-urun-aciklama">{duz(e.aciklama)}</p>
      {ek}
      <button type="button" className={`dm-dugme ${sahip ? '' : 'dm-dugme-ana'}`} disabled={sahip || satilmaz || s.bakiye < e.fiyat} onClick={() => useDemo.getState().satinAl(e.kimlik)}>
        {sahip ? 'Sende' : satilmaz ? 'Satılmaz' : <>Satın al <Tutar n={e.fiyat} /></>}
      </button>
    </article>
  );
}

export default function Magaza() {
  const s = useDemo();
  const [sekme, setSekme] = useState('kasa');
  const [renk, setRenk] = useState(RENKLER[5]);
  const liste = (k) => tumEsyalar().filter((e) => e.kategori === k && e.kimlik !== 'kasa-gunluk');
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'kasa', ad: 'Kasalar', ikon: Package }, { deger: 'takviye', ad: 'Takviyeler', ikon: FlaskConical }, { deger: 'rozet', ad: 'Rozetler', ikon: Award }, { deger: 'renk', ad: 'Renk rolü', ikon: Palette }, { deger: 'rol', ad: 'Roller', ikon: ShieldCheck }]} deger={sekme} degisti={setSekme} />
      {['kasa', 'takviye', 'rozet'].includes(sekme) && (
        <div className="dm-urunler">
          {liste(sekme).map((e) => <Urun key={e.kimlik} e={e} ek={e.tur === 'kasa' ? <p className="dm-mono dm-kucuk-yazi">{s.kasalar[e.kimlik.replace('kasa-', '')] ?? 0} kasan var</p> : null} />)}
        </div>
      )}
      {sekme === 'renk' && (
        <section className="dm-kutu">
          <header className="dm-kutu-baslik"><h2>Özel renk rolü</h2><span className="dm-mono">{s.renkRolu ? 'Renk değişimi 2.500' : 'İlk alım 25.000'}</span></header>
          <div className="dm-renkler" role="radiogroup" aria-label="Renk">{RENKLER.map((r) => <button key={r} type="button" role="radio" aria-checked={renk === r} aria-label={r} className={`dm-renk ${renk === r ? 'dm-renk-secili' : ''}`} style={{ background: r }} onClick={() => setRenk(r)} />)}</div>
          <div className="dm-onizleme"><span className="dm-ust-etiket">Önizleme</span><b style={{ color: renk }}>{'Süper Maymun'}</b></div>
          <button type="button" className="dm-dugme dm-dugme-ana" disabled={s.bakiye < (s.renkRolu ? 2500 : 25_000)} onClick={() => useDemo.getState().renkAl(renk)}>{s.renkRolu ? 'Rengi değiştir' : 'Rolü al'} <Tutar n={s.renkRolu ? 2500 : 25_000} /></button>
        </section>
      )}
      {sekme === 'rol' && (
        <div className="dm-urunler">
          {ROLLER.map((r) => (
            <article key={r.ad} className="dm-urun">
              <div className="dm-urun-resim"><ShieldCheck /></div>
              <h3>{r.ad}</h3>
              <p className="dm-soluk dm-urun-aciklama">Sunucuda adının yanında görünen rol.</p>
              <button type="button" className="dm-dugme dm-dugme-ana" disabled={s.roller.includes(r.ad) || s.bakiye < r.fiyat} onClick={() => useDemo.getState().rolAl(r.ad, r.fiyat)}>{s.roller.includes(r.ad) ? 'Sende' : <>Satın al <Tutar n={r.fiyat} /></>}</button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
