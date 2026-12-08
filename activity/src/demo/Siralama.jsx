import { Boxes, Coins, Skull, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

import { Avatar } from '@/components/Avatar.jsx';
import { Sekmeler, Tutar, sayi } from './ortak.jsx';
import { koleksiyon, seviyeIlerleme, servet, useDemo } from './durum.js';

const BOTLAR = {
  servet: [['Eylül', 148_200], ['Kerem', 96_900], ['Ece', 72_750], ['Baran', 51_400], ['Mina', 33_300], ['Tolga', 21_800], ['Selin', 14_100], ['Oğuz', 8_300]],
  seviye: [['Kerem', 22], ['Eylül', 19], ['Mina', 15], ['Ece', 13], ['Baran', 10], ['Selin', 8], ['Tolga', 6], ['Oğuz', 4]],
  koleksiyon: [['Ece', 61], ['Eylül', 54], ['Kerem', 47], ['Baran', 33], ['Mina', 26], ['Tolga', 19], ['Selin', 12], ['Oğuz', 7]],
  boss: [['Baran', 94_000], ['Kerem', 71_500], ['Eylül', 58_000], ['Mina', 31_200], ['Ece', 22_800], ['Selin', 9_400], ['Tolga', 5_100], ['Oğuz', 1_900]],
};

export default function Siralama({ kullanici }) {
  const s = useDemo();
  const [tur, setTur] = useState('servet');
  const deger = { servet: servet(s), seviye: seviyeIlerleme(s.xp).seviye, koleksiyon: koleksiyon(s), boss: s.istat.vur * 410 }[tur];
  const liste = [...BOTLAR[tur].map(([ad, d]) => ({ ad, deger: d })), { ad: kullanici?.ad ?? 'Sen', deger, ben: true, kullanici }].sort((a, b) => b.deger - a.deger);
  const en = liste[0].deger || 1;
  const sira = liste.findIndex((x) => x.ben) + 1;
  const yaz = (n) => (tur === 'servet' ? <Tutar n={n} /> : tur === 'boss' ? <>{sayi(n)} hasar</> : <>{sayi(n)}</>);
  return (
    <div className="dm-sayfa">
      <Sekmeler liste={[{ deger: 'servet', ad: 'Servet', ikon: Coins }, { deger: 'seviye', ad: 'Seviye', ikon: Star }, { deger: 'koleksiyon', ad: 'Koleksiyon', ikon: Boxes }, { deger: 'boss', ad: 'Boss hasarı', ikon: Skull }]} deger={tur} degisti={setTur} />
      <section className="dm-podyum">
        {[liste[1], liste[0], liste[2]].map((k, i) => {
          const no = [2, 1, 3][i];
          return (
            <div key={k.ad} className={`dm-podyum-sutun dm-p${no}`}>
              <Avatar uye={k.ben ? k.kullanici : { ad: k.ad }} boyut={no === 1 ? 64 : 48} />
              <strong>{k.ad}{k.ben && ' (sen)'}</strong>
              <span className="dm-mono dm-soluk">{yaz(k.deger)}</span>
              <div className="dm-podyum-taban"><b className="dm-mono">{no}</b></div>
            </div>
          );
        })}
      </section>
      <section className="dm-kutu">
        <header className="dm-kutu-baslik"><h2>Tüm sıralama</h2><span className="dm-mono">{sira}. sıradasın</span></header>
        <ol className="dm-sira">
          {liste.map((k, i) => (
            <motion.li key={k.ad} layout transition={{ duration: 0.25, ease: 'easeOut' }} className={k.ben ? 'dm-ben' : ''}>
              <span className="dm-mono dm-sira-no">{String(i + 1).padStart(2, '0')}</span>
              <span className="dm-sira-ad">{k.ad}{k.ben && <em> (sen)</em>}</span>
              <span className="dm-sira-cubuk"><i style={{ width: `${(k.deger / en) * 100}%` }} /></span>
              <span className="dm-mono">{yaz(k.deger)}</span>
            </motion.li>
          ))}
        </ol>
      </section>
    </div>
  );
}
