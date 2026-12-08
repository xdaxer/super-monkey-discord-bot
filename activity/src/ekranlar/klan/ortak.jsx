import {
  Ban, EyeOff, Flame, HeartHandshake, Shield, ShieldCheck, Swords, Timer, Zap,
} from 'lucide-react';

import { NesneGorseli, nadirlikRengi } from '@/components/Gorsel.jsx';
import { api } from '@/lib/api.js';
import { useApi, useIslem } from '@/lib/kancalar.js';
import { cn } from '@/lib/utils.js';

/** Klan verisi + işlem: her POST ekranın tamamını döner, doğrudan yerleşir. */
export function useKlan() {
  const v = useApi('/api/klan', { aralik: 30_000 });
  const [calistir, bekliyor] = useIslem();
  const yap = (yol, govde = {}) => calistir(async () => {
    const r = await api(`/api/klan/${yol}`, { govde });
    v.setVeri(r);
    return r;
  });
  return { ...v, yap, bekliyor };
}

/** Klan renkleri: kimlikten sabit, her klan hep aynı renkte görünür. */
const RENKLER = ['muz', 'mavi', 'mor', 'yesil', 'turuncu', 'kirmizi'];
export const klanRengi = (id) => `var(--color-${RENKLER[Math.abs(Number(id) || 0) % RENKLER.length]})`;

/** Klan arması: kalkan biçiminde, içinde etiket. */
export function Arma({ id, etiket, boyut = 48, className }) {
  const renk = klanRengi(id);
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center font-display font-bold leading-none', className)}
      style={{ width: boyut, height: boyut * 1.15 }}
      aria-hidden
    >
      <svg viewBox="0 0 40 46" className="absolute inset-0 size-full">
        <path d="M20 1.5 37.5 7v15.5c0 11-7.6 18.6-17.5 22-9.9-3.4-17.5-11-17.5-22V7z" fill="var(--color-yuzey-3)" stroke={renk} strokeWidth="2.5" />
        <path d="M20 6 33 10.2v12.3c0 8.3-5.4 14.2-13 17.2-7.6-3-13-8.9-13-17.2V10.2z" fill={renk} opacity="0.14" />
      </svg>
      <span className="relative -mt-[8%]" style={{ color: renk, fontSize: boyut * (String(etiket ?? '').length > 3 ? 0.26 : 0.34) }}>{etiket}</span>
    </span>
  );
}

/** Maymun görseli, nadirlik renkli çerçevede. */
export function Portre({ kart, nadirlik, boyut = 44, className }) {
  return (
    <span
      className={cn('grid shrink-0 place-items-center rounded-xl border-2 bg-zemin/60', className)}
      style={{ borderColor: nadirlikRengi(nadirlik), width: boyut, height: boyut }}
    >
      <NesneGorseli kimlik={kart} boyut={Math.round(boyut * 0.74)} />
    </span>
  );
}

/** Seviye: 10 küçük çentik. */
export function SeviyeCentik({ seviye, sinir = 10 }) {
  return (
    <span className="flex gap-[2px]" aria-label={`Seviye ${seviye}/${sinir}`}>
      {Array.from({ length: sinir }, (_, i) => (
        <span key={i} className={cn('h-1.5 w-1 rounded-full', i < seviye ? 'bg-muz' : 'bg-cizgi-guclu')} />
      ))}
    </span>
  );
}

/** Tek değer çubuğu (ordu içindeki en yükseğe göre). */
export function DegerCubugu({ etiket, deger, enFazla, renk = 'var(--color-soluk)' }) {
  const oran = enFazla > 0 ? Math.min(1, deger / enFazla) : 0;
  return (
    <div className="grid grid-cols-[3.25rem_1fr_2.5rem] items-center gap-2 text-[11px]">
      <span className="text-silik">{etiket}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-zemin">
        <span className="block h-full rounded-full" style={{ width: `${oran * 100}%`, background: renk }} />
      </span>
      <span className="sayi text-right text-soluk">{Math.round(deger)}</span>
    </div>
  );
}

/** Savaş emirleri. `hedef`: hangi birimler seçilebilir. */
export const EYLEMLER = {
  saldir: { ad: 'Saldır', ikon: Swords, hedef: 'rakip', aciklama: 'Cephedeki bir rakibe vurur. Ön sıra dururken arka sıraya vurulamaz.' },
  savun: { ad: 'Savun', ikon: Shield, aciklama: 'Bu tur aldığı hasar azalır.' },
  koru: { ad: 'Koru', ikon: HeartHandshake, hedef: 'dost', aciklama: 'Aynı cephedeki bir dostun yerine darbeyi alır.' },
  hazirlan: { ad: 'Hazırlan', ikon: Zap, aciklama: 'Sonraki saldırısı iki kat vurur. Sersemletilirse bozulur.' },
};

/** Yeteneğin hedef türü (lib/klan-savas.js emirVer ile aynı). */
export const YETENEK_HEDEFI = {
  kalkan: 'dost-kendi', sersem: 'rakip', gizlen: 'rakip', renk: 'mod', isi: null,
};

/** Birimin üstündeki durum işaretleri: ikon + kısa ad (renk tek başına anlam taşımaz). */
export function durumlar(b) {
  return [
    b.hazir && { ikon: Zap, ad: 'Hazır', renk: 'text-muz' },
    b.savun && { ikon: Shield, ad: 'Savunmada', renk: 'text-mavi' },
    b.koru && { ikon: HeartHandshake, ad: 'Koruyor', renk: 'text-yesil' },
    b.sersem > 0 && { ikon: Ban, ad: 'Sersem', renk: 'text-kirmizi' },
    b.gorunmez > 0 && { ikon: EyeOff, ad: 'Görünmez', renk: 'text-mor' },
    b.zirh > 0 && { ikon: ShieldCheck, ad: 'Zırhlı', renk: 'text-mavi' },
    b.yetenek?.kod === 'isi' && { ikon: Flame, ad: `Isı %${Math.round((b.isi ?? 0) * 100)}`, renk: 'text-turuncu' },
    b.bekle > 0 && { ikon: Timer, ad: `Yetenek ${b.bekle} tur`, renk: 'text-silik' },
  ].filter(Boolean);
}
