import NumberFlow from '@number-flow/react';
import { Gift, Hand, Send, TicketPercent, Zap } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { Cubuk, Grafik, Tutar, saat, sayi } from './ortak.jsx';
import {
  cokluCarpan, seviyeIlerleme, servet, useDemo,
} from './durum.js';

const UYELER = ['Eylül', 'Kerem', 'Ece', 'Baran', 'Mina', 'Tolga'];

export default function Cuzdan({ git, kullanici }) {
  const s = useDemo();
  const [uye, setUye] = useState(UYELER[0]);
  const [miktar, setMiktar] = useState('500');
  const [kod, setKod] = useState('');
  const { seviye, oran } = seviyeIlerleme(s.xp);
  const kalan = Math.max(0, 25_000 - (Date.now() - s.gunluk.son));
  const gunlukHazir = kalan === 0;
  const fark = s.bakiye - s.gecmis[0];

  return (
    <div className="dm-sayfa">
      <section className="dm-kahraman">
        <div>
          <p className="dm-ust-etiket">Bakiye</p>
          <div className="dm-dev"><NumberFlow value={Math.round(s.bakiye)} locales="tr-TR" format={{ maximumFractionDigits: 0 }} /></div>
          <p className="dm-alt-etiket">son dakikada <b className={fark >= 0 ? 'dm-art' : 'dm-eksi'}>{fark >= 0 ? '+' : '−'}{sayi(Math.abs(Math.round(fark)))}</b> muz</p>
        </div>
        <div className="dm-profil">
          <Avatar uye={kullanici} boyut={56} />
          <div>
            <strong>{kullanici?.ad ?? 'Misafir'}</strong>
            <p className="dm-soluk">Seviye <b className="dm-mono">{seviye}</b>{s.prestij.seviye > 0 && <> · Prestij <b className="dm-mono">{s.prestij.seviye}</b></>}</p>
            <Cubuk oran={oran} renk="var(--dm-muz)" />
          </div>
        </div>
      </section>

      <dl className="dm-rakamlar dm-rakam-serit">
        <div><dt>Toplam servet</dt><dd><Tutar n={servet(s)} /></dd></div>
        <div><dt>Kazanç çarpanı</dt><dd>×{sayi(cokluCarpan(s), 2)}</dd></div>
        <div><dt>Enerji</dt><dd>{s.enerji}<small> / 100</small></dd></div>
        <div><dt>Koleksiyon</dt><dd>{Object.keys(s.kartlar).filter((k) => s.kartlar[k] > 0).length}<small> kart</small></dd></div>
      </dl>

      <div className="dm-uclu">
        <section className="dm-kutu dm-eylemler">
          <header className="dm-kutu-baslik"><h2>Çalış</h2><span className="dm-mono">10 enerji</span></header>
          <Cubuk oran={s.enerji / 100} renk="var(--dm-yaprak)" />
          <button type="button" className="dm-dugme dm-dugme-ana" disabled={s.enerji < 10} onClick={() => useDemo.getState().calis()}><Hand />Çalış</button>
          <button type="button" className="dm-dugme" onClick={() => useDemo.getState().enerjiDoldur()}><Zap />Enerji Totemi <span className="dm-dugme-sag"><Tutar n={200} /></span></button>
        </section>

        <section className="dm-kutu dm-eylemler">
          <header className="dm-kutu-baslik"><h2>Günlük ödül</h2><span className="dm-mono">{s.gunluk.seri}. gün</span></header>
          <div className="dm-seri" aria-hidden>{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < s.gunluk.seri % 7 || (s.gunluk.seri % 7 === 0 && s.gunluk.seri > 0) ? 'dm-seri-dolu' : ''}>{i + 1}</i>)}</div>
          <p className="dm-soluk dm-kucuk-yazi">7. günde bir Ahşap Kasa gelir.</p>
          <button type="button" className="dm-dugme dm-dugme-ana" disabled={!gunlukHazir} onClick={() => useDemo.getState().gunlukAl()}><Gift />{gunlukHazir ? 'Ödülü al' : `${Math.ceil(kalan / 1000)} sn sonra`}</button>
        </section>

        <section className="dm-kutu dm-eylemler">
          <header className="dm-kutu-baslik"><h2>Muz gönder</h2></header>
          <select className="dm-girdi" value={uye} onChange={(e) => setUye(e.target.value)} aria-label="Alıcı">{UYELER.map((u) => <option key={u}>{u}</option>)}</select>
          <input className="dm-girdi dm-mono" inputMode="numeric" value={miktar} onChange={(e) => setMiktar(e.target.value.replace(/\D/g, ''))} aria-label="Miktar" />
          <button type="button" className="dm-dugme" onClick={() => useDemo.getState().gonder(uye, Number(miktar))}><Send />Gönder</button>
        </section>
      </div>

      <div className="dm-iki">
        <section className="dm-kutu">
          <header className="dm-kutu-baslik"><h2>Bakiye, son 60 saniye</h2></header>
          <Grafik degerler={s.gecmis} etiketSol="60 sn önce" yukseklik={200} />
        </section>
        <section className="dm-kutu">
          <header className="dm-kutu-baslik"><h2>Promo kodu</h2></header>
          <div className="dm-satir-girdi">
            <input className="dm-girdi dm-mono" placeholder="MUZ2026" value={kod} onChange={(e) => setKod(e.target.value.toUpperCase().replace(/\s/g, ''))} maxLength={20} aria-label="Promo kodu" />
            <button type="button" className="dm-dugme" onClick={() => { useDemo.getState().promoKullan(kod); setKod(''); }}><TicketPercent />Kullan</button>
          </div>
          <header className="dm-kutu-baslik dm-bosluk"><h2>Son hareketler</h2></header>
          {s.olaylar.length === 0 && <p className="dm-bos">Henüz hareket yok.</p>}
          <ul className="dm-liste">
            {s.olaylar.slice(0, 5).map((o) => (
              <li key={o.id}><span className="dm-mono dm-soluk">{saat(o.zaman)}</span><span className="dm-liste-metin">{o.metin}</span>{o.tutar !== 0 && <Tutar n={o.tutar} isaret className={o.tutar > 0 ? 'dm-art' : 'dm-eksi'} />}</li>
            ))}
          </ul>
          <button type="button" className="dm-dugme dm-kucuk dm-bosluk" onClick={() => git('gorevler')}>Görevlere git</button>
        </section>
      </div>
    </div>
  );
}
