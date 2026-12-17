import { Check, EyeOff, GitMerge, MessageSquare, RotateCcw, Search, Trash2, UserRound, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { compact, fillBuckets, PERIODS, periodRange, timeAgo, type Period } from '../lib/format'
import type { Environment, Issue, IssueStats, Member, Project, Team } from '../lib/types'
import { Sparkbars } from './charts'
import { Avatar, Badge, Button, Card, ConfirmButton, Empty, ErrorBox, Input, LevelBar, Loading, Pager, Segmented, Select, cn } from './ui'

const STATUSES = [
  { id: 'unresolved', label: 'Não resolvidas' },
  { id: 'resolved', label: 'Resolvidas' },
  { id: 'ignored', label: 'Ignoradas' },
  { id: 'all', label: 'Todas' },
] as const

const SORTS = [
  { id: '-last_seen', label: 'Visto por último' },
  { id: '-first_seen', label: 'Primeira vez' },
  { id: '-count', label: 'Mais eventos' },
  { id: '-priority', label: 'Prioridade' },
]

function splitQuery(q: string) {
  const status = /(^|\s)is:(\w+)/.exec(q)?.[2] ?? 'all'
  const rest = q.replace(/(^|\s)is:\w+/g, ' ').trim()
  return { status, rest }
}

export function IssueList({ projectId, projectSlug }: { projectId?: string; projectSlug?: string }) {
  const { org, base } = useActive()
  const [sp, setSp] = useSearchParams()
  const query = sp.get('query') ?? 'is:unresolved'
  const sort = sp.get('sort') ?? '-last_seen'
  const env = sp.get('environment') ?? ''
  const project = projectId ?? sp.get('project') ?? ''
  const period = (sp.get('period') ?? 'all') as Period | 'all'
  const cursor = sp.get('cursor') ?? ''
  const { status, rest } = splitQuery(query)
  const [text, setText] = useState(rest)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  useEffect(() => setText(rest), [rest])
  useEffect(() => setSelected(new Set()), [query, sort, env, project, cursor, period])

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (!('cursor' in patch)) next.delete('cursor')
    setSp(next, { replace: true })
  }
  const setStatus = (s: string) => set({ query: [s === 'all' ? '' : `is:${s}`, rest].filter(Boolean).join(' ') || 'is:all' })

  const range = period === 'all' ? null : periodRange(period)
  const filters = {
    query: query === 'is:all' ? undefined : query,
    sort,
    environment: env || undefined,
    project: project && !projectSlug ? [project] : undefined,
    start: range?.start,
    end: range?.end,
  }
  const listPath = projectSlug ? `/api/0/projects/${org}/${projectSlug}/issues/` : `/api/0/organizations/${org}/issues/`
  const issues = useApi<Issue[]>(listPath, { ...filters, limit: 25, cursor: cursor || undefined })
  const ids = issues.data?.data.map((i) => i.id) ?? []
  const statsPeriod: '24h' | '14d' = period === '24h' ? '24h' : '14d'
  const stats = useApi<IssueStats[]>(ids.length ? `/api/0/organizations/${org}/issues-stats/` : null, {
    groups: ids,
    statsPeriod,
  })
  const statMap = useMemo(() => new Map(stats.data?.data.map((s) => [s.id, s]) ?? []), [stats.data])
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const envs = useApi<Environment[]>(`/api/0/organizations/${org}/environments/`)
  const envNames = [...new Set(envs.data?.data.map((e) => e.name) ?? [])]

  const bulk = useApiMutation<{ body?: unknown; method?: string; ids: string[] }>(
    ({ body, method, ids }) => ({
      path: `/api/0/organizations/${org}/issues/`,
      method: method ?? 'PUT',
      query: { id: ids },
      body,
    }),
    { success: 'Issues atualizadas', onSuccess: () => setSelected(new Set()) },
  )
  const members = useApi<Member[]>(selected.size ? `/api/0/organizations/${org}/members/` : null)
  const teams = useApi<Team[]>(selected.size ? `/api/0/organizations/${org}/teams/` : null)

  const allSelected = ids.length > 0 && ids.every((i) => selected.has(i))
  const sel = [...selected]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-100/60 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              onClick={() => setStatus(s.id)}
              className={cn(
                'h-7 rounded px-2.5 text-xs font-medium transition',
                status === s.id
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <form
          className="relative min-w-60 flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            set({ query: [status === 'all' ? '' : `is:${status}`, text.trim()].filter(Boolean).join(' ') || 'is:all' })
          }}
        >
          <Search className="absolute top-2 left-2.5 size-4 text-zinc-400" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Buscar: texto, level:error, has:user, release:"1.2.0", browser.name:Chrome…'
            className="pl-8 font-mono text-[13px]"
          />
        </form>
        {!projectId && (
          <Select value={project} onChange={(e) => set({ project: e.target.value })} className="w-auto">
            <option value="">Todos os projetos</option>
            {projects.data?.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
        <Select value={env} onChange={(e) => set({ environment: e.target.value })} className="w-auto">
          <option value="">Todos os ambientes</option>
          {envNames.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => set({ sort: e.target.value })} className="w-auto">
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
        <Segmented
          size="sm"
          value={period}
          onChange={(v) => set({ period: v === 'all' ? null : v })}
          options={[...PERIODS.filter((p) => p.id !== '1h').map((p) => ({ id: p.id as Period | 'all', label: p.label })), { id: 'all', label: 'Tudo' }]}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex h-11 items-center gap-3 border-b border-zinc-200 px-4 text-xs text-zinc-500 dark:border-zinc-800">
          <input
            type="checkbox"
            className="accent-accent-600"
            checked={allSelected}
            onChange={() => setSelected(allSelected ? new Set() : new Set(ids))}
          />
          {selected.size > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-medium text-zinc-700 dark:text-zinc-200">{selected.size} selecionadas</span>
              <Button size="sm" icon={<Check className="size-3.5" />} onClick={() => bulk.mutate({ ids: sel, body: { status: 'resolved' } })}>
                Resolver
              </Button>
              <Button size="sm" icon={<EyeOff className="size-3.5" />} onClick={() => bulk.mutate({ ids: sel, body: { status: 'ignored' } })}>
                Ignorar
              </Button>
              <Button size="sm" icon={<RotateCcw className="size-3.5" />} onClick={() => bulk.mutate({ ids: sel, body: { status: 'unresolved' } })}>
                Reabrir
              </Button>
              <Select
                className="h-7 w-auto text-xs"
                value=""
                onChange={(e) => e.target.value !== '' && bulk.mutate({ ids: sel, body: { assignedTo: e.target.value === '-' ? null : e.target.value } })}
              >
                <option value="">Atribuir a…</option>
                <option value="-">Ninguém</option>
                {members.data?.data
                  .filter((m) => m.user)
                  .map((m) => (
                    <option key={m.id} value={`user:${m.user!.id}`}>
                      {m.user!.name || m.email}
                    </option>
                  ))}
                {teams.data?.data.map((t) => (
                  <option key={t.id} value={`team:${t.slug}`}>
                    #{t.slug}
                  </option>
                ))}
              </Select>
              <ConfirmButton
                size="sm"
                icon={<GitMerge className="size-3.5" />}
                disabled={selected.size < 2}
                onConfirm={() => bulk.mutate({ ids: sel, body: { merge: 1 } })}
                confirmText="Mesclar?"
              >
                Mesclar
              </ConfirmButton>
              <ConfirmButton size="sm" icon={<Trash2 className="size-3.5" />} onConfirm={() => bulk.mutate({ ids: sel, method: 'DELETE' })} confirmText="Excluir?">
                Excluir
              </ConfirmButton>
              <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} onClick={() => setSelected(new Set())} />
            </div>
          ) : (
            <div className="flex flex-1 items-center">
              <span className="flex-1 font-medium tracking-wide uppercase">Issue</span>
              <span className="hidden w-36 text-center font-medium tracking-wide uppercase lg:block">Tendência</span>
              <span className="w-20 text-right font-medium tracking-wide uppercase">Eventos</span>
              <span className="hidden w-20 text-right font-medium tracking-wide uppercase sm:block">Usuários</span>
              <span className="hidden w-10 md:block" />
            </div>
          )}
        </div>
        {issues.error ? <ErrorBox error={issues.error} /> : null}
        {issues.isLoading ? (
          <Loading />
        ) : !issues.data?.data.length ? (
          <Empty title="Nenhuma issue encontrada">Ajuste a busca, o status ou o período.</Empty>
        ) : (
          <ul className={cn('divide-y divide-zinc-100 dark:divide-zinc-800/70', issues.isFetching && 'opacity-70')}>
            {issues.data.data.map((i) => {
              const s = statMap.get(i.id)
              const series = fillBuckets(s?.stats[statsPeriod], statsPeriod).map((b) => b.v)
              return (
                <li key={i.id} className={cn('relative flex items-center gap-3 px-4 py-2.5', selected.has(i.id) && 'bg-accent-500/5')}>
                  <LevelBar level={i.level} />
                  <input
                    type="checkbox"
                    className="accent-accent-600"
                    checked={selected.has(i.id)}
                    onChange={() => {
                      const n = new Set(selected)
                      if (n.has(i.id)) n.delete(i.id)
                      else n.add(i.id)
                      setSelected(n)
                    }}
                  />
                  <Link to={`${base}/issues/${i.id}`} className="group min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold group-hover:text-accent-600 dark:group-hover:text-accent-300">
                        {i.metadata.type || i.title}
                      </span>
                      {i.status !== 'unresolved' && (
                        <Badge tone={i.status === 'resolved' ? 'green' : 'zinc'}>{i.status === 'resolved' ? 'resolvida' : 'ignorada'}</Badge>
                      )}
                      {s?.isUnhandled && <Badge tone="red">unhandled</Badge>}
                    </div>
                    <div className="truncate text-[13px] text-zinc-600 dark:text-zinc-400">
                      {i.metadata.value ?? (i.metadata.type ? '' : i.culprit)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
                      <span className="font-mono">{i.shortId}</span>
                      <span>·</span>
                      <span>{i.project.slug}</span>
                      {i.culprit && (
                        <>
                          <span>·</span>
                          <span className="max-w-[30ch] truncate font-mono">{i.culprit}</span>
                        </>
                      )}
                      <span>·</span>
                      <span title={i.lastSeen}>{timeAgo(i.lastSeen)}</span>
                      <span className="text-zinc-400">/ {timeAgo(i.firstSeen)}</span>
                      {i.numComments > 0 && (
                        <span className="flex items-center gap-0.5">
                          <MessageSquare className="size-3" />
                          {i.numComments}
                        </span>
                      )}
                      {i.lastRelease && <Badge className="!py-0">{i.lastRelease.shortVersion}</Badge>}
                    </div>
                  </Link>
                  <div className="hidden w-36 lg:block">
                    <Sparkbars data={series} />
                  </div>
                  <div className="w-20 text-right text-sm font-semibold tabular-nums">{compact(i.count)}</div>
                  <div className="hidden w-20 text-right text-sm text-zinc-500 tabular-nums sm:block">{compact(s?.userCount ?? i.userCount)}</div>
                  <div className="hidden w-10 justify-end md:flex">
                    {i.assignedTo ? (
                      <span title={`Atribuída a ${i.assignedTo.name}`}>
                        <Avatar name={i.assignedTo.name} className="size-6 text-[10px]" />
                      </span>
                    ) : (
                      <UserRound className="size-4 text-zinc-300 dark:text-zinc-700" />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <Pager
          hits={issues.data?.hits}
          prev={issues.data?.prev}
          next={issues.data?.next}
          onPrev={() => set({ cursor: issues.data?.prev ?? null })}
          onNext={() => set({ cursor: issues.data?.next ?? null })}
        />
      </Card>
    </div>
  )
}
