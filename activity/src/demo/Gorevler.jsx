import { Target, Trophy } from 'lucide-react';
import { useState } from 'react';

import { Cubuk, Sekmeler, Tutar } from './ortak.jsx';
import {
  BASARIMLAR, GOREVLER, istatDeger, useDemo,
} from './durum.js';

function Satir({ ad, aciklama, ilerleme, hedef, odul, alindi, al }) {
  const hazir = ilerleme >= hedef;
  return (
    <article className="dm-satir dm-satir-gorev">
      <div className="dm-satir-ad"><h3>{ad}</h3>{aciklama && <p>{aciklama}</p>}</div>
      <div className="dm-gorev-ilerleme"><Cubuk oran={ilerleme / hedef} renk={hazir ? 'var(--dm-yaprak)' : 'var(--dm-murekkep)'} /><span className="dm-mono">{Math.min(ilerleme, hedef)} / {hedef}</span></div>
      <button type="button" className={`dm-dugme dm-kucuk ${hazir && !alindi ? 'dm-dugme-ana' : ''}`} disabled={!hazir || alindi} onClick={al}>
        {alindi ? 'Alındı' : <>Ödül <Tutar n={odul} /></>}
      </button>
    </article>
  );
}

export default function Gorevler() {
  const s = useDemo();
  const [sekme, setSekme] = useState('gorevler');
  const biten = GOREVLER.filter((g) => s.gorevAlindi[g.kimlik]).length;
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'gorevler', ad: 'Günlük görevler', ikon: Target, rozet: `${biten}/${GOREVLER.length}` }, { deger: 'basarimlar', ad: 'Başarımlar', ikon: Trophy }]} deger={sekme} degisti={setSekme} />
      <section className="dm-kutu dm-tablo">
        {sekme === 'gorevler'
          ? GOREVLER.map((g) => <Satir key={g.kimlik} ad={g.ad} ilerleme={istatDeger(s, g.alan)} hedef={g.hedef} odul={g.odul} alindi={s.gorevAlindi[g.kimlik]} al={() => useDemo.getState().gorevAl(g)} />)
          : BASARIMLAR.map((b) => <Satir key={b.kimlik} ad={b.ad} aciklama={b.aciklama} ilerleme={istatDeger(s, b.alan)} hedef={b.hedef} odul={b.odul} alindi={s.basarimAlindi[b.kimlik]} al={() => useDemo.getState().basarimAl(b)} />)}
      </section>
      <p className="dm-dipnot dm-soluk">Görevler oynadıkça ilerler. Çalış, kasa aç, boss'a vur ya da borsada işlem yap.</p>
    </div>
  );
}
