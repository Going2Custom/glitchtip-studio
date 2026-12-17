import { Check, Copy, Inbox, Loader2, TriangleAlert, X } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { NavLink } from 'react-router-dom'
import { levelColor } from '../lib/format'

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
const btn: Record<BtnVariant, string> = {
  primary: 'bg-accent-600 text-white hover:bg-accent-500 shadow-sm shadow-accent-900/20',
  secondary:
    'bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700',
  outline:
    'border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800',
  ghost: 'hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-600 dark:text-zinc-300',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
}

export function Button({
  variant = 'outline',
  size = 'md',
  loading,
  icon,
  className,
  children,
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant
  size?: 'sm' | 'md'
  loading?: boolean
  icon?: ReactNode
}) {
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-7 px-2 text-xs' : 'h-8 px-3 text-sm',
        btn[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : icon}
      {children}
    </button>
  )
}

/** Destructive action that needs a second click to confirm. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmText = 'Confirmar?',
  ...p
}: Omit<Parameters<typeof Button>[0], 'onClick'> & { onConfirm: () => void; confirmText?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <Button
      {...p}
      variant={armed ? 'danger' : (p.variant ?? 'outline')}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
    >
      {armed ? confirmText : children}
    </Button>
  )
}

export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...p}
      className={cn(
        'rounded-xl border border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/60',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CardHeader({ title, actions, sub }: { title: ReactNode; actions?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800/80">
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        {sub && <div className="text-xs text-zinc-500">{sub}</div>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Badge({
  children,
  tone = 'zinc',
  className,
}: {
  children: ReactNode
  tone?: 'zinc' | 'green' | 'red' | 'amber' | 'blue' | 'violet'
  className?: string
}) {
  const tones = {
    zinc: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    red: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
    amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
    blue: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
    violet: 'bg-accent-500/10 text-accent-700 dark:text-accent-300',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function LevelDot({ level, className }: { level?: string | null; className?: string }) {
  return <span title={level ?? ''} className={cn('inline-block size-2 shrink-0 rounded-full', levelColor(level), className)} />
}

export function LevelBar({ level }: { level?: string | null }) {
  return <span className={cn('absolute inset-y-0 left-0 w-[3px] rounded-r', levelColor(level))} />
}

const inputCls =
  'rounded-md border border-zinc-200 bg-white px-2.5 text-sm outline-none transition placeholder:text-zinc-400 focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-zinc-800 dark:bg-zinc-900'

// Default to full width unless the caller sets its own width (no tailwind-merge needed).
const width = (c?: string) => (c && /(^|\s)(w-|min-w-|flex-1)/.test(c) ? '' : 'w-full')
const height = (c?: string, h = 'h-8') => (c && /(^|\s)h-/.test(c) ? '' : h)

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(inputCls, width(className), height(className), className)} />
}

export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cn(inputCls, width(className), 'min-h-20 py-2', className)} />
}

export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cn(inputCls, width(className), height(className), 'pr-7', className)}>
      {children}
    </select>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
      {children}
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-sm"
    >
      <span
        className={cn(
          'relative h-5 w-9 rounded-full transition-colors',
          checked ? 'bg-accent-600' : 'bg-zinc-300 dark:bg-zinc-700',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-4',
          )}
        />
      </span>
      {label}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin text-zinc-400', className)} />
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-sm text-zinc-500">
      <Spinner /> {label}
    </div>
  )
}

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="rounded-full bg-zinc-100 p-3 text-zinc-400 dark:bg-zinc-800/80">{icon ?? <Inbox className="size-5" />}</div>
      <div className="text-sm font-medium">{title}</div>
      {children && <div className="max-w-md text-xs text-zinc-500">{children}</div>}
    </div>
  )
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null
  const msg = error instanceof Error ? error.message : String(error)
  const status = (error as { status?: number }).status
  return (
    <div className="m-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-sm text-rose-700 dark:text-rose-300">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <div>
        <div className="font-medium">{status ? `Erro ${status}` : 'Erro'}</div>
        <div className="text-rose-600/80 dark:text-rose-300/80">{msg}</div>
        {status === 401 || status === 403 ? (
          <div className="mt-1 text-xs opacity-80">
            Verifique se o token tem os escopos necessários. Algumas rotas do GlitchTip só aceitam sessão de navegador.
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function PageHeader({
  title,
  sub,
  actions,
  icon,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-5">
      <div className="flex min-w-0 items-center gap-3">
        {icon && (
          <div className="grid size-9 place-items-center rounded-lg bg-accent-500/10 text-accent-600 dark:text-accent-300">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">{title}</h1>
          {sub && <div className="mt-0.5 text-sm text-zinc-500">{sub}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { id: T; label: ReactNode }[]
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-100/60 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            'rounded px-2.5 font-medium transition',
            size === 'sm' ? 'h-6 text-xs' : 'h-7 text-xs',
            value === o.id
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs({ tabs }: { tabs: { to: string; label: ReactNode; end?: boolean }[] }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) =>
            cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              isActive
                ? 'border-accent-500 text-zinc-900 dark:text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </div>
  )
}

export function StateTabs<T extends string>({
  value,
  onChange,
  tabs,
}: {
  value: T
  onChange: (v: T) => void
  tabs: { id: T; label: ReactNode }[]
}) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            '-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
            value === t.id
              ? 'border-accent-500 text-zinc-900 dark:text-white'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function CopyButton({ text, className, label }: { text: string; className?: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      title="Copiar"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        navigator.clipboard.writeText(text)
        setOk(true)
        setTimeout(() => setOk(false), 1200)
      }}
      className={cn(
        'inline-flex items-center gap-1 rounded p-1 text-xs text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200',
        className,
      )}
    >
      {ok ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
      {label}
    </button>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-950/50 p-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        className={cn(
          'animate-in w-full rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900',
          wide ? 'max-w-3xl' : 'max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="font-semibold">{title}</div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-3 p-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">{footer}</div>
        )}
      </div>
    </div>
  )
}

export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800/80">
      {rows.map(([k, v], i) => (
        <div key={i} className="grid grid-cols-[minmax(120px,35%)_1fr] gap-3 px-4 py-2">
          <dt className="truncate text-zinc-500">{k}</dt>
          <dd className="min-w-0 font-mono text-[13px] break-words">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        'px-4 py-2 text-left text-[11px] font-medium tracking-wide text-zinc-500 uppercase whitespace-nowrap',
        className,
      )}
    >
      {children}
    </th>
  )
}

export function Td({ children, className, ...p }: { children?: ReactNode; className?: string } & React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td {...p} className={cn('px-4 py-2.5 align-middle', className)}>
      {children}
    </td>
  )
}

export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-zinc-200 dark:border-zinc-800">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">{children}</tbody>
      </table>
    </div>
  )
}

export function Avatar({ name, className }: { name?: string | null; className?: string }) {
  const n = (name ?? '?').trim()
  const initials = n
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('')
  let h = 0
  for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360
  return (
    <span
      className={cn('inline-grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white', className)}
      style={{ background: `hsl(${h} 55% 48%)` }}
    >
      {initials || '?'}
    </span>
  )
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'red' | 'green' }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div
        className={cn(
          'mt-1 text-2xl font-semibold tracking-tight tabular-nums',
          tone === 'red' && 'text-rose-600 dark:text-rose-400',
          tone === 'green' && 'text-emerald-600 dark:text-emerald-400',
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-zinc-500">{sub}</div>}
    </Card>
  )
}

export function LoadMore({
  hasMore,
  loading,
  onClick,
}: {
  hasMore?: boolean
  loading?: boolean
  onClick: () => void
}) {
  if (!hasMore) return null
  return (
    <div className="flex justify-center border-t border-zinc-100 p-3 dark:border-zinc-800/70">
      <Button size="sm" variant="ghost" loading={loading} onClick={onClick}>
        Carregar mais
      </Button>
    </div>
  )
}

export function Pager({
  prev,
  next,
  onPrev,
  onNext,
  hits,
}: {
  prev?: string
  next?: string
  onPrev: () => void
  onNext: () => void
  hits?: number
}) {
  return (
    <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2 text-xs text-zinc-500 dark:border-zinc-800/70">
      <span>{hits != null ? `${hits.toLocaleString('pt-BR')} resultados` : ''}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" disabled={!prev} onClick={onPrev}>
          ← Anterior
        </Button>
        <Button size="sm" variant="ghost" disabled={!next} onClick={onNext}>
          Próxima →
        </Button>
      </div>
    </div>
  )
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono text-[12px]', className)}>{children}</span>
}

export function JsonView({ value, className }: { value: unknown; className?: string }) {
  return (
    <pre
      className={cn(
        'max-h-[70vh] overflow-auto rounded-lg bg-zinc-50 p-3 font-mono text-[12px] leading-relaxed dark:bg-zinc-950',
        className,
      )}
    >
      <JsonNode value={value} depth={0} />
    </pre>
  )
}

function JsonNode({ value, depth }: { value: unknown; depth: number }): ReactNode {
  const [open, setOpen] = useState(depth < 2)
  if (value === null) return <span className="text-zinc-400">null</span>
  if (typeof value === 'string') return <span className="text-emerald-600 dark:text-emerald-400">"{value}"</span>
  if (typeof value === 'number') return <span className="text-sky-600 dark:text-sky-400">{value}</span>
  if (typeof value === 'boolean') return <span className="text-accent-600 dark:text-accent-300">{String(value)}</span>
  const isArr = Array.isArray(value)
  const entries = isArr ? (value as unknown[]).map((v, i) => [String(i), v] as const) : Object.entries(value as object)
  if (!entries.length) return <span className="text-zinc-400">{isArr ? '[]' : '{}'}</span>
  const pad = '  '.repeat(depth + 1)
  return (
    <>
      <button className="text-zinc-400 hover:text-zinc-200" onClick={() => setOpen(!open)}>
        {isArr ? '[' : '{'}
        {!open && ` … ${entries.length} `}
      </button>
      {open && (
        <>
          {'\n'}
          {entries.map(([k, v], i) => (
            <span key={k}>
              {pad}
              {!isArr && <span className="text-rose-600 dark:text-rose-300">"{k}"</span>}
              {!isArr && ': '}
              <JsonNode value={v} depth={depth + 1} />
              {i < entries.length - 1 ? ',' : ''}
              {'\n'}
            </span>
          ))}
          {'  '.repeat(depth)}
        </>
      )}
      <span className="text-zinc-400">{isArr ? ']' : '}'}</span>
    </>
  )
}
