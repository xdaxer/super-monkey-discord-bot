import {
  ArrowRight, Castle, Coins, Crown, PawPrint, Shield, Swords, Trophy,
} from 'lucide-react';
import { useState } from 'react';

import { Bos, HataKutusu } from '@/components/Durumlar.jsx';
import { GeriSayim } from '@/components/GeriSayim.jsx';
import { Muz } from '@/components/Muz.jsx';
import { Iskelet } from '@/components/ui/iskelet.jsx';
import { SekmeIcerik, Sekmeler } from '@/components/ui/sekmeler.jsx';
import { bicim, cn } from '@/lib/utils.js';

import Dizilim from './klan/Dizilim.jsx';
import Kale from './klan/Kale.jsx';
import Klansiz from './klan/Klansiz.jsx';
import { Arma, klanRengi, useKlan } from './klan/ortak.jsx';
import Ordu from './klan/Ordu.jsx';
import Rakipler from './klan/Rakipler.jsx';
import Savas from './klan/Savas.jsx';

/** Savaşın tek cümlelik durumu ve oraya giden düğme. */
function SavasSeridi({ v, git }) {
  const s = v.klan.savas;
  if (!s || s.durum === 'bitti' || s.oyun?.bitti) {
    if (v.klan.kalkan) return <p className="flex items-center gap-2 text-sm text-mavi"><Shield className="size-4" />Kalkan altında · <GeriSayim hedef={v.klan.kalkan} className="sayi" /></p>;
    return null;
  }
  const hazirlik = s.durum === 'hazirlik';
  const sirada = !hazirlik && s.oyun && s.oyun.sira === s.taraf;
  return (
    <button
      type="button"
      onClick={git}
      className={cn('flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-[filter] hover:brightness-110', sirada ? 'bg-muz text-muz-metin' : 'bg-kirmizi/15 text-metin')}
    >
      <Swords className={cn('size-5 shrink-0', !sirada && 'text-kirmizi')} />
      <span className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">{s.taraf === 'saldiran' ? 'Saldırı' : 'Savunma'}: {s.rakip.ad}</span>
        <span className={cn(sirada ? 'text-muz-metin/80' : 'text-soluk')}>
          {' · '}
          {hazirlik ? <>başlamasına <GeriSayim hedef={s.baslangic} className="sayi" />. Dizilimini yap.</>
            : sirada ? <>sıra sizde, <GeriSayim hedef={s.oyun.siraBitis} className="sayi" /> kaldı.</>
              : <>sıra rakipte, tur {s.oyun.tur}/{s.oyun.sinir}.</>}
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0" />
    </button>
  );
}

function Bant({ v, git }) {
  const k = v.klan;
  const sira = v.klanlar.findIndex((x) => x.id === k.id) + 1;
  const lider = k.uyeler.find((u) => u.lider);
  const Olcu = ({ ikon: Ikon, etiket, children }) => (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[11px] text-silik"><Ikon className="size-3" />{etiket}</p>
      <p className="sayi truncate font-display text-xl font-semibold">{children}</p>
    </div>
  );
  return (
    <section className="relative overflow-hidden rounded-3xl border border-cizgi bg-yuzey">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-[0.12]" style={{ background: `linear-gradient(to bottom, ${klanRengi(k.id)}, transparent)` }} />
      <div className="relative flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Arma id={k.id} etiket={k.etiket} boyut={64} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold sm:text-3xl">{k.ad}</h1>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-soluk">
              <span>[{k.etiket}]</span>
              <span className="flex items-center gap-1"><Crown className="size-3.5 text-muz" />{lider?.ad}</span>
              {k.lider && <span className="text-muz">· sen yönetiyorsun</span>}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Olcu ikon={Coins} etiket="Hazine"><Muz miktar={k.hazine} boyut={18} className="font-semibold" /></Olcu>
          <Olcu ikon={PawPrint} etiket="Ordu gücü">{bicim(k.guc)}</Olcu>
          <Olcu ikon={Trophy} etiket="Sıralama">#{sira || '-'} <span className="text-sm font-normal text-soluk">/ {v.klanlar.length}</span></Olcu>
          <Olcu ikon={Castle} etiket="Puan">{k.puan}</Olcu>
        </div>
        <SavasSeridi v={v} git={git} />
      </div>
    </section>
  );
}

export default function Ekran() {
  const {
    veri: v, hata, yukleniyor, yenile, yap, bekliyor,
  } = useKlan();
  const [sekme, setSekme] = useState(null);
  if (yukleniyor && !v) return <div className="flex flex-col gap-5"><Iskelet className="h-48 rounded-3xl" /><Iskelet className="h-64" /></div>;
  if (hata && !v) return <HataKutusu hata={hata} tekrar={yenile} />;
  const ortak = { v, yap, bekliyor };
  if (!v.klan) return <Klansiz {...ortak} />;

  const s = v.klan.savas;
  const savasCanli = Boolean(s && s.durum !== 'bitti');
  const acik = sekme ?? (savasCanli ? 'savas' : 'kale');
  let savasIcerik;
  if (!s) {
    savasIcerik = (
      <Bos
        ikon={Swords}
        baslik="Savaş yok"
        aciklama={v.klan.lider ? 'Rakipler sekmesinden gücü yakın bir klana saldırı açabilirsin.' : 'Saldırıyı klan lideri açar. Saldırı gelirse burada dizilimini yaparsın.'}
      />
    );
  } else if (s.durum === 'hazirlik') savasIcerik = <Dizilim key={s.id} {...ortak} />;
  else if (!s.oyun) savasIcerik = <Bos ikon={Swords} baslik="Savaş bitti" aciklama={s.ozet?.neden ?? ''} />;
  else savasIcerik = <Savas key={`${s.id}-${s.oyun.tur}-${s.oyun.sira}`} {...ortak} />;

  return (
    <div className="flex flex-col gap-5">
      <Bant v={v} git={() => setSekme('savas')} />
      <Sekmeler
        deger={acik}
        degisti={setSekme}
        liste={[
          { deger: 'kale', ad: 'Kale', ikon: Castle },
          { deger: 'ordu', ad: 'Ordu', ikon: PawPrint },
          { deger: 'savas', ad: 'Savaş', ikon: Swords, rozet: savasCanli ? '!' : undefined },
          { deger: 'rakipler', ad: 'Rakipler', ikon: Trophy },
        ]}
      >
        <SekmeIcerik deger="kale"><Kale {...ortak} /></SekmeIcerik>
        <SekmeIcerik deger="ordu"><Ordu {...ortak} /></SekmeIcerik>
        <SekmeIcerik deger="savas">{savasIcerik}</SekmeIcerik>
        <SekmeIcerik deger="rakipler"><Rakipler {...ortak} /></SekmeIcerik>
      </Sekmeler>
    </div>
  );
}
