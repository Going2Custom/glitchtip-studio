import { Activity, ArrowRight, Gauge, LayoutDashboard } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, type SeriesDef } from '../components/charts'
import { Badge, Card, CardHeader, Empty, ErrorBox, LevelDot, Loading, PageHeader, Segmented, Stat } from '../components/ui'
import { useActive, useApi } from '../lib/conn'
import { compact, intervalFor, ms, PERIODS, periodRange, timeAgo, type Period } from '../lib/format'
import type { InstanceSettings, Issue, Monitor, Project, Series, StatsV2, TransactionGroup } from '../lib/types'

function statsToPoints(s?: StatsV2) {
  if (!s) return []
  return s.intervals.map((t, i) => ({
    t: new Date(t).getTime(),
    v: s.groups.reduce((a, g) => a + (Object.values(g.series)[0]?.[i] ?? 0), 0),
  }))
}

export function OverviewPage() {
  const { org, base } = useActive()
  const [period, setPeriod] = useState<Period>('24h')
  const { start, end, hours } = periodRange(period)
  const interval = intervalFor(hours)
  const settings = useApi<InstanceSettings>('/api/settings/')
  const feats = settings.data?.data.enabledFeatures ?? []

  const errors = useApi<StatsV2>(`/api/0/organizations/${org}/stats_v2/`, {
    category: 'error',
    interval,
    field: 'sum(quantity)',
    start,
    end,
  })
  const tx = useApi<StatsV2>(`/api/0/organizations/${org}/stats_v2/`, {
    category: 'transaction',
    interval,
    field: 'sum(quantity)',
    start,
    end,
  })
  const unresolved = useApi<Issue[]>(`/api/0/organizations/${org}/issues/`, {
    query: 'is:unresolved',
    start,
    end,
    limit: 1,
  })
  const top = useApi<Issue[]>(`/api/0/organizations/${org}/issues/`, {
    query: 'is:unresolved',
    sort: '-count',
    start,
    end,
    limit: 8,
  })
  const fresh = useApi<Issue[]>(`/api/0/organizations/${org}/issues/`, {
    query: 'is:unresolved',
    sort: '-first_seen',
    start,
    end,
    limit: 6,
  })
  const slow = useApi<TransactionGroup[]>(`/api/0/organizations/${org}/transaction-groups/`, {
    sort: '-avg_duration',
    start,
    end,
    limit: 6,
  })
  const monitors = useApi<Monitor[]>(feats.includes('uptime') ? `/api/0/organizations/${org}/monitors/` : null)
  const logStats = useApi<Series>(feats.includes('logs') ? `/api/0/organizations/${org}/logs/stats/` : null, { start, end })
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)

  const errPoints = statsToPoints(errors.data?.data)
  const txPoints = statsToPoints(tx.data?.data)
  const errTotal = errPoints.reduce((a, p) => a + p.v, 0)
  const txTotal = txPoints.reduce((a, p) => a + p.v, 0)
  const mons = monitors.data?.data ?? []
  const down = mons.filter((m) => m.isUp === false)
  const projBySlug = new Map((projects.data?.data ?? []).map((p) => [p.id, p]))

  const logSeries: SeriesDef[] =
    logStats.data?.data.series.map((s) => ({
      name: s.name,
      color: s.name.startsWith('err') ? '#f43f5e' : s.name.startsWith('warn') ? '#f59e0b' : s.name === 'info' ? '#0ea5e9' : '#a1a1aa',
      points: s.data.map((v, i) => ({ t: new Date(logStats.data!.data.intervals[i]).getTime(), v })),
    })) ?? []

  return (
    <div className="animate-in">
      <PageHeader
        icon={<LayoutDashboard className="size-5" />}
        title="Visão geral"
        sub="Saúde da organização em um só lugar"
        actions={<Segmented value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ id: p.id, label: p.label }))} />}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Eventos de erro" value={compact(errTotal)} sub={`últimas ${period}`} tone={errTotal ? 'red' : undefined} />
        <Stat
          label="Issues não resolvidas ativas"
          value={unresolved.data?.hits != null ? compact(unresolved.data.hits) : '—'}
          sub="com eventos no período"
        />
        <Stat label="Transações" value={compact(txTotal)} sub={`${projects.data?.data.length ?? 0} projetos`} />
        <Stat
          label="Monitores"
          value={mons.length ? `${mons.length - down.length}/${mons.length}` : '—'}
          sub={down.length ? `${down.length} fora do ar` : 'todos no ar'}
          tone={down.length ? 'red' : mons.length ? 'green' : undefined}
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Erros" sub={`${compact(errTotal)} eventos`} />
          <div className="p-4">
            {errors.isLoading ? <Loading /> : <BarChart series={[{ name: 'erros', color: '#f43f5e', points: errPoints }]} />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Transações" sub={`${compact(txTotal)} transações`} />
          <div className="p-4">
            {tx.isLoading ? <Loading /> : <BarChart series={[{ name: 'transações', color: '#8b5cf6', points: txPoints }]} />}
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Issues mais frequentes"
            actions={
              <Link to={`${base}/issues?sort=-count`} className="flex items-center gap-1 text-xs text-accent-600 dark:text-accent-300">
                ver todas <ArrowRight className="size-3" />
              </Link>
            }
          />
          {top.error ? <ErrorBox error={top.error} /> : null}
          {top.isLoading ? (
            <Loading />
          ) : top.data?.data.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {top.data.data.map((i) => (
                <li key={i.id}>
                  <Link to={`${base}/issues/${i.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                    <LevelDot level={i.level} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{i.title}</div>
                      <div className="truncate text-xs text-zinc-500">
                        <span className="font-mono">{i.shortId}</span> · {i.culprit || i.metadata.filename || i.project.slug} · visto{' '}
                        {timeAgo(i.lastSeen)}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold">{compact(i.count)}</div>
                      <div className="text-[11px] text-zinc-500">eventos</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nenhuma issue no período">Tudo tranquilo por aqui 🎉</Empty>
          )}
        </Card>
        <Card>
          <CardHeader title="Novas no período" />
          {fresh.data?.data.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {fresh.data.data.map((i) => (
                <li key={i.id}>
                  <Link to={`${base}/issues/${i.id}`} className="block px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                    <div className="flex items-center gap-2">
                      <LevelDot level={i.level} />
                      <span className="truncate text-sm font-medium">{i.title}</span>
                    </div>
                    <div className="mt-0.5 pl-4 text-xs text-zinc-500">
                      {i.project.slug} · primeira vez {timeAgo(i.firstSeen)}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nada novo" />
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Gauge className="size-4" /> Transações mais lentas
              </span>
            }
            actions={
              <Link to={`${base}/performance`} className="flex items-center gap-1 text-xs text-accent-600 dark:text-accent-300">
                performance <ArrowRight className="size-3" />
              </Link>
            }
          />
          {slow.data?.data.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {slow.data.data.map((t) => (
                <li key={t.id}>
                  <Link to={`${base}/performance/${t.id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                    <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{t.transaction}</span>
                    <Badge>{projBySlug.get(String(t.project))?.slug ?? t.project}</Badge>
                    <span className="w-20 text-right tabular-nums">{ms(t.avgDuration)}</span>
                    <span className="w-20 text-right text-zinc-500 tabular-nums">p95 {ms(t.p95)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Sem transações no período" />
          )}
        </Card>
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Activity className="size-4" /> Uptime
              </span>
            }
            actions={
              <Link to={`${base}/uptime`} className="flex items-center gap-1 text-xs text-accent-600 dark:text-accent-300">
                monitores <ArrowRight className="size-3" />
              </Link>
            }
          />
          {mons.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {mons.slice(0, 8).map((m) => (
                <li key={m.id}>
                  <Link to={`${base}/uptime/${m.id}`} className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                    <span
                      className={`size-2.5 rounded-full ${m.isUp == null ? 'bg-zinc-400' : m.isUp ? 'bg-emerald-500' : 'animate-pulse bg-rose-500'}`}
                    />
                    <span className="truncate">{m.name}</span>
                    <span className="ml-auto text-xs text-zinc-500">{m.monitorType}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nenhum monitor" />
          )}
        </Card>
      </div>

      {logSeries.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            title="Volume de logs"
            actions={
              <Link to={`${base}/logs`} className="flex items-center gap-1 text-xs text-accent-600 dark:text-accent-300">
                explorar logs <ArrowRight className="size-3" />
              </Link>
            }
          />
          <div className="p-4">
            <BarChart series={logSeries} height={120} />
          </div>
        </Card>
      )}
    </div>
  )
}
