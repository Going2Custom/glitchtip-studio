import { useMemo, useRef, useState } from 'react'
import { cn } from './ui'

export interface Point {
  t: number // epoch ms
  v: number
}

/** Small inline bar chart for issue rows. */
export function Sparkbars({ data, className, color = 'bg-accent-500/70' }: { data: number[]; className?: string; color?: string }) {
  const max = Math.max(1, ...data)
  return (
    <div className={cn('flex h-6 items-end gap-px', className)}>
      {data.map((v, i) => (
        <div
          key={i}
          className={cn('min-w-[2px] flex-1 rounded-[1px]', v ? color : 'bg-zinc-200 dark:bg-zinc-800')}
          style={{ height: `${v ? Math.max(12, (v / max) * 100) : 8}%` }}
          title={String(v)}
        />
      ))}
    </div>
  )
}

const PALETTE = ['#8b5cf6', '#f43f5e', '#f59e0b', '#0ea5e9', '#10b981', '#a1a1aa', '#ec4899', '#14b8a6']

export interface SeriesDef {
  name: string
  color?: string
  points: Point[]
}

/**
 * Stacked bar chart with hover tooltip. Pure SVG, scales to its container.
 */
export function BarChart({
  series,
  height = 160,
  format = (v: number) => v.toLocaleString('pt-BR'),
  timeFormat,
}: {
  series: SeriesDef[]
  height?: number
  format?: (v: number) => string
  timeFormat?: Intl.DateTimeFormatOptions
}) {
  const [hover, setHover] = useState<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)
  const times = useMemo(() => {
    const s = new Set<number>()
    series.forEach((x) => x.points.forEach((p) => s.add(p.t)))
    return [...s].sort((a, b) => a - b)
  }, [series])
  const stacks = useMemo(
    () =>
      times.map((t) =>
        series.map((s) => s.points.find((p) => p.t === t)?.v ?? 0),
      ),
    [times, series],
  )
  const max = Math.max(1, ...stacks.map((s) => s.reduce((a, b) => a + b, 0)))
  const W = 1000
  const H = height
  const pad = 18
  const bw = times.length ? W / times.length : W
  const tf = new Intl.DateTimeFormat('pt-BR', timeFormat ?? { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  const total = stacks.reduce((a, s) => a + s.reduce((x, y) => x + y, 0), 0)

  if (!times.length || total === 0)
    return (
      <div className="grid place-items-center text-xs text-zinc-500" style={{ height }}>
        Sem dados no período
      </div>
    )

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          const i = Math.floor(((e.clientX - r.left) / r.width) * times.length)
          setHover(Math.max(0, Math.min(times.length - 1, i)))
        }}
      >
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line
            key={f}
            x1={0}
            x2={W}
            y1={H - pad - (H - pad * 1.5) * f}
            y2={H - pad - (H - pad * 1.5) * f}
            className="stroke-zinc-200 dark:stroke-zinc-800"
            strokeDasharray="4 6"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {stacks.map((stack, i) => {
          let y = H - pad
          return (
            <g key={i} opacity={hover == null || hover === i ? 1 : 0.55}>
              {stack.map((v, j) => {
                const h = (v / max) * (H - pad * 1.5)
                y -= h
                return (
                  <rect
                    key={j}
                    x={i * bw + bw * 0.12}
                    width={Math.max(1, bw * 0.76)}
                    y={y}
                    height={Math.max(0, h)}
                    rx={Math.min(3, bw * 0.2)}
                    fill={series[j].color ?? PALETTE[j % PALETTE.length]}
                  />
                )
              })}
            </g>
          )
        })}
      </svg>
      <div className="flex justify-between px-0.5 text-[10px] text-zinc-500 tabular-nums">
        <span>{tf.format(times[0])}</span>
        <span>{tf.format(times[times.length - 1])}</span>
      </div>
      {hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          style={{
            left: `${((hover + 0.5) / times.length) * 100}%`,
            transform: `translateX(${hover / times.length > 0.7 ? '-105%' : '5%'})`,
          }}
        >
          <div className="mb-1 text-zinc-500">{tf.format(times[hover])}</div>
          {series.map((s, j) => (
            <div key={s.name} className="flex items-center gap-2 tabular-nums">
              <span className="size-2 rounded-sm" style={{ background: s.color ?? PALETTE[j % PALETTE.length] }} />
              <span className="text-zinc-500">{s.name}</span>
              <span className="ml-auto font-medium">{format(stacks[hover][j])}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Line chart for latency trends. */
export function LineChart({
  series,
  height = 160,
  format = (v: number) => v.toFixed(0),
}: {
  series: SeriesDef[]
  height?: number
  format?: (v: number) => string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)
  const times = [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort((a, b) => a - b)
  const max = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.v)))
  const W = 1000
  const H = height
  const x = (t: number) => (times.length < 2 ? W / 2 : ((t - times[0]) / (times[times.length - 1] - times[0])) * W)
  const y = (v: number) => H - 14 - (v / max) * (H - 24)
  const tf = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  if (!times.length)
    return (
      <div className="grid place-items-center text-xs text-zinc-500" style={{ height }}>
        Sem dados no período
      </div>
    )
  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          let best = 0
          times.forEach((t, i) => {
            if (Math.abs(x(t) - px) < Math.abs(x(times[best]) - px)) best = i
          })
          setHover(best)
        }}
      >
        {series.map((s, j) => {
          const pts = s.points.slice().sort((a, b) => a.t - b.t)
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)},${y(p.v)}`).join(' ')
          const color = s.color ?? PALETTE[j % PALETTE.length]
          return (
            <g key={s.name}>
              <path
                d={`${d} L${x(pts[pts.length - 1]?.t ?? 0)},${H - 14} L${x(pts[0]?.t ?? 0)},${H - 14} Z`}
                fill={color}
                opacity={0.08}
              />
              <path d={d} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </g>
          )
        })}
        {hover != null && (
          <line
            x1={x(times[hover])}
            x2={x(times[hover])}
            y1={0}
            y2={H - 14}
            className="stroke-zinc-400"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          style={{
            left: `${(x(times[hover]) / W) * 100}%`,
            transform: `translateX(${x(times[hover]) / W > 0.7 ? '-105%' : '5%'})`,
          }}
        >
          <div className="mb-1 text-zinc-500">{tf.format(times[hover])}</div>
          {series.map((s, j) => {
            const p = s.points.find((pp) => pp.t === times[hover])
            return (
              <div key={s.name} className="flex items-center gap-2 tabular-nums">
                <span className="size-2 rounded-sm" style={{ background: s.color ?? PALETTE[j % PALETTE.length] }} />
                <span className="text-zinc-500">{s.name}</span>
                <span className="ml-auto font-medium">{p ? format(p.v) : '—'}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Horizontal distribution bar (e.g. tag values). */
export function DistBar({ parts }: { parts: { label: string; value: number }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      {parts.map((p, i) => (
        <div
          key={p.label + i}
          title={`${p.label}: ${p.value}`}
          style={{ width: `${(p.value / total) * 100}%`, background: PALETTE[i % PALETTE.length] }}
        />
      ))}
    </div>
  )
}

export { PALETTE }
