import { Hand, Lock, Plus } from 'lucide-react';

import { Cubuk, Tutar, sayi } from './ortak.jsx';
import {
  ARSA_ACMA, YOLLAR, arsaFiyati, arsaHizi, arsaYukseltBedeli, cokluCarpan, kuleKodu, saniyeBasi, seviyeIlerleme, useDemo,
} from './durum.js';

export default function Ciftlik() {
  const s = useDemo();
  const { seviye } = seviyeIlerleme(s.xp);
  const hepsi = Math.floor(s.arsalar.reduce((t, a) => t + a.birikmis, 0));
  const sonraki = s.arsalar.length < 4 ? s.arsalar.length : null;
  return (
    <div className="dm-sayfa">
      <section className="dm-kutu dm-ozet-serit">
        <div><span className="dm-ust-etiket">Toplam hız</span><strong className="dm-orta">{sayi(saniyeBasi(s), 1)}<small> muz / sn</small></strong></div>
        <div><span className="dm-ust-etiket">Depoda bekleyen</span><strong className="dm-orta">{sayi(hepsi)}<small> muz</small></strong></div>
        <div><span className="dm-ust-etiket">Çarpan</span><strong className="dm-orta">×{sayi(cokluCarpan(s) * (s.etki.ciftlik > Date.now() ? 1.5 : 1), 2)}</strong></div>
        <button type="button" className="dm-dugme dm-dugme-ana" disabled={hepsi < 1} onClick={() => useDemo.getState().arsaTopla()}><Hand />Hepsini topla</button>
      </section>

      <div className="dm-arsalar">
        {s.arsalar.map((a, i) => {
          const bedel = arsaYukseltBedeli(a);
          const sonu = a.seviye >= 5;
          return (
            <article key={i} className="dm-kutu dm-arsa">
              <header className="dm-kutu-baslik"><h2>Arsa {i + 1}</h2><span className="dm-mono">{a.seviye}. seviye</span></header>
              <img className="dm-kule" src={`/ciftlik/kule/${kuleKodu(a)}.webp`} alt="" width={120} height={120} draggable={false} />
              <p className="dm-soluk dm-orta-yazi">{a.yol ? `${YOLLAR[a.yol - 1].ad} yolu${a.seviye ? `: ${YOLLAR[a.yol - 1].adimlar[a.seviye - 1]}` : ''}` : 'Yol seçilmedi'}</p>
              <div className="dm-arsa-rakam"><span className="dm-mono">{sayi(arsaHizi(a) * cokluCarpan(s), 1)} / sn</span><span className="dm-mono dm-soluk">{sayi(Math.floor(a.birikmis))} depoda</span></div>
              <Cubuk oran={a.seviye / 5} renk="var(--dm-muz)" />
              <div className="dm-arsa-eylem">
                <button type="button" className="dm-dugme dm-kucuk" disabled={a.birikmis < 1} onClick={() => useDemo.getState().arsaTopla(i)}><Hand />Topla</button>
              </div>
              {!sonu && (
                <div className="dm-yollar">
                  {YOLLAR.map((y, yi) => {
                    const kilit = a.yol !== 0 && a.yol !== yi + 1;
                    return (
                      <button key={y.ad} type="button" className="dm-dugme dm-kucuk dm-yol" disabled={kilit || s.bakiye < bedel} onClick={() => useDemo.getState().arsaYukselt(i, yi + 1)}>
                        <span>{y.ad}: {y.adimlar[(a.yol === yi + 1 ? a.seviye : 0)]}</span><Tutar n={bedel} />
                      </button>
                    );
                  })}
                </div>
              )}
              {sonu && <p className="dm-art dm-orta-yazi">Son seviye</p>}
            </article>
          );
        })}
        {sonraki !== null && (
          <article className="dm-kutu dm-arsa dm-arsa-bos">
            {seviye >= ARSA_ACMA[sonraki] ? <Plus className="dm-buyuk-ikon" /> : <Lock className="dm-buyuk-ikon" />}
            <h2>Arsa {sonraki + 1}</h2>
            <p className="dm-soluk">{seviye >= ARSA_ACMA[sonraki] ? 'Yeni bir muz çiftliği kur.' : `${ARSA_ACMA[sonraki]}. seviyede açılır.`}</p>
            <button type="button" className="dm-dugme dm-dugme-ana" disabled={seviye < ARSA_ACMA[sonraki] || s.bakiye < arsaFiyati(sonraki)} onClick={() => useDemo.getState().arsaAc()}>Satın al <Tutar n={arsaFiyati(sonraki)} /></button>
          </article>
        )}
      </div>
    </div>
  );
}
