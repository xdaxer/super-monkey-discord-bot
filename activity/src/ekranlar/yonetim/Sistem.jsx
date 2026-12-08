import {
  CalendarRange, CircleCheck, Hash, Settings2,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button.jsx';
import { Alan, Giris } from '@/components/ui/giris.jsx';
import { Kart, KartBaslik } from '@/components/ui/kart.jsx';
import { api } from '@/lib/api.js';
import { bildirimGoster } from '@/lib/bildirim.jsx';
import { useUygulama } from '@/lib/store.js';
import { Rozet } from '@/components/ui/rozet.jsx';
import { bicim } from '@/lib/utils.js';

/** Değeri türüne göre okunur metne çevirir. */
function Deger({ a }) {
  if (a.kanallar) {
    if (a.kanallar.length === 0) return <span className="text-silik">{a.tur === 'kanalListesi' ? 'Her kanal' : 'Ayarlı değil'}</span>;
    return (
      <span className="flex flex-wrap justify-end gap-1.5">
        {a.kanallar.map((k) => <Rozet key={k}><Hash />{k.replace(/^#/, '')}</Rozet>)}
      </span>
    );
  }
  if (a.tur === 'acik') return a.deger ? <Rozet tur="yesil">Açık</Rozet> : <Rozet>Kapalı</Rozet>;
  if (typeof a.deger === 'number') return <span className="sayi font-medium">{a.anahtar.endsWith('Yuzde') ? `%${bicim(a.deger)}` : bicim(a.deger)}</span>;
  return <span className="sayi">{String(a.deger)}</span>;
}

/** Yerel saat → datetime-local metni ve geri (boş = sınırsız). */
const girdiye = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const girdidenMs = (metin) => (metin ? new Date(metin).getTime() : 0);

/** Demo modunun hangi tarihlerde açık olacağını yönetici belirler. */
function DemoAraligi() {
  const aralik = useUygulama((s) => s.demoAralik);
  const [baslangic, setBaslangic] = useState(girdiye(aralik.baslangic));
  const [bitis, setBitis] = useState(girdiye(aralik.bitis));
  const [bekliyor, setBekliyor] = useState(false);
  const kaydet = async (govde) => {
    setBekliyor(true);
    try {
      const r = await api('/api/yonetim/demo', { govde });
      useUygulama.getState().setDemoAralik(r.demo);
      setBaslangic(girdiye(r.demo.baslangic));
      setBitis(girdiye(r.demo.bitis));
      bildirimGoster(r.demo.baslangic || r.demo.bitis ? 'Demo modu aralığı kaydedildi' : 'Demo modu her zaman açık', 'basari');
    } catch (e) {
      bildirimGoster(e.message, 'hata');
    } finally {
      setBekliyor(false);
    }
  };
  const simdi = Date.now();
  const durum = aralik.baslangic && simdi < aralik.baslangic ? 'Henüz açılmadı'
    : aralik.bitis && simdi >= aralik.bitis ? 'Süresi doldu' : 'Şu an açık';
  return (
    <Kart>
      <KartBaslik ikon={CalendarRange} baslik="Demo modu tarihleri" aciklama="Üyeler demo moduna yalnız bu aralıkta geçebilir. Yöneticiler her zaman kullanabilir. Boş uç sınırsız demektir." sag={<Rozet tur={durum === 'Şu an açık' ? 'yesil' : 'notr'}>{durum}</Rozet>} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Alan etiket="Başlangıç"><Giris type="datetime-local" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} /></Alan>
        <Alan etiket="Bitiş"><Giris type="datetime-local" value={bitis} onChange={(e) => setBitis(e.target.value)} /></Alan>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button tur="ana" bekliyor={bekliyor} onClick={() => kaydet({ baslangic: girdidenMs(baslangic), bitis: girdidenMs(bitis) })}>Kaydet</Button>
        <Button tur="ikincil" disabled={bekliyor} onClick={() => kaydet({ baslangic: null, bitis: null })}>Sınırı kaldır</Button>
      </div>
    </Kart>
  );
}

export default function Sistem({ veri }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <DemoAraligi />
      <Kart>
        <KartBaslik ikon={Settings2} baslik="Ekonomi ayarları" aciklama="Salt okunur. Değiştirmek için Discord'da /ayar komutunu kullan." />
        <ul className="flex flex-col divide-y divide-cizgi">
          <li className="flex items-center justify-between gap-4 py-3">
            <span className="text-sm text-soluk">Ekonomi sistemi</span>
            <Rozet tur="yesil"><CircleCheck />Açık</Rozet>
          </li>
          {veri.ayarlar.map((a) => (
            <li key={a.anahtar} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0 text-sm text-soluk">{a.etiket}</span>
              <span className="shrink-0 text-right text-sm"><Deger a={a} /></span>
            </li>
          ))}
        </ul>
      </Kart>
    </div>
  );
}
