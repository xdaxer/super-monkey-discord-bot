import './tahta.css';

import { Chessground } from '@lichess-org/chessground';
import { Chess } from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { parseFen } from 'chessops/fen';
import { parseSquare } from 'chessops/util';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils.js';

const TERFI = ['queen', 'knight', 'rook', 'bishop'];
const TERFI_HARF = {
  queen: 'q', knight: 'n', rook: 'r', bishop: 'b',
};

/** FEN'den chessops pozisyonu; bozuksa null. */
export function fenPozisyon(fen) {
  const s = parseFen(fen);
  if (s.isErr) return null;
  const p = Chess.fromSetup(s.value);
  return p.isErr ? null : p.value;
}

/**
 * Chessground tahtası. Pozisyon dışarıdan (`fen`, `sonHamle`) gelir; kullanıcı
 * hamle yapınca `hamle(uci)` çağrılır. `renk`: tahtayı oynayabilen taraf
 * (izleyicide null). Terfide chess.com gibi taş seçici açılır.
 */
export function Tahta({
  fen, sonHamle, yon = 'white', renk = null, oynanabilir = false, hamle, className,
}) {
  const kap = useRef(null);
  const cg = useRef(null);
  const hamleRef = useRef(hamle);
  hamleRef.current = hamle;
  const [terfi, setTerfi] = useState(null);

  useEffect(() => {
    cg.current = Chessground(kap.current, {
      coordinates: true,
      animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true },
      draggable: { showGhost: true },
      premovable: { enabled: true, showDests: true },
      drawable: { enabled: true },
      movable: { free: false, showDests: true },
    });
    return () => cg.current?.destroy();
  }, []);

  useEffect(() => {
    const pos = fenPozisyon(fen);
    if (!pos || !cg.current) return;
    const siradaki = pos.turn;
    const benim = oynanabilir && renk === siradaki;
    cg.current.set({
      fen,
      orientation: yon,
      turnColor: siradaki,
      lastMove: sonHamle ? [sonHamle.slice(0, 2), sonHamle.slice(2, 4)] : undefined,
      check: pos.isCheck() ? siradaki : false,
      movable: {
        color: oynanabilir ? renk : undefined,
        dests: benim ? chessgroundDests(pos) : new Map(),
        events: {
          after: (kaynak, hedef) => {
            const s = pos.board.get(parseSquare(kaynak));
            const sonSira = hedef[1] === '8' || hedef[1] === '1';
            if (s?.role === 'pawn' && sonSira) {
              setTerfi({ kaynak, hedef, renk: s.color });
              return;
            }
            hamleRef.current?.(kaynak + hedef);
          },
        },
      },
      premovable: { enabled: oynanabilir },
    });
    // Sıra bize geçtiyse kayıtlı ön hamleyi oyna (Lichess: playPremove).
    if (benim) setTimeout(() => cg.current?.playPremove(), 0);
  }, [fen, sonHamle, yon, renk, oynanabilir]);

  const terfiSec = (rol) => {
    if (!terfi) return;
    hamleRef.current?.(terfi.kaynak + terfi.hedef + TERFI_HARF[rol]);
    setTerfi(null);
  };
  const terfiIptal = () => {
    setTerfi(null);
    // Tahtadaki taşı geri al: pozisyonu yeniden çiz.
    cg.current?.set({ fen });
  };

  return (
    <div className={cn('satranc-tahta relative w-full', className)}>
      <div ref={kap} className="cg-wrap" />
      {terfi && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-zemin/55 backdrop-blur-[2px]" onClick={terfiIptal} role="presentation">
          <div className="cg-wrap satranc-terfi grid grid-cols-4 gap-2 rounded-xl border border-cizgi-guclu bg-yuzey-2 p-2" onClick={(e) => e.stopPropagation()} role="presentation">
            {TERFI.map((rol) => (
              <button
                key={rol}
                type="button"
                aria-label={rol}
                onClick={() => terfiSec(rol)}
                className="size-[clamp(48px,14cqw,84px)] rounded-lg bg-[var(--kare-acik)] p-1 transition-transform hover:scale-105 hover:bg-muz-acik"
              >
                <piece className={`${rol} ${terfi.renk}`} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
