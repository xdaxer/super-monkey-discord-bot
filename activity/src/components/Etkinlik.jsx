import { ArrowLeftRight, Gift, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { Muz } from '@/components/Muz.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { api } from '@/lib/api.js';
import { useUygulama } from '@/lib/store.js';
import { cn } from '@/lib/utils.js';

/*
 * Etkinlik yarışması (app/lib/yarisma.js). Mod açıkken bütün ekonomi
 * istekleri ayrı bakiyeli yarışma hesabına gider; arayüz aynı ekranları
 * kullanır. Şerit kalan süreyi ve sırayı gösterir, dokununca sıralama açılır.
 */

function kalanMetni(ms) {
  if (ms <= 0) return 'bitti';
  const g = Math.floor(ms / 86_400_000);
  const s = Math.floor((ms % 86_400_000) / 3_600_000);
  const d = Math.floor((ms % 3_600_000) / 60_000);
  return g > 0 ? `${g} gün ${s} sa` : s > 0 ? `${s} sa ${d} dk` : `${d} dk`;
}

function useSaat(aralikMs = 30_000) {
  const [simdi, setSimdi] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setSimdi(Date.now()), aralikMs);
    return () => clearInterval(t);
  }, [aralikMs]);
  return simdi;
}

/** Modu değiştirir; bakiye ve ekranlar yeni hesaba göre yeniden yüklenir. */
export function modDegistir(acik) {
  const s = useUygulama.getState();
  s.etkinlikAyarla(acik);
  if (acik && ['profil', 'klan', 'sosyal', 'pazar'].includes(s.ekran)) s.git('ana');
  api('/api/ozet').catch(() => null);
}

/** Üst çubuktaki geçiş düğmesi: yarışma açık ya da bitmişse görünür. */
export function EtkinlikDugmesi() {
  const yarisma = useUygulama((s) => s.yarisma);
  const etkinlik = useUygulama((s) => s.etkinlik);
  if (!yarisma?.acik && !yarisma?.bitti) return null;
  return (
    <button
      type="button"
      onClick={() => modDegistir(!etkinlik)}
      className={cn(
        'flex h-9 items-center gap-2 rounded-[10px] border px-3 text-sm font-medium transition-colors',
        etkinlik
          ? 'border-cizgi text-soluk hover:border-cizgi-guclu hover:bg-yuzey-2 hover:text-metin'
          : 'border-muz/60 bg-muz/10 text-muz hover:bg-muz/20',
      )}
      aria-label={etkinlik ? 'Ana moda dön' : 'Etkinlik moduna geç'}
    >
      {etkinlik ? <ArrowLeftRight className="size-4" /> : <Gift className="size-4" />}
      <span className="hidden sm:inline">{etkinlik ? 'Ana mod' : 'Etkinlik'}</span>
    </button>
  );
}

/** Mobil menü çekmecesinin başındaki geniş geçiş kartı. */
export function EtkinlikMenuKarti({ kapat }) {
  const yarisma = useUygulama((s) => s.yarisma);
  const etkinlik = useUygulama((s) => s.etkinlik);
  if (!yarisma?.acik && !yarisma?.bitti) return null;
  return (
    <button
      type="button"
      onClick={() => { modDegistir(!etkinlik); kapat(); }}
      className={cn(
        'flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors active:scale-[0.98]',
        etkinlik ? 'border-cizgi bg-yuzey-2' : 'border-muz/60 bg-muz/10',
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', etkinlik ? 'bg-yuzey text-soluk' : 'bg-muz/20 text-muz')}>
        {etkinlik ? <ArrowLeftRight className="size-5" /> : <Gift className="size-5" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn('font-semibold', !etkinlik && 'text-muz')}>{etkinlik ? 'Ana moda dön' : 'Etkinliğe katıl'}</span>
        <span className="truncate text-xs text-soluk">{etkinlik ? 'Kendi bakiyene geri geç' : '1 haftalık muz yarışı · 200 TL ödül'}</span>
      </span>
    </button>
  );
}

/** Etkinlik modundayken üst çubuğun altındaki şerit ve sıralama penceresi. */
export function EtkinlikSeridi() {
  const etkinlik = useUygulama((s) => s.etkinlik);
  const yarisma = useUygulama((s) => s.yarisma);
  const bakiye = useUygulama((s) => s.bakiye);
  const simdi = useSaat();
  const [acik, setAcik] = useState(false);
  const [veri, setVeri] = useState(null);

  useEffect(() => {
    if (!etkinlik) return undefined;
    let iptal = false;
    const yukle = () => api('/api/yarisma').then((v) => { if (!iptal) setVeri(v); }).catch(() => null);
    yukle();
    const t = setInterval(yukle, 60_000);
    return () => { iptal = true; clearInterval(t); };
  }, [etkinlik, acik, bakiye]);

  if (!etkinlik || !yarisma) return null;
  const bitis = veri?.bitis ?? yarisma.bitis;
  const kalan = bitis - simdi;
  const sira = veri?.kendi?.sira;

  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        className="flex w-full shrink-0 items-center justify-between gap-3 border-b border-muz/40 bg-muz/10 px-4 py-2 text-left text-sm md:px-6"
      >
        <span className="flex min-w-0 items-center gap-2 font-medium text-muz">
          <Trophy className="size-4 shrink-0" />
          <span className="truncate">Etkinlik modu · ayrı bakiye</span>
        </span>
        <span className="flex shrink-0 items-center gap-3 text-soluk">
          {sira && <span className="sayi">Sıran: <b className="text-metin">{sira}.</b></span>}
          <span className="sayi">{kalan > 0 ? `Bitişe ${kalanMetni(kalan)}` : 'Bitti, sıralama dondu'}</span>
        </span>
      </button>
      <Pencere acik={acik} degisti={setAcik} baslik="Etkinlik sıralaması" ikon={Trophy}
        aciklama={veri ? `${veri.katilimci} oyuncu · puan: toplam servet` : 'Yükleniyor…'}>
        {veri && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-muz/40 bg-muz/10 p-3 text-sm">
              <div className="mb-1 flex items-center gap-2 font-semibold text-muz"><Gift className="size-4" />Ödül</div>
              {veri.odul}
            </div>
            <ol className="flex flex-col gap-1.5">
              {veri.satirlar.length === 0 && <li className="text-sm text-soluk">Henüz kimse yok. İlk sen ol.</li>}
              {veri.satirlar.map((s) => (
                <li key={s.uye.id} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5', s.ben && 'bg-yuzey-2')}>
                  <span className="sayi w-6 text-right font-semibold text-soluk">{s.sira}</span>
                  <Avatar uye={s.uye} boyut={26} />
                  <span className="min-w-0 flex-1 truncate">{s.uye.ad}</span>
                  <Muz miktar={s.deger} boyut={16} className="font-semibold" />
                </li>
              ))}
              {veri.kendi && !veri.satirlar.some((s) => s.ben) && (
                <li className="flex items-center gap-3 rounded-lg bg-yuzey-2 px-2 py-1.5">
                  <span className="sayi w-6 text-right font-semibold text-soluk">{veri.kendi.sira}</span>
                  <Avatar uye={veri.kendi.uye} boyut={26} />
                  <span className="min-w-0 flex-1 truncate">{veri.kendi.uye.ad}</span>
                  <Muz miktar={veri.kendi.deger} boyut={16} className="font-semibold" />
                </li>
              )}
            </ol>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-soluk">
              {veri.kurallar.map((k) => <li key={k}>{k}</li>)}
            </ul>
          </div>
        )}
      </Pencere>
    </>
  );
}
