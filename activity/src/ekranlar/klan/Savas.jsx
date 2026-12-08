import {
  Anchor, Crosshair, Flag, Flame, House, ScrollText, Send, ShieldPlus, Trees, Trophy, X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useEffect, useMemo, useRef, useState,
} from 'react';

import { GeriSayim } from '@/components/GeriSayim.jsx';
import { NesneGorseli, nadirlikRengi } from '@/components/Gorsel.jsx';
import { Muz } from '@/components/Muz.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { cn } from '@/lib/utils.js';

import {
  Arma, EYLEMLER, Portre, YETENEK_HEDEFI, durumlar,
} from './ortak.jsx';

// ── Sahne ────────────────────────────────────────────────────────────────
// Her cephe kendi arenası: iki taraf karşı karşıya, bizimkiler solda, rakip
// sağda. Parlak, doygun gündüz sahneleri; arka plan SVG ile çizilir.

/** Kalın siyah kenarlı oyun yazısı. */
export const CIZGILI = {
  textShadow: '-2px -2px 0 #111, 2px -2px 0 #111, -2px 2px 0 #111, 2px 2px 0 #111, 0 4px 0 #111',
};

const SAHNELER = [
  {
    ikon: Trees,
    gok: 'linear-gradient(180deg, #5cc8f5 0%, #a7e6f7 45%, #c9f2c7 70%)',
    zemin: ['#5bd16a', '#2f9e44'],
    cizim: (
      <g>
        <ellipse cx="120" cy="40" rx="60" ry="14" fill="#fff" opacity="0.7" />
        <ellipse cx="640" cy="30" rx="80" ry="16" fill="#fff" opacity="0.6" />
        <g fill="#1f7a3a">
          {[10, 80, 150, 560, 630, 700, 770].map((x, i) => (
            <path key={x} d={`M${x} ${150 - (i % 3) * 10} l30 -${78 + (i % 2) * 24} l30 ${78 + (i % 2) * 24}z`} />
          ))}
        </g>
        <g fill="#2b9a4b">{[50, 120, 600, 680, 740].map((x) => <path key={x} d={`M${x} 158 l22 -54 l22 54z`} />)}</g>
      </g>
    ),
  },
  {
    ikon: Anchor,
    gok: 'linear-gradient(180deg, #3fb6f2 0%, #8fdcfa 50%, #c6f1fb 68%)',
    zemin: ['#2ab3c9', '#13849a'],
    cizim: (
      <g>
        <ellipse cx="200" cy="36" rx="70" ry="13" fill="#fff" opacity="0.75" />
        <ellipse cx="560" cy="48" rx="56" ry="11" fill="#fff" opacity="0.6" />
        <g fill="#7a4a22">
          <path d="M30 152 h130 l-14 -18 h-102z" />
          <rect x="88" y="62" width="5" height="72" />
          <path d="M93 66 l40 52 h-40z" fill="#f8fafc" />
          {[615, 645, 675, 705, 735, 765].map((x) => <rect key={x} x={x} y="120" width="8" height="44" />)}
          <rect x="605" y="116" width="170" height="7" fill="#8b5a2b" />
        </g>
      </g>
    ),
  },
  {
    ikon: House,
    gok: 'linear-gradient(180deg, #ff8a3d 0%, #ffb661 45%, #ffe3a3 70%)',
    zemin: ['#d9893a', '#a85f1f'],
    cizim: (
      <g>
        <circle cx="400" cy="70" r="34" fill="#fff3c4" opacity="0.85" />
        <g fill="#8a3b14">
          {[[20, 50], [100, 64], [570, 56], [650, 46], [730, 66]].map(([x, h]) => (
            <g key={x}>
              <path d={`M${x} 160 v-${h} l34 -28 l34 28 v${h}z`} />
              <rect x={x + 26} y={160 - h * 0.55} width="16" height={h * 0.55} fill="#4a1d08" />
            </g>
          ))}
        </g>
      </g>
    ),
  },
];

function Sahne({ c, children }) {
  const z = SAHNELER[c] ?? SAHNELER[0];
  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-black/60 shadow-[0_6px_0_rgba(0,0,0,0.35)]" style={{ background: z.gok }}>
      <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: 'radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.9), transparent 55%)' }} />
      <svg viewBox="0 0 800 200" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        {z.cizim}
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]" style={{ background: `linear-gradient(180deg, ${z.zemin[0]}, ${z.zemin[1]})` }} />
      <div className="pointer-events-none absolute inset-x-[6%] bottom-[22%] h-[16%] rounded-[50%] bg-black/10" />
      <div className="relative">{children}</div>
    </div>
  );
}

/** Tur başında ortada patlayan yazı; her tur bir kez. */
const gosterilenAfis = new Set();
function Afis({ anahtar, metin }) {
  const [goster] = useState(() => !gosterilenAfis.has(anahtar));
  useEffect(() => { gosterilenAfis.add(anahtar); }, [anahtar]);
  if (!goster) return null;
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-40 grid place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.8, times: [0, 0.1, 0.75, 1] }}
    >
      <motion.span
        initial={{ scale: 2.4, rotate: -8 }}
        animate={{ scale: 1, rotate: -4 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        className="font-display text-5xl font-black italic text-muz sm:text-7xl"
        style={CIZGILI}
      >
        {metin}
      </motion.span>
    </motion.div>
  );
}

/** Köşedeki takım paneli: cephedeki her birimin portresi ve kalın can çubuğu. */
function TakimPaneli({ liste, rakip, ad, secili }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', rakip && 'items-end')}>
      <span className="max-w-full truncate rounded-md bg-black/55 px-2 py-0.5 font-display text-xs font-bold italic text-white" style={CIZGILI}>{ad}</span>
      {liste.map((b) => {
        const oran = Math.max(0, b.can / b.maxCan);
        return (
          <div
            key={b.id}
            className={cn(
              'flex w-full max-w-56 items-center gap-1.5 rounded-xl border-2 bg-black/55 p-1 backdrop-blur-sm',
              rakip && 'flex-row-reverse',
              secili === b.id ? 'border-muz' : 'border-black/40',
              b.can <= 0 && 'opacity-40 grayscale',
            )}
          >
            <Portre kart={b.kart} nadirlik={b.nadirlik} boyut={30} className="rounded-lg" />
            <div className="min-w-0 flex-1">
              <div className={cn('flex items-baseline gap-1', rakip && 'flex-row-reverse')}>
                <span className="truncate text-[11px] font-bold text-white">{b.ad}</span>
                <span className="sayi ml-auto text-[10px] text-white/70">{Math.max(0, Math.round(b.can))}/{b.maxCan}</span>
              </div>
              <div className="mt-0.5 h-2.5 overflow-hidden rounded-full border border-black bg-black/70">
                <div
                  className={cn('h-full rounded-full bg-gradient-to-b transition-[width] duration-700', oran > 0.5 ? 'from-lime-300 to-green-600' : oran > 0.25 ? 'from-yellow-200 to-amber-500' : 'from-rose-300 to-red-600', rakip && 'ml-auto')}
                  style={{ width: `${oran * 100}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Hasar tahmini (lib/klan-savas.js vur ile aynı formül; koruma ve zırh hariç) ──

const tahmin = (a, h) => {
  const atk = a.atk * (a.hazir ? 2 : 1) * (a.sira === 'arka' ? 0.85 : 1);
  return Math.round((atk * 60) / (30 + h.def * (h.savun ? 1.6 : 1)) * (h.sira === 'arka' ? 0.7 : 1));
};

/** Önceki görüşteki canlar: tur değişince düşen/iyileşen sayıyı uçurmak için. */
const oncekiCan = new Map();

// ── Savaşçı (arenadaki büyük gövde) ──────────────────────────────────────

function Savasci({
  b, rakip, emir, adlar, secili, hedeflenebilir, bekliyorEmir, onClick, fark, tahminiHasar, boyut,
}) {
  const olu = b.can <= 0;
  const oran = Math.max(0, b.can / b.maxCan);
  const d = durumlar(b);
  const E = emir && (emir.eylem === 'yetenek' ? { ikon: Flame, ad: b.yetenek?.ad } : EYLEMLER[emir.eylem]);
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      animate={fark < 0 ? { x: [0, -8, 8, -5, 5, 0] } : {}}
      transition={{ duration: 0.45, delay: 0.9 }}
      className={cn('relative flex flex-col items-center outline-none', olu && 'opacity-30 grayscale', onClick && 'cursor-pointer')}
      style={{ width: boyut + (boyut < 50 ? 6 : 16) }}
    >
      <span className="relative grid place-items-center" style={{ width: boyut, height: boyut }}>
        <span className={cn('absolute -bottom-1.5 left-1/2 h-4 w-[95%] -translate-x-1/2 rounded-[50%]', secili ? 'bg-muz/70 shadow-[0_0_18px_6px_rgba(255,212,59,0.55)]' : hedeflenebilir ? 'bg-red-500/60' : 'bg-black/30')} />
        <motion.span
          className="relative"
          animate={secili ? { y: [0, -8, 0] } : { y: 0 }}
          transition={secili ? { duration: 1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
        >
          <span className="block drop-shadow-[0_5px_0_rgba(0,0,0,0.35)]" style={{ transform: rakip ? 'scaleX(-1)' : undefined }}>
            <NesneGorseli kimlik={b.kart} boyut={boyut} />
          </span>
        </motion.span>
        {hedeflenebilir && (
          <span className="absolute inset-0 grid place-items-center">
            <Crosshair className="size-3/4 animate-parla text-red-600 drop-shadow-[0_0_2px_#fff]" strokeWidth={3} />
            {tahminiHasar != null && (
              <span className="sayi absolute -top-2 font-display text-lg font-black italic text-white" style={CIZGILI}>~{tahminiHasar}</span>
            )}
          </span>
        )}
        <AnimatePresence>
          {fark ? (
            <motion.span
              key="fark"
              initial={{ opacity: 0, y: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 1, 0], y: -44, scale: [0.4, 1.4, 1.1, 1.1] }}
              transition={{ duration: 2, delay: 0.9 }}
              className={cn('sayi pointer-events-none absolute top-1/4 z-20 font-display text-3xl font-black italic', fark < 0 ? 'text-white' : 'text-lime-300')}
              style={CIZGILI}
            >
              {fark < 0 ? fark : `+${fark}`}
            </motion.span>
          ) : null}
        </AnimatePresence>
        {bekliyorEmir && !E && <span className="absolute right-0 top-0 grid size-5 animate-parla place-items-center rounded-full border-2 border-black bg-muz font-display text-xs font-black text-black">!</span>}
      </span>

      <span className="mt-2 flex w-full flex-col items-center gap-0.5">
        <span className="max-w-full truncate rounded-md bg-black/60 px-1.5 text-[10px] font-bold text-white">{b.ad}</span>
        <span className="h-1.5 w-[80%] overflow-hidden rounded-full border border-black bg-black/60">
          <span className={cn('block h-full', rakip ? 'bg-red-500' : 'bg-lime-400')} style={{ width: `${oran * 100}%` }} />
        </span>
      </span>
      {d.length > 0 && (
        <span className="mt-0.5 flex flex-wrap justify-center gap-0.5">
          {d.map((x) => <span key={x.ad} title={x.ad} className={cn('grid size-5 place-items-center rounded-md border border-black/50 bg-black/70', x.renk)}><x.ikon className="size-3" /></span>)}
        </span>
      )}
      {E && (
        <span className="mt-1 flex max-w-full items-center gap-1 truncate rounded-md border border-black bg-muz px-1.5 py-0.5 text-[10px] font-bold text-black">
          <E.ikon className="size-3 shrink-0" />{E.ad}{emir.hedef && adlar[emir.hedef] ? ` → ${adlar[emir.hedef]}` : ''}
        </span>
      )}
    </motion.button>
  );
}

// ── Üst bant, sonuç, takviye ─────────────────────────────────────────────

function Skor({ v, s, o, benimSiram }) {
  const bizim = o.cepheler.filter((c) => c === s.taraf).length;
  const onlarin = o.cepheler.filter((c) => c && c !== s.taraf).length;
  return (
    <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-cizgi bg-yuzey p-3 sm:gap-5 sm:p-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <Arma id={v.klan.id} etiket={v.klan.etiket} boyut={40} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{v.klan.ad}</p>
          <p className="text-[11px] text-yesil">{bizim} cephe</p>
        </div>
      </div>
      <div className="flex flex-col items-center">
        <span className="font-display text-2xl font-bold italic text-muz [text-shadow:0_2px_0_#000]">VS</span>
        {!o.bitti && <span className="sayi text-[11px] text-silik">Tur {o.tur}/{o.sinir}</span>}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3">
        <div className="min-w-0 text-right">
          <p className="truncate font-semibold">{s.rakip.ad}</p>
          <p className="text-[11px] text-kirmizi">{onlarin} cephe</p>
        </div>
        <Arma id={s.rakip.id} etiket={s.rakip.etiket} boyut={40} />
      </div>
      {!o.bitti && (
        <span className={cn('absolute inset-x-0 bottom-0 h-0.5', benimSiram ? 'bg-muz' : 'bg-kirmizi/60')} />
      )}
    </div>
  );
}

function Sonuc({ s }) {
  const z = s.kazandik;
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cn('flex flex-col items-center gap-2 rounded-2xl border p-6 text-center', z ? 'border-muz/50 bg-muz/[0.08]' : 'border-kirmizi/40 bg-kirmizi/[0.06]')}
    >
      {z ? <Trophy className="size-12 text-muz" /> : <Flag className="size-12 text-kirmizi" />}
      <p className="font-display text-4xl font-bold italic">{z ? 'ZAFER!' : 'YENİLGİ'}</p>
      {s.ozet?.calinan > 0 && (
        <p className="flex flex-wrap items-center justify-center gap-1 text-sm text-soluk">
          {z ? 'Çalınan' : 'Kaybedilen'} <Muz miktar={s.ozet.calinan} boyut={14} /> · üye başı <Muz miktar={s.ozet.kisiBasi} boyut={14} />
          {s.ozet.yikilan ? ` · yıkılan çiftlik ${s.ozet.yikilan}` : ''}
        </p>
      )}
      {s.ozet?.neden && <p className="text-sm text-soluk">{s.ozet.neden}</p>}
    </motion.div>
  );
}

function TakviyePenceresi({
  acik, degisti, v, o, yap, bekliyor,
}) {
  const savastakiler = new Set(o.birimler.map((b) => b.maymunId));
  const yedekler = v.klan.maymunlar.filter((m) => !savastakiler.has(m.id));
  const [m, setM] = useState(null);
  const [cephe, setCephe] = useState(o.cepheler.findIndex((c) => !c));
  const [sira, setSira] = useState('on');
  return (
    <Pencere acik={acik} degisti={degisti} ikon={ShieldPlus} baslik="Takviye gönder" aciklama={<>Tur başına bir maymun. Bedel hazineden: <Muz miktar={o.takviyeBedeli} boyut={12} /></>}>
      <div className="flex flex-col gap-4 p-5">
        <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto">
          {yedekler.length === 0 && <p className="col-span-full text-sm text-soluk">Yedekte maymun yok.</p>}
          {yedekler.map((x) => (
            <button key={x.id} type="button" aria-pressed={m === x.id} onClick={() => setM(x.id)} className={cn('secim flex flex-col items-center gap-1 rounded-xl border bg-yuzey-2 p-2', m === x.id ? 'border-muz' : 'border-cizgi')}>
              <Portre kart={x.kart} nadirlik={x.nadirlik} boyut={36} />
              <span className="w-full truncate text-[11px] font-semibold">{x.ad}</span>
              <span className="sayi text-[10px] text-silik">güç {x.guc}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {v.sabitler.cepheler.map((ad, i) => (
            <Button key={ad} boyut="sm" tur={cephe === i ? 'ana' : 'ikincil'} disabled={Boolean(o.cepheler[i])} onClick={() => setCephe(i)}>{ad}</Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button boyut="sm" tur={sira === 'on' ? 'ana' : 'ikincil'} onClick={() => setSira('on')}>Ön sıra</Button>
          <Button boyut="sm" tur={sira === 'arka' ? 'ana' : 'ikincil'} onClick={() => setSira('arka')}>Arka sıra</Button>
        </div>
        <Button tur="ana" boyut="lg" disabled={bekliyor || !m || cephe < 0} onClick={async () => { if (await yap('takviye', { maymunId: m, cephe, sira })) degisti(false); }}>Gönder</Button>
      </div>
    </Pencere>
  );
}

// ── Hamle paneli (Dragon City'nin alt saldırı düğmeleri) ────────────────

const EYLEM_RENGI = {
  saldir: 'from-red-400 to-red-600',
  savun: 'from-sky-400 to-blue-600',
  koru: 'from-emerald-400 to-green-600',
  hazirlan: 'from-amber-300 to-orange-500',
  yetenek: 'from-fuchsia-400 to-violet-600',
};

function HamlePaneli({
  b, emir, setEmir, bekleyenler, verilen, gonder, bekliyor, sec, adayHasar,
}) {
  if (!b) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm text-soluk">
            {bekleyenler.length > 0 ? <>Emir bekleyen <span className="font-semibold text-muz">{bekleyenler.length}</span> maymunun var.</> : 'Bütün maymunların emir aldı. Gönder!'}
          </p>
          <Button tur="ana" boyut="lg" disabled={bekliyor || !verilen} onClick={gonder}><Send />Turu bitir ({verilen})</Button>
        </div>
        {bekleyenler.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {bekleyenler.map((x) => (
              <button key={x.id} type="button" onClick={() => sec(x)} className="flex shrink-0 items-center gap-2 rounded-xl border border-muz/40 bg-muz/[0.06] py-1 pl-1 pr-3 text-xs font-semibold">
                <Portre kart={x.kart} nadirlik={x.nadirlik} boyut={30} />{x.ad}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  const yetenekKullanilir = b.yetenek?.aktif && !b.bekle && (b.yetenek.kod !== 'isi' || b.isi >= 1);
  const secenekler = [
    ...Object.entries(EYLEMLER).map(([kod, e]) => ({ kod, ...e })),
    ...(b.yetenek?.aktif ? [{
      kod: 'yetenek', ad: b.yetenek.ad, ikon: Flame, hedef: YETENEK_HEDEFI[b.yetenek.kod], kapali: !yetenekKullanilir,
    }] : []),
  ];
  const alt = (x) => {
    if (x.kod === 'saldir') return adayHasar.length ? `~${Math.min(...adayHasar)}–${Math.max(...adayHasar)} hasar` : 'menzilde rakip yok';
    if (x.kod === 'savun') return 'savunma ×1,6';
    if (x.kod === 'koru') return 'dostun yerine al';
    if (x.kod === 'hazirlan') return 'sonraki vuruş ×2';
    if (x.kapali) return b.bekle ? `${b.bekle} tur bekle` : 'ısı dolmadı';
    return 'özel yetenek';
  };
  const secili = secenekler.find((x) => x.kod === emir?.eylem);
  const hedefIstiyor = secili?.hedef && secili.hedef !== 'mod' && !emir?.hedef;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <Portre kart={b.kart} nadirlik={b.nadirlik} boyut={42} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{b.ad}</p>
          <p className="sayi truncate text-xs text-soluk">Atak {b.atk} · Savunma {b.def} · Hız {b.hiz}</p>
        </div>
        <Button boyut="ikon" tur="hayalet" onClick={() => sec(null)} aria-label="Kapat"><X /></Button>
      </div>
      <AnimatePresence mode="wait">
        {hedefIstiyor ? (
          <motion.p key="hedef" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 rounded-xl bg-kirmizi/15 px-3 py-2 text-sm font-semibold text-kirmizi">
            <Crosshair className="size-4" />{secili.hedef === 'rakip' ? 'Arenada nişan alınan bir rakibe dokun' : 'Parlayan bir dosta dokun'}
          </motion.p>
        ) : null}
      </AnimatePresence>
      <div className={cn('grid gap-2', secenekler.length > 4 ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4')}>
        {secenekler.map((x, i) => (
          <motion.button
            key={x.kod}
            type="button"
            disabled={x.kapali}
            whileTap={{ scale: 0.94 }}
            onClick={() => setEmir({ eylem: x.kod, hedef: null })}
            className={cn(
              'flex items-center gap-2 rounded-2xl border-2 border-black/80 bg-gradient-to-b px-2.5 py-2 text-left text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_4px_0_rgba(0,0,0,0.55)] transition-[filter,opacity,transform] active:translate-y-0.5 active:shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_1px_0_rgba(0,0,0,0.55)]',
              EYLEM_RENGI[x.kod],
              x.kapali && 'opacity-40 saturate-0',
              emir?.eylem === x.kod ? 'ring-4 ring-white' : 'hover:brightness-110',
              secenekler.length > 4 && i === secenekler.length - 1 && 'col-span-2 sm:col-span-1',
            )}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-black/70 bg-black/25"><x.ikon className="size-5" strokeWidth={2.5} /></span>
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-black uppercase italic leading-tight" style={CIZGILI}>{x.ad}</span>
              <span className="block truncate text-[11px] font-semibold text-white/90">{alt(x)}</span>
            </span>
          </motion.button>
        ))}
      </div>
      {secili?.hedef === 'mod' && (
        <div className="grid grid-cols-2 gap-2">
          <Button boyut="sm" tur={emir.hedef === 'atak' ? 'ana' : 'ikincil'} onClick={() => setEmir({ ...emir, hedef: 'atak' })}>Atak modu</Button>
          <Button boyut="sm" tur={emir.hedef === 'savunma' ? 'ana' : 'ikincil'} onClick={() => setEmir({ ...emir, hedef: 'savunma' })}>Savunma modu</Button>
        </div>
      )}
      <Button tur="ana" disabled={bekliyor || !verilen} onClick={gonder}><Send />Turu bitir ({verilen})</Button>
    </div>
  );
}

// ── Ekran ────────────────────────────────────────────────────────────────

export default function Savas({ v, yap, bekliyor }) {
  const s = v.klan.savas;
  const o = s.oyun;
  const benimSiram = !o.bitti && o.sira === s.taraf;
  const [emirler, setEmirler] = useState(() => ({ ...o.emirler }));
  const [secili, setSecili] = useState(null);
  const [takviye, setTakviye] = useState(false);
  const [gunluk, setGunluk] = useState(false);

  const birimler = o.birimler;
  const adlar = useMemo(() => Object.fromEntries(birimler.map((b) => [b.id, b.ad])), [birimler]);
  const benimler = birimler.filter((b) => b.taraf === s.taraf && b.sahip === v.ben.id && b.can > 0 && !b.sersem);
  const bekleyenler = benimler.filter((b) => !emirler[b.id]?.eylem);
  const sb = birimler.find((b) => b.id === secili);
  const emir = sb ? emirler[sb.id] : null;

  // Hangi cephe gösterilsin: emir bekleyen ilk birimin cephesi, yoksa savaşın sürdüğü ilk cephe.
  const [cephe, setCephe] = useState(() => bekleyenler[0]?.cephe
    ?? o.cepheler.findIndex((c, i) => !c && birimler.some((b) => b.cephe === i && b.can > 0)) ?? 0);
  const gorunenCephe = cephe < 0 ? 0 : cephe;

  // Can farkları: son görüşten bu yana düşen/iyileşen.
  const farklar = useRef(null);
  if (farklar.current === null) {
    farklar.current = {};
    for (const b of birimler) {
      const k = `${s.id}:${b.id}`;
      const once = oncekiCan.get(k);
      if (once != null && Math.round(once) !== Math.round(b.can)) farklar.current[b.id] = Math.round(b.can - once);
      oncekiCan.set(k, b.can);
    }
  }

  const ilk = bekleyenler[0]?.id;
  useEffect(() => { if (benimSiram && !secili && ilk) setSecili(ilk); }, [benimSiram]); // eslint-disable-line react-hooks/exhaustive-deps

  const hedefTuru = (() => {
    if (!sb || !emir || emir.hedef) return null;
    if (emir.eylem === 'yetenek') return YETENEK_HEDEFI[sb.yetenek?.kod];
    return EYLEMLER[emir.eylem]?.hedef ?? null;
  })();
  const hedefOlur = (x) => {
    if (!hedefTuru || x.can <= 0) return false;
    if (hedefTuru === 'rakip') return sb.hedefler.includes(x.id);
    if (hedefTuru === 'dost') return x.taraf === sb.taraf && x.cephe === sb.cephe && x.id !== sb.id;
    if (hedefTuru === 'dost-kendi') return x.taraf === sb.taraf && x.cephe === sb.cephe;
    return false;
  };
  const sec = (x) => {
    setSecili(x?.id ?? null);
    if (x) setCephe(x.cephe);
  };
  const sonrakine = (simdikiId) => {
    const kalan = benimler.filter((b) => b.id !== simdikiId && !emirler[b.id]?.eylem);
    sec(kalan[0] ?? null);
  };
  const emirKoy = (yeni) => {
    setEmirler((m) => ({ ...m, [sb.id]: yeni }));
    const tur = yeni.eylem === 'yetenek' ? YETENEK_HEDEFI[sb.yetenek?.kod] : EYLEMLER[yeni.eylem]?.hedef;
    if (!tur || yeni.hedef) sonrakine(sb.id);
  };
  const tikla = (x) => {
    if (hedefOlur(x)) { emirKoy({ ...emir, hedef: x.id }); return; }
    if (benimSiram && benimler.some((b) => b.id === x.id)) sec(x.id === secili ? null : x);
  };
  const tamamlanan = Object.entries(emirler).filter(([id, e]) => e?.eylem && benimler.some((b) => b.id === id)
    && (!(e.eylem === 'yetenek' ? YETENEK_HEDEFI[birimler.find((b) => b.id === id)?.yetenek?.kod] : EYLEMLER[e.eylem]?.hedef) || e.hedef));
  const verilen = tamamlanan.length;
  const gonder = async () => {
    if (await yap('emir', { emirler: tamamlanan.map(([birimId, e]) => ({ birimId, ...e })) })) setSecili(null);
  };
  const adayHasar = sb ? sb.hedefler.map((id) => birimler.find((x) => x.id === id)).filter(Boolean).map((h) => tahmin(sb, h)) : [];

  // Arena dizilişi: solda biz (arka en solda), sağda onlar (arka en sağda).
  const cepheBirimleri = birimler.filter((b) => b.cephe === gorunenCephe);
  const bizim = cepheBirimleri.filter((b) => b.taraf === s.taraf);
  const onlar = cepheBirimleri.filter((b) => b.taraf !== s.taraf);
  const kalabalik = Math.max(bizim.length, onlar.length);
  const dar = typeof window !== 'undefined' && window.innerWidth < 640;
  const boyut = dar ? (kalabalik > 2 ? 40 : kalabalik > 1 ? 52 : 72) : kalabalik > 3 ? 64 : kalabalik > 2 ? 84 : 104;
  const sutun = (liste, rakip) => liste.map((b) => (
    <Savasci
      key={b.id}
      b={b}
      rakip={rakip}
      boyut={boyut}
      emir={!rakip ? emirler[b.id] : null}
      adlar={adlar}
      secili={secili === b.id}
      hedeflenebilir={hedefOlur(b)}
      tahminiHasar={hedefOlur(b) && hedefTuru === 'rakip' && emir?.eylem === 'saldir' ? tahmin(sb, b) : null}
      bekliyorEmir={benimSiram && benimler.some((x) => x.id === b.id) && !emirler[b.id]?.eylem}
      onClick={hedefOlur(b) || (benimSiram && benimler.some((x) => x.id === b.id)) ? () => tikla(b) : undefined}
      fark={farklar.current[b.id]}
    />
  ));
  const sira = (liste, ad) => liste.filter((b) => b.sira === ad);

  // Son turun olayları: arenanın üstünde akan şerit.
  const sonTur = Math.max(0, ...o.gunluk.map((g) => g.tur).filter((t) => t < o.tur));
  const sonOlaylar = o.gunluk.filter((g) => g.tur === sonTur).slice(-4);

  return (
    <div className="flex flex-col gap-3">
      <Skor v={v} s={s} o={o} benimSiram={benimSiram} />
      {o.bitti ? <Sonuc s={s} /> : (
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-2.5 text-sm', benimSiram ? 'bg-muz text-muz-metin' : 'bg-yuzey-2 text-soluk')}
        >
          <span className="font-display font-bold uppercase">{benimSiram ? 'Senin sıran!' : `${s.rakip.ad} oynuyor`}</span>
          <span className="ml-auto">kalan <GeriSayim hedef={o.siraBitis} className="sayi font-semibold" /></span>
        </motion.div>
      )}

      {/* Cephe sekmeleri */}
      <div className="grid grid-cols-3 gap-2">
        {v.sabitler.cepheler.map((ad, c) => {
          const Ikon = SAHNELER[c]?.ikon ?? Trees;
          const sahip = o.cepheler[c] && (o.cepheler[c] === s.taraf ? 'biz' : 'onlar');
          const biz = birimler.filter((b) => b.cephe === c && b.taraf === s.taraf && b.can > 0).length;
          const on = birimler.filter((b) => b.cephe === c && b.taraf !== s.taraf && b.can > 0).length;
          const bekleyen = bekleyenler.some((b) => b.cephe === c);
          return (
            <button
              key={ad}
              type="button"
              onClick={() => setCephe(c)}
              className={cn(
                'relative flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 transition-colors',
                gorunenCephe === c ? 'border-muz bg-muz/[0.08]' : 'border-cizgi bg-yuzey hover:bg-yuzey-2',
              )}
            >
              <span className="flex items-center gap-1.5 font-display text-sm font-semibold"><Ikon className="size-4" />{ad}</span>
              <span className="sayi text-[11px]">
                {sahip ? <span className={sahip === 'biz' ? 'text-yesil' : 'text-kirmizi'}>{sahip === 'biz' ? 'bizim' : 'onların'}</span>
                  : <><span className="text-yesil">{biz}</span><span className="text-silik"> vs </span><span className="text-kirmizi">{on}</span></>}
              </span>
              {bekleyen && <span className="absolute right-1.5 top-1.5 size-2.5 animate-parla rounded-full bg-muz" aria-label="Emir bekleyen birim var" />}
            </button>
          );
        })}
      </div>

      {/* Son turda olanlar */}
      {sonOlaylar.length > 0 && !o.bitti && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {sonOlaylar.map((g, i) => (
            <motion.span
              key={`${g.tur}-${i}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.35 }}
              className="max-w-full truncate rounded-full border border-cizgi bg-yuzey-2 px-3 py-1 text-[11px] text-soluk"
            >
              {g.metin}
            </motion.span>
          ))}
        </div>
      )}

      {/* Arena */}
      <Sahne c={gorunenCephe}>
        <Afis anahtar={`${s.id}-${o.tur}`} metin={o.bitti ? 'BİTTİ!' : benimSiram ? 'SIRA SENDE!' : 'SAVAŞ!'} />
        <div className="flex items-start justify-between gap-2 p-2 sm:p-3">
          <TakimPaneli liste={bizim} ad={v.klan.ad} secili={secili} />
          <TakimPaneli liste={onlar} ad={s.rakip.ad} rakip />
        </div>
        <div className="grid min-h-44 grid-cols-[1fr_auto_1fr] items-end gap-0 px-0.5 pb-5 sm:min-h-64 sm:gap-2 sm:px-6">
          <div className="flex items-end justify-center gap-0.5 sm:gap-3">
            {[...sira(bizim, 'arka'), ...sira(bizim, 'on')].map((b) => (
              <div key={b.id} className={cn(b.sira === 'arka' && 'mb-6 scale-90 sm:mb-10')}>{sutun([b], false)}</div>
            ))}
          </div>
          <div className="flex flex-col items-center justify-center self-center">
            <span className="-rotate-6 font-display text-xl font-black italic text-red-500 sm:text-5xl" style={CIZGILI}>VS</span>
          </div>
          <div className="flex items-end justify-center gap-0.5 sm:gap-3">
            {[...sira(onlar, 'on'), ...sira(onlar, 'arka')].map((b) => (
              <div key={b.id} className={cn(b.sira === 'arka' && 'mb-6 scale-90 sm:mb-10')}>{sutun([b], true)}</div>
            ))}
          </div>
        </div>
        {cepheBirimleri.length === 0 && <p className="absolute inset-0 grid place-items-center text-sm text-white/60">Bu cephede kimse yok.</p>}
      </Sahne>

      {benimSiram && (
        <div className="rounded-2xl border-2 border-black/60 bg-yuzey-2 p-3 shadow-[0_6px_0_rgba(0,0,0,0.35)]">
          <HamlePaneli
            b={sb}
            emir={emir}
            setEmir={emirKoy}
            bekleyenler={bekleyenler}
            verilen={verilen}
            gonder={gonder}
            bekliyor={bekliyor}
            sec={sec}
            adayHasar={adayHasar}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {benimSiram && !o.takviyeYapildi && <Button boyut="sm" onClick={() => setTakviye(true)}><ShieldPlus />Takviye</Button>}
        {benimSiram && o.takviyeYapildi && <span className="self-center text-xs text-silik">Bu tur takviye gönderildi.</span>}
        <Button boyut="sm" tur="hayalet" onClick={() => setGunluk((x) => !x)} aria-expanded={gunluk}><ScrollText />Savaş günlüğü</Button>
      </div>
      {gunluk && (
        <ol className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-2xl border border-cizgi bg-yuzey p-3 text-xs text-soluk">
          {[...o.gunluk].reverse().map((g, i) => (
            <li key={`${g.tur}-${i}`} className="flex gap-2"><span className="sayi w-7 shrink-0 text-silik">T{g.tur}</span><span>{g.metin}</span></li>
          ))}
        </ol>
      )}

      <TakviyePenceresi acik={takviye} degisti={setTakviye} v={v} o={o} yap={yap} bekliyor={bekliyor} />
    </div>
  );
}
