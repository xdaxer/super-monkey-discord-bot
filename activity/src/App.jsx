import { Banana, GitPullRequest, Menu, ShieldAlert } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import {
  Component, Suspense, lazy, useEffect, useRef, useState,
} from 'react';
import { Toaster } from 'sonner';

import { AkisBari } from '@/components/AkisBari.jsx';
import { DavetPenceresi } from '@/components/DavetPenceresi.jsx';
import { EtkinlikDugmesi, EtkinlikMenuKarti, EtkinlikSeridi } from '@/components/Etkinlik.jsx';
import { Avatar } from '@/components/Avatar.jsx';
import { HataKutusu, Yukleniyor } from '@/components/Durumlar.jsx';
import { Muz } from '@/components/Muz.jsx';
import { YeniEtiketi } from '@/components/YeniEtiketi.jsx';
import { GrevKatmani } from '@/components/GrevKatmani.jsx';
import { OlayPenceresi } from '@/components/OlayPenceresi.jsx';
import { UzakPenceresi } from '@/components/UzakPenceresi.jsx';
import { OnayKatmani } from '@/components/Onay.jsx';
import { IpucuSaglayici } from '@/components/ui/ipucu.jsx';
import { Pencere } from '@/components/ui/pencere.jsx';
import { ALT_CUBUK, gorunurEkranlar } from '@/ekranlar/index.js';
import { useEslesme } from '@/lib/kancalar.js';
import { useNabiz } from '@/lib/nabiz.js';
import { demoUygunMu, useUygulama } from '@/lib/store.js';
import { baglantiAc } from '@/lib/sdk.js';
import { cn, depo } from '@/lib/utils.js';

const DemoApp = lazy(() => import('@/demo/DemoApp.jsx'));

/** Demo düğmesi görünsün mü: yönetici ya da yöneticinin belirlediği aralık. Aralık dolunca kendiliğinden kapanır. */
export function useDemoUygun() {
  const aralik = useUygulama((s) => s.demoAralik);
  const yonetici = useUygulama((s) => Boolean(s.kullanici?.yonetici));
  const [simdi, setSimdi] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setSimdi(Date.now()), 15_000); return () => clearInterval(t); }, []);
  return demoUygunMu(aralik, yonetici, simdi);
}

/** lg (1024px) ve üstü mü? Akış barı genişte dikey, darda yatay; ikisi birden bağlanmasın. */
const useGenis = () => useEslesme('(min-width: 1024px)');

/** Yönetici olmayan, yönetim ekranını hiç görmez. */
function useEkranlar() {
  const etkinlik = useUygulama((s) => s.etkinlik);
  return gorunurEkranlar(useUygulama((s) => Boolean(s.kullanici?.yonetici)), etkinlik);
}

/** Ekran çökerse yalnız o ekran hata gösterir, kabuk ayakta kalır. */
export class EkranSiniri extends Component {
  constructor(props) {
    super(props);
    this.state = { hata: null };
  }

  static getDerivedStateFromError(hata) {
    return { hata };
  }

  render() {
    if (this.state.hata) return <HataKutusu hata={this.state.hata} tekrar={() => this.setState({ hata: null })} />;
    return this.props.children;
  }
}

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <Banana className="size-6 text-muz" strokeWidth={2} aria-hidden />
      <div className="leading-none">
        <div className="font-display text-[17px] font-semibold">Muz Ekonomisi</div>
        <div className="mt-1 text-[11px] text-silik">Süper Maymun</div>
      </div>
    </div>
  );
}

/** Yeni ekranın yanındaki dikkat çeken etiket. */
/** Alt çubuk simgesi: seçili sekme yalnız renkle değil, arkasındaki hapla da belli olur. */
function SekmeIkonu({ Ikon, aktif }) {
  return (
    <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', aktif && 'bg-muz/15')}>
      <Ikon className="size-5" strokeWidth={aktif ? 2.4 : 2} />
    </span>
  );
}

function GezinmeDugmesi({ ekran, aktif, onClick, dar = false }) {
  const Ikon = ekran.ikon;
  if (dar) {
    return (
      <button type="button" onClick={onClick} aria-current={aktif ? 'page' : undefined} className={cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[11px] font-medium transition-colors active:opacity-70', aktif ? 'text-muz' : 'text-soluk')}>
        <SekmeIkonu Ikon={Ikon} aktif={aktif} />
        {ekran.ad.split(' ')[0]}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={aktif ? 'page' : undefined}
      className={cn(
        'group relative flex min-h-9 w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors',
        aktif ? 'bg-yuzey-3 text-metin' : 'text-soluk hover:bg-yuzey-2 hover:text-metin',
      )}
    >
      {aktif && <motion.span layoutId="gez-isaret" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-muz" />}
      <Ikon className={cn('size-[18px] transition-colors', aktif ? 'text-muz' : 'text-silik group-hover:text-soluk')} />
      {ekran.ad}
      {ekran.yeni && <YeniEtiketi className="ml-auto" />}
    </button>
  );
}

function YanCubuk({ ekran, git }) {
  const ekranlar = useEkranlar();
  const gruplar = [...new Set(ekranlar.map((e) => e.grup))];
  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-cizgi bg-yuzey/50 px-3 py-4 md:flex">
      <Logo />
      <nav aria-label="Ekranlar" className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {gruplar.map((g) => (
          <div key={g} className="flex flex-col gap-0.5">
            <div className="px-3 pb-2 text-xs font-medium text-silik">{g}</div>
            {ekranlar.filter((e) => e.grup === g).map((e) => (
              <GezinmeDugmesi key={e.kimlik} ekran={e} aktif={e.kimlik === ekran} onClick={() => git(e.kimlik)} />
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
}

function UstCubuk() {
  const kullanici = useUygulama((s) => s.kullanici);
  const bakiye = useUygulama((s) => s.bakiye);
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-cizgi bg-zemin px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="md:hidden"><Logo /></div>
        <div className="hidden min-w-0 items-center gap-2.5 md:flex">
          <Avatar uye={kullanici} boyut={30} />
          <span className="truncate font-medium">{kullanici?.ad}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
      <EtkinlikDugmesi />
      <div className="flex items-center gap-2 rounded-[10px] border border-cizgi bg-yuzey px-3 py-1.5">
        <span className="hidden text-xs text-silik sm:inline">Bakiye</span>
        {bakiye === null ? <span className="sayi text-soluk">…</span> : <Muz miktar={bakiye} canli boyut={20} className="text-lg font-semibold text-muz" />}
      </div>
      </div>
    </header>
  );
}

function AltCubuk({ ekran, git }) {
  const [menu, setMenu] = useState(false);
  const ekranlar = useEkranlar();
  const altta = ekranlar.filter((e) => ALT_CUBUK.includes(e.kimlik));
  const digerAktif = !ALT_CUBUK.includes(ekran);
  const yeniVar = ekranlar.some((e) => e.yeni && !ALT_CUBUK.includes(e.kimlik));
  return (
    <>
      <nav aria-label="Ekranlar" className="flex shrink-0 border-t border-cizgi bg-yuzey pb-[var(--saib)] md:hidden">
        {altta.map((e) => <GezinmeDugmesi key={e.kimlik} dar ekran={e} aktif={e.kimlik === ekran} onClick={() => git(e.kimlik)} />)}
        <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-current={digerAktif ? 'page' : undefined} className={cn('relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[11px] font-medium transition-colors active:opacity-70', digerAktif ? 'text-muz' : 'text-soluk')}>
          {yeniVar && <span className="absolute left-1/2 top-1.5 ml-3 size-2.5 rounded-full bg-muz ring-2 ring-yuzey" aria-label="Yeni ekran var" />}
          <SekmeIkonu Ikon={Menu} aktif={digerAktif} />
          Menü
        </button>
      </nav>
      <Pencere acik={menu} degisti={setMenu} baslik="Menü">
        <div className="flex flex-col gap-4">
          <EtkinlikMenuKarti kapat={() => setMenu(false)} />
          {[...new Set(ekranlar.map((e) => e.grup))].map((g) => (
            <section key={g} className="flex flex-col gap-2">
              <h2 className="font-sans text-[11px] font-semibold text-silik">{g}</h2>
              <div className="grid grid-cols-3 gap-2">
                {ekranlar.filter((e) => e.grup === g).map((e) => {
                  const Ikon = e.ikon;
                  return (
                    <button
                      key={e.kimlik}
                      type="button"
                      onClick={() => { git(e.kimlik); setMenu(false); }}
                      aria-current={e.kimlik === ekran ? 'page' : undefined}
                      className={cn('relative flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center text-[13px] font-medium leading-tight transition-colors active:scale-[0.97]', e.kimlik === ekran ? 'border-muz/40 bg-muz/10 text-muz' : 'border-cizgi bg-yuzey-2 text-metin hover:border-cizgi-guclu')}
                    >
                      {e.yeni && <YeniEtiketi className="absolute -right-1 -top-1.5" />}
                      <Ikon className={cn('size-6', e.kimlik !== ekran && 'text-soluk')} />
                      {e.ad}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </Pencere>
    </>
  );
}

/** Her sayfanın altında: bunun gerçek para ya da gerçek kumar olmadığını açıkça söyler. */
const REPO = 'https://github.com/xdaxer/super-monkey-discord-bot';

/** Her sayfanın altında: açık kaynak repo, hata bildirme ve katkı çağrısı (kod bilmeyen de anlasın). */
export function Katki() {
  const ac = (url) => (e) => { e.preventDefault(); baglantiAc(url); };
  return (
    <section className="mx-auto mt-12 flex w-full max-w-6xl gap-3 border-t border-cizgi pt-5 text-xs leading-relaxed text-silik">
      <GitPullRequest className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong className="font-semibold text-soluk">Bu bot açık kaynak.</strong>{' '}
        Bir şey bozuk mu, ya da aklına güzel bir fikir mi geldi?{' '}
        <a href={`${REPO}/issues/new`} onClick={ac(`${REPO}/issues/new`)} className="font-medium text-muz hover:underline">Buradan bize yaz</a>;
        {' '}ne olduğunu kendi cümlelerinle anlatman yeterli. Kod biliyorsan düzeltmeyi kendin de gönderebilirsin:{' '}
        <a href={REPO} onClick={ac(REPO)} className="font-medium text-muz hover:underline">github.com/xdaxer/super-monkey-discord-bot</a>
      </p>
    </section>
  );
}

export function YasalUyari() {
  return (
    <footer className="mx-auto mt-6 flex w-full max-w-6xl gap-3 border-t border-cizgi pt-5 pb-2 text-xs leading-relaxed text-silik">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong className="font-semibold text-soluk">Yasal uyarı:</strong>{' '}
        Bu uygulama bir Discord sunucusuna ait eğlence amaçlı bir oyundur; gerçek bir kumar ya da bahis sitesi
        değildir. "Muz" yalnız bu sunucuda geçerli sanal bir puandır: gerçek parayla satın alınamaz, gerçek paraya,
        mala ya da hizmete çevrilemez, kişiler arasında para karşılığı devredilemez. Hiçbir oyunda gerçek para
        kazanılmaz ya da kaybedilmez. Oyunlardaki şans ve çarpanlar yalnız sanal ekonomiyi dengelemek içindir.
      </p>
    </footer>
  );
}

export default function App() {
  const ekran = useUygulama((s) => s.ekran);
  const secenek = useUygulama((s) => s.ekranSecenek);
  const git = useUygulama((s) => s.git);
  const icerik = useRef(null);
  const ekranlar = useEkranlar();
  const tanim = ekranlar.find((e) => e.kimlik === ekran) ?? ekranlar[0];
  const genis = useGenis();
  const demo = useUygulama((s) => s.demo);
  const demoUygun = useDemoUygun();
  const demoAyarla = useUygulama((s) => s.demoAyarla);
  // Aralık dolduysa (ya da yönetici kısıtladıysa) demodan çıkar.
  useEffect(() => { if (demo && !demoUygun) demoAyarla(false); }, [demo, demoUygun, demoAyarla]);
  const etkinlikModu = useUygulama((s) => s.etkinlik);
  useNabiz(tanim.kimlik);

  useEffect(() => {
    depo.yaz('son-ekran', tanim.kimlik);
    icerik.current?.scrollTo({ top: 0 });
  }, [tanim.kimlik, secenek]);

  const Bilesen = tanim.Bilesen;
  const katmanlar = (
    <>
      <OnayKatmani />
      <DavetPenceresi />
      <OlayPenceresi />
      <UzakPenceresi />
      <GrevKatmani />
      <Toaster
        position="top-right"
        offset={64}
        mobileOffset={{ top: 'calc(var(--sait) + 64px)', left: 12, right: 12 }}
        toastOptions={{
          classNames: {
            toast: '!bg-yuzey-2 !border !border-cizgi-guclu !text-metin !rounded-2xl !shadow-2xl !font-sans !text-sm !gap-3',
          },
        }}
      />
    </>
  );
  if (etkinlikModu) {
    return (
      <MotionConfig reducedMotion="user">
        <IpucuSaglayici>
          <Suspense fallback={<Yukleniyor />}>
            <DemoApp etkinlik />
          </Suspense>
          {katmanlar}
        </IpucuSaglayici>
      </MotionConfig>
    );
  }
  if (demo && demoUygun) {
    return (
      <MotionConfig reducedMotion="user">
        <IpucuSaglayici>
          <Suspense fallback={<Yukleniyor />}>
            <DemoApp />
          </Suspense>
          {katmanlar}
        </IpucuSaglayici>
      </MotionConfig>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <IpucuSaglayici>
        <div className="flex h-full">
          <YanCubuk ekran={tanim.kimlik} git={git} />
          <div className="flex min-w-0 flex-1 flex-col">
            <UstCubuk />
            <EtkinlikSeridi />
            {!genis && <AkisBari yatay />}
            <main ref={icerik} className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 py-5 md:px-8 md:py-7">
              <div className="mx-auto w-full max-w-6xl flex-1">
                {/* Ekran geçişi sık yapılır: eskinin çıkışı beklenmez, yenisi kısa bir solmayla gelir. */}
                <motion.div
                  key={`${tanim.kimlik}-${etkinlikModu ? 'e' : 'a'}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                >
                  <EkranSiniri key={tanim.kimlik}>
                    <Suspense fallback={<Yukleniyor />}>
                      <Bilesen secenek={secenek} />
                    </Suspense>
                  </EkranSiniri>
                </motion.div>
              </div>
              <Katki />
              <YasalUyari />
            </main>
            <AltCubuk ekran={tanim.kimlik} git={git} />
          </div>
          {genis && <AkisBari />}
        </div>
        {katmanlar}
      </IpucuSaglayici>
    </MotionConfig>
  );
}
