import { Compass, Plus, X } from 'lucide-react';
import { useState } from 'react';

import { Cubuk, KartGorsel, KartKaro, Tutar, sureMetni } from './ortak.jsx';
import { nadirlikBul, nesne, useDemo } from './durum.js';

const SURELER = [{ sn: 15, ad: 'Kısa' }, { sn: 30, ad: 'Orta' }, { sn: 60, ad: 'Uzun' }];

export default function Maymunlar() {
  const s = useDemo();
  const [secici, setSecici] = useState(false);
  const adaylar = Object.keys(s.kartlar).filter((k) => k.startsWith('kart-') && s.kartlar[k] > 0 && !s.kadro.some((m) => m.kimlik === k));
  return (
    <div className="dm-sayfa">
      <section className="dm-kutu dm-tablo">
        <header className="dm-kutu-baslik dm-bosluk-ic"><h2>Kadro <span className="dm-mono dm-soluk">{s.kadro.length} / 5</span></h2>
          <button type="button" className="dm-dugme dm-kucuk" disabled={s.kadro.length >= 5 || !adaylar.length} onClick={() => setSecici((a) => !a)}>{secici ? <><X />Kapat</> : <><Plus />Kadroya ekle</>}</button>
        </header>
        {secici && (
          <div className="dm-izgara-esya dm-secici">
            {adaylar.map((k) => <KartKaro key={k} kimlik={k} kucuk onClick={() => { useDemo.getState().kadroyaAl(k); setSecici(false); }} />)}
          </div>
        )}
        {s.kadro.length === 0 && <p className="dm-bos">Kadro boş. Envanterindeki bir maymunu kadroya al.</p>}
        {s.kadro.map((m) => {
          const n = nesne(m.kimlik); const nd = nadirlikBul(n?.nadirlik);
          const kalan = m.sefer ? m.sefer.bitis - Date.now() : 0;
          return (
            <article key={m.kimlik} className="dm-satir dm-satir-maymun">
              <div className="dm-maymun-resim" style={{ '--n': nd.renk }}><KartGorsel kimlik={m.kimlik} boyut={52} /></div>
              <div className="dm-satir-ad"><h3>{n?.ad}</h3><p>{nd.ad} · seviye <b className="dm-mono">{m.seviye}</b></p><Cubuk oran={m.xp / 100} renk="var(--dm-muz)" /></div>
              {m.sefer
                ? <div className="dm-sefer-durum"><Compass aria-hidden /><span>Seferde</span><b className="dm-mono">{sureMetni(kalan)}</b><Cubuk oran={1 - kalan / (m.sefer.sure * 1000)} renk="var(--dm-yaprak)" /></div>
                : (
                  <div className="dm-satir-eylem">
                    {SURELER.map((d) => (
                      <button key={d.sn} type="button" className="dm-dugme dm-kucuk" onClick={() => useDemo.getState().seferGonder(m.kimlik, d.sn)}>{d.ad} · {d.sn} sn <Tutar n={Math.round(d.sn * (14 + m.seviye * 4))} /></button>
                    ))}
                    <button type="button" className="dm-dugme dm-kucuk dm-ikon-dugme" aria-label="Kadrodan çıkar" onClick={() => useDemo.getState().kadrodanCikar(m.kimlik)}><X /></button>
                  </div>
                )}
            </article>
          );
        })}
      </section>
      <p className="dm-dipnot dm-soluk">Dönen maymun muz ve tecrübe getirir. Seviyesi arttıkça seferleri daha kazançlı olur, boss hasarın da artar.</p>
    </div>
  );
}
