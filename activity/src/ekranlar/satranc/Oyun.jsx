import {
  ArrowLeft, Ban, Eye, Flag, Handshake, RotateCcw, Trophy, Unplug, WifiOff, X,
} from 'lucide-react';
import { makeFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { parseUci } from 'chessops/util';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { useSimdi } from '@/components/GeriSayim.jsx';
import { onayIste } from '@/components/Onay.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Kart } from '@/components/ui/kart.jsx';
import {
  azSureSesi, berabereSesi, kacisSesi, oyunBasladiSesi, satrancSesi, zaferSesi,
} from '@/lib/ses.js';
import { useUygulama } from '@/lib/store.js';
import { cn } from '@/lib/utils.js';
import { konfeti } from '../kumar/ortak.jsx';
import {
  birak, dinle, gonder, izle, onayliGonder,
} from './baglanti.js';
import { fenPozisyon, Tahta } from './Tahta.jsx';

const karsi = (r) => (r === 'white' ? 'black' : 'white');

const SEBEP = {
  mat: 'Şah mat',
  sure: 'Süre bitti',
  pes: 'Pes etti',
  terk: 'Oyunu terk etti',
  pat: 'Pat',
  yetersiz: 'Yetersiz materyal',
  tekrar: 'Üç kez tekrar',
  elli: '50 hamle kuralı',
  beraberlik: 'Beraberlik',
  iptal: 'Oyun iptal edildi',
  ilkHamle: 'İlk hamle yapılmadı, oyun iptal',
};

/** mm:ss; 10 sn altında onda bir saniye (chess.com gibi). */
function saatMetni(ms) {
  const t = Math.max(0, ms);
  if (t < 10_000) return `0:0${(t / 1000).toFixed(1)}`;
  const sn = Math.ceil(t / 1000);
  const dk = Math.floor(sn / 60);
  return `${dk}:${String(sn % 60).padStart(2, '0')}`;
}

/** Bir oyunun canlı durumu: tam durum + olaylar; yerel saat sunucu anlığından akar. */
function useOyun(oyunId, benId) {
  const [oyun, setOyun] = useState(null);
  const sonOyun = useRef(null);
  sonOyun.current = oyun;
  const [baglanti, setBaglanti] = useState('baglaniyor');
  const [hata, setHata] = useState(null);
  const [yeniOyun, setYeniOyun] = useState(null);

  useEffect(() => {
    setOyun(null);
    setHata(null);
    const birakDinle = dinle((m) => {
      if (m.t === '_durum') {
        setBaglanti(m.d);
        return;
      }
      if (m.t === 'hazir') return;
      if (m.oyun !== oyunId && m.d?.oyun !== oyunId) return;
      if (m.t === 'oyun' && !sonOyun.current && m.d.durum === 'basladi' && m.d.hamleler.length === 0) oyunBasladiSesi();
      if (m.t === 'hamle') {
        // Kendi hamlemizin sesi gönderirken çalındı; yalnız rakibinki (ve izlerken hepsi).
        const o = sonOyun.current;
        const yapan = m.d.ply % 2 === 0 ? o?.beyazId : o?.siyahId;
        if (yapan !== benId) satrancSesi(m.d.san);
      }
      if (m.t === 'oyun' || m.t === 'durum') {
        setOyun({ ...m.d, alindi: performance.now(), sapma: m.d.zaman - Date.now() });
        setHata(null);
      } else if (m.t === 'hamle') {
        setOyun((o) => {
          if (!o) return o;
          const pos = fenPozisyon(o.fen);
          return {
            ...o,
            hamleler: [...o.hamleler, m.d.u],
            sanlar: [...o.sanlar, m.d.san],
            fen: pos ? sonrakiFen(pos, m.d.u) : o.fen,
            saat: m.d.saat,
            beraberlikTeklifi: m.d.beraberlikTeklifi,
            durum: m.d.durum,
            sonuc: m.d.sonuc,
            sonHamle: m.d.sonHamle,
            ilkHamleSuresi: m.d.ilkHamleSuresi,
            alindi: performance.now(),
            sapma: m.d.zaman - Date.now(),
          };
        });
      } else if (m.t === 'terk') {
        setOyun((o) => (o ? { ...o, terk: m.d, terkAlindi: performance.now() } : o));
      } else if (m.t === 'cevrimici') {
        setOyun((o) => (o ? { ...o, cevrimici: m.d } : o));
      } else if (m.t === 'rovans') {
        setYeniOyun(m.d.yeni);
      } else if (m.t === 'hata') {
        if (m.d.sebep) setHata(m.d.sebep);
      }
    });
    izle(oyunId);
    return () => {
      birak(oyunId);
      birakDinle();
    };
  }, [oyunId, benId]);

  return {
    oyun, baglanti, hata, yeniOyun,
  };
}

/** Gelen hamleyi yerel pozisyona uygulayıp yeni FEN'i üretir. */
function sonrakiFen(pos, uci) {
  const h = parseUci(uci);
  if (!h || !pos.isLegal(h)) return makeFen(pos.toSetup());
  pos.play(h);
  return makeFen(pos.toSetup());
}

/** Oyuncu şeridi: avatar, ad, çevrimiçi, saat (chess.com düzeni: tahtanın üstünde ve altında). */
function OyuncuSeridi({
  uye, renk, oyun, simdi, ben,
}) {
  const s = oyun.saat;
  const akiyor = oyun.durum !== 'bitti' && s.calisiyor && s.sira === renk;
  const kalan = s[renk] - (akiyor ? simdi - oyun.alindi : 0);
  const acil = akiyor && kalan < 20_000;
  const cevrimici = oyun.cevrimici?.[renk];
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <Avatar uye={uye} boyut={36} />
        <span className={cn('absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-yuzey', cevrimici ? 'bg-yesil' : 'bg-silik')} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{uye.ad}{ben && <span className="ml-1.5 text-xs font-normal text-silik">(sen)</span>}</p>
        <p className="text-xs text-silik">{renk === 'white' ? 'Beyaz' : 'Siyah'}</p>
      </div>
      <div
        className={cn(
          'sayi min-w-[92px] rounded-lg px-3 py-1.5 text-right font-mono text-xl font-semibold tabular-nums transition-colors',
          akiyor ? 'bg-metin text-zemin' : 'bg-yuzey-3 text-soluk',
          acil && 'animate-salla bg-kirmizi text-white',
        )}
      >
        {saatMetni(kalan)}
      </div>
    </div>
  );
}

/** SAN listesi, ikişerli satırlar. */
function HamleListesi({ sanlar }) {
  const son = useRef(null);
  useEffect(() => { son.current?.scrollIntoView({ block: 'nearest' }); }, [sanlar.length]);
  const satirlar = [];
  for (let i = 0; i < sanlar.length; i += 2) satirlar.push([sanlar[i], sanlar[i + 1]]);
  if (satirlar.length === 0) return <p className="py-3 text-center text-sm text-silik">Henüz hamle yok</p>;
  return (
    <div className="max-h-56 overflow-y-auto font-mono text-[13px]">
      {satirlar.map(([b, s], i) => (
        <div key={i} ref={i === satirlar.length - 1 ? son : null} className={cn('grid grid-cols-[2.5rem_1fr_1fr] gap-1 px-2 py-1', i % 2 === 1 && 'bg-yuzey-3/40')}>
          <span className="text-silik">{i + 1}.</span>
          <span>{b}</span>
          <span>{s ?? ''}</span>
        </div>
      ))}
    </div>
  );
}

export function SatrancOyun({ oyunId, kapat, ac }) {
  const benId = useUygulama((s) => s.kullanici?.id);
  const {
    oyun, baglanti, hata, yeniOyun,
  } = useOyun(oyunId, benId);
  const azSureCalindi = useRef(false);
  // Bitiş sesi yalnız oyun gözümüzün önünde bittiyse (eski oyunu açınca değil).
  const canliGordu = useRef(false);
  if (oyun?.durum === 'basladi') canliGordu.current = true;
  const simdi = useSimdi(100);
  const blur = useRef(false);
  const bayrakZamani = useRef(0);
  const kutlandi = useRef(false);

  useEffect(() => {
    const f = () => { blur.current = true; };
    window.addEventListener('blur', f);
    return () => window.removeEventListener('blur', f);
  }, []);

  useEffect(() => { if (yeniOyun) ac(yeniOyun); }, [yeniOyun, ac]);

  const renk = oyun ? (oyun.beyazId === benId ? 'white' : oyun.siyahId === benId ? 'black' : null) : null;
  const bitti = oyun?.durum === 'bitti';
  const pos = useMemo(() => (oyun ? fenPozisyon(oyun.fen) : null), [oyun?.fen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sıradakinin süresi yerelde bittiyse sunucuya bildir (sunucu toleransla karar verir).
  useEffect(() => {
    if (!oyun || bitti || !oyun.saat.calisiyor) return;
    const s = oyun.saat;
    const z = performance.now();
    if (s[s.sira] - (z - oyun.alindi) <= 0 && z - bayrakZamani.current > 1000) {
      bayrakZamani.current = z;
      gonder('bayrak', { oyun: oyunId });
    }
  }, [simdi, oyun, bitti, oyunId]);

  useEffect(() => {
    if (!bitti || !renk || kutlandi.current || !canliGordu.current) return;
    kutlandi.current = true;
    if (oyun.sonuc?.kazanan === renk) {
      zaferSesi();
      konfeti();
    } else if (oyun.sonuc?.kazanan) kacisSesi();
    else berabereSesi();
  }, [bitti, renk, oyun?.sonuc]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kendi süremiz 10 sn'nin altına inince bir kez uyar.
  useEffect(() => {
    if (!oyun || bitti || !renk || azSureCalindi.current) return;
    const s = oyun.saat;
    const kalan = s[renk] - (s.calisiyor && s.sira === renk ? performance.now() - oyun.alindi : 0);
    if (kalan < 10_000 && oyun.dk * 60_000 > 20_000) {
      azSureCalindi.current = true;
      azSureSesi();
    }
  }, [simdi, oyun, bitti, renk]);

  const hamle = useCallback((uci) => {
    if (!oyun) return;
    const once = fenPozisyon(oyun.fen);
    const h = parseUci(uci);
    if (once && h && once.isLegal(h)) satrancSesi(makeSan(once, h));
    onayliGonder('hamle', {
      oyun: oyunId, u: uci, ply: oyun.hamleler.length, b: blur.current ? 1 : 0,
    });
    blur.current = false;
  }, [oyun, oyunId]);

  if (!oyun) {
    return (
      <Kart className="mx-auto flex w-full max-w-md flex-col items-center gap-3 py-10 text-center">
        {hata ? <p className="text-sm text-soluk">{hata}</p> : <p className="text-sm text-soluk">Oyun yükleniyor…</p>}
        <Button tur="hayalet" onClick={kapat}><ArrowLeft /> Lobiye dön</Button>
      </Kart>
    );
  }

  const yon = renk ?? 'white';
  const ust = karsi(yon);
  const uye = (r) => oyun.oyuncular[r];
  const sonHamle = oyun.hamleler.at(-1);
  const iptalEdilebilir = !bitti && oyun.hamleler.length < 2;
  const rakipTeklif = renk && oyun.beraberlikTeklifi === karsi(renk);
  const benTeklif = renk && oyun.beraberlikTeklifi === renk;
  const terk = oyun.terk && renk && oyun.terk.renk === karsi(renk) && !bitti
    ? Math.max(0, oyun.terk.kalan - (performance.now() - (oyun.terkAlindi ?? oyun.alindi)))
    : null;
  const ilkHamleKalan = !bitti && oyun.ilkHamleSuresi
    ? Math.max(0, oyun.sonHamle + oyun.ilkHamleSuresi - (Date.now() + oyun.sapma))
    : null;
  const siradaki = pos?.turn;

  const pes = async () => {
    if (iptalEdilebilir) {
      gonder('iptal', { oyun: oyunId });
      return;
    }
    if (await onayIste({
      baslik: 'Pes et', metin: 'Oyunu kaybetmiş sayılırsın. Emin misin?', evet: 'Pes et', tehlikeli: true,
    })) gonder('pes', { oyun: oyunId });
  };

  const sonucMetni = () => {
    const s = oyun.sonuc;
    if (!s) return '';
    if (!s.kazanan) return SEBEP[s.sebep];
    const kazanan = uye(s.kazanan).ad;
    if (s.sebep === 'pes' || s.sebep === 'terk') return `${uye(karsi(s.kazanan)).ad} ${SEBEP[s.sebep].toLocaleLowerCase('tr')}. ${kazanan} kazandı.`;
    return `${SEBEP[s.sebep]}. ${kazanan} kazandı.`;
  };
  const kazandim = bitti && oyun.sonuc?.kazanan && oyun.sonuc.kazanan === renk;
  const kaybettim = bitti && oyun.sonuc?.kazanan && renk && oyun.sonuc.kazanan !== renk;

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Kart className="flex flex-col gap-3 p-3 sm:p-4">
        <OyuncuSeridi uye={uye(ust)} renk={ust} oyun={oyun} simdi={performance.now()} ben={ust === renk} />
        <div className="relative">
          <Tahta
            fen={oyun.fen}
            sonHamle={sonHamle}
            yon={yon}
            renk={renk}
            oynanabilir={Boolean(renk) && !bitti}
            hamle={hamle}
          />
          {baglanti !== 'acik' && (
            <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-cizgi-guclu bg-yuzey-2/95 px-3 py-1.5 text-xs text-soluk">
              <WifiOff className="size-3.5" /> Bağlantı yeniden kuruluyor…
            </div>
          )}
        </div>
        <OyuncuSeridi uye={uye(yon)} renk={yon} oyun={oyun} simdi={performance.now()} ben={yon === renk} />
      </Kart>

      <div className="flex flex-col gap-4">
        <Kart className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold">{oyun.dk}+{oyun.artis} satranç</p>
              <p className="text-xs text-silik">{renk ? (bitti ? 'Oyun bitti' : siradaki === renk ? 'Sıra sende' : 'Rakibin düşünüyor') : <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> İzliyorsun</span>}</p>
            </div>
            <Button tur="hayalet" boyut="ikon" onClick={kapat} aria-label="Lobiye dön"><X /></Button>
          </div>

          {ilkHamleKalan !== null && renk === siradaki && (
            <p className="rounded-lg bg-muz/10 px-3 py-2 text-sm text-muz">İlk hamleni {Math.ceil(ilkHamleKalan / 1000)} sn içinde yap, yoksa oyun iptal olur.</p>
          )}

          {terk !== null && (
            <div className="flex flex-col gap-2 rounded-lg border border-cizgi bg-yuzey-3/60 p-3">
              <p className="flex items-center gap-2 text-sm"><Unplug className="size-4 text-turuncu" /> Rakibin oyundan ayrıldı.</p>
              {terk > 0 ? (
                <p className="text-xs text-soluk">{Math.ceil(terk / 1000)} sn içinde dönmezse zafer isteyebilirsin.</p>
              ) : (
                <div className="flex gap-2">
                  <Button tur="basari" boyut="sm" onClick={() => gonder('zafer', { oyun: oyunId })}><Trophy /> Zaferi al</Button>
                  <Button boyut="sm" onClick={() => gonder('zafer', { oyun: oyunId, beraberlik: true })}><Handshake /> Berabere</Button>
                </div>
              )}
            </div>
          )}

          {rakipTeklif && !bitti && (
            <div className="flex flex-col gap-2 rounded-lg border border-muz/40 bg-muz/[0.07] p-3">
              <p className="text-sm">Rakibin beraberlik teklif ediyor.</p>
              <div className="flex gap-2">
                <Button tur="ana" boyut="sm" onClick={() => gonder('beraberlik', { oyun: oyunId, evet: true })}>Kabul et</Button>
                <Button boyut="sm" onClick={() => gonder('beraberlik', { oyun: oyunId, evet: false })}>Reddet</Button>
              </div>
            </div>
          )}

          {bitti && (
            <div className={cn('flex items-center gap-3 rounded-xl border p-3', kazandim ? 'border-yesil/40 bg-yesil/[0.08]' : kaybettim ? 'border-kirmizi/35 bg-kirmizi/[0.07]' : 'border-cizgi bg-yuzey-3/60')}>
              {oyun.sonuc?.kazanan ? <Trophy className={cn('size-6 shrink-0', kazandim ? 'text-yesil' : kaybettim ? 'text-kirmizi' : 'text-muz')} /> : <Handshake className="size-6 shrink-0 text-soluk" />}
              <div className="min-w-0">
                <p className="font-semibold">{kazandim ? 'Kazandın' : kaybettim ? 'Kaybettin' : oyun.sonuc?.kazanan ? 'Oyun bitti' : 'Berabere'}</p>
                <p className="text-sm text-soluk">{sonucMetni()}</p>
              </div>
            </div>
          )}

          {renk && !bitti && (
            <div className="grid grid-cols-2 gap-2">
              <Button boyut="sm" disabled={iptalEdilebilir || benTeklif} onClick={() => gonder('beraberlik', { oyun: oyunId, evet: true })}>
                <Handshake /> {benTeklif ? 'Teklif edildi' : 'Beraberlik'}
              </Button>
              <Button boyut="sm" tur="cizgili" onClick={pes}>
                {iptalEdilebilir ? <><Ban /> İptal et</> : <><Flag /> Pes et</>}
              </Button>
            </div>
          )}

          {renk && bitti && oyun.sonuc?.sebep !== 'iptal' && oyun.sonuc?.sebep !== 'ilkHamle' && (
            oyun.rovans === karsi(renk)
              ? <Button tur="ana" onClick={() => gonder('rovans', { oyun: oyunId, evet: true })}><RotateCcw /> Rövanşı kabul et</Button>
              : oyun.rovans === renk
                ? <Button disabled><RotateCcw /> Rövanş istendi</Button>
                : <Button onClick={() => gonder('rovans', { oyun: oyunId, evet: true })}><RotateCcw /> Rövanş iste</Button>
          )}
          {bitti && <Button tur="hayalet" onClick={kapat}><ArrowLeft /> Lobiye dön</Button>}
        </Kart>

        <Kart className="p-2">
          <HamleListesi sanlar={oyun.sanlar} />
        </Kart>
        {hata && <p className="px-1 text-xs text-kirmizi">{hata}</p>}
      </div>
    </div>
  );
}
