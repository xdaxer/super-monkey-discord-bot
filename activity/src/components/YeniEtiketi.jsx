import { cn } from '@/lib/utils.js';

/** "Yeni" etiketi: menüde yeni ekranlar ve sekmelerde yeni sekmeler için. */
export function YeniEtiketi({ className }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-[5px] bg-muz px-1.5 text-[11px] font-semibold leading-4 text-muz-metin', className)}>
      Yeni
    </span>
  );
}
