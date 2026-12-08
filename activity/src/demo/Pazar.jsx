import { Store, Tag } from 'lucide-react';
import { useState } from 'react';

import { KartKaro, Sekmeler, Tutar } from './ortak.jsx';
import { nesne, useDemo } from './durum.js';

export default function Pazar() {
  const s = useDemo();
  const [sekme, setSekme] = useState('vitrin');
  const [kart, setKart] = useState(null);
  const [fiyat, setFiyat] = useState('');
  const sahip = Object.keys(s.kartlar).filter((k) => s.kartlar[k] > 0);
  const sec = (k) => { setKart(k); setFiyat(String(Math.round((nesne(k)?.deger ?? 0) * 1.1))); };
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'vitrin', ad: 'Pazar', ikon: Store, rozet: s.ilanlar.length }, { deger: 'hesabim', ad: 'İlanlarım', ikon: Tag, rozet: s.benimIlanlar.length || null }]} deger={sekme} degisti={setSekme} />
      {sekme === 'vitrin' && (
        <div className="dm-izgara-esya dm-izgara-genis">
          {s.ilanlar.map((i) => (
            <KartKaro key={i.id} kimlik={i.kimlik}>
              <span className="dm-soluk dm-kucuk-yazi">Satıcı: {i.satici}</span>
              <button type="button" className="dm-dugme dm-kucuk dm-tam" disabled={s.bakiye < i.fiyat} onClick={() => useDemo.getState().pazardanAl(i.id)}>Al <Tutar n={i.fiyat} /></button>
            </KartKaro>
          ))}
          {s.ilanlar.length === 0 && <p className="dm-bos">Pazarda ilan yok.</p>}
        </div>
      )}
      {sekme === 'hesabim' && (
        <>
          <section className="dm-kutu">
            <header className="dm-kutu-baslik"><h2>İlan ver</h2></header>
            {sahip.length === 0 ? <p className="dm-bos">Satılacak kartın yok.</p> : <div className="dm-izgara-esya dm-secici">{sahip.map((k) => <KartKaro key={k} kimlik={k} kucuk adet={s.kartlar[k]} secili={kart === k} onClick={() => sec(k)} />)}</div>}
            <div className="dm-satir-girdi dm-bosluk"><input className="dm-girdi dm-mono" inputMode="numeric" value={fiyat} onChange={(e) => setFiyat(e.target.value.replace(/\D/g, ''))} placeholder="Fiyat" aria-label="Fiyat" /><button type="button" className="dm-dugme dm-dugme-ana" disabled={!kart || !(Number(fiyat) > 0)} onClick={() => { useDemo.getState().ilanVer(kart, Number(fiyat)); setKart(null); setFiyat(''); }}>İlanı yayınla</button></div>
          </section>
          <section className="dm-kutu">
            <header className="dm-kutu-baslik"><h2>Açık ilanlarım</h2></header>
            {s.benimIlanlar.length === 0 && <p className="dm-bos">Açık ilanın yok. İlanlar birkaç saniye içinde alıcı bulur.</p>}
            <div className="dm-izgara-esya">{s.benimIlanlar.map((i) => <KartKaro key={i.id} kimlik={i.kimlik}><Tutar n={i.fiyat} /><button type="button" className="dm-dugme dm-kucuk dm-tam" onClick={() => useDemo.getState().ilanGeriAl(i.id)}>Geri çek</button></KartKaro>)}</div>
          </section>
        </>
      )}
    </div>
  );
}
