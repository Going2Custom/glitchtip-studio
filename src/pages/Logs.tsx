import { Pause, Play, ScrollText, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BarChart } from '../components/charts'
import { Badge, Button, Card, CopyButton, Empty, ErrorBox, Input, JsonView, KV, Loading, Modal, PageHeader, Segmented, Select, cn } from '../components/ui'
import { useActive, useApi, useInfiniteApi } from '../lib/conn'
import { compact, fmtDate, PERIODS, periodRange, type Period } from '../lib/format'
import type { LogRecord, Project, Series } from '../lib/types'

const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal']
const LEVEL_TEXT: Record<string, string> = {
  trace: 'text-zinc-400',
  debug: 'text-zinc-400',
  info: 'text-sky-500',
  warn: 'text-amber-500',
  warning: 'text-amber-500',
  error: 'text-rose-500',
  fatal: 'text-rose-600 font-bold',
}
const LEVEL_COLOR: Record<string, string> = { error: '#f43f5e', fatal: '#be123c', warn: '#f59e0b', warning: '#f59e0b', info: '#0ea5e9', debug: '#a1a1aa', trace: '#d4d4d8' }

interface Resource {
  name: string
  type: 'service' | 'environment' | 'host' | string
  lastSeen: string
}

export function LogsPage() {
  const { org } = useActive()
  const [period, setPeriod] = useState<Period>('24h')
  const [levels, setLevels] = useState<string[]>([])
  const [project, setProject] = useState('')
  const [service, setService] = useState('')
  const [env, setEnv] = useState('')
  const [host, setHost] = useState('')
  const [traceId, setTraceId] = useState('')
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [live, setLive] = useState(false)
  const [open, setOpen] = useState<LogRecord | null>(null)
  const range = periodRange(period)
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const resources = useApi<Resource[]>(`/api/0/organizations/${org}/logs/resources/`)
  const filters = {
    project: project ? [project] : undefined,
    level: levels.length ? levels : undefined,
    service: service || undefined,
    environment: env || undefined,
    host: host || undefined,
    traceId: traceId || undefined,
    query: query || undefined,
    start: range.start,
    end: range.end,
  }
  const logs = useInfiniteApi<LogRecord>(`/api/0/organizations/${org}/logs/`, { ...filters, limit: 100 })
  const stats = useApi<Series>(`/api/0/organizations/${org}/logs/stats/`, {
    project: filters.project,
    level: filters.level,
    service: service ? [service] : undefined,
    environment: env ? [env] : undefined,
    start: range.start,
    end: range.end,
  })
  useEffect(() => {
    if (!live) return
    const t = setInterval(() => {
      logs.refetch()
      stats.refetch()
    }, 5000)
    return () => clearInterval(t)
  }, [live, logs, stats])
  const rows = logs.data?.pages.flatMap((p) => p.data) ?? []
  const res = resources.data?.data ?? []
  const byType = (t: string) => res.filter((r) => r.type === t).map((r) => r.name)
  const total = stats.data?.data.series.reduce((a, s) => a + s.data.reduce((x, y) => x + y, 0), 0) ?? 0

  return (
    <div className="animate-in">
      <PageHeader
        icon={<ScrollText className="size-5" />}
        title="Logs"
        sub={`${compact(total)} registros no período`}
        actions={
          <>
            <Button variant={live ? 'primary' : 'outline'} icon={live ? <Pause className="size-4" /> : <Play className="size-4" />} onClick={() => setLive(!live)}>
              {live ? 'Ao vivo' : 'Live tail'}
            </Button>
            <Segmented value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />
          </>
        }
      />
      <Card className="mb-4 p-4">
        {stats.isLoading ? (
          <Loading />
        ) : (
          <BarChart
            height={110}
            series={
              stats.data?.data.series.map((s) => ({
                name: s.name,
                color: LEVEL_COLOR[s.name],
                points: s.data.map((v, i) => ({ t: new Date(stats.data!.data.intervals[i]).getTime(), v })),
              })) ?? []
            }
          />
        )}
      </Card>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <form
            className="relative min-w-64 flex-1"
            onSubmit={(e) => {
              e.preventDefault()
              setQuery(text)
            }}
          >
            <Search className="absolute top-2 left-2.5 size-4 text-zinc-400" />
            <Input className="pl-8 font-mono text-[13px]" placeholder="Buscar no corpo do log…" value={text} onChange={(e) => setText(e.target.value)} />
          </form>
          <div className="flex gap-1">
            {LEVELS.map((l) => (
              <button
                key={l}
                onClick={() => setLevels(levels.includes(l) ? levels.filter((x) => x !== l) : [...levels, l])}
                className={cn(
                  'rounded-md border px-2 py-1 text-xs font-medium',
                  levels.includes(l) ? 'border-accent-500 bg-accent-500/10' : 'border-zinc-200 text-zinc-500 dark:border-zinc-800',
                  LEVEL_TEXT[l],
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <Select className="w-auto" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">Projetos</option>
            {projects.data?.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select className="w-auto" value={env} onChange={(e) => setEnv(e.target.value)}>
            <option value="">Ambientes</option>
            {byType('environment').map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          {byType('service').length > 0 && (
            <Select className="w-auto" value={service} onChange={(e) => setService(e.target.value)}>
              <option value="">Serviços</option>
              {byType('service').map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          )}
          {byType('host').length > 0 && (
            <Select className="w-auto" value={host} onChange={(e) => setHost(e.target.value)}>
              <option value="">Hosts</option>
              {byType('host').map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          )}
          {traceId && (
            <Badge tone="violet">
              trace {traceId.slice(0, 8)}
              <button onClick={() => setTraceId('')}>
                <X className="size-3" />
              </button>
            </Badge>
          )}
        </div>
        {logs.error ? <ErrorBox error={logs.error} /> : null}
        {logs.isLoading ? (
          <Loading />
        ) : !rows.length ? (
          <Empty title="Nenhum log">Envie logs com enable_logs no SDK do Sentry ou via OTLP.</Empty>
        ) : (
          <div className="overflow-x-auto font-mono text-[12px]">
            {rows.map((l) => (
              <button
                key={l.id}
                onClick={() => setOpen(l)}
                className="grid w-full grid-cols-[170px_56px_minmax(0,1fr)_auto] gap-3 border-b border-zinc-100 px-4 py-1.5 text-left hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-zinc-800/30"
              >
                <span className="text-zinc-500 tabular-nums">{fmtDate(l.timestamp)}</span>
                <span className={cn('uppercase', LEVEL_TEXT[l.level])}>{l.level}</span>
                <span className="truncate">{l.body}</span>
                <span className="truncate text-zinc-400">{l.service || l.environment}</span>
              </button>
            ))}
          </div>
        )}
        {logs.hasNextPage && (
          <div className="flex justify-center p-3">
            <Button size="sm" variant="ghost" loading={logs.isFetchingNextPage} onClick={() => logs.fetchNextPage()}>
              Carregar mais
            </Button>
          </div>
        )}
      </Card>
      <Modal wide open={!!open} onClose={() => setOpen(null)} title="Registro de log">
        {open && <LogDetail log={open} onTrace={(t) => (setTraceId(t), setOpen(null))} />}
      </Modal>
    </div>
  )
}

function LogDetail({ log, onTrace }: { log: LogRecord; onTrace: (t: string) => void }) {
  const { org } = useActive()
  const full = useApi<LogRecord>(`/api/0/organizations/${org}/logs/${log.id}/`)
  const l = full.data?.data ?? log
  return (
    <div className="space-y-3">
      <pre className="rounded-md bg-zinc-50 p-3 font-mono text-[13px] whitespace-pre-wrap dark:bg-zinc-950">{l.body}</pre>
      <Card>
        <KV
          rows={[
            ['timestamp', fmtDate(l.timestamp)],
            ['level', `${l.level} (${l.severityNumber})`],
            ['ambiente', l.environment],
            ['serviço', l.service],
            ['host', l.host],
            [
              'trace',
              l.traceID ? (
                <span className="flex items-center gap-2">
                  {l.traceID}
                  <CopyButton text={l.traceID} />
                  <button className="text-xs text-accent-600 underline dark:text-accent-300" onClick={() => onTrace(l.traceID!)}>
                    ver logs deste trace
                  </button>
                </span>
              ) : null,
            ],
            ['span', l.spanID],
          ]}
        />
      </Card>
      <div className="text-xs font-medium text-zinc-500">Atributos</div>
      <JsonView value={l.data} />
    </div>
  )
}
