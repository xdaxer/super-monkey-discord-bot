import { cva } from 'class-variance-authority';

import { cn } from '@/lib/utils.js';

const rozetStili = cva('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium [&_svg]:size-3', {
  variants: {
    tur: {
      notr: 'bg-yuzey-3 text-soluk',
      muz: 'bg-muz/15 text-muz',
      yesil: 'bg-yesil/12 text-yesil',
      kirmizi: 'bg-kirmizi/12 text-kirmizi',
      mavi: 'bg-mavi/12 text-mavi',
      mor: 'bg-mor/12 text-mor',
    },
  },
  defaultVariants: { tur: 'notr' },
});

export function Rozet({ className, tur, ...props }) {
  return <span className={cn(rozetStili({ tur }), className)} {...props} />;
}
