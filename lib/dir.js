// اتجاه النص لكل حقل: 'auto' (تلقائي) | 'ltr' | 'rtl'
export const NEXT = { auto: 'ltr', ltr: 'rtl', rtl: 'auto' };
export const dprops = d => (d === 'ltr' || d === 'rtl' ? { dir: d } : { dir: 'auto', className: 'bidi' });
export const getDirs = x => ({ q: 'auto', e: 'auto', ...(x || {}), o: [0, 1, 2, 3].map(i => (x && x.o && x.o[i]) || 'auto') });
