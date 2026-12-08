import { Hourglass, MousePointerClick, Save, X } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { GeriSayim } from '@/components/GeriSayim.jsx';
import { Button } from '@/components/ui/button.jsx';
import { cn } from '@/lib/utils.js';

import { Arma, Portre } from './ortak.jsx';

/**
 * Hazırlık: her üye 2 maymununu tahtaya koyar. Önce alttaki tepsiden maymun seç,
 * sonra tahtada bir cephe ve sıraya dokun. Tahtadaki kendi maymununa dokunmak onu geri alır.
 */
export default function Dizilim({ v, yap, bekliyor }) {
  const k = v.klan;
  const s = k.savas;
  const sinir = v.sabitler.ordUyeBasina;
  const maymun = (id) => k.maymunlar.find((m) => m.id === id);
  const uye = (id) => k.uyeler.find((u) => u.id === id);
  const baskalari = Object.entries(s.dizilim).filter(([u]) => u !== v.ben.id)
    .flatMap(([u, l]) => l.map((x) => ({ ...x, sahip: u })));
  const dolu = new Set(baskalari.map((x) => x.maymunId));
  const [secim, setSecim] = useState(s.benimDizilim);
  const [elde, setElde] = useState(null);
  const kaydedildi = JSON.stringify(secim) === JSON.stringify(s.benimDizilim);

  const koy = (cephe, sira) => {
    if (!elde) return;
    setSecim((l) => [...l.filter((x) => x.maymunId !== elde), { maymunId: elde, cephe, sira }]);
    setElde(null);
  };
  const tepsi = k.maymunlar.filter((m) => !dolu.has(m.id) && !secim.some((x) => x.maymunId === m.id));
  const dolum = secim.length >= sinir;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-muz/40 bg-muz/[0.05] p-4">
        <Hourglass className="size-6 text-muz" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{s.taraf === 'saldiran' ? 'Saldırıyorsunuz' : 'Saldırı altındasınız'}: {s.rakip.ad} [{s.rakip.etiket}]</p>
          <p className="text-sm text-soluk">Savaş <GeriSayim hedef={s.baslangic} className="sayi font-semibold text-metin" /> sonra başlar. Dizmezsen en güçlü boştaki maymunların kendiliğinden dizilir.</p>
        </div>
        <Arma id={s.rakip.id} etiket={s.rakip.etiket} boyut={40} />
      </div>

      <div className="rounded-2xl border border-cizgi bg-yuzey p-3 sm:p-4">
        <p className="mb-3 flex items-center gap-2 text-xs text-silik">
          <MousePointerClick className="size-3.5" />
          {elde ? 'Şimdi bir cephe ve sıra seç.' : 'Aşağıdan bir maymun seç, sonra tahtada yerini göster. Ön sıra önce vurulur; arka sıra az hasar alır, az vurur.'}
        </p>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {v.sabitler.cepheler.map((ad, c) => (
            <div key={ad} className="flex flex-col gap-2">
              <p className="text-center font-display text-sm font-semibold">{ad}</p>
              {['on', 'arka'].map((sira) => {
                const burada = [...baskalari, ...secim.map((x) => ({ ...x, sahip: v.ben.id }))].filter((x) => x.cephe === c && x.sira === sira);
                return (
                  <button
                    key={sira}
                    type="button"
                    onClick={() => koy(c, sira)}
                    disabled={!elde}
                    className={cn(
                      'flex min-h-28 flex-col gap-1.5 rounded-xl border p-1.5 text-left transition-colors',
                      sira === 'on' ? 'bg-yuzey-2' : 'bg-zemin/50',
                      elde ? 'border-muz/60 border-dashed hover:bg-muz/10' : 'border-cizgi',
                    )}
                  >
                    <span className="text-[10px] font-medium uppercase text-silik">{sira === 'on' ? 'Ön' : 'Arka'}</span>
                    {burada.map((x) => {
                      const m = maymun(x.maymunId);
                      if (!m) return null;
                      const benim = x.sahip === v.ben.id;
                      return (
                        <span
                          key={x.maymunId}
                          role={benim ? 'button' : undefined}
                          tabIndex={benim ? 0 : undefined}
                          onClick={benim ? (e) => { e.stopPropagation(); setSecim((l) => l.filter((y) => y.maymunId !== m.id)); } : undefined}
                          className={cn('flex items-center gap-1.5 rounded-lg p-1', benim ? 'cursor-pointer bg-muz/10 ring-1 ring-muz/50' : 'bg-yuzey-3 opacity-80')}
                        >
                          <Portre kart={m.kart} nadirlik={m.nadirlik} boyut={28} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11px] font-semibold">{m.ad}</span>
                            <span className="flex items-center gap-1 text-[10px] text-silik">
                              {benim ? 'senin' : <><Avatar uye={uye(x.sahip) ?? { id: x.sahip }} boyut={12} /><span className="truncate">{uye(x.sahip)?.ad}</span></>}
                            </span>
                          </span>
                          {benim && <X className="size-3 shrink-0 text-silik" />}
                        </span>
                      );
                    })}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Maymunların <span className="sayi font-normal text-soluk">{secim.length}/{sinir}</span></p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tepsi.length === 0 && <p className="text-sm text-soluk">Seçilebilecek boşta maymun yok.</p>}
          {tepsi.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={dolum && elde !== m.id}
              onClick={() => setElde(elde === m.id ? null : m.id)}
              aria-pressed={elde === m.id}
              className={cn('secim flex w-28 shrink-0 flex-col items-center gap-1 rounded-xl border bg-yuzey p-2 text-center disabled:opacity-40', elde === m.id ? 'border-muz' : 'border-cizgi')}
            >
              <Portre kart={m.kart} nadirlik={m.nadirlik} boyut={40} />
              <span className="w-full truncate text-xs font-semibold">{m.ad}</span>
              <span className="sayi text-[11px] text-silik">güç {m.guc}{m.yetenek ? ' · yetenek' : ''}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 -mx-1 flex items-center gap-3 border-t border-cizgi bg-zemin/90 px-1 py-3 backdrop-blur">
        <p className="flex-1 text-sm text-soluk">{kaydedildi ? 'Dizilim kayıtlı.' : 'Kaydedilmemiş değişiklik var.'}</p>
        <Button tur="ana" disabled={bekliyor || kaydedildi} onClick={() => yap('dizilim', { secim })}><Save />Dizilimi kaydet</Button>
      </div>
    </div>
  );
}
