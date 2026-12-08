import { Crown, Lock, Repeat, ShieldCheck, Trash2 } from 'lucide-react';

import { Cubuk, Tutar, sayi } from './ortak.jsx';
import { PRESTIJ_ESIK, useDemo } from './durum.js';

const Liste = ({ ikon: I, baslik, ogeler, ton }) => (
  <section className="dm-kutu"><header className="dm-kutu-baslik"><h2 className={ton}><I className="dm-ikon-satir" />{baslik}</h2></header><ul className="dm-liste dm-liste-2">{ogeler.map((o) => <li key={o}><span className="dm-liste-metin">{o}</span></li>)}</ul></section>
);

export default function Prestij() {
  const s = useDemo(); const esik = PRESTIJ_ESIK(s);
  const oran = s.prestij.emek / esik; const hazir = oran >= 1;
  const yeniCarpan = 1 + (s.prestij.seviye + 1) * 0.25;
  return (
    <div className="dm-sayfa">
      <section className="dm-kahraman">
        <div><p className="dm-ust-etiket">Prestij seviyesi</p><div className="dm-dev">{s.prestij.seviye}</div><p className="dm-alt-etiket">kazanç çarpanı <b className="dm-mono">×{sayi(1 + s.prestij.seviye * 0.25, 2)}</b></p></div>
        <Crown className="dm-buyuk-ikon dm-muz-ikon" aria-hidden />
      </section>
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Sonraki prestij</h2><span className="dm-mono">çarpan ×{sayi(yeniCarpan, 2)}</span></header>
        <p className="dm-soluk">Emek gelirinden <Tutar n={esik} /> kazanınca ilerlemeni sıfırla, kalıcı çarpan ve bir Elmas Kasa al. Emek geliri: çalış, günlük ödül, görev ve çiftlik.</p>
        <div className="dm-gorev-ilerleme dm-bosluk"><Cubuk oran={oran} renk="var(--dm-muz)" /><span className="dm-mono">{sayi(Math.min(s.prestij.emek, esik))} / {sayi(esik)}</span></div>
        <button type="button" className="dm-dugme dm-dugme-ana dm-buyuk dm-bosluk" disabled={!hazir} onClick={() => useDemo.getState().prestijYap()}><Crown />Prestij yap</button>
      </section>
      <div className="dm-uclu">
        <Liste ikon={Trash2} baslik="Sıfırlananlar" ton="dm-eksi" ogeler={['Cüzdan bakiyesi', 'Kart koleksiyonu', 'Kasalar', 'Hisseler ve borçlar', 'Seviye ve tecrübe']} />
        <Liste ikon={Repeat} baslik="Muza çevrilenler" ton="" ogeler={['Çiftlik arsaları (satış değeri)', 'Çiftlik deposundaki muz']} />
        <Liste ikon={ShieldCheck} baslik="Korunanlar" ton="dm-art" ogeler={['Rozetler', 'Kalıcı çarpan', 'Mağaza rolleri']} />
      </div>
      <p className="dm-dipnot dm-soluk"><Lock className="dm-ikon-satir" /> Mevduat ya da açık pazar ilanı varken prestij yapılamaz.</p>
    </div>
  );
}
