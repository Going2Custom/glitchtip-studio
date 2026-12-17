const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto', style: 'short' })
const nf = new Intl.NumberFormat('pt-BR')
const cf = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const dtf = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })

export function timeAgo(iso?: string | null) {
  if (!iso) return '—'
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 45) return 'agora'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month')
  return rtf.format(Math.round(diff / (86400 * 365)), 'year')
}

export const fmtDate = (iso?: string | null) => (iso ? dtf.format(new Date(iso)) : '—')
export const num = (n?: number | string | null) => (n == null ? '—' : nf.format(Number(n)))
export const compact = (n?: number | string | null) => (n == null ? '—' : cf.format(Number(n)))

export function ms(v?: number | null) {
  if (v == null || Number.isNaN(v)) return '—'
  if (v < 1) return `${(v * 1000).toFixed(0)}µs`
  if (v < 1000) return `${v.toFixed(v < 10 ? 1 : 0)}ms`
  return `${(v / 1000).toFixed(2)}s`
}

export function pct(v?: number | null) {
  if (v == null) return '—'
  return `${(v * (v <= 1 ? 100 : 1)).toFixed(1)}%`
}

export function bytes(n?: number | null) {
  if (n == null) return '—'
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024
    i++
  }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`
}

export type Period = '1h' | '24h' | '7d' | '14d' | '30d' | '90d'
export const PERIODS: { id: Period; label: string; hours: number }[] = [
  { id: '1h', label: '1h', hours: 1 },
  { id: '24h', label: '24h', hours: 24 },
  { id: '7d', label: '7d', hours: 24 * 7 },
  { id: '14d', label: '14d', hours: 24 * 14 },
  { id: '30d', label: '30d', hours: 24 * 30 },
  { id: '90d', label: '90d', hours: 24 * 90 },
]

export function periodRange(p: Period) {
  const hours = PERIODS.find((x) => x.id === p)?.hours ?? 24
  const end = new Date()
  const start = new Date(end.getTime() - hours * 3600_000)
  // round to the minute so react-query keys stay stable across renders
  start.setSeconds(0, 0)
  end.setSeconds(0, 0)
  end.setMinutes(end.getMinutes() + 1)
  return { start: start.toISOString(), end: end.toISOString(), hours }
}

export function intervalFor(hours: number): '1m' | '1h' | '1d' {
  if (hours <= 1) return '1m'
  if (hours <= 24 * 7) return '1h'
  return '1d'
}

export const LEVEL_COLORS: Record<string, string> = {
  fatal: 'bg-rose-600',
  error: 'bg-rose-500',
  warning: 'bg-amber-500',
  warn: 'bg-amber-500',
  info: 'bg-sky-500',
  debug: 'bg-zinc-400',
  trace: 'bg-zinc-400',
}

export function levelColor(level?: string | null) {
  return LEVEL_COLORS[(level ?? '').toLowerCase()] ?? 'bg-zinc-400'
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function uid() {
  return Math.random().toString(36).slice(2, 8)
}

/**
 * issues-stats only returns buckets that had events; expand to a dense series
 * (24 hourly buckets for "24h", 14 daily buckets for "14d").
 */
export function fillBuckets(raw: [number, number][] | null | undefined, period: '24h' | '14d') {
  const step = period === '24h' ? 3600 : 86400
  const n = period === '24h' ? 24 : 14
  const now = Math.floor(Date.now() / 1000)
  const last = now - (now % step)
  const map = new Map<number, number>()
  ;(raw ?? []).forEach(([t, v]) => {
    const b = t - (t % step)
    map.set(b, (map.get(b) ?? 0) + v)
  })
  return Array.from({ length: n }, (_, i) => {
    const t = last - (n - 1 - i) * step
    return { t: t * 1000, v: map.get(t) ?? 0 }
  })
}
