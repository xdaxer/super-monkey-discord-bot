import {
  Check, ChessKnight, Clock, Crown, Eye, History, Play, Send, Swords, UserRound, X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { EkranBaslik } from '@/components/Bolum.jsx';
import { Bos, HataKutusu, Yukleniyor } from '@/components/Durumlar.jsx';
import { GeriSayim } from '@/components/GeriSayim.jsx';
import { UyeSecici } from '@/components/UyeSecici.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Kart, KartBaslik } from '@/components/ui/kart.jsx';
import { api } from '@/lib/api.js';
import { bildirimGoster } from '@/lib/bildirim.jsx';
import { useApi, useIslem } from '@/lib/kancalar.js';
import { davetSesi } from '@/lib/ses.js';
import { useUygulama } from '@/lib/store.js';
import { cn } from '@/lib/utils.js';
import { dinle } from './satranc/baglanti.js';
import { SatrancOyun } from './satranc/Oyun.jsx';

/** Sunucudaki SURELER ile aynı (app/lib/satranc/oyun.js). */
const SURELER = [[1, 0], [3, 2], [5, 3], [10, 5], [15, 10]];
const RENKLER = [['rastgele', 'Rastgele'], ['beyaz', 'Beyaz'], ['siyah', 'Siyah']];

function Secenek({ secili, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-10 rounded-[10px] border px-3 text-sm font-medium transition-colors pointer-coarse:h-11',
        secili ? 'border-muz bg-muz/15 text-muz' : 'border-cizgi bg-yuzey-3 text-soluk hover:border-cizgi-guclu hover:text-metin',
      )}
    >
      {children}
    </button>
  );
}

function MeydanOku({ yenile }) {
  const [rakip, setRakip] = useState(null);
  const [secici, setSecici] = useState(false);
  const [sure, setSure] = useState([5, 3]);
  const [renk, setRenk] = useState('rastgele');
  const [calistir, bekliyor] = useIslem();

  const gonder = () => calistir(async () => {
    await api('/api/satranc/davet', {
      govde: {
        rakipId: rakip.id, dk: sure[0], artis: sure[1], renk,
      },
    });
    bildirimGoster(`${rakip.ad} davet edildi. Kabul edince oyun açılır.`, 'basari');
    setRakip(null);
    yenile();
  });

  return (
    <Kart vurgu>
      <KartBaslik ikon={Swords} baslik="Meydan oku" aciklama="Bir üyeyi 1'e 1 satranca davet et" />
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setSecici(true)}
          className="flex items-center gap-3 rounded-xl border border-cizgi bg-yuzey-3/60 p-3 text-left transition-colors hover:border-cizgi-guclu"
        >
          {rakip ? <Avatar uye={rakip} boyut={32} /> : <span className="grid size-8 place-items-center rounded-full bg-yuzey-3 text-silik"><UserRound className="size-4" /></span>}
          <span className={cn('text-sm', rakip ? 'font-semibold' : 'text-soluk')}>{rakip ? rakip.ad : 'Rakip seç'}</span>
        </button>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-silik"><Clock className="size-3.5" /> Süre (dakika + hamle başı saniye)</p>
          <div className="flex flex-wrap gap-2">
            {SURELER.map(([dk, a]) => (
              <Secenek key={`${dk}+${a}`} secili={sure[0] === dk && sure[1] === a} onClick={() => setSure([dk, a])}>{dk}+{a}</Secenek>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-silik">Senin rengin</p>
          <div className="flex flex-wrap gap-2">
            {RENKLER.map(([d, ad]) => <Secenek key={d} secili={renk === d} onClick={() => setRenk(d)}>{ad}</Secenek>)}
          </div>
        </div>

        <Button tur="ana" disabled={!rakip} bekliyor={bekliyor} onClick={gonder}><Send /> Davet gönder</Button>
      </div>
      <UyeSecici acik={secici} degisti={setSecici} sec={setRakip} baslik="Rakip seç" />
    </Kart>
  );
}

function DavetSatiri({ davet, gelen, yenile }) {
  const [calistir, bekliyor] = useIslem();
  const kisi = gelen ? davet.gonderen : davet.alan;
  const kabul = () => calistir(async () => { await api(`/api/satranc/davet/${davet.id}/kabul`, { govde: {} }); });
  const kapat = () => calistir(async () => {
    await api(`/api/satranc/davet/${davet.id}/kapat`, { govde: {} });
    yenile();
  });
  const renkMetni = davet.renk === 'rastgele' ? 'rastgele renk' : `${gelen ? 'o' : 'sen'} ${davet.renk}`;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-cizgi bg-yuzey-3/50 p-3">
      <Avatar uye={kisi} boyut={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{kisi.ad}</p>
        <p className="text-xs text-silik">{davet.dk}+{davet.artis} · {renkMetni} · <GeriSayim hedef={davet.bitis} bitince="süresi doldu" /></p>
      </div>
      {gelen ? (
        <div className="flex gap-2">
          <Button tur="basari" boyut="sm" bekliyor={bekliyor} onClick={kabul}><Check /> Kabul</Button>
          <Button tur="hayalet" boyut="ikon" onClick={kapat} aria-label="Reddet"><X /></Button>
        </div>
      ) : (
        <Button tur="hayalet" boyut="sm" bekliyor={bekliyor} onClick={kapat}>Geri çek</Button>
      )}
    </div>
  );
}

function OyunSatiri({ oyun, benId, ac }) {
  const benBeyaz = oyun.beyaz.id === benId;
  const rakip = benBeyaz ? oyun.siyah : oyun.beyaz;
  const izleyici = oyun.beyaz.id !== benId && oyun.siyah.id !== benId;
  let sonuc = null;
  if (oyun.durum === 'bitti') {
    const k = oyun.sonuc?.kazanan;
    const iptal = ['iptal', 'ilkHamle'].includes(oyun.sonuc?.sebep);
    if (iptal) sonuc = <span className="text-silik">İptal</span>;
    else if (!k) sonuc = <span className="text-soluk">Berabere</span>;
    else if ((k === 'white') === benBeyaz) sonuc = <span className="font-semibold text-yesil">Kazandın</span>;
    else sonuc = <span className="font-semibold text-kirmizi">Kaybettin</span>;
  }
  return (
    <button type="button" onClick={() => ac(oyun.id)} className="flex w-full items-center gap-3 rounded-xl border border-cizgi bg-yuzey-3/50 p-3 text-left transition-colors hover:border-cizgi-guclu">
      {izleyici ? (
        <div className="flex -space-x-2"><Avatar uye={oyun.beyaz} boyut={30} /><Avatar uye={oyun.siyah} boyut={30} /></div>
      ) : <Avatar uye={rakip} boyut={32} />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{izleyici ? `${oyun.beyaz.ad} – ${oyun.siyah.ad}` : `${rakip.ad} ile`}</p>
        <p className="text-xs text-silik">{oyun.dk}+{oyun.artis} · {Math.ceil(oyun.hamle / 2)} hamle</p>
      </div>
      {sonuc ? <span className="text-sm">{sonuc}</span> : izleyici ? <Eye className="size-4 text-soluk" /> : <Play className="size-4 text-muz" />}
    </button>
  );
}

function Lobi({ ac }) {
  const benId = useUygulama((s) => s.kullanici?.id);
  const {
    veri, hata, yenile,
  } = useApi('/api/satranc', { aralik: 15000 });

  useEffect(() => dinle((m) => {
    if (m.t === 'lobi') {
      yenile({ sessiz: true });
      davetSesi();
    } else if (m.t === 'basladi') ac(m.d.oyun);
  }), [yenile, ac]);

  if (hata && !veri) return <HataKutusu hata={hata} tekrar={yenile} />;
  if (!veri) return <Yukleniyor />;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        {veri.benim.length > 0 && (
          <Kart vurgu>
            <KartBaslik ikon={Play} baslik="Süren oyunun" />
            <div className="flex flex-col gap-2">{veri.benim.map((o) => <OyunSatiri key={o.id} oyun={o} benId={benId} ac={ac} />)}</div>
          </Kart>
        )}
        <MeydanOku yenile={yenile} />
      </div>
      <div className="flex flex-col gap-4">
        <Kart>
          <KartBaslik ikon={Send} baslik="Davetler" aciklama="Davetler 10 dakika geçerli" />
          {veri.gelen.length === 0 && veri.giden.length === 0 && <p className="py-4 text-center text-sm text-silik">Bekleyen davet yok</p>}
          <div className="flex flex-col gap-2">
            {veri.gelen.map((d) => <DavetSatiri key={d.id} davet={d} gelen yenile={yenile} />)}
            {veri.giden.map((d) => <DavetSatiri key={d.id} davet={d} gelen={false} yenile={yenile} />)}
          </div>
        </Kart>
        {veri.canli.length > 0 && (
          <Kart>
            <KartBaslik ikon={Eye} baslik="Şu an oynananlar" aciklama="Tıkla, canlı izle" />
            <div className="flex flex-col gap-2">{veri.canli.map((o) => <OyunSatiri key={o.id} oyun={o} benId={benId} ac={ac} />)}</div>
          </Kart>
        )}
        <Kart>
          <KartBaslik ikon={History} baslik="Son oyunların" />
          {veri.son.length === 0
            ? <Bos ikon={Crown} baslik="Henüz oyun yok" aciklama="İlk maçın burada görünecek." className="py-6" />
            : <div className="flex flex-col gap-2">{veri.son.map((o) => <OyunSatiri key={o.id} oyun={o} benId={benId} ac={ac} />)}</div>}
        </Kart>
      </div>
    </div>
  );
}

/** 1'e 1 satranç: lobi (davet, süren ve son oyunlar) ve canlı oyun. */
export default function Ekran({ secenek }) {
  const [oyunId, setOyunId] = useState(secenek?.oyun ?? null);
  useEffect(() => { if (secenek?.oyun) setOyunId(secenek.oyun); }, [secenek]);
  const ac = useCallback((id) => setOyunId(id), []);
  const kapat = useCallback(() => setOyunId(null), []);

  return (
    <div className="flex flex-col gap-5">
      <EkranBaslik ikon={ChessKnight} baslik="Satranç" aciklama="Üyelerle 1'e 1, canlı saatli satranç" />
      {oyunId ? <SatrancOyun key={oyunId} oyunId={oyunId} kapat={kapat} ac={ac} /> : <Lobi ac={ac} />}
    </div>
  );
}
