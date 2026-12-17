import { ChevronDown, ChevronRight, Globe, Layers, ListTree, MessageSquareText, Package, ShieldAlert, User } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useActive } from '../lib/conn'
import { fmtDate } from '../lib/format'
import type { Breadcrumb, EventEntry, ExceptionValue, Frame, GTEvent } from '../lib/types'
import { Badge, Card, CardHeader, CopyButton, Input, KV, LevelDot, Segmented, cn } from './ui'

function Section({ title, icon, children, actions }: { title: string; icon?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            {icon}
            {title}
          </span>
        }
        actions={actions}
      />
      {children}
    </Card>
  )
}

function stringify(v: unknown) {
  if (v == null) return '—'
  if (typeof v === 'string') return v
  return JSON.stringify(v, null, 2)
}

function FrameRow({ frame, defaultOpen, platform }: { frame: Frame; defaultOpen: boolean; platform?: string }) {
  const [open, setOpen] = useState(defaultOpen)
  const hasContext = !!(frame.context?.length || frame.context_line)
  const vars = frame.vars && Object.keys(frame.vars).length ? frame.vars : null
  const expandable = hasContext || vars
  const file = frame.filename || frame.absPath || frame.module || '<unknown>'
  return (
    <div className={cn('border-b border-zinc-100 last:border-0 dark:border-zinc-800/70', !frame.inApp && 'opacity-80')}>
      <button
        disabled={!expandable}
        onClick={() => setOpen(!open)}
        className={cn(
          'flex w-full items-center gap-2 px-4 py-2 text-left text-[13px]',
          expandable && 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40',
        )}
      >
        {expandable ? (
          open ? <ChevronDown className="size-3.5 shrink-0 text-zinc-400" /> : <ChevronRight className="size-3.5 shrink-0 text-zinc-400" />
        ) : (
          <span className="w-3.5" />
        )}
        <span className="min-w-0 flex-1 truncate font-mono">
          <span className={cn(frame.inApp ? 'font-semibold text-zinc-900 dark:text-zinc-100' : 'text-zinc-500')}>{file}</span>
          {frame.function && (
            <>
              <span className="text-zinc-400"> in </span>
              <span className="text-accent-700 dark:text-accent-300">{frame.function}</span>
            </>
          )}
          {frame.lineNo != null && (
            <span className="text-zinc-400">
              {' '}
              at line {frame.lineNo}
              {frame.colNo != null ? `:${frame.colNo}` : ''}
            </span>
          )}
        </span>
        {frame.inApp ? <Badge tone="violet">in app</Badge> : platform ? null : null}
      </button>
      {open && (
        <div className="px-4 pb-3">
          {hasContext && (
            <pre className="overflow-x-auto rounded-md border border-zinc-200 bg-zinc-50 py-1 font-mono text-[12px] leading-5 dark:border-zinc-800 dark:bg-zinc-950">
              {(frame.context?.length ? frame.context : [[frame.lineNo ?? 0, frame.context_line ?? '']]).map(([n, line]) => (
                <div key={n} className={cn('flex', n === frame.lineNo && 'code-line-hl')}>
                  <span className="w-12 shrink-0 pr-3 text-right text-zinc-400 select-none">{n}</span>
                  <span className="pr-4 whitespace-pre">{line}</span>
                </div>
              ))}
            </pre>
          )}
          {vars && (
            <div className="mt-2 overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
              <div className="bg-zinc-50 px-3 py-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase dark:bg-zinc-900">
                Variáveis locais
              </div>
              <table className="w-full text-[12px]">
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {Object.entries(vars).map(([k, v]) => (
                    <tr key={k}>
                      <td className="w-40 px-3 py-1 align-top font-mono text-zinc-500">{k}</td>
                      <td className="px-3 py-1 font-mono break-all whitespace-pre-wrap">{stringify(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Stacktrace({ frames, platform }: { frames: Frame[]; platform?: string }) {
  const hasInApp = frames.some((f) => f.inApp)
  const [mode, setMode] = useState<'app' | 'full'>(hasInApp ? 'app' : 'full')
  const [newestFirst, setNewestFirst] = useState(true)
  let list = mode === 'app' ? frames.filter((f) => f.inApp) : frames
  if (newestFirst) list = [...list].reverse()
  const firstInApp = list.findIndex((f) => f.inApp)
  return (
    <div>
      <div className="flex items-center justify-end gap-2 border-b border-zinc-100 px-4 py-1.5 dark:border-zinc-800/70">
        <Segmented
          size="sm"
          value={newestFirst ? 'new' : 'old'}
          onChange={(v) => setNewestFirst(v === 'new')}
          options={[
            { id: 'new', label: 'Mais recente primeiro' },
            { id: 'old', label: 'Mais antigo primeiro' },
          ]}
        />
        {hasInApp && (
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'app', label: 'Só app' },
              { id: 'full', label: 'Completo' },
            ]}
          />
        )}
      </div>
      {list.map((f, i) => (
        <FrameRow key={i} frame={f} platform={platform} defaultOpen={i === (firstInApp === -1 ? 0 : firstInApp)} />
      ))}
    </div>
  )
}

function ExceptionEntry({ data, platform }: { data: { values?: ExceptionValue[] }; platform?: string }) {
  const values = [...(data.values ?? [])].reverse()
  return (
    <Section title="Exceção" icon={<Layers className="size-4" />}>
      {values.map((v, i) => (
        <div key={i} className={cn(i > 0 && 'border-t-4 border-zinc-100 dark:border-zinc-800')}>
          <div className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">{v.type}</span>
              {v.mechanism && (
                <Badge tone={v.mechanism.handled === false ? 'red' : 'zinc'}>
                  {v.mechanism.type} · {v.mechanism.handled === false ? 'unhandled' : 'handled'}
                </Badge>
              )}
              {v.module && <span className="font-mono text-xs text-zinc-500">{v.module}</span>}
            </div>
            {v.value && <div className="mt-1 font-mono text-[13px] break-words whitespace-pre-wrap">{v.value}</div>}
          </div>
          {v.stacktrace?.frames?.length ? <Stacktrace frames={v.stacktrace.frames} platform={platform} /> : null}
        </div>
      ))}
    </Section>
  )
}

function ThreadsEntry({
  data,
  platform,
}: {
  data: { values?: { id?: number; name?: string; crashed?: boolean; current?: boolean; stacktrace?: { frames: Frame[] } }[] }
  platform?: string
}) {
  const threads = data.values ?? []
  const [sel, setSel] = useState(Math.max(0, threads.findIndex((t) => t.crashed || t.current)))
  const t = threads[sel]
  return (
    <Section
      title="Threads"
      icon={<ListTree className="size-4" />}
      actions={
        threads.length > 1 && (
          <select className="rounded border border-zinc-200 bg-transparent px-1 text-xs dark:border-zinc-700" value={sel} onChange={(e) => setSel(Number(e.target.value))}>
            {threads.map((th, i) => (
              <option key={i} value={i}>
                #{th.id} {th.name} {th.crashed ? '(crashed)' : ''}
              </option>
            ))}
          </select>
        )
      }
    >
      {t?.stacktrace?.frames?.length ? <Stacktrace frames={t.stacktrace.frames} platform={platform} /> : <div className="p-4 text-sm text-zinc-500">Sem stacktrace</div>}
    </Section>
  )
}

const CRUMB_ICON: Record<string, string> = {
  http: 'bg-sky-500',
  xhr: 'bg-sky-500',
  fetch: 'bg-sky-500',
  navigation: 'bg-emerald-500',
  'ui.click': 'bg-amber-500',
  console: 'bg-zinc-400',
  query: 'bg-accent-500',
  db: 'bg-accent-500',
  error: 'bg-rose-500',
}

function BreadcrumbsEntry({ data }: { data: { values?: Breadcrumb[] } }) {
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const crumbs = useMemo(() => {
    const list = [...(data.values ?? [])].reverse()
    const ql = q.toLowerCase()
    return ql ? list.filter((c) => JSON.stringify(c).toLowerCase().includes(ql)) : list
  }, [data.values, q])
  const shown = all ? crumbs : crumbs.slice(0, 12)
  return (
    <Section
      title={`Breadcrumbs (${data.values?.length ?? 0})`}
      icon={<ListTree className="size-4" />}
      actions={<Input placeholder="Filtrar…" value={q} onChange={(e) => setQ(e.target.value)} className="h-7 w-44 text-xs" />}
    >
      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
        {shown.map((c, i) => (
          <div key={i} className="grid grid-cols-[110px_1fr_auto] gap-3 px-4 py-1.5 text-[13px]">
            <span className="flex items-center gap-2 truncate text-zinc-500">
              <span className={cn('size-2 shrink-0 rounded-full', CRUMB_ICON[c.category ?? ''] ?? CRUMB_ICON[c.type ?? ''] ?? 'bg-zinc-400')} />
              <span className="truncate font-mono text-[12px]">{c.category ?? c.type}</span>
            </span>
            <div className="min-w-0">
              <div className="font-mono text-[12px] break-words">{c.message ?? ''}</div>
              {c.data && Object.keys(c.data).length > 0 && (
                <div className="mt-0.5 font-mono text-[11px] break-all text-zinc-500">
                  {Object.entries(c.data)
                    .map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
                    .join('  ')}
                </div>
              )}
            </div>
            <span className="flex items-center gap-2 text-[11px] whitespace-nowrap text-zinc-500 tabular-nums">
              {c.level && c.level !== 'info' && <LevelDot level={c.level} />}
              {c.timestamp ? new Date(c.timestamp).toLocaleTimeString('pt-BR', { hour12: false, fractionalSecondDigits: 3 } as Intl.DateTimeFormatOptions) : ''}
            </span>
          </div>
        ))}
      </div>
      {crumbs.length > 12 && (
        <button onClick={() => setAll(!all)} className="w-full border-t border-zinc-100 py-2 text-xs text-accent-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-accent-300 dark:hover:bg-zinc-800/40">
          {all ? 'Mostrar menos' : `Mostrar todos (${crumbs.length})`}
        </button>
      )}
    </Section>
  )
}

function pairs(v: unknown): [string, unknown][] {
  if (!v) return []
  if (Array.isArray(v)) return v.map((x) => (Array.isArray(x) ? [String(x[0]), x[1]] : ['', x]))
  if (typeof v === 'object') return Object.entries(v as object)
  return [['', v]]
}

function RequestEntry({ data }: { data: Record<string, unknown> }) {
  const url = String(data.url ?? '')
  const blocks: [string, unknown][] = [
    ['Query string', data.query_string ?? data.query],
    ['Body', data.data],
    ['Headers', data.headers],
    ['Cookies', data.cookies],
    ['Env', data.env],
  ]
  return (
    <Section title="Requisição HTTP" icon={<Globe className="size-4" />}>
      <div className="flex items-center gap-2 px-4 py-3 font-mono text-[13px]">
        <Badge tone="blue">{String(data.method ?? 'GET')}</Badge>
        <span className="min-w-0 truncate">{url}</span>
        {url && <CopyButton text={url} />}
      </div>
      {blocks.map(([label, v]) => {
        const p = pairs(v)
        if (!p.length) return null
        return (
          <div key={label} className="border-t border-zinc-100 dark:border-zinc-800/70">
            <div className="px-4 pt-2 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">{label}</div>
            <KV rows={p.map(([k, x]) => [k, <span className="whitespace-pre-wrap">{stringify(x)}</span>])} />
          </div>
        )
      })}
    </Section>
  )
}

function GenericEntry({ entry }: { entry: EventEntry }) {
  return (
    <Section title={entry.type} icon={<ShieldAlert className="size-4" />}>
      <KV rows={Object.entries(entry.data ?? {}).map(([k, v]) => [k, <span className="whitespace-pre-wrap">{stringify(v)}</span>])} />
    </Section>
  )
}

export function EventView({ event }: { event: GTEvent }) {
  const { base } = useActive()
  const tags = event.tags ?? []
  const entries = event.entries ?? []
  const has = (t: string) => entries.some((e) => e.type === t)
  const message = entries.find((e) => e.type === 'message')?.data as { formatted?: string; message?: string } | undefined
  return (
    <div className="space-y-4">
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <Link
              key={t.key}
              to={`${base}/issues?query=${encodeURIComponent(`is:unresolved ${t.key}:"${t.value}"`)}`}
              className="inline-flex overflow-hidden rounded-md border border-zinc-200 text-xs hover:border-accent-400 dark:border-zinc-800"
              title="Buscar issues com esta tag"
            >
              <span className="bg-zinc-100 px-1.5 py-0.5 text-zinc-500 dark:bg-zinc-800">{t.key}</span>
              <span className="px-1.5 py-0.5 font-mono">{t.value}</span>
            </Link>
          ))}
        </div>
      )}

      {(message?.formatted || message?.message || (!has('exception') && event.message)) && (
        <Section title="Mensagem" icon={<MessageSquareText className="size-4" />}>
          <pre className="px-4 py-3 font-mono text-[13px] break-words whitespace-pre-wrap">
            {message?.formatted || message?.message || event.message}
          </pre>
        </Section>
      )}

      {entries.map((e, i) => {
        if (e.type === 'exception') return <ExceptionEntry key={i} data={e.data as { values?: ExceptionValue[] }} platform={event.platform} />
        if (e.type === 'stacktrace')
          return (
            <Section key={i} title="Stacktrace" icon={<Layers className="size-4" />}>
              <Stacktrace frames={(e.data as { frames: Frame[] }).frames ?? []} platform={event.platform} />
            </Section>
          )
        if (e.type === 'threads') return <ThreadsEntry key={i} data={e.data as never} platform={event.platform} />
        if (e.type === 'breadcrumbs') return <BreadcrumbsEntry key={i} data={e.data as { values?: Breadcrumb[] }} />
        if (e.type === 'request') return <RequestEntry key={i} data={e.data} />
        if (e.type === 'message') return null
        return <GenericEntry key={i} entry={e} />
      })}

      <div className="grid gap-4 lg:grid-cols-2">
        {event.user && Object.keys(event.user).length > 0 && (
          <Section title="Usuário" icon={<User className="size-4" />}>
            <KV rows={Object.entries(event.user).map(([k, v]) => [k, stringify(v)])} />
          </Section>
        )}
        {Object.entries(event.contexts ?? {}).map(([name, ctx]) => (
          <Section key={name} title={name} icon={<Layers className="size-4" />}>
            <KV
              rows={Object.entries(ctx ?? {})
                .filter(([k]) => k !== 'type')
                .map(([k, v]) => [k, <span className="whitespace-pre-wrap">{stringify(v)}</span>])}
            />
          </Section>
        ))}
        {event.context && Object.keys(event.context).length > 0 && (
          <Section title="Extra" icon={<Layers className="size-4" />}>
            <KV rows={Object.entries(event.context).map(([k, v]) => [k, <span className="whitespace-pre-wrap">{stringify(v)}</span>])} />
          </Section>
        )}
        {event.sdk && (
          <Section title="SDK" icon={<Package className="size-4" />}>
            <KV
              rows={[
                ['nome', event.sdk.name],
                ['versão', event.sdk.version],
                ['integrações', event.sdk.integrations?.join(', ')],
              ]}
            />
          </Section>
        )}
        {event.packages && Object.keys(event.packages).length > 0 && (
          <Section title="Pacotes" icon={<Package className="size-4" />}>
            <KV rows={Object.entries(event.packages).map(([k, v]) => [k, v])} />
          </Section>
        )}
      </div>
      <div className="text-xs text-zinc-500">
        Evento <span className="font-mono">{event.eventID}</span> · recebido {fmtDate(event.dateReceived)} · plataforma {event.platform}
        {event.dist ? ` · dist ${event.dist}` : ''}
      </div>
    </div>
  )
}
