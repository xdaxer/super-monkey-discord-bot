import { Banana } from 'lucide-react';
import { useId, useState } from 'react';

import { Gorsel } from '@/components/Gorsel.jsx';
import { nadirlikBul, nesne } from './durum.js';

export const sayi = (n, ondalik = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: ondalik, maximumFractionDigits: ondalik });

/** Muz miktarı: rakam + küçük muz ikonu. */
export function Tutar({ n, isaret = false, className = '' }) {
  const t = isaret ? (n > 0 ? '+' : n < 0 ? '−' : '') : '';
  return (
    <span className={`dm-tutar ${className}`}>
      {t}{sayi(Math.abs(Math.round(n)))}<Banana className="dm-tutar-ikon" aria-hidden />
    </span>
  );
}

/** Katalogdaki kartın gerçek BTD görseli; nadirlik renginde ince alt çizgi. */
export function KartGorsel({ kimlik, boyut = 56 }) {
  const n = nesne(kimlik);
  return <Gorsel g={n?.gorsel} boyut={boyut} parlak={Boolean(n?.parlak)} paragon={Boolean(n?.paragon)} />;
}

export const nadirlikRenk = (kimlik) => nadirlikBul(kimlik).renk;

/** Kart karosu: görsel, ad, nadirlik; isteğe bağlı adet ve eylem. */
export function KartKaro({ kimlik, adet, children, secili, onClick, kucuk = false }) {
  const n = nesne(kimlik);
  if (!n) return null;
  const nd = nadirlikBul(n.nadirlik);
  const Etiket = onClick ? 'button' : 'div';
  return (
    <Etiket type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick ? Boolean(secili) : undefined} className={`dm-karo ${kucuk ? 'dm-karo-kucuk' : ''} ${secili ? 'dm-karo-secili' : ''}`} style={{ '--n': nd.renk }}>
      {adet > 1 && <span className="dm-karo-adet dm-mono">×{adet}</span>}
      <KartGorsel kimlik={kimlik} boyut={kucuk ? 44 : 64} />
      <span className="dm-karo-ad">{n.ad}</span>
      <span className="dm-karo-n">{nd.ad}</span>
      {children}
    </Etiket>
  );
}

/** Üst sekme çubuğu. liste: [{deger, ad, ikon?, rozet?}] */
export function Sekmeler({ liste, deger, degisti }) {
  return (
    <div className="dm-sekmeler" role="tablist">
      {liste.map((s) => {
        const Ikon = s.ikon;
        return (
          <button key={s.deger} type="button" role="tab" aria-selected={s.deger === deger} onClick={() => degisti(s.deger)}>
            {Ikon && <Ikon aria-hidden />}{s.ad}{s.rozet ? <span className="dm-rozet dm-mono">{s.rozet}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
export const useSekme = (ilk) => useState(ilk);

export function Bos({ metin }) { return <p className="dm-bos">{metin}</p>; }

export function Cubuk({ oran, renk }) {
  return <span className="dm-ilerleme" role="progressbar" aria-valuenow={Math.round(oran * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(1, oran)) * 100}%`, background: renk }} /></span>;
}

export const sureMetni = (ms) => { const sn = Math.max(0, Math.ceil(ms / 1000)); return sn >= 60 ? `${Math.floor(sn / 60)} dk ${sn % 60} sn` : `${sn} sn`; };

/** Düzgün eğri: Catmull-Rom noktalarından kübik Bezier. */
function egri(p) {
  if (p.length < 2) return '';
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i += 1) {
    const a = p[i - 1] ?? p[i]; const b = p[i]; const c = p[i + 1]; const e = p[i + 2] ?? c;
    d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
  }
  return d;
}

/** Tek çizgili ana grafik: soluk ızgara, mono etiketler, son nokta vurgulu. */
export function Grafik({ degerler, renk = 'var(--dm-murekkep)', bicim = (v) => sayi(v), yukseklik = 240, etiketSol = 'önce', etiketSag = 'şimdi' }) {
  const kimlik = useId();
  const W = 800; const H = yukseklik; const ust = 16; const alt = 28; const sol = 8; const sag = 64;
  const min = Math.min(...degerler); const max = Math.max(...degerler);
  const pay = (max - min || max * 0.02 || 1) * 0.15;
  const lo = min - pay; const hi = max + pay;
  const x = (i) => sol + (i / (degerler.length - 1)) * (W - sol - sag);
  const y = (v) => ust + (1 - (v - lo) / (hi - lo)) * (H - ust - alt);
  const noktalar = degerler.map((v, i) => [x(i), y(v)]);
  const izgaralar = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);
  const son = noktalar[noktalar.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dm-grafik" role="img" aria-labelledby={kimlik}>
      <title id={kimlik}>Değer grafiği</title>
      {izgaralar.map((v) => (
        <g key={v}>
          <line x1={sol} x2={W - sag + 8} y1={y(v)} y2={y(v)} className="dm-izgara" />
          <text x={W - sag + 16} y={y(v) + 4} className="dm-etiket">{bicim(v)}</text>
        </g>
      ))}
      <path d={egri(noktalar)} fill="none" stroke={renk} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={son[0]} cy={son[1]} r="5" fill={renk} />
      <circle cx={son[0]} cy={son[1]} r="10" fill="none" stroke={renk} strokeOpacity="0.25" />
      <text x={sol} y={H - 6} className="dm-etiket">{etiketSol}</text>
      <text x={W - sag + 8} y={H - 6} textAnchor="end" className="dm-etiket">{etiketSag}</text>
    </svg>
  );
}

const saat = (z) => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export { saat };
