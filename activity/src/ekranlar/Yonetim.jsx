import {
  BellRing, Trophy, CalendarClock, ChartNoAxesColumn, ClipboardCheck, Clock, Handshake, Megaphone, ScrollText, Settings2, ShieldBan, ShieldCheck, ShoppingBag, Skull, Store, TicketPercent, Users,
} from 'lucide-react';
import { useState } from 'react';

import { EkranBaslik } from '@/components/Bolum.jsx';
import { HataKutusu, Yukleniyor } from '@/components/Durumlar.jsx';
import { SekmeIcerik, Sekmeler } from '@/components/ui/sekmeler.jsx';
import { useApi } from '@/lib/kancalar.js';
import { useUygulama } from '@/lib/store.js';
import Bildirimler from './yonetim/Bildirimler.jsx';
import BossCagir from './yonetim/BossCagir.jsx';
import Etkinlikler from './yonetim/Etkinlikler.jsx';
import Genel from './yonetim/Genel.jsx';
import Grev from './yonetim/Grev.jsx';
import Hareketler from './yonetim/Hareketler.jsx';
import Kullanim from './yonetim/Kullanim.jsx';
import MagazaRolleri from './yonetim/MagazaRolleri.jsx';
import PazarYonetimi from './yonetim/PazarYonetimi.jsx';
import Promo from './yonetim/Promo.jsx';
import Satislar from './yonetim/Satislar.jsx';
import Sistem from './yonetim/Sistem.jsx';
import Uyeler from './yonetim/Uyeler.jsx';
import Uzaklastirma from './yonetim/Uzaklastirma.jsx';
import Yoklama from './yonetim/Yoklama.jsx';

const SEKMELER = [
  { deger: 'genel', ad: 'Genel bakış', ikon: ChartNoAxesColumn },
  { deger: 'hareketler', ad: 'Hareketler', ikon: ScrollText },
  { deger: 'uyeler', ad: 'Üyeler', ikon: Users },
  {
    deger: 'uzaklastirma', ad: 'Uzaklaştırma', ikon: ShieldBan, yeni: true,
  },
  {
    deger: 'satislar', ad: 'Satışlar', ikon: ShoppingBag, yeni: true,
  },
  {
    deger: 'pazar', ad: 'Pazar', ikon: Handshake, yeni: true,
  },
  {
    deger: 'promo', ad: 'Promo kodları', ikon: TicketPercent, yeni: true,
  },
  {
    deger: 'bildirim', ad: 'Bildirim gönder', ikon: BellRing, yeni: true,
  },
  { deger: 'kullanim', ad: 'Kullanım', ikon: Clock },
  { deger: 'etkinlik', ad: 'Etkinlikler', ikon: CalendarClock },
  { deger: 'boss', ad: 'Boss', ikon: Skull },
  { deger: 'grev', ad: 'Grev', ikon: Megaphone },
  {
    deger: 'yoklama', ad: 'Yoklama', ikon: ClipboardCheck, yeni: true,
  },
  { deger: 'magaza', ad: 'Mağaza', ikon: Store },
  { deger: 'sistem', ad: 'Sistem', ikon: Settings2 },
];

/** Etkinlik yarışmasında kapalı olan bölümlerin sekmeleri (app/lib/yarisma.js KAPALI_YOLLAR). */
const ETKINLIKTE_GIZLI = ['pazar', 'promo', 'magaza'];

/**
 * Yönetici paneli: yalnız Discord'da Yönetici izni olanlar görür (sunucu da denetler).
 * Etkinlik modunda ekonomi sekmeleri yarışmayı gösterir (app/lib/yarisma.js
 * ETKINLIK_YONETIM_YOLLARI); mod değişince panel baştan yüklenir.
 */
export default function Ekran({ secenek }) {
  const etkinlik = useUygulama((s) => s.etkinlik);
  return <Panel key={etkinlik ? 'yarisma' : 'ana'} secenek={secenek} etkinlik={etkinlik} />;
}

function Panel({ secenek, etkinlik }) {
  const liste = etkinlik ? SEKMELER.filter((s) => !ETKINLIKTE_GIZLI.includes(s.deger)) : SEKMELER;
  const [sekme, setSekme] = useState(liste.some((s) => s.deger === secenek?.sekme) ? secenek.sekme : 'genel');
  const { veri, hata, yukleniyor, yenile } = useApi('/api/yonetim');

  return (
    <div className="flex flex-col gap-5">
      <EkranBaslik ikon={ShieldCheck} baslik="Yönetim" aciklama="Ekonomiyi izle, üyelere muz ver, etkinlik ve boss başlat." />
      {etkinlik && (
        <div className="flex items-start gap-3 rounded-lg border border-muz/40 bg-muz/10 p-3 text-sm">
          <Trophy className="mt-0.5 size-4 shrink-0 text-muz" />
          <p className="text-soluk">
            <strong className="text-metin">Etkinlik modu.</strong>{' '}
            Genel bakış, Hareketler, Üyeler, Satışlar, Kullanım, Etkinlikler, Grev ve Yoklama yarışma ekonomisini gösterir; muz ver/al yarışma bakiyesine işler.
            Uzaklaştırma, Boss, Bildirim ve Sistem ana sunucuya uygulanır. Pazar, Promo ve Mağaza yarışmada kapalı olduğu için gizlendi.
          </p>
        </div>
      )}
      {hata && <HataKutusu hata={hata} tekrar={yenile} />}
      {yukleniyor && !veri && <Yukleniyor satir={2} />}
      {veri && (
        <Sekmeler deger={sekme} degisti={setSekme} liste={liste}>
          <SekmeIcerik deger="genel"><Genel veri={veri} /></SekmeIcerik>
          <SekmeIcerik deger="hareketler"><Hareketler /></SekmeIcerik>
          <SekmeIcerik deger="uyeler"><Uyeler /></SekmeIcerik>
          <SekmeIcerik deger="uzaklastirma"><Uzaklastirma /></SekmeIcerik>
          <SekmeIcerik deger="satislar"><Satislar /></SekmeIcerik>
          <SekmeIcerik deger="pazar"><PazarYonetimi /></SekmeIcerik>
          <SekmeIcerik deger="promo"><Promo /></SekmeIcerik>
          <SekmeIcerik deger="bildirim"><Bildirimler /></SekmeIcerik>
          <SekmeIcerik deger="kullanim"><Kullanim /></SekmeIcerik>
          <SekmeIcerik deger="etkinlik"><Etkinlikler veri={veri} yenile={() => yenile({ sessiz: true })} /></SekmeIcerik>
          <SekmeIcerik deger="boss"><BossCagir veri={veri} yenile={() => yenile({ sessiz: true })} /></SekmeIcerik>
          <SekmeIcerik deger="grev"><Grev /></SekmeIcerik>
          <SekmeIcerik deger="yoklama"><Yoklama /></SekmeIcerik>
          <SekmeIcerik deger="magaza"><MagazaRolleri veri={veri} yenile={() => yenile({ sessiz: true })} /></SekmeIcerik>
          <SekmeIcerik deger="sistem"><Sistem veri={veri} /></SekmeIcerik>
        </Sekmeler>
      )}
    </div>
  );
}
