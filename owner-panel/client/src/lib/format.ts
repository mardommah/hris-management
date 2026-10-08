const TZ = 'Asia/Makassar';
const toDate = (v: number | string) => new Date(typeof v === 'number' ? v * 1000 : v);

export const fmtDateTime = (v: number | string | null | undefined) =>
  v ? toDate(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }) : '-';
export const fmtDate = (v: number | string | null | undefined) =>
  v ? toDate(v).toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: TZ }) : '-';
export const pct = (ratio: number | null | undefined) => (ratio == null ? '-' : `${(ratio * 100).toFixed(2)}%`);
export const rupiah = (n: number) => `Rp ${Number(n).toLocaleString('id-ID')}`;

/** YYYY-MM-DD in WITA, for <input type="date">. */
export const witaInputDate = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 10) : '';
