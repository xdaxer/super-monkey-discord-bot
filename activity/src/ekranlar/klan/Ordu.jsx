import { Flame, Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { NesneGorseli, nadirlikRengi } from '@/components/Gorsel.jsx';
import { Muz } from '@/components/Muz.jsx';
import { onayIste } from '@/components/Onay.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { bicim } from '@/lib/utils.js';

import {
  DegerCubugu, Portre, SeviyeCentik,
} from './ortak.jsx';

function MaymunKarti({
  m, enFazla, sinir, lider, yap, bekliyor,
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-cizgi bg-yuzey">
      <div className="h-1" style={{ background: nadirlikRengi(m.nadirlik) }} />
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <Portre kart={m.kart} nadirlik={m.nadirlik} boyut={52} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{m.ad}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="sayi text-xs text-muz">Sv {m.seviye}</span>
              <SeviyeCentik seviye={m.seviye} sinir={sinir} />
            </div>
          </div>
          <span className="sayi text-right font-display text-lg font-semibold leading-none">{bicim(m.guc)}<span className="block text-[10px] font-normal text-silik">güç</span></span>
        </div>
        <div className="flex flex-col gap-1">
          <DegerCubugu etiket="Atak" deger={m.atk} enFazla={enFazla.atk} renk="var(--color-kirmizi)" />
          <DegerCubugu etiket="Savunma" deger={m.def} enFazla={enFazla.def} renk="var(--color-mavi)" />
          <DegerCubugu etiket="Hız" deger={m.hiz} enFazla={enFazla.hiz} renk="var(--color-yesil)" />
          <DegerCubugu etiket="Can" deger={m.maxCan} enFazla={enFazla.maxCan} renk="var(--color-muz)" />
        </div>
        {m.yetenek && (
          <div className="rounded-xl border border-mor/30 bg-mor/[0.06] p-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-mor"><Flame className="size-3.5" />{m.yetenek.ad}{m.yetenek.guclu && <span className="font-normal"> · güçlü</span>}</p>
            {m.yetenek.aciklama && <p className="mt-0.5 text-[11px] leading-snug text-soluk">{m.yetenek.aciklama}</p>}
          </div>
        )}
        <div className="mt-auto flex items-center gap-2 border-t border-cizgi pt-3">
          {m.bagislayan && <Avatar uye={m.bagislayan} boyut={20} />}
          <span className="min-w-0 flex-1 truncate text-xs text-silik">{m.bagislayan?.ad ?? 'Bilinmiyor'}</span>
          {lider && m.seviyeBedeli && (
            <Button boyut="sm" disabled={bekliyor} onClick={() => yap('seviye', { maymunId: m.id })} title="Hazineden ödenir">
              Sv+ <Muz miktar={m.seviyeBedeli} boyut={12} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Ordu({ v, yap, bekliyor }) {
  const k = v.klan;
  const [bagis, setBagis] = useState(false);
  const enFazla = ['atk', 'def', 'hiz', 'maxCan'].reduce((o, a) => ({ ...o, [a]: Math.max(1, ...k.maymunlar.map((m) => m[a])) }), {});
  const yetenekli = k.maymunlar.filter((m) => m.yetenek).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p className="text-xs text-silik">Ordunun gücü</p>
          <p className="sayi font-display text-3xl font-semibold">{bicim(k.guc)}</p>
        </div>
        <p className="flex-1 text-sm text-soluk">
          {k.maymunlar.length} maymun · {yetenekli} yetenekli. Savaşta her üye bu havuzdan {v.sabitler.ordUyeBasina} maymun seçer;
          bir orduda en çok {v.sabitler.enFazlaYetenekli} yetenekli birim olur. Seviyeyi lider hazineden basar.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <button
          type="button"
          onClick={() => setBagis(true)}
          className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cizgi-guclu p-6 text-center text-soluk transition-colors hover:border-muz/50 hover:text-muz"
        >
          <span className="grid size-12 place-items-center rounded-full bg-yuzey-2"><Plus className="size-5" /></span>
          <span className="font-semibold">Maymun bağışla</span>
          <span className="max-w-56 text-xs text-silik">Envanterindeki bir kart orduya katılır. Geri alınamaz.</span>
        </button>
        {k.maymunlar.map((m) => (
          <MaymunKarti key={m.id} m={m} enFazla={enFazla} sinir={v.sabitler.seviyeSiniri} lider={k.lider} yap={yap} bekliyor={bekliyor} />
        ))}
      </div>
      <Pencere acik={bagis} degisti={setBagis} ikon={Sparkles} baslik="Orduya maymun bağışla" aciklama="Bağışlanan kart klana geçer ve **geri alınamaz**. Klan dağılırsa yok olur. Mitik kartlar yetenekle gelir." genis>
        <div className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto p-5 sm:grid-cols-5">
          {v.kartlar.length === 0 && <p className="col-span-full text-sm text-soluk">Bağışlanabilir kartın yok.</p>}
          {v.kartlar.map((x) => (
            <button
              key={x.kimlik}
              type="button"
              disabled={bekliyor}
              onClick={async () => { if (await onayIste({ baslik: `${x.ad} bağışlansın mı?`, metin: 'Bu kart geri alınamaz.', evet: 'Bağışla' })) yap('maymun-bagis', { kart: x.kimlik }); }}
              className="flex flex-col items-center gap-1 rounded-xl border-2 bg-yuzey-2 p-2 transition-transform hover:-translate-y-0.5"
              style={{ borderColor: nadirlikRengi(x.nadirlik) }}
            >
              <NesneGorseli kimlik={x.kimlik} boyut={44} />
              <span className="line-clamp-1 text-[11px]">{x.ad}</span>
              <span className="sayi text-[11px] text-soluk">×{x.adet}</span>
            </button>
          ))}
        </div>
      </Pencere>
    </div>
  );
}
