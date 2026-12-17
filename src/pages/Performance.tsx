import { ArrowLeft, Gauge, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LineChart } from '../components/charts'
import {
  Badge,
  Card,
  CardHeader,
  Empty,
  ErrorBox,
  Input,
  Loading,
  PageHeader,
  Pager,
  Segmented,
  Select,
  Stat,
  StateTabs,
  Table,
  Td,
  Th,
} from '../components/ui'
import { useActive, useApi } from '../lib/conn'
import { compact, ms, num, PERIODS, periodRange, timeAgo, type Period } from '../lib/format'
import type { Project, TransactionGroup } from '../lib/types'

interface SpanGroup {
  op: string
  description: string
  count: number
  avgDuration: number
  p95Duration: number
  totalTime: number
}
interface NPlusOne {
  transactionName: string
  op: string
  description: string
  totalSpans: number
  transactionCount: number
  spansPerTxn: number
  avgDuration: number
  totalTime: number
}
interface Trend {
  date: string
  count: number
  transactionCount: number
  avgDuration: number
  totalTime: number
}

function DurationBar({ value, max }: { value: number; max: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
      </div>
      <span className="w-16 text-right tabular-nums">{ms(value)}</span>
    </div>
  )
}

type Tab = 'transactions' | 'spans' | 'nplusone'

export function PerformancePage() {
  const { org } = useActive()
  const [tab, setTab] = useState<Tab>('transactions')
  const [period, setPeriod] = useState<Period>('24h')
  const [project, setProject] = useState('')
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const { start, end } = periodRange(period)
  const common = { start, end, project: project ? [project] : undefined }
  return (
    <div className="animate-in">
      <PageHeader
        icon={<Gauge className="size-5" />}
        title="Performance"
        sub="Transações, spans mais caros e padrões N+1"
        actions={
          <>
            <Select className="w-auto" value={project} onChange={(e) => setProject(e.target.value)}>
              <option value="">Todos os projetos</option>
              {projects.data?.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Segmented value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />
          </>
        }
      />
      <StateTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'transactions', label: 'Transações' },
          { id: 'spans', label: 'Spans' },
          { id: 'nplusone', label: 'N+1' },
        ]}
      />
      {tab === 'transactions' && <Transactions common={common} projects={projects.data?.data ?? []} />}
      {tab === 'spans' && <Spans common={common} />}
      {tab === 'nplusone' && <NPlusOneView common={common} />}
    </div>
  )
}

function Transactions({ common, projects }: { common: Record<string, unknown>; projects: Project[] }) {
  const { org, base } = useActive()
  const [sort, setSort] = useState('-avg_duration')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<string | undefined>()
  const tx = useApi<TransactionGroup[]>(`/api/0/organizations/${org}/transaction-groups/`, {
    ...(common as object),
    sort,
    query: query || undefined,
    cursor,
    limit: 50,
  })
  const list = tx.data?.data ?? []
  const max = Math.max(1, ...list.map((t) => t.p95 ?? t.avgDuration))
  const pmap = new Map(projects.map((p) => [p.id, p.slug]))
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            setCursor(undefined)
            setQuery(q)
          }}
        >
          <Search className="absolute top-2 left-2.5 size-4 text-zinc-400" />
          <Input className="pl-8" placeholder="Filtrar transações…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <Select className="w-auto" value={sort} onChange={(e) => (setSort(e.target.value), setCursor(undefined))}>
          <option value="-avg_duration">Mais lentas</option>
          <option value="avg_duration">Mais rápidas</option>
          <option value="-count">Mais frequentes</option>
          <option value="-created">Mais novas</option>
        </Select>
      </div>
      {tx.error ? <ErrorBox error={tx.error} /> : null}
      {tx.isLoading ? (
        <Loading />
      ) : !list.length ? (
        <Empty title="Sem transações">Habilite tracing no SDK (traces_sample_rate) para ver performance.</Empty>
      ) : (
        <Table head={<><Th>Transação</Th><Th>Projeto</Th><Th className="text-right">Qtd</Th><Th className="text-right">Média</Th><Th className="text-right">p50</Th><Th>p95</Th><Th className="text-right">Erros</Th><Th className="text-right">Visto</Th></>}>
          {list.map((t) => (
            <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
              <Td className="max-w-md">
                <Link to={`${base}/performance/${t.id}`} className="block truncate font-mono text-[13px] hover:text-accent-600 dark:hover:text-accent-300">
                  {t.method && <span className="mr-1 text-zinc-500">{t.method}</span>}
                  {t.transaction}
                </Link>
                <div className="text-xs text-zinc-500">{t.op}</div>
              </Td>
              <Td>
                <Badge>{pmap.get(String(t.project)) ?? t.project}</Badge>
              </Td>
              <Td className="text-right tabular-nums">{compact(t.count)}</Td>
              <Td className="text-right tabular-nums">{ms(t.avgDuration)}</Td>
              <Td className="text-right text-zinc-500 tabular-nums">{ms(t.p50)}</Td>
              <Td>
                <DurationBar value={t.p95 ?? t.avgDuration} max={max} />
              </Td>
              <Td className="text-right tabular-nums">{t.errorCount ? <span className="text-rose-500">{t.errorCount}</span> : '0'}</Td>
              <Td className="text-right text-xs text-zinc-500">{timeAgo(t.lastSeen)}</Td>
            </tr>
          ))}
        </Table>
      )}
      <Pager prev={tx.data?.prev} next={tx.data?.next} onPrev={() => setCursor(tx.data?.prev)} onNext={() => setCursor(tx.data?.next)} />
    </Card>
  )
}

function Spans({ common }: { common: Record<string, unknown> }) {
  const { org } = useActive()
  const [sort, setSort] = useState('-total_time')
  const [op, setOp] = useState('')
  const spans = useApi<SpanGroup[]>(`/api/0/organizations/${org}/span-groups/`, { ...(common as object), sort, op: op || undefined, limit: 100 })
  const list = spans.data?.data ?? []
  const max = Math.max(1, ...list.map((s) => s.totalTime))
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
        <Input className="w-56" placeholder="op (db, http.client…)" value={op} onChange={(e) => setOp(e.target.value)} />
        <Select className="w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="-total_time">Maior tempo total</option>
          <option value="-avg_duration">Mais lentos (média)</option>
          <option value="-count">Mais frequentes</option>
        </Select>
      </div>
      {spans.error ? <ErrorBox error={spans.error} /> : null}
      {spans.isLoading ? (
        <Loading />
      ) : !list.length ? (
        <Empty title="Sem dados de spans">Os agregados de span são calculados periodicamente pelo worker do GlitchTip.</Empty>
      ) : (
        <Table head={<><Th>Op</Th><Th>Descrição</Th><Th className="text-right">Qtd</Th><Th className="text-right">Média</Th><Th className="text-right">p95</Th><Th>Tempo total</Th></>}>
          {list.map((s, i) => (
            <tr key={i}>
              <Td>
                <Badge tone="violet">{s.op}</Badge>
              </Td>
              <Td className="max-w-lg truncate font-mono text-[12px]" title={s.description}>
                {s.description}
              </Td>
              <Td className="text-right tabular-nums">{compact(s.count)}</Td>
              <Td className="text-right tabular-nums">{ms(s.avgDuration)}</Td>
              <Td className="text-right tabular-nums">{ms(s.p95Duration)}</Td>
              <Td>
                <DurationBar value={s.totalTime} max={max} />
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  )
}

function NPlusOneView({ common }: { common: Record<string, unknown> }) {
  const { org } = useActive()
  const [threshold, setThreshold] = useState(5)
  const data = useApi<NPlusOne[]>(`/api/0/organizations/${org}/n-plus-one/`, { ...(common as object), threshold, limit: 100 })
  const list = data.data?.data ?? []
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-zinc-200 p-3 text-sm dark:border-zinc-800">
        <span className="text-zinc-500">Mínimo de spans repetidos por transação:</span>
        <Input type="number" min={2} className="w-20" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
      </div>
      {data.error ? <ErrorBox error={data.error} /> : null}
      {data.isLoading ? (
        <Loading />
      ) : !list.length ? (
        <Empty title="Nenhum padrão N+1 detectado" />
      ) : (
        <Table head={<><Th>Transação</Th><Th>Span repetido</Th><Th className="text-right">Spans/txn</Th><Th className="text-right">Transações</Th><Th className="text-right">Tempo total</Th></>}>
          {list.map((n, i) => (
            <tr key={i}>
              <Td className="font-mono text-[12px]">{n.transactionName}</Td>
              <Td className="max-w-md">
                <Badge tone="violet">{n.op}</Badge> <span className="font-mono text-[12px]">{n.description}</span>
              </Td>
              <Td className="text-right font-semibold text-rose-500 tabular-nums">{n.spansPerTxn.toFixed(1)}</Td>
              <Td className="text-right tabular-nums">{num(n.transactionCount)}</Td>
              <Td className="text-right tabular-nums">{ms(n.totalTime)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  )
}

export function TransactionDetailPage() {
  const { txId } = useParams()
  const { org, base } = useActive()
  const [period, setPeriod] = useState<Period>('7d')
  const { start, end } = periodRange(period)
  const tp = `/api/0/organizations/${org}/transaction-groups/${txId}`
  const tx = useApi<TransactionGroup>(`${tp}/`)
  const trend = useApi<Trend[]>(`${tp}/trend/`, { start, end })
  const spans = useApi<SpanGroup[]>(`${tp}/spans/`, { start, end })
  if (tx.error) return <ErrorBox error={tx.error} />
  if (!tx.data) return <Loading />
  const t = tx.data.data
  const tr = trend.data?.data ?? []
  const sp = spans.data?.data ?? []
  const maxSpan = Math.max(1, ...sp.map((s) => s.totalTime))
  return (
    <div className="animate-in">
      <Link to={`${base}/performance`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Performance
      </Link>
      <PageHeader
        icon={<Gauge className="size-5" />}
        title={<span className="font-mono text-lg">{t.transaction}</span>}
        sub={`${t.op}${t.method ? ` · ${t.method}` : ''} · visto ${timeAgo(t.lastSeen)}`}
        actions={<Segmented value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Transações" value={compact(t.count)} />
        <Stat label="Média" value={ms(t.avgDuration)} />
        <Stat label="p50" value={ms(t.p50)} />
        <Stat label="p95" value={ms(t.p95)} />
        <Stat label="Taxa de erro" value={`${(t.errorRate * 100).toFixed(1)}%`} sub={`${t.errorCount} erros`} tone={t.errorCount ? 'red' : undefined} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Duração média" />
          <div className="p-4">
            {trend.isLoading ? <Loading /> : <LineChart series={[{ name: 'média', points: tr.map((x) => ({ t: new Date(x.date).getTime(), v: x.avgDuration })) }]} format={(v) => ms(v)} />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Volume" />
          <div className="p-4">
            {trend.isLoading ? <Loading /> : <LineChart series={[{ name: 'transações', color: '#0ea5e9', points: tr.map((x) => ({ t: new Date(x.date).getTime(), v: x.transactionCount })) }]} />}
          </div>
        </Card>
      </div>
      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Onde o tempo é gasto" sub="Spans agrupados desta transação" />
        {spans.isLoading ? (
          <Loading />
        ) : !sp.length ? (
          <Empty title="Sem spans agregados no período" />
        ) : (
          <Table head={<><Th>Op</Th><Th>Descrição</Th><Th className="text-right">Qtd</Th><Th className="text-right">Média</Th><Th className="text-right">p95</Th><Th>Total</Th></>}>
            {sp.map((s, i) => (
              <tr key={i}>
                <Td>
                  <Badge tone="violet">{s.op}</Badge>
                </Td>
                <Td className="max-w-lg truncate font-mono text-[12px]">{s.description}</Td>
                <Td className="text-right tabular-nums">{compact(s.count)}</Td>
                <Td className="text-right tabular-nums">{ms(s.avgDuration)}</Td>
                <Td className="text-right tabular-nums">{ms(s.p95Duration)}</Td>
                <Td>
                  <DurationBar value={s.totalTime} max={maxSpan} />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  )
}
