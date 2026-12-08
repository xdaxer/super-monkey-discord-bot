import {
  BellRing, ChartNoAxesColumn, ClipboardCheck, Clock, Handshake, Megaphone, ScrollText, Settings2, ShieldBan, ShoppingBag, Skull, Store, TicketPercent, Trash2, Users,
} from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import {
  Cubuk, Grafik, KartGorsel, Sekmeler, Tutar, saat, sayi,
} from './ortak.jsx';
import { nesne, servet, useDemo } from './durum.js';

const UYELER = [['Eylül', 148_200, 19, 54], ['Kerem', 96_900, 22, 47], ['Ece', 72_750, 13, 61], ['Baran', 51_400, 10, 33], ['Mina', 33_300, 15, 26], ['Tolga', 21_800, 6, 19], ['Selin', 14_100, 8, 12], ['Oğuz', 8_300, 4, 7]];

function Genel() {
  const s = useDemo();
  const dolasim = UYELER.reduce((t, u) => t + u[1], 0) + servet(s);
  return (
    <>
      <dl className="dm-rakamlar dm-rakam-serit">
        <div><dt>Üye</dt><dd>{UYELER.length + 1}</dd></div>
        <div><dt>Dolaşımdaki muz</dt><dd><Tutar n={dolasim} /></dd></div>
        <div><dt>Bugünkü işlem</dt><dd>{sayi(Object.values(s.istat).reduce((t, a) => t + a, 0) % 9999)}</dd></div>
        <div><dt>Aktif boss</dt><dd>{s.boss.ad}</dd></div>
      </dl>
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Demo bakiyesi</h2></header><Grafik degerler={s.gecmis} etiketSol="60 sn önce" yukseklik={200} /></section>
    </>
  );
}

function Hareketler() {
  const s = useDemo();
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Hareket günlüğü</h2></header>{s.olaylar.length === 0 && <p className="dm-bos">Kayıt yok. Demoda bir şey yaparsan buraya düşer.</p>}
      <table className="dm-tablo-duz"><thead><tr><th>Zaman</th><th>Olay</th><th>Tutar</th></tr></thead><tbody>{s.olaylar.map((o) => <tr key={o.id}><td className="dm-mono dm-soluk">{saat(o.zaman)}</td><td>{o.metin}</td><td className="dm-sag-yazi">{o.tutar ? <Tutar n={o.tutar} isaret className={o.tutar > 0 ? 'dm-art' : 'dm-eksi'} /> : '—'}</td></tr>)}</tbody></table></section>
  );
}

function Uyeler() {
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Üyeler</h2></header>
      <table className="dm-tablo-duz"><thead><tr><th>Üye</th><th>Bakiye</th><th>Seviye</th><th>Kart</th></tr></thead><tbody>{UYELER.map(([ad, b, sv, k]) => <tr key={ad}><td><span className="dm-hucre-uye"><Avatar uye={{ ad }} boyut={24} />{ad}</span></td><td><Tutar n={b} /></td><td className="dm-mono">{sv}</td><td className="dm-mono">{k}</td></tr>)}</tbody></table></section>
  );
}

function BossYonetimi() {
  const b = useDemo((s) => s.boss);
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Boss çağır</h2><span className="dm-mono">şu an: {b.ad}</span></header>
      <div className="dm-grup"><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => useDemo.getState().bossCagir(false)}><Skull />Boss çağır</button><button type="button" className="dm-dugme" onClick={() => useDemo.getState().bossCagir(true)}><Skull />Elit boss çağır</button></div></section>
  );
}

function Etkinlikler() {
  const s = useDemo();
  const baslat = (alan, ad) => { useDemo.setState((x) => ({ etki: { ...x.etki, [alan]: Date.now() + 90_000 } })); useDemo.getState().bil(`${ad} 90 saniye aktif`, 'basari'); };
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Etkinlikler</h2></header>
      <div className="dm-grup"><button type="button" className="dm-dugme" onClick={() => baslat('ciftlik', 'Çifte muz saati')}>Çifte muz saati başlat</button><button type="button" className="dm-dugme" onClick={() => baslat('xp', 'XP şenliği')}>XP şenliği başlat</button></div>
      <p className="dm-soluk dm-bosluk">Çiftlik hızlandırması: {s.etki.ciftlik > Date.now() ? 'aktif' : 'kapalı'} · XP: {s.etki.xp > Date.now() ? 'aktif' : 'kapalı'}</p></section>
  );
}

function Sistem() {
  const s = useDemo();
  const T = [['ekonomi', 'Ekonomi sistemi açık'], ['bossOtomatik', 'Boss kendiliğinden hasar alır'], ['grev', 'Maymun grevi'], ['promo', 'Promo kodları açık']];
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Sistem ayarları</h2></header>
      <ul className="dm-liste dm-liste-2">{T.map(([k, ad]) => <li key={k}><span className="dm-liste-metin">{ad}</span><button type="button" role="switch" aria-checked={s.sistem[k]} aria-label={ad} className="dm-anahtar" onClick={() => useDemo.getState().sistemAyar(k)}><i /></button></li>)}</ul></section>
  );
}


function Satislar() {
  const s = useDemo();
  const toplam = s.satislar.reduce((t, x) => t + x.tutar, 0);
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Mağaza satışları</h2><span className="dm-mono">toplam {sayi(toplam)}</span></header>
      {s.satislar.length === 0 && <p className="dm-bos">Henüz satış yok. Mağazadan bir şey al, buraya düşer.</p>}
      {s.satislar.length > 0 && <table className="dm-tablo-duz"><thead><tr><th>Zaman</th><th>Eşya</th><th>Adet</th><th>Tutar</th></tr></thead><tbody>{s.satislar.map((x) => <tr key={x.id}><td className="dm-mono dm-soluk">{saat(x.zaman)}</td><td>{x.ad}</td><td className="dm-mono">{x.adet}</td><td><Tutar n={x.tutar} /></td></tr>)}</tbody></table>}</section>
  );
}

function Uzaklastirma() {
  const s = useDemo(); const [ad, setAd] = useState(''); const [sebep, setSebep] = useState('');
  return (
    <div className="dm-iki">
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Ekonomiden uzaklaştır</h2></header>
        <p className="dm-soluk">Uzaklaştırılan üye ekonomi ekranlarına giremez, yalnızca destek talebi açabilir.</p>
        <div className="dm-bosluk dm-eylemler"><input className="dm-girdi" placeholder="Üye adı" value={ad} onChange={(e) => setAd(e.target.value)} aria-label="Üye adı" /><input className="dm-girdi" placeholder="Sebep" value={sebep} onChange={(e) => setSebep(e.target.value)} aria-label="Sebep" /><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => { useDemo.getState().uzaklastir(ad, sebep); setAd(''); setSebep(''); }}><ShieldBan />Uzaklaştır</button></div></section>
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Uzaklaştırılanlar</h2><span className="dm-mono">{s.uzak.length}</span></header>
        {s.uzak.length === 0 && <p className="dm-bos">Kimse uzaklaştırılmadı.</p>}
        <ul className="dm-liste dm-liste-2">{s.uzak.map((u) => <li key={u.ad}><span className="dm-liste-metin"><b>{u.ad}</b><br /><span className="dm-soluk dm-kucuk-yazi">{u.sebep}</span></span><button type="button" className="dm-dugme dm-kucuk" onClick={() => useDemo.getState().uzaktanCikar(u.ad)}>Kaldır</button></li>)}</ul></section>
    </div>
  );
}

function PazarYonetimi() {
  const s = useDemo();
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Pazar ilanları</h2><span className="dm-mono">{s.ilanlar.length} açık ilan</span></header>
      {s.ilanlar.length === 0 && <p className="dm-bos">Açık ilan yok.</p>}
      <table className="dm-tablo-duz"><thead><tr><th>Kart</th><th>Satıcı</th><th>Fiyat</th><th /></tr></thead><tbody>{s.ilanlar.map((i) => <tr key={i.id}><td><span className="dm-hucre-uye"><KartGorsel kimlik={i.kimlik} boyut={28} />{nesne(i.kimlik)?.ad}</span></td><td>{i.satici}</td><td><Tutar n={i.fiyat} /></td><td className="dm-sag-yazi"><button type="button" className="dm-dugme dm-kucuk" onClick={() => useDemo.getState().ilanKaldir(i.id)}><Trash2 />Kaldır</button></td></tr>)}</tbody></table></section>
  );
}

function Promo() {
  const s = useDemo(); const [kod, setKod] = useState(''); const [odul, setOdul] = useState('1000'); const [limit, setLimit] = useState('50');
  return (
    <div className="dm-iki">
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Kod oluştur</h2></header>
        <div className="dm-eylemler"><input className="dm-girdi dm-mono" placeholder="KOD" value={kod} onChange={(e) => setKod(e.target.value.toUpperCase().replace(/\s/g, ''))} aria-label="Kod" /><input className="dm-girdi dm-mono" inputMode="numeric" value={odul} onChange={(e) => setOdul(e.target.value.replace(/\D/g, ''))} aria-label="Ödül" /><input className="dm-girdi dm-mono" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ''))} aria-label="Kullanım sınırı" /><button type="button" className="dm-dugme dm-dugme-ana" onClick={() => { useDemo.getState().promoOlustur(kod, Number(odul), Number(limit)); setKod(''); }}><TicketPercent />Oluştur</button></div></section>
      <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Kodlar</h2></header>
        <ul className="dm-liste dm-liste-2">{Object.entries(s.promoKodlar).map(([k, v]) => <li key={k}><span className="dm-liste-metin"><b className="dm-mono">{k}</b> <span className="dm-soluk">{sayi(v.odul)} muz · {v.kullanan}/{v.limit}</span><Cubuk oran={v.kullanan / v.limit} renk="var(--dm-murekkep)" /></span><button type="button" className="dm-dugme dm-kucuk dm-ikon-dugme" aria-label={`${k} kodunu sil`} onClick={() => useDemo.getState().promoSil(k)}><Trash2 /></button></li>)}</ul></section>
    </div>
  );
}

function Bildirim() {
  const [baslik, setBaslik] = useState(''); const [metin, setMetin] = useState('');
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Bildirim gönder</h2></header>
      <p className="dm-soluk">Duyuru tüm üyelerin ekranında açılır. Demoda yalnızca sana gösterilir.</p>
      <div className="dm-bosluk dm-eylemler"><input className="dm-girdi" placeholder="Başlık" value={baslik} onChange={(e) => setBaslik(e.target.value)} aria-label="Başlık" /><textarea className="dm-girdi dm-alan" placeholder="Mesaj" value={metin} onChange={(e) => setMetin(e.target.value)} aria-label="Mesaj" rows={3} /><button type="button" className="dm-dugme dm-dugme-ana" disabled={!baslik.trim()} onClick={() => { useDemo.getState().bil(`${baslik}${metin ? `: ${metin}` : ''}`, 'bilgi'); setBaslik(''); setMetin(''); }}><BellRing />Gönder</button></div></section>
  );
}

function Kullanim() {
  const S = [['Cüzdan', 92], ['Kumarhane', 78], ['Envanter', 61], ['Boss', 55], ['Çiftlik', 47], ['Borsa', 33], ['Pazar', 21], ['Prestij', 9]];
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Ekran kullanımı</h2><span className="dm-mono">son 24 saat, örnek veri</span></header>
      <ul className="dm-liste dm-liste-2">{S.map(([ad, v]) => <li key={ad}><span className="dm-liste-metin">{ad}<Cubuk oran={v / 100} renk="var(--dm-murekkep)" /></span><span className="dm-mono">{v}%</span></li>)}</ul></section>
  );
}

function Grev() {
  const s = useDemo();
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Maymun grevi</h2></header>
      <p className="dm-soluk">Greve geçen maymunlar çalışmayı bırakır; üyeler katmandaki isteği karşılayana kadar kazanç durur.</p>
      <div className="dm-grup dm-bosluk"><button type="button" className={`dm-dugme ${s.sistem.grev ? '' : 'dm-dugme-ana'}`} onClick={() => { useDemo.getState().sistemAyar('grev'); useDemo.getState().bil(s.sistem.grev ? 'Grev bitirildi' : 'Maymunlar greve çıktı', 'bilgi'); }}><Megaphone />{s.sistem.grev ? 'Grevi bitir' : 'Grev başlat'}</button></div>
      <p className="dm-mono dm-soluk dm-bosluk">Durum: {s.sistem.grev ? 'grev sürüyor' : 'çalışıyorlar'}</p></section>
  );
}

function Yoklama() {
  const [acik, setAcik] = useState(true); const [aralik, setAralik] = useState(30);
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Çalış yoklaması</h2></header>
      <p className="dm-soluk">Ustabaşı çalışan üyeye rastgele aralıklarla "hangi maymun?" diye sorar; yanlış cevap kısa süre cezası verir.</p>
      <ul className="dm-liste dm-liste-2 dm-bosluk"><li><span className="dm-liste-metin">Yoklama açık</span><button type="button" role="switch" aria-checked={acik} aria-label="Yoklama" className="dm-anahtar" onClick={() => setAcik((a) => !a)}><i /></button></li>
        <li><span className="dm-liste-metin">Ortalama aralık: <b className="dm-mono">{aralik} dk</b></span><input type="range" min="5" max="120" step="5" value={aralik} onChange={(e) => setAralik(Number(e.target.value))} className="dm-aralik" aria-label="Aralık" /></li></ul></section>
  );
}

function MagazaYonetimi() {
  const R = [['Bloons Ustası', 15_000], ['Kule Mimarı', 22_000], ['Boss Avcısı', 35_000], ['Muz Baronu', 60_000]];
  return (
    <section className="dm-kutu"><header className="dm-kutu-baslik"><h2>Satıştaki roller</h2></header>
      <table className="dm-tablo-duz"><thead><tr><th>Rol</th><th>Fiyat</th><th>Satış</th></tr></thead><tbody>{R.map(([ad, f], i) => <tr key={ad}><td>{ad}</td><td><Tutar n={f} /></td><td className="dm-mono">{[14, 9, 5, 2][i]}</td></tr>)}</tbody></table></section>
  );
}

export default function Yonetim() {
  const [sekme, setSekme] = useState('genel');
  return (
    <div className="dm-sayfa">
      <p className="dm-etiket-uyari">Yönetici görünümü. Veriler sahte, hiçbir ayar gerçek sunucuyu etkilemez.</p>
      <Sekmeler liste={[{ deger: 'genel', ad: 'Genel bakış', ikon: ChartNoAxesColumn }, { deger: 'hareketler', ad: 'Hareketler', ikon: ScrollText }, { deger: 'uyeler', ad: 'Üyeler', ikon: Users }, { deger: 'boss', ad: 'Boss', ikon: Skull }, { deger: 'etkinlik', ad: 'Etkinlikler', ikon: Megaphone }, { deger: 'satislar', ad: 'Satışlar', ikon: ShoppingBag }, { deger: 'uzak', ad: 'Uzaklaştırma', ikon: ShieldBan }, { deger: 'pazar', ad: 'Pazar', ikon: Handshake }, { deger: 'promo', ad: 'Promo kodları', ikon: TicketPercent }, { deger: 'bildirim', ad: 'Bildirim gönder', ikon: BellRing }, { deger: 'kullanim', ad: 'Kullanım', ikon: Clock }, { deger: 'grev', ad: 'Grev', ikon: Megaphone }, { deger: 'yoklama', ad: 'Yoklama', ikon: ClipboardCheck }, { deger: 'magaza', ad: 'Mağaza', ikon: Store }, { deger: 'sistem', ad: 'Sistem', ikon: Settings2 }]} deger={sekme} degisti={setSekme} />
      {sekme === 'genel' && <Genel />}{sekme === 'hareketler' && <Hareketler />}{sekme === 'uyeler' && <Uyeler />}
      {sekme === 'boss' && <BossYonetimi />}{sekme === 'etkinlik' && <Etkinlikler />}{sekme === 'sistem' && <Sistem />}
      {sekme === 'satislar' && <Satislar />}{sekme === 'uzak' && <Uzaklastirma />}{sekme === 'pazar' && <PazarYonetimi />}{sekme === 'promo' && <Promo />}
      {sekme === 'bildirim' && <Bildirim />}{sekme === 'kullanim' && <Kullanim />}{sekme === 'grev' && <Grev />}{sekme === 'yoklama' && <Yoklama />}{sekme === 'magaza' && <MagazaYonetimi />}
    </div>
  );
}
