import {
  Check, Coins, Layers, Pencil, Plus, Search, Star, Trophy, UserRound,
} from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { EkranBaslik, Istatistik } from '@/components/Bolum.jsx';
import { HataKutusu } from '@/components/Durumlar.jsx';
import { NesneGorseli, nadirlikRengi } from '@/components/Gorsel.jsx';
import { UyeSecici } from '@/components/UyeSecici.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Ilerleme } from '@/components/ui/ilerleme.jsx';
import { Iskelet } from '@/components/ui/iskelet.jsx';
import { Kart, KartBaslik } from '@/components/ui/kart.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { Rozet } from '@/components/ui/rozet.jsx';
import { api } from '@/lib/api.js';
import { useApi, useIslem } from '@/lib/kancalar.js';
import { git } from '@/lib/store.js';
import { bicim, cn } from '@/lib/utils.js';
import { KademeIkonu } from './gorevler/ortak.jsx';

/** Vitrindeki kart yuvası; boşsa kesik çizgili. */
function KartYuvasi({ kart, bos, onClick }) {
  const Kap = onClick ? 'button' : 'div';
  if (!kart) {
    return (
      <Kap type={onClick ? 'button' : undefined} onClick={onClick} className="grid aspect-square place-items-center rounded-2xl border border-dashed border-cizgi text-silik transition-colors hover:border-cizgi-guclu">
        {onClick ? <Plus className="size-6" /> : <span className="text-xs">{bos}</span>}
      </Kap>
    );
  }
  return (
    <Kap
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-yuzey-2 p-2"
      style={{ borderColor: nadirlikRengi(kart.paragon ? 'paragon' : kart.nadirlik) }}
    >
      <NesneGorseli kimlik={kart.kimlik} boyut={56} />
      <span className="line-clamp-2 text-center text-xs font-medium leading-tight">{kart.ad}</span>
    </Kap>
  );
}

function BasarimYuvasi({ basarim, onClick }) {
  const Kap = onClick ? 'button' : 'div';
  if (!basarim) {
    return (
      <Kap type={onClick ? 'button' : undefined} onClick={onClick} className="flex h-16 items-center justify-center rounded-2xl border border-dashed border-cizgi text-silik transition-colors hover:border-cizgi-guclu">
        {onClick ? <Plus className="size-5" /> : <span className="text-xs">Boş</span>}
      </Kap>
    );
  }
  return (
    <Kap type={onClick ? 'button' : undefined} onClick={onClick} className="flex items-center gap-3 rounded-2xl border border-cizgi bg-yuzey-2 p-3 text-left">
      <KademeIkonu kademe={basarim.kademe} boyut={36} />
      <div className="min-w-0">
        <p className="truncate font-display text-sm font-semibold">{basarim.ad}</p>
        <p className="truncate text-xs text-soluk">{basarim.aciklama}</p>
      </div>
    </Kap>
  );
}

/** Seçim listesinde sırayı korur: seçiliyse çıkarır, yer varsa sona ekler. */
function degistir(liste, kimlik, sinir) {
  if (liste.includes(kimlik)) return liste.filter((k) => k !== kimlik);
  return liste.length < sinir ? [...liste, kimlik] : liste;
}

function VitrinDuzenle({ acik, degisti, veri, kaydet, bekliyor }) {
  const [kartlar, setKartlar] = useState(() => veri.vitrin.kartlar.map((k) => k.kimlik));
  const [basarimlar, setBasarimlar] = useState(() => veri.vitrin.basarimlar.map((b) => b.kimlik));
  const { secenekler, sinirlar } = veri;

  return (
    <Pencere acik={acik} degisti={degisti} baslik="Vitrini düzenle" aciklama={`En çok ${sinirlar.kart} kart ve ${sinirlar.basarim} başarım. Seçtiğin sırayla görünür.`} genis>
      <div className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto">
        <section>
          <p className="mb-2 text-sm font-semibold">Kartlar <span className="sayi text-soluk">{kartlar.length}/{sinirlar.kart}</span></p>
          {secenekler.kartlar.length === 0 ? (
            <p className="text-sm text-soluk">Envanterinde kart yok. Kasa açınca burada görünür.</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {secenekler.kartlar.map((k) => {
                const sira = kartlar.indexOf(k.kimlik);
                return (
                  <button
                    key={k.kimlik}
                    type="button"
                    onClick={() => setKartlar((l) => degistir(l, k.kimlik, sinirlar.kart))}
                    className={cn('relative flex flex-col items-center gap-1 rounded-xl border-2 bg-yuzey-2 p-2 transition-opacity', sira < 0 && kartlar.length >= sinirlar.kart && 'opacity-40')}
                    style={{ borderColor: sira >= 0 ? nadirlikRengi(k.nadirlik) : 'transparent' }}
                  >
                    <NesneGorseli kimlik={k.kimlik} boyut={40} />
                    <span className="line-clamp-1 text-[11px] leading-tight">{k.ad}</span>
                    {sira >= 0 && <span className="sayi absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-muz text-[11px] font-bold text-muz-metin">{sira + 1}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>
        <section>
          <p className="mb-2 text-sm font-semibold">Başarımlar <span className="sayi text-soluk">{basarimlar.length}/{sinirlar.basarim}</span></p>
          {secenekler.basarimlar.length === 0 ? (
            <p className="text-sm text-soluk">Henüz başarım kazanmadın. Görevler ekranında hepsini görebilirsin.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {secenekler.basarimlar.map((b) => {
                const sira = basarimlar.indexOf(b.kimlik);
                return (
                  <button
                    key={b.kimlik}
                    type="button"
                    onClick={() => setBasarimlar((l) => degistir(l, b.kimlik, sinirlar.basarim))}
                    className={cn('flex items-center gap-3 rounded-xl border p-2.5 text-left', sira >= 0 ? 'border-muz/50 bg-muz/[0.07]' : 'border-cizgi bg-yuzey-2', sira < 0 && basarimlar.length >= sinirlar.basarim && 'opacity-40')}
                  >
                    <KademeIkonu kademe={b.kademe} boyut={32} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{b.ad}</span>
                    {sira >= 0 && <Check className="size-4 shrink-0 text-muz" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button tur="hayalet" onClick={() => degisti(false)}>Vazgeç</Button>
        <Button tur="ana" disabled={bekliyor} onClick={() => kaydet({ kartlar, basarimlar })}>Kaydet</Button>
      </div>
    </Pencere>
  );
}

export default function Ekran({ secenek }) {
  const kullanici = secenek?.kullanici ?? null;
  const yol = kullanici ? `/api/profil?kullanici=${encodeURIComponent(kullanici)}` : '/api/profil';
  const {
    veri, hata, yukleniyor, yenile, setVeri,
  } = useApi(yol);
  const [duzenle, setDuzenle] = useState(false);
  const [uyeSec, setUyeSec] = useState(false);
  const [calistir, bekliyor] = useIslem();

  const baslik = (
    <EkranBaslik
      ikon={UserRound}
      baslik="Profil"
      aciklama="Seviye, koleksiyon ve sergilediğin kartlar."
      sag={(
        <div className="flex gap-2">
          {kullanici && <Button boyut="sm" tur="hayalet" onClick={() => git('profil')}>Kendi profilim</Button>}
          <Button boyut="sm" onClick={() => setUyeSec(true)}><Search className="size-4" />Üye ara</Button>
        </div>
      )}
    />
  );
  const secici = <UyeSecici acik={uyeSec} degisti={setUyeSec} baslik="Kimin profili?" sec={(u) => git('profil', { kullanici: u.id })} />;

  if (yukleniyor && !veri) return <div className="flex flex-col gap-5">{baslik}<Iskelet className="h-40" /><Iskelet className="h-64" />{secici}</div>;
  if (hata && !veri) return <div className="flex flex-col gap-5">{baslik}<HataKutusu hata={hata} tekrar={yenile} />{secici}</div>;

  const v = veri;
  const ac = v.kendisi ? () => setDuzenle(true) : undefined;
  const kartYuvalari = Array.from({ length: v.sinirlar.kart }, (_, i) => v.vitrin.kartlar[i] ?? null);
  const basarimYuvalari = Array.from({ length: v.sinirlar.basarim }, (_, i) => v.vitrin.basarimlar[i] ?? null);

  const kaydet = (secim) => calistir(async () => {
    const r = await api('/api/profil/vitrin', { govde: secim });
    setVeri(r);
    setDuzenle(false);
  });

  return (
    <div className="flex flex-col gap-5">
      {baslik}

      <Kart className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar uye={v.uye} boyut={88} className="ring-2 ring-muz/60" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-display text-2xl font-semibold">{v.uye.ad}</h2>
            {v.kendisi && <Rozet tur="muz">sen</Rozet>}
            {v.prestij > 0 && <Rozet tur="mor"><Star />Prestij {v.prestij}</Rozet>}
          </div>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span><b className="font-display text-lg">Seviye {v.seviye}</b> <span className="text-soluk">{v.kademe ?? 'seviye rolü yok'}</span></span>
            <span className="sayi text-xs text-soluk">{bicim(v.suAnki)} / {bicim(v.sonraki)} XP</span>
          </div>
          <Ilerleme oran={v.sonraki ? v.suAnki / v.sonraki : 0} />
        </div>
      </Kart>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Istatistik ikon={Coins} etiket="Muz" deger={bicim(v.bakiye)} alt={v.zenginlikSirasi ? `Zenginlikte #${v.zenginlikSirasi}` : null} />
        <Istatistik ikon={Layers} etiket="Koleksiyon" deger={`${v.koleksiyon.farkli}/${v.koleksiyon.toplam}`} alt={`Puan ${bicim(v.koleksiyon.puan)}`} />
        <Istatistik ikon={Trophy} etiket="Başarım" deger={`${v.basarim.adet}/${v.basarim.toplam}`} alt={`${v.basarim.puan} puan`} />
        <Istatistik ikon={Star} etiket="XP sırası" deger={v.xpSirasi ? `#${v.xpSirasi}` : '—'} alt={`Günlük seri ${v.seri} gün`} />
      </div>

      <Kart>
        <KartBaslik
          ikon={Layers}
          baslik="Vitrin"
          aciklama={v.kendisi ? 'Kartların ve başarımların profilinde ve /profil görselinde görünür.' : null}
          sag={v.kendisi ? <Button boyut="sm" onClick={() => setDuzenle(true)}><Pencil className="size-4" />Düzenle</Button> : null}
        />
        <div className="grid grid-cols-3 gap-3 sm:max-w-md">
          {kartYuvalari.map((k, i) => <KartYuvasi key={k?.kimlik ?? `bos-${i}`} kart={k} bos="Boş" onClick={ac} />)}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {basarimYuvalari.map((b, i) => <BasarimYuvasi key={b?.kimlik ?? `bos-${i}`} basarim={b} onClick={ac} />)}
        </div>
      </Kart>

      {v.kendisi && duzenle && <VitrinDuzenle acik={duzenle} degisti={setDuzenle} veri={v} kaydet={kaydet} bekliyor={bekliyor} />}
      {secici}
    </div>
  );
}
