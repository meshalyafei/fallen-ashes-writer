import type { CardType } from './types';
const P = (d: string, extra?: any) => <path d={d} {...extra} />;
const wrap = (children: any, size = 16) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export function CardIcon({ type, size = 16 }: { type: CardType; size?: number }) {
  if (type === 'character') return wrap(<>{P('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z')}{P('M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6')}</>, size);
  if (type === 'event') return wrap(<>{P('M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z')}</>, size);
  if (type === 'place') return wrap(<>{P('M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z')}<circle cx="12" cy="9.5" r="2.5" /></>, size);
  return wrap(<>{P('M12 2l8 5v10l-8 5-8-5V7z')}{P('M4 7l8 5 8-5M12 12v10')}</>, size);
}
export const Icon = {
  filter: () => wrap(<>{P('M3 5h18l-7 8v6l-4 2v-8z')}</>),
  sun: () => wrap(<><circle cx="12" cy="12" r="4" />{P('M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4')}</>),
  moon: () => wrap(<>{P('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z')}</>),
  file: () => wrap(<>{P('M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z')}{P('M14 3v6h6')}</>),
  close: () => wrap(<>{P('M6 6l12 12M18 6L6 18')}</>),
  expand: () => wrap(<>{P('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')}</>),
  shrink: () => wrap(<>{P('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5')}</>),
  trash: () => wrap(<>{P('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')}</>),
  plus: () => wrap(<>{P('M12 5v14M5 12h14')}</>),
  swap: () => wrap(<>{P('M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7')}</>),
  check: () => wrap(<>{P('M5 12l5 5 9-10')}</>),
  globe: () => wrap(<><circle cx="12" cy="12" r="9" />{P('M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18')}</>),
};
