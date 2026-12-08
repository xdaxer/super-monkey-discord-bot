import {
  Backpack, Banana, ChartCandlestick, Crown, Dices, Handshake, Landmark, LogOut, Menu, Moon, PawPrint,
  RotateCcw, ShieldCheck, Skull, Store, Sun, Swords, Target, Tractor, Trophy, Wallet, X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { EkranSiniri, YasalUyari } from '@/App.jsx';
import { ALT_CUBUK, gorunurEkranlar } from '@/ekranlar/index.js';
import { useUygulama } from '@/lib/store.js';
import { depo } from '@/lib/utils.js';
import { Tutar } from './ortak.jsx';
import { useDemo } from './durum.js';
import { EtkinlikSeridi, modDegistir } from '@/components/Etkinlik.jsx';
import './demo.css';

const L = (f) => lazy(f);
const BOLUMLER = [
  { kimlik: 'cuzdan', ad: 'Cüzdan', grup: 'Genel', ikon: Wallet, Bilesen: L(() => import('./Cuzdan.jsx')) },
  { kimlik: 'gorevler', ad: 'Görevler', grup: 'Genel', ikon: Target, Bilesen: L(() => import('./Gorevler.jsx')) },
  { kimlik: 'siralama', ad: 'Sıralama', grup: 'Genel', ikon: Trophy, Bilesen: L(() => import('./Siralama.jsx')) },
  { kimlik: 'maymunlar', ad: 'Maymunlar', grup: 'Oyun', ikon: PawPrint, Bilesen: L(() => import('./Maymunlar.jsx')) },
  { kimlik: 'ciftlik', ad: 'Çiftlik', grup: 'Oyun', ikon: Tractor, Bilesen: L(() => import('./Ciftlik.jsx')) },
  { kimlik: 'kumarhane', ad: 'Kumarhane', grup: 'Oyun', ikon: Dices, Bilesen: L(() => import('./Kumarhane.jsx')) },
  { kimlik: 'sosyal', ad: 'Düello ve takas', grup: 'Oyun', ikon: Swords, Bilesen: L(() => import('./Sosyal.jsx')) },
  { kimlik: 'boss', ad: 'Boss', grup: 'Oyun', ikon: Skull, Bilesen: L(() => import('./Boss.jsx')) },
  { kimlik: 'magaza', ad: 'Mağaza', grup: 'Eşyalar', ikon: Store, Bilesen: L(() => import('./Magaza.jsx')) },
  { kimlik: 'envanter', ad: 'Envanter', grup: 'Eşyalar', ikon: Backpack, Bilesen: L(() => import('./Envanter.jsx')) },
  { kimlik: 'pazar', ad: 'Pazar', grup: 'Eşyalar', ikon: Handshake, Bilesen: L(() => import('./Pazar.jsx')) },
  { kimlik: 'borsa', ad: 'Borsa', grup: 'Finans', ikon: ChartCandlestick, Bilesen: L(() => import('./Borsa.jsx')) },
  { kimlik: 'banka', ad: 'Banka', grup: 'Finans', ikon: Landmark, Bilesen: L(() => import('./Banka.jsx')) },
  { kimlik: 'prestij', ad: 'Prestij', grup: 'Finans', ikon: Crown, Bilesen: L(() => import('./Prestij.jsx')) },
  { kimlik: 'yonetim', ad: 'Yönetim', grup: 'Yönetim', ikon: ShieldCheck, yonetici: true, Bilesen: L(() => import('./Yonetim.jsx')) },
];
const ALT = ['cuzdan', 'kumarhane', 'envanter', 'boss'];
const TEMALAR = [{ k: 'acik', ad: 'Açık', ikon: Sun }, { k: 'koyu', ad: 'Siyah', ikon: Moon }];

/**
 * Demo modu: ana uygulamadan bağımsız, sıfırdan çizilmiş arayüz. Gerçek BTD
 * kataloğunu (kartlar, kasalar, nadirlikler) sahte bakiyeyle kullanır; sunucuyu
 * ve gerçek bakiyeyi etkilemez. Sağ üstteki düğmeyle çıkılır.
 */
export default function DemoApp({ etkinlik = false }) {
  const [yerelBolum, setBolum] = useState(() => depo.oku('demo-bolum', 'cuzdan'));
  const veri = useUygulama((s) => s.demoVeri);
  const veriAyarla = useUygulama((s) => s.demoVeriAyarla);
  const gercek = etkinlik || veri === 'gercek';
  const gercekBakiye = useUygulama((s) => s.bakiye);
  const yonetici = useUygulama((s) => Boolean(s.kullanici?.yonetici));
  const gercekEkran = useUygulama((s) => s.ekran);
  const gercekSecenek = useUygulama((s) => s.ekranSecenek);
  const gercekGit = useUygulama((s) => s.git);
  const kaydirma = useRef(null);
  const [menu, setMenu] = useState(false);
  const [tema, setTema] = useState(() => depo.oku('demo-tema', 'acik'));
  const kullanici = useUygulama((s) => s.kullanici);
  const demoAyarla = useUygulama((s) => s.demoAyarla);
  const demoKapat = etkinlik ? () => modDegistir(false) : demoAyarla;
  const cikisMetni = etkinlik ? 'Ana moda dön' : 'Demodan çık';
  const bakiye = useDemo((s) => s.bakiye);
  const bildirimler = useDemo((s) => s.bildirimler);

  // Örnek veri sahte ekonomiyi saniyede bir ilerletir; gerçek veride sunucu zamanı geçerlidir.
  useEffect(() => {
    if (gercek) return undefined;
    const t = setInterval(() => useDemo.getState().tik(), 1000);
    return () => clearInterval(t);
  }, [gercek]);
  // Gerçek ekranlar Tailwind belirteçlerini kullanır; demo açıkken tema html'e yazılır.
  useEffect(() => {
    document.documentElement.dataset.demoTema = tema;
    return () => { delete document.documentElement.dataset.demoTema; };
  }, [tema]);
  useEffect(() => { depo.yaz('demo-tema', tema); }, [tema]);
  useEffect(() => { depo.yaz('demo-bolum', yerelBolum); }, [yerelBolum]);

  const liste = gercek
    ? gorunurEkranlar(yonetici, etkinlik)
    : BOLUMLER.filter((b) => !b.yonetici || kullanici?.yonetici);
  const bolum = gercek ? gercekEkran : yerelBolum;
  const aktif = liste.find((b) => b.kimlik === bolum) ?? liste[0];
  const Gorunum = aktif.Bilesen;
  const altListe = gercek ? ALT_CUBUK : ALT;
  const git = (k) => { if (gercek) gercekGit(k); else setBolum(k); setMenu(false); };
  useEffect(() => { kaydirma.current?.scrollTo({ top: 0 }); }, [aktif.kimlik, gercekSecenek]);
  const gruplar = [...new Set(liste.map((b) => b.grup))];

  return (
    <div className="dm" data-tema={tema}>
      <aside className="dm-yan">
        <div className="dm-marka"><Banana aria-hidden /><div><strong>{etkinlik ? 'Etkinlik' : 'Muz Pazarı'}</strong><span>{etkinlik ? '1 haftalık muz yarışı' : 'demo sürümü'}</span></div></div>
        <nav aria-label="Demo bölümleri" className="dm-nav">
          {gruplar.map((g) => (
            <div key={g} className="dm-nav-grup">
              <p>{g}</p>
              {liste.filter((b) => b.grup === g).map((b) => (
                <button key={b.kimlik} type="button" onClick={() => git(b.kimlik)} aria-current={b.kimlik === aktif.kimlik ? 'page' : undefined}><b.ikon aria-hidden />{b.ad}</button>
              ))}
            </div>
          ))}
        </nav>
        <p className="dm-yan-not">{etkinlik ? 'Etkinlik bakiyesi ana hesabından ayrıdır. En zengin oyuncu kazanır.' : 'Bu ekrandaki her şey sahte. Gerçek bakiyen ve envanterin etkilenmez.'}</p>
      </aside>

      <div className="dm-ana">
        <header className="dm-ust">
          <div className="dm-ust-sol">
            <button type="button" className="dm-dugme dm-kucuk dm-ikon-dugme dm-cikis-mobil" onClick={() => demoKapat(false)} aria-label={cikisMetni} title={cikisMetni}><LogOut /></button>
            <h1 className={gercek ? 'dm-sr' : undefined}>{aktif.ad}</h1>
          </div>
          <div className="dm-ust-sag">
            {!etkinlik && <div className="dm-veri" role="radiogroup" aria-label="Veri kaynağı">
              {[['gercek', 'Gerçek veri'], ['ornek', 'Örnek veri']].map(([k, ad]) => <button key={k} type="button" role="radio" aria-checked={veri === k} onClick={() => veriAyarla(k)}>{ad}</button>)}
            </div>}
            <span className="dm-bakiye" title={etkinlik ? 'Etkinlik bakiyesi' : gercek ? 'Gerçek bakiyen' : 'Demo bakiyesi'}>{gercekBakiye === null && gercek ? '…' : <Tutar n={gercek ? gercekBakiye : bakiye} />}</span>
            <span className="dm-kisi"><Avatar uye={kullanici} boyut={28} /><span>{kullanici?.ad ?? 'Misafir'}</span></span>
            <div className="dm-tema" role="radiogroup" aria-label="Tema">
              {TEMALAR.map((t) => <button key={t.k} type="button" role="radio" aria-checked={tema === t.k} aria-label={`${t.ad} tema`} title={`${t.ad} tema`} onClick={() => setTema(t.k)}><t.ikon /></button>)}
            </div>
            {!gercek && <button type="button" className="dm-dugme dm-kucuk dm-ikon-dugme" onClick={() => useDemo.getState().sifirla()} aria-label="Demoyu sıfırla" title="Demoyu sıfırla"><RotateCcw /></button>}
            <button type="button" className="dm-dugme dm-kucuk dm-cikis dm-cikis-masa" onClick={() => demoKapat(false)}><LogOut /><span>{cikisMetni}</span></button>
          </div>
        </header>
        <main className="dm-icerik" ref={kaydirma}>
          {etkinlik && <EtkinlikSeridi />}
          {gercek ? (
            <div className="dm-gercek">
              <motion.div key={aktif.kimlik} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: 'easeOut' }}>
                <EkranSiniri key={aktif.kimlik}>
                  <Suspense fallback={<p className="dm-bos">Yükleniyor…</p>}><Gorunum secenek={gercekSecenek} /></Suspense>
                </EkranSiniri>
              </motion.div>
              <YasalUyari />
            </div>
          ) : (
            <motion.div key={aktif.kimlik} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
              <Suspense fallback={<p className="dm-bos">Yükleniyor…</p>}><Gorunum git={git} kullanici={kullanici} /></Suspense>
            </motion.div>
          )}
        </main>
        <nav aria-label="Demo bölümleri" className="dm-alt">
          {liste.filter((b) => altListe.includes(b.kimlik)).map((b) => <button key={b.kimlik} type="button" onClick={() => git(b.kimlik)} aria-current={b.kimlik === aktif.kimlik ? 'page' : undefined}><b.ikon aria-hidden />{b.ad}</button>)}
          <button type="button" onClick={() => setMenu(true)} aria-current={!altListe.includes(aktif.kimlik) ? 'page' : undefined}><Menu aria-hidden />Menü</button>
        </nav>
      </div>

      {menu && (
        <div className="dm-menu" role="dialog" aria-label="Menü" onClick={() => setMenu(false)}>
          <div className="dm-menu-kutu" onClick={(e) => e.stopPropagation()}>
            <header><h2>Menü</h2><button type="button" className="dm-dugme dm-kucuk dm-ikon-dugme" onClick={() => setMenu(false)} aria-label="Kapat"><X /></button></header>
            <button type="button" className="dm-dugme dm-cikis dm-tam" onClick={() => demoKapat(false)}><LogOut />{etkinlik ? 'Ana moda dön' : 'Demo modundan çık'}</button>
            {!etkinlik && <div className="dm-veri dm-veri-menu" role="radiogroup" aria-label="Veri kaynağı">
              {[['gercek', 'Gerçek veri'], ['ornek', 'Örnek veri']].map(([k, ad]) => <button key={k} type="button" role="radio" aria-checked={veri === k} onClick={() => veriAyarla(k)}>{ad}</button>)}
            </div>}
            {gruplar.map((g) => (<section key={g}><p className="dm-ust-etiket">{g}</p><div className="dm-menu-izgara">{liste.filter((b) => b.grup === g).map((b) => <button key={b.kimlik} type="button" onClick={() => git(b.kimlik)} aria-current={b.kimlik === aktif.kimlik ? 'page' : undefined}><b.ikon aria-hidden />{b.ad}</button>)}</div></section>))}
          </div>
        </div>
      )}

      <div className="dm-bildirimler" aria-live="polite">
        {bildirimler.map((b) => <div key={b.id} className={`dm-bildirim dm-bildirim-${b.tur}`}>{b.metin}</div>)}
      </div>
    </div>
  );
}
