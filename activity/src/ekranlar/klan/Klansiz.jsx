import {
  Castle, Check, Search, Shield, Tractor, UserPlus, Users,
} from 'lucide-react';
import { useState } from 'react';

import { Muz } from '@/components/Muz.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Alan, Giris } from '@/components/ui/giris.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { Rozet } from '@/components/ui/rozet.jsx';
import { bicim } from '@/lib/utils.js';

import { Arma } from './ortak.jsx';

function KurPenceresi({
  acik, degisti, v, yap, bekliyor,
}) {
  const [ad, setAd] = useState('');
  const [etiket, setEtiket] = useState('');
  return (
    <Pencere acik={acik} degisti={degisti} baslik="Klan kur" ikon={Castle} aciklama={`Kurmak ${bicim(v.sabitler.kurmaBedeli)} muz. Klan en çok ${v.sabitler.uyeSiniri} kişi olur; lider sensin.`}>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-4 rounded-2xl border border-cizgi bg-zemin/50 p-4">
          <Arma id={(ad.length * 7) + etiket.length} etiket={etiket || '?'} boyut={56} />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold">{ad || 'Klan adı'}</p>
            <p className="text-sm text-soluk">[{etiket || '...'}] · 1/{v.sabitler.uyeSiniri} üye</p>
          </div>
        </div>
        <Alan etiket="Klan adı"><Giris value={ad} onChange={(e) => setAd(e.target.value)} maxLength={24} placeholder="Maymun Krallığı" /></Alan>
        <Alan etiket="Etiket" ipucu="2-5 harf, armada görünür."><Giris value={etiket} onChange={(e) => setEtiket(e.target.value.toUpperCase().replace(/\s/g, ''))} maxLength={5} placeholder="MK" /></Alan>
        <Button
          tur="ana"
          boyut="lg"
          disabled={bekliyor || !ad.trim() || etiket.length < 2}
          onClick={async () => { if (await yap('kur', { ad, etiket })) degisti(false); }}
        >
          Kur · <Muz miktar={v.sabitler.kurmaBedeli} boyut={16} />
        </Button>
      </div>
    </Pencere>
  );
}

export default function Klansiz({ v, yap, bekliyor }) {
  const [kur, setKur] = useState(false);
  const b = v.basvurular;
  const dolu = (x) => x.uyeSayisi >= v.sabitler.uyeSiniri;
  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl border border-cizgi bg-yuzey px-6 py-8 sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-6 flex gap-3 opacity-25 sm:right-6 sm:opacity-60" aria-hidden>
          <Arma id={0} etiket="" boyut={72} className="rotate-[-8deg]" />
          <Arma id={1} etiket="" boyut={96} className="translate-y-6" />
          <Arma id={2} etiket="" boyut={72} className="rotate-[8deg]" />
        </div>
        <div className="relative max-w-lg">
          <h2 className="text-3xl font-semibold sm:text-4xl">Tek başına bir maymun, dört kişiyle bir ordu.</h2>
          <p className="mt-3 text-soluk">
            Klan; ortak hazine, kartlarınızdan kurulan bir ordu ve öteki klanlarla üç cepheli sıra tabanlı savaş demek.
            Kazanan, kaybedenin hazinesinden pay alır.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button tur="ana" boyut="lg" onClick={() => setKur(true)}><Castle />Klan kur</Button>
            <Button
              boyut="lg"
              tur={v.ariyorum ? 'basari' : 'cizgili'}
              disabled={bekliyor}
              onClick={() => yap('ariyorum', { acik: !v.ariyorum })}
              aria-pressed={v.ariyorum}
            >
              {v.ariyorum ? <Check /> : <Search />}
              {v.ariyorum ? 'Liderler seni görüyor' : 'Klan arıyorum'}
            </Button>
          </div>
        </div>
      </section>

      {b.gelenDavetler.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><UserPlus className="size-5 text-muz" />Seni çağıranlar</h3>
          {b.gelenDavetler.map((d) => (
            <div key={d.klan_id} className="flex items-center gap-4 rounded-2xl border border-muz/40 bg-muz/[0.05] p-4">
              <Arma id={d.klan_id} etiket={d.etiket} boyut={40} />
              <p className="min-w-0 flex-1 truncate font-semibold">{d.ad} <span className="font-normal text-soluk">[{d.etiket}]</span></p>
              <Button boyut="sm" tur="hayalet" disabled={bekliyor} onClick={() => yap('yanitla', { klanId: d.klan_id, kabul: false })}>Reddet</Button>
              <Button boyut="sm" tur="ana" disabled={bekliyor} onClick={() => yap('yanitla', { klanId: d.klan_id, kabul: true })}>Katıl</Button>
            </div>
          ))}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Shield className="size-5 text-soluk" />Sunucudaki klanlar</h3>
        {v.klanlar.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-cizgi-guclu p-6 text-center text-soluk">Henüz klan yok. İlk armayı sen as.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {v.klanlar.map((x, i) => {
              const gonderildi = b.gonderilenIstekler.includes(x.id);
              return (
                <div key={x.id} className="flex flex-col gap-4 rounded-2xl border border-cizgi bg-yuzey p-4">
                  <div className="flex items-center gap-3">
                    <Arma id={x.id} etiket={x.etiket} boyut={44} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{x.ad}</p>
                      <p className="truncate text-xs text-soluk">#{i + 1} · lider {x.lider?.ad ?? '?'}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <span className="rounded-lg bg-yuzey-2 py-2"><span className="sayi block font-display text-base font-semibold">{x.uyeSayisi}/{v.sabitler.uyeSiniri}</span><span className="text-silik">üye</span></span>
                    <span className="rounded-lg bg-yuzey-2 py-2"><span className="sayi block font-display text-base font-semibold">{bicim(x.guc)}</span><span className="text-silik">güç</span></span>
                    <span className="rounded-lg bg-yuzey-2 py-2"><span className="sayi block font-display text-base font-semibold">{x.puan}</span><span className="text-silik">puan</span></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex flex-1 items-center gap-1 text-xs text-silik"><Tractor className="size-3.5" />{x.ciftlik} çiftlik</span>
                    {gonderildi ? <Rozet tur="muz"><Check />İstek gitti</Rozet> : (
                      <Button boyut="sm" tur={dolu(x) ? 'hayalet' : 'ikincil'} disabled={bekliyor || dolu(x)} onClick={() => yap('basvur', { klanId: x.id })}>
                        {dolu(x) ? 'Dolu' : <><Users />Katılmak istiyorum</>}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <KurPenceresi acik={kur} degisti={setKur} v={v} yap={yap} bekliyor={bekliyor} />
    </div>
  );
}
