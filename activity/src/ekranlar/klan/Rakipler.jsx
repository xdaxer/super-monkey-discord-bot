import { Shield, Swords, Tractor, Users } from 'lucide-react';

import { onayIste } from '@/components/Onay.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Rozet } from '@/components/ui/rozet.jsx';
import { bicim, cn } from '@/lib/utils.js';

import { Arma } from './ortak.jsx';

/** Sıralama ve saldırı. Güç çubuğu bizim güce göre: ortadaki çizgi bizim gücümüz. */
export default function Rakipler({ v, yap, bekliyor }) {
  const k = v.klan;
  const savasta = Boolean(k.savas && k.savas.durum !== 'bitti' && !k.savas.oyun?.bitti);
  const enFazla = Math.max(1, ...v.klanlar.map((x) => x.guc));
  const neden = (x) => {
    if (x.kalkan) return 'Kalkan altında';
    if (x.guc <= 0) return 'Ordusu yok';
    if (x.guc < k.guc * v.sabitler.gucAltSiniri) return 'Sizden çok zayıf';
    return null;
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-soluk">
        Saldırıyı lider açar; hazineden {bicim(v.sabitler.saldiriBedeli)} muz alınır, kazanırsanız geri gelir. Gücü sizinkinin
        en az %{Math.round(v.sabitler.gucAltSiniri * 100)}'i olan, kalkansız klanlara saldırılabilir.
      </p>
      <ol className="flex flex-col gap-2">
        {v.klanlar.map((x, i) => {
          const biz = x.id === k.id;
          const engel = neden(x);
          return (
            <li key={x.id} className={cn('flex items-center gap-3 rounded-2xl border bg-yuzey p-3 sm:gap-4 sm:p-4', biz ? 'border-muz/40' : 'border-cizgi')}>
              <span className={cn('sayi w-7 text-center font-display text-lg font-semibold', i < 3 ? 'text-muz' : 'text-silik')}>{i + 1}</span>
              <Arma id={x.id} etiket={x.etiket} boyut={38} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate font-semibold">{x.ad}{biz && <Rozet tur="muz">siz</Rozet>}{x.kalkan && <Rozet tur="mavi"><Shield />kalkan</Rozet>}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-zemin">
                    <span className={cn('absolute inset-y-0 left-0 rounded-full', biz ? 'bg-muz' : 'bg-soluk/60')} style={{ width: `${(x.guc / enFazla) * 100}%` }} />
                    {!biz && k.guc > 0 && <span className="absolute inset-y-0 w-0.5 bg-muz" style={{ left: `${Math.min(100, (k.guc / enFazla) * 100)}%` }} />}
                  </span>
                  <span className="sayi w-14 text-right text-xs text-soluk">{bicim(x.guc)}</span>
                </div>
                <p className="mt-1 flex gap-3 text-[11px] text-silik">
                  <span>{x.puan} puan</span>
                  <span className="flex items-center gap-1"><Users className="size-3" />{x.uyeSayisi}</span>
                  <span className="flex items-center gap-1"><Tractor className="size-3" />{x.ciftlik}</span>
                </p>
              </div>
              {k.lider && !biz && (
                engel && !x.saldirilabilir ? <span className="hidden text-right text-xs text-silik sm:block">{engel}</span> : (
                  <Button
                    boyut="sm"
                    tur="tehlike"
                    disabled={bekliyor || savasta || !x.saldirilabilir}
                    title={savasta ? 'Önce süren savaş bitmeli' : undefined}
                    onClick={async () => { if (await onayIste({ baslik: `${x.ad} klanına saldırılsın mı?`, metin: `Hazineden **${bicim(v.sabitler.saldiriBedeli)}** muz alınır; kazanırsanız geri gelir, kaybederseniz rakibe gider. Hazırlık 2 saat, her tur en çok ${Math.round(v.sabitler.turSuresi / 3_600_000)} saat.`, evet: 'Saldır', tehlikeli: true })) yap('saldir', { hedefKlanId: x.id }); }}
                  ><Swords />Saldır</Button>
                )
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
