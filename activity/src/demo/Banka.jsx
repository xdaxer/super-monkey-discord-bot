import { HandCoins, PiggyBank, Ticket } from 'lucide-react';
import { useState } from 'react';

import { Sekmeler, Tutar, sayi, sureMetni } from './ortak.jsx';
import { useDemo } from './durum.js';

const Girdi = ({ d, set, ad }) => <input className="dm-girdi dm-mono" inputMode="numeric" value={d} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} aria-label={ad} />;

function Mevduat() {
  const s = useDemo(); const [t, setT] = useState('5000'); const m = s.mevduat;
  return (
    <section className="dm-kutu dm-banka">
      {m ? (
        <>
          <p className="dm-ust-etiket">Mevduat bakiyesi</p>
          <div className="dm-dev dm-dev-orta">{sayi(m.tutar, 0)}</div>
          <p className="dm-alt-etiket">faiz kazancı <b className="dm-art">+{sayi(m.tutar - m.ilk, 0)}</b> muz · saniyede yaklaşık %0,06</p>
          <div className="dm-grup dm-bosluk"><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => useDemo.getState().mevduatCek()}>Parayı çek</button></div>
        </>
      ) : (
        <>
          <p className="dm-ust-etiket">Mevduat yatır</p>
          <p className="dm-soluk">Yatırdığın tutar faiz işler. Aktif mevduat varken prestij yapılamaz.</p>
          <div className="dm-satir-girdi dm-bosluk"><Girdi d={t} set={setT} ad="Tutar" /><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => useDemo.getState().mevduatYatir(Number(t))}><PiggyBank />Yatır</button></div>
        </>
      )}
    </section>
  );
}

function Kredi() {
  const s = useDemo(); const [t, setT] = useState('10000'); const k = s.kredi;
  return (
    <section className="dm-kutu dm-banka">
      {k ? (
        <>
          <p className="dm-ust-etiket">Kalan borç</p>
          <div className="dm-dev dm-dev-orta dm-eksi">{sayi(k.kalan, 0)}</div>
          <p className="dm-alt-etiket">çekilen tutar <b className="dm-mono">{sayi(k.anapara)}</b> · faiz işliyor</p>
          <div className="dm-grup dm-bosluk"><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => useDemo.getState().krediOde(k.kalan)}>Tamamını öde</button><button type="button" className="dm-dugme" onClick={() => useDemo.getState().krediOde(1000)}>1.000 öde</button></div>
        </>
      ) : (
        <>
          <p className="dm-ust-etiket">Kredi çek</p>
          <p className="dm-soluk">En çok 30.000 muz. Borç saniye saniye faiz işler.</p>
          <div className="dm-satir-girdi dm-bosluk"><Girdi d={t} set={setT} ad="Tutar" /><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => useDemo.getState().krediAl(Number(t))}><HandCoins />Krediyi al</button></div>
        </>
      )}
    </section>
  );
}

function Piyango() {
  const s = useDemo(); const p = s.piyango;
  return (
    <div className="dm-iki">
      <section className="dm-kutu dm-banka">
        <p className="dm-ust-etiket">İkramiye havuzu</p>
        <div className="dm-dev dm-dev-orta">{sayi(p.havuz)}</div>
        <p className="dm-alt-etiket">çekilişe <b className="dm-mono">{sureMetni(p.bitis - Date.now())}</b> kaldı · biletin <b className="dm-mono">{p.bilet} / 40</b></p>
        <div className="dm-grup dm-bosluk">{[1, 5, 10].map((n) => <button key={n} type="button" className="dm-dugme dm-dugme-ana" disabled={s.bakiye < 500 * n || p.bilet + n > 40} onClick={() => useDemo.getState().biletAl(n)}><Ticket />{n} bilet <Tutar n={500 * n} /></button>)}</div>
      </section>
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Son çekilişler</h2></header>{p.gecmis.length === 0 && <p className="dm-bos">Henüz çekiliş yapılmadı.</p>}<ul className="dm-liste dm-liste-2">{p.gecmis.map((g) => <li key={g.id}><span className="dm-liste-metin">{g.kazanan}</span><Tutar n={g.tutar} className={g.kazanan === 'Sen' ? 'dm-art' : ''} /></li>)}</ul></section>
    </div>
  );
}

export default function Banka() {
  const [sekme, setSekme] = useState('mevduat');
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'mevduat', ad: 'Mevduat', ikon: PiggyBank }, { deger: 'kredi', ad: 'Kredi', ikon: HandCoins }, { deger: 'piyango', ad: 'Piyango', ikon: Ticket }]} deger={sekme} degisti={setSekme} />
      {sekme === 'mevduat' && <Mevduat />}{sekme === 'kredi' && <Kredi />}{sekme === 'piyango' && <Piyango />}
    </div>
  );
}
