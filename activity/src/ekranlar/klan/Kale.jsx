import {
  Coins, Crown, DoorOpen, LogOut, PawPrint, Plus, Tractor, Trash2, UserMinus, UserPlus,
} from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { Muz } from '@/components/Muz.jsx';
import { onayIste } from '@/components/Onay.jsx';
import { UyeSecici } from '@/components/UyeSecici.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Giris } from '@/components/ui/giris.jsx';
import { Ilerleme } from '@/components/ui/ilerleme.jsx';
import { bicim, cn } from '@/lib/utils.js';

function Bolum({
  ikon: Ikon, baslik, sag, children, className,
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center gap-2">
        <Ikon className="size-[18px] text-soluk" />
        <h3 className="flex-1 text-[17px] font-semibold">{baslik}</h3>
        {sag}
      </div>
      {children}
    </section>
  );
}

/** Dört koltuk: dolu olanlarda üye, boşlarda davet. */
function Koltuklar({ v, yap, setDavet }) {
  const k = v.klan;
  const bagis = (id) => k.maymunlar.filter((m) => m.bagislayan?.id === id).length;
  const bos = Math.max(0, v.sabitler.uyeSiniri - k.uyeler.length);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {k.uyeler.map((u) => (
        <div key={u.id} className={cn('relative flex flex-col items-center gap-2 rounded-2xl border bg-yuzey px-3 pb-3 pt-5 text-center', u.lider ? 'border-muz/40' : 'border-cizgi')}>
          {u.lider && <span className="absolute left-1/2 top-0 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-muz text-muz-metin" title="Lider"><Crown className="size-3.5" /></span>}
          <Avatar uye={u} boyut={52} />
          <div className="w-full min-w-0">
            <p className="truncate font-semibold">{u.ad}{u.id === v.ben.id && <span className="font-normal text-silik"> (sen)</span>}</p>
            <p className="flex items-center justify-center gap-1 text-xs text-soluk"><PawPrint className="size-3" />{bagis(u.id)} maymun verdi</p>
          </div>
          {k.lider && !u.lider && (
            <Button
              boyut="sm"
              tur="hayalet"
              className="h-7 text-xs"
              onClick={async () => { if (await onayIste({ baslik: `${u.ad} klandan atılsın mı?`, metin: 'Bağışladığı maymunlar klanda kalır. 24 saat başka klana giremez.', tehlikeli: true, evet: 'At' })) yap('at', { hedefId: u.id }); }}
            ><UserMinus />At</Button>
          )}
        </div>
      ))}
      {Array.from({ length: bos }, (_, i) => (
        <button
          key={`bos-${i}`}
          type="button"
          disabled={!k.lider}
          onClick={() => setDavet(true)}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cizgi-guclu text-silik transition-colors enabled:hover:border-muz/50 enabled:hover:text-muz"
        >
          <span className="grid size-[52px] place-items-center rounded-full bg-yuzey-2"><Plus className="size-5" /></span>
          <span className="text-sm font-medium">{k.lider ? 'Davet et' : 'Boş koltuk'}</span>
        </button>
      ))}
    </div>
  );
}

/** Liderin kapısındakiler: katılma istekleri ve klan arayanlar. */
function Kapidakiler({ v, yap, bekliyor }) {
  const k = v.klan;
  const istekler = v.basvurular.klanIstekleri;
  const arayanlar = v.arayanlar.filter((u) => !k.uyeler.some((x) => x.id === u.id));
  if (!k.lider || (!istekler.length && !arayanlar.length)) return null;
  const Satir = ({ u, children }) => (
    <div className="flex items-center gap-3 py-2">
      <Avatar uye={u} boyut={32} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.ad}</span>
      {children}
    </div>
  );
  return (
    <Bolum ikon={DoorOpen} baslik="Kapıdakiler">
      <div className="divide-y divide-cizgi rounded-2xl border border-cizgi bg-yuzey px-4">
        {istekler.map((u) => (
          <Satir key={`i-${u.id}`} u={u}>
            <span className="hidden text-xs text-muz sm:inline">katılmak istiyor</span>
            <Button boyut="sm" tur="hayalet" disabled={bekliyor} onClick={() => yap('yanitla', { klanId: k.id, adayId: u.id, kabul: false })}>Ret</Button>
            <Button boyut="sm" tur="ana" disabled={bekliyor} onClick={() => yap('yanitla', { klanId: k.id, adayId: u.id, kabul: true })}>Al</Button>
          </Satir>
        ))}
        {arayanlar.map((u) => (
          <Satir key={`a-${u.id}`} u={u}>
            <span className="hidden text-xs text-silik sm:inline">klan arıyor</span>
            <Button boyut="sm" disabled={bekliyor} onClick={() => yap('basvur', { hedefId: u.id })}><UserPlus />Davet et</Button>
          </Satir>
        ))}
      </div>
    </Bolum>
  );
}

function Hazine({ v, yap, bekliyor }) {
  const k = v.klan;
  const [miktar, setMiktar] = useState('');
  const sinir = v.sabitler.haftalikBagisSiniri;
  const kalan = v.bagisKalan;
  const hizli = [0.1, 0.5, 1].map((o) => Math.floor(kalan * o)).filter((x, i, l) => x > 0 && l.indexOf(x) === i);
  return (
    <Bolum ikon={Coins} baslik="Hazine">
      <div className="flex flex-col gap-4 rounded-2xl border border-cizgi bg-yuzey p-5">
        <Muz miktar={k.hazine} boyut={36} className="font-display text-4xl font-semibold text-muz" />
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs text-soluk">
            <span>Bu haftaki bağışın</span>
            <span className="sayi">{bicim(sinir - kalan)} / {bicim(sinir)}</span>
          </div>
          <Ilerleme oran={sinir ? (sinir - kalan) / sinir : 0} yukseklik={6} />
        </div>
        {kalan > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Giris value={miktar} onChange={(e) => setMiktar(e.target.value.replace(/\D/g, ''))} placeholder="Miktar" inputMode="numeric" />
              <Button tur="ana" disabled={bekliyor || !Number(miktar)} onClick={async () => { if (await yap('bagis', { miktar: Number(miktar) })) setMiktar(''); }}>Bağışla</Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hizli.map((x, i) => (
                <button key={x} type="button" onClick={() => setMiktar(String(x))} className="sayi rounded-lg bg-yuzey-3 px-2.5 py-1 text-xs text-soluk hover:text-metin">
                  {i === hizli.length - 1 && x === kalan ? `Tamamı · ${bicim(x)}` : bicim(x)}
                </button>
              ))}
            </div>
          </div>
        ) : <p className="text-sm text-soluk">Bu haftanın bağış sınırı doldu.</p>}
      </div>
    </Bolum>
  );
}

function Ciftlikler({ v, yap, bekliyor }) {
  const k = v.klan;
  const s = v.sabitler;
  return (
    <Bolum ikon={Tractor} baslik="Çiftlikler" sag={<span className="sayi text-sm text-soluk">saatte {bicim(k.ciftlik * s.ciftlikUretimi)} muz</span>}>
      <div className="flex flex-col gap-4 rounded-2xl border border-cizgi bg-yuzey p-5">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: s.ciftlikSiniri }, (_, i) => {
            const var_ = i < k.ciftlik;
            const sonraki = i === k.ciftlik && k.lider;
            return (
              <button
                key={i}
                type="button"
                disabled={!sonraki || bekliyor}
                onClick={() => yap('ciftlik')}
                title={var_ ? `Saatte ${s.ciftlikUretimi} muz` : sonraki ? 'Satın al' : 'Boş arsa'}
                className={cn(
                  'grid aspect-square place-items-center rounded-xl border transition-colors',
                  var_ ? 'border-yesil/40 bg-yesil/10 text-yesil' : 'border-dashed border-cizgi-guclu text-silik',
                  sonraki && 'border-muz/60 text-muz hover:bg-muz/10',
                )}
              >
                {var_ ? <Tractor className="size-5" /> : <Plus className="size-4" />}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-soluk">
          Her çiftlik saatte {bicim(s.ciftlikUretimi)} muz üretir, hazineye gider. Savunmayı kaybeden klanın çiftliklerinin bir kısmı yıkılır.
          {k.lider && k.ciftlik < s.ciftlikSiniri && <> Sonraki arsa <span className="text-muz"><Muz miktar={k.ciftlikFiyati} boyut={12} /></span> (hazineden).</>}
        </p>
      </div>
    </Bolum>
  );
}

export default function Kale({ v, yap, bekliyor }) {
  const k = v.klan;
  const [davet, setDavet] = useState(false);
  return (
    <div className="flex flex-col gap-7">
      <Bolum ikon={Crown} baslik={`Üyeler ${k.uyeler.length}/${v.sabitler.uyeSiniri}`}>
        <Koltuklar v={v} yap={yap} setDavet={setDavet} />
      </Bolum>
      <Kapidakiler v={v} yap={yap} bekliyor={bekliyor} />
      <div className="grid gap-7 lg:grid-cols-2">
        <Hazine v={v} yap={yap} bekliyor={bekliyor} />
        <Ciftlikler v={v} yap={yap} bekliyor={bekliyor} />
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-cizgi pt-4">
        <Button boyut="sm" tur="hayalet" onClick={async () => { if (await onayIste({ baslik: 'Klandan ayrılınsın mı?', metin: 'Bağışladığın maymunlar klanda kalır. 24 saat başka klana giremezsin. Son üye ayrılırsa klan dağılır.', tehlikeli: true, evet: 'Ayrıl' })) yap('ayril'); }}><LogOut />Klandan ayrıl</Button>
        {k.lider && (
          <Button boyut="sm" tur="hayalet" className="text-kirmizi" onClick={async () => { if (await onayIste({ baslik: 'Klan dağıtılsın mı?', metin: 'Bütün maymunlar ve hazine **yok olur**. Bu işlem geri alınamaz.', tehlikeli: true, evet: 'Dağıt' })) yap('dagit'); }}><Trash2 />Klanı dağıt</Button>
        )}
      </div>
      <UyeSecici acik={davet} degisti={setDavet} baslik="Kimi davet edelim?" sec={(u) => yap('basvur', { hedefId: u.id })} />
    </div>
  );
}
