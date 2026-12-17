import {
  ArrowLeft,
  Check,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Fingerprint,
  GitCommit,
  MessageSquare,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BarChart, DistBar } from '../components/charts'
import { EventView } from '../components/EventView'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmButton,
  CopyButton,
  Empty,
  ErrorBox,
  JsonView,
  LevelDot,
  LoadMore,
  Loading,
  Segmented,
  Select,
  StateTabs,
  Textarea,
  cn,
} from '../components/ui'
import { useActive, useApi, useApiMutation, useInfiniteApi } from '../lib/conn'
import { compact, fillBuckets, fmtDate, num, timeAgo } from '../lib/format'
import {
  normalizeEvent,
  type Comment,
  type GTEvent,
  type Issue,
  type IssueHash,
  type IssueStats,
  type Member,
  type ReleaseCommit,
  type TagSummary,
  type Team,
  type UserReport,
} from '../lib/types'

type Tab = 'event' | 'events' | 'tags' | 'comments' | 'feedback' | 'hashes' | 'commits' | 'json'

export function IssueDetailPage() {
  const { issueId, eventId } = useParams()
  const { org, base } = useActive()
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('event')
  const [statsPeriod, setStatsPeriod] = useState<'24h' | '14d'>('14d')
  const ip = `/api/0/organizations/${org}/issues/${issueId}`
  const issue = useApi<Issue>(`${ip}/`)
  const event = useApi<GTEvent>(eventId ? `${ip}/events/${eventId}/` : `${ip}/events/latest/`)
  const stats = useApi<IssueStats[]>(`/api/0/organizations/${org}/issues-stats/`, { groups: [issueId!], statsPeriod })
  const tags = useApi<TagSummary[]>(`${ip}/tags/`)
  const comments = useApi<Comment[]>(`${ip}/comments/`)
  const reports = useApi<UserReport[]>(`${ip}/user-reports/`)
  const hashes = useApi<IssueHash[]>(tab === 'hashes' ? `${ip}/hashes/` : null)
  const commits = useApi<ReleaseCommit[]>(tab === 'commits' ? `${ip}/commits/` : null)
  const members = useApi<Member[]>(`/api/0/organizations/${org}/members/`)
  const teams = useApi<Team[]>(`/api/0/organizations/${org}/teams/`)

  const update = useApiMutation<Record<string, unknown>>((body) => ({ path: `${ip}/`, method: 'PUT', body }), { success: 'Issue atualizada' })
  const del = useApiMutation<void>(() => ({ path: `${ip}/`, method: 'DELETE' }), {
    success: 'Issue excluída',
    onSuccess: () => nav(`${base}/issues`),
  })

  if (issue.error) return <ErrorBox error={issue.error} />
  if (!issue.data) return <Loading />
  const i = issue.data.data
  const ev = event.data?.data
  const s = stats.data?.data[0]
  const points = fillBuckets(s?.stats[statsPeriod], statsPeriod)
  const assigned = i.assignedTo ? (i.assignedTo.type === 'team' ? `team:${i.assignedTo.slug}` : `user:${i.assignedTo.id}`) : ''
  const goEvent = (id?: string | null) => id && nav(`${base}/issues/${issueId}/events/${id}`)

  return (
    <div className="animate-in">
      <Link to={`${base}/issues`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Issues
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <LevelDot level={i.level} />
            <span className="uppercase">{i.level}</span>
            <span>·</span>
            <Link to={`${base}/projects/${i.project.slug}`} className="hover:underline">
              {i.project.name}
            </Link>
            <span>·</span>
            <span className="font-mono">{i.shortId}</span>
            <CopyButton text={i.shortId} />
            {i.status !== 'unresolved' && <Badge tone={i.status === 'resolved' ? 'green' : 'zinc'}>{i.status}</Badge>}
          </div>
          <h1 className="mt-1 text-xl font-semibold tracking-tight break-words">{i.metadata.type || i.title}</h1>
          {i.metadata.value && <p className="mt-1 font-mono text-sm break-words text-zinc-600 dark:text-zinc-400">{i.metadata.value}</p>}
          {(ev?.culprit || i.culprit) && <p className="mt-1 font-mono text-xs text-zinc-500">{ev?.culprit || i.culprit}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {i.status === 'unresolved' ? (
            <>
              <Button variant="primary" icon={<Check className="size-4" />} onClick={() => update.mutate({ status: 'resolved' })} loading={update.isPending}>
                Resolver
              </Button>
              <Button
                icon={<Check className="size-4" />}
                onClick={() => update.mutate({ status: 'resolved', statusDetails: { inNextRelease: true } })}
                title="Resolve e reabre se aparecer numa release mais nova"
              >
                Na próxima release
              </Button>
              <Button icon={<EyeOff className="size-4" />} onClick={() => update.mutate({ status: 'ignored' })}>
                Ignorar
              </Button>
            </>
          ) : (
            <Button icon={<RotateCcw className="size-4" />} onClick={() => update.mutate({ status: 'unresolved' })}>
              Reabrir
            </Button>
          )}
          <Select className="w-44" value={assigned} onChange={(e) => update.mutate({ assignedTo: e.target.value || null })}>
            <option value="">Sem responsável</option>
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
          <a href={i.permalink} target="_blank" rel="noreferrer">
            <Button variant="ghost" icon={<ExternalLink className="size-4" />} title="Abrir no GlitchTip original" />
          </a>
          <ConfirmButton variant="ghost" icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Excluir issue?" />
        </div>
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader
            title="Eventos ao longo do tempo"
            actions={
              <Segmented
                size="sm"
                value={statsPeriod}
                onChange={setStatsPeriod}
                options={[
                  { id: '24h', label: '24h' },
                  { id: '14d', label: '14d' },
                ]}
              />
            }
          />
          <div className="p-4">
            <BarChart
              height={120}
              series={[{ name: 'eventos', color: '#f43f5e', points }]}
              timeFormat={statsPeriod === '24h' ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', timeZone: 'UTC' }}
            />
          </div>
        </Card>
        <Card className="grid grid-cols-2 divide-x divide-y divide-zinc-100 dark:divide-zinc-800/80">
          <div className="p-4">
            <div className="text-xs text-zinc-500">Eventos</div>
            <div className="text-2xl font-semibold tabular-nums">{compact(i.count)}</div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Usuários</div>
            <div className="text-2xl font-semibold tabular-nums">{compact(s?.userCount ?? i.userCount)}</div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Primeira vez</div>
            <div className="text-sm font-medium" title={fmtDate(i.firstSeen)}>
              {timeAgo(i.firstSeen)}
            </div>
            {i.firstRelease && <Badge className="mt-1">{i.firstRelease.shortVersion}</Badge>}
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Última vez</div>
            <div className="text-sm font-medium" title={fmtDate(i.lastSeen)}>
              {timeAgo(i.lastSeen)}
            </div>
            {i.lastRelease && <Badge className="mt-1">{i.lastRelease.shortVersion}</Badge>}
          </div>
        </Card>
      </div>

      <StateTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'event', label: 'Detalhes' },
          { id: 'events', label: `Eventos (${num(i.count)})` },
          { id: 'tags', label: 'Tags' },
          { id: 'comments', label: `Comentários (${comments.data?.data.length ?? i.numComments})` },
          { id: 'feedback', label: `Feedback de usuários (${reports.data?.data.length ?? 0})` },
          { id: 'hashes', label: 'Agrupamento' },
          { id: 'commits', label: 'Commits' },
          { id: 'json', label: 'JSON' },
        ]}
      />

      {tab === 'event' && (
        <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
          <div className="min-w-0 space-y-4">
            <Card className="flex flex-wrap items-center gap-2 px-4 py-2.5">
              <div className="min-w-0 flex-1 text-sm">
                <span className="text-zinc-500">Evento </span>
                <span className="font-mono">{ev?.eventID?.slice(0, 12) ?? '…'}</span>
                {ev && <CopyButton text={ev.eventID} />}
                <span className="text-zinc-500"> · {ev ? fmtDate(ev.dateCreated) : ''}</span>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" disabled={!ev?.previousEventID} onClick={() => goEvent(ev?.previousEventID)} icon={<ChevronLeft className="size-4" />}>
                  Anterior
                </Button>
                <Button size="sm" variant="ghost" disabled={!ev?.nextEventID} onClick={() => goEvent(ev?.nextEventID)}>
                  Próximo <ChevronRight className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" title="Mais recente" disabled={!ev?.nextEventID} onClick={() => nav(`${base}/issues/${issueId}`)} icon={<ChevronLast className="size-4" />} />
              </div>
            </Card>
            {event.error ? <ErrorBox error={event.error} /> : null}
            {event.isLoading ? <Loading /> : ev ? <EventView event={ev} /> : null}
          </div>
          <div className="space-y-4">
            <TagsSidebar tags={tags.data?.data ?? []} />
          </div>
        </div>
      )}
      {tab === 'events' && <EventsList path={`${ip}/events/`} onOpen={(id) => (setTab('event'), goEvent(id))} />}
      {tab === 'tags' && <TagsFull tags={tags.data?.data ?? []} />}
      {tab === 'comments' && <Comments path={`${ip}/comments/`} comments={comments.data?.data ?? []} loading={comments.isLoading} />}
      {tab === 'feedback' && <Feedback reports={reports.data?.data ?? []} />}
      {tab === 'hashes' && <Hashes path={`${ip}/hashes/`} hashes={hashes.data?.data} loading={hashes.isLoading} />}
      {tab === 'commits' && (
        <Card>
          {commits.isLoading ? (
            <Loading />
          ) : commits.data?.data.length ? (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {commits.data.data.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <GitCommit className="size-4 text-zinc-400" />
                  <span className="font-mono text-xs">{c.id.slice(0, 10)}</span>
                  <span className="flex-1 truncate">{c.message}</span>
                  <span className="text-xs text-zinc-500">{c.authorName}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nenhum commit associado">Commits aparecem quando a release envia commits pela API/CLI.</Empty>
          )}
        </Card>
      )}
      {tab === 'json' && <RawJson ip={ip} issue={i} event={ev} />}
    </div>
  )
}

function RawJson({ ip, issue, event }: { ip: string; issue: Issue; event?: GTEvent }) {
  const [mode, setMode] = useState<'raw' | 'normalized'>('raw')
  const raw = useApi<unknown>(event && mode === 'raw' ? `${ip}/events/${event.eventID}/json/` : null)
  const value = mode === 'raw' ? raw.data?.data : { issue, event }
  const download = () => {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${issue.shortId}-${event?.eventID ?? 'issue'}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <Card className="p-2">
      <div className="flex items-center justify-between gap-2 p-2">
        <Segmented
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { id: 'raw', label: 'Evento bruto (como o SDK enviou)' },
            { id: 'normalized', label: 'Issue + evento normalizado' },
          ]}
        />
        <div className="flex items-center gap-1">
          <CopyButton text={JSON.stringify(value, null, 2)} label="copiar" />
          <Button size="sm" variant="ghost" onClick={download}>
            Baixar .json
          </Button>
        </div>
      </div>
      {mode === 'raw' && raw.isLoading ? <Loading /> : raw.error && mode === 'raw' ? <ErrorBox error={raw.error} /> : <JsonView value={value} />}
    </Card>
  )
}

function TagsSidebar({ tags }: { tags: TagSummary[] }) {
  const { base } = useActive()
  if (!tags.length) return null
  return (
    <Card>
      <CardHeader title="Tags" />
      <div className="space-y-3 p-4">
        {tags.map((t) => (
          <div key={t.key}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium">{t.name}</span>
              <span className="text-zinc-500">{t.uniqueValues} valores</span>
            </div>
            <DistBar parts={t.topValues.map((v) => ({ label: v.value, value: v.count }))} />
            <div className="mt-1 space-y-0.5">
              {t.topValues.slice(0, 3).map((v) => (
                <Link
                  key={v.value}
                  to={`${base}/issues?query=${encodeURIComponent(`is:unresolved ${t.key}:"${v.value}"`)}`}
                  className="flex justify-between text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  <span className="truncate font-mono">{v.value}</span>
                  <span className="tabular-nums">{Math.round((v.count / Math.max(1, t.totalValues)) * 100)}%</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function TagsFull({ tags }: { tags: TagSummary[] }) {
  if (!tags.length) return <Empty title="Sem tags" />
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tags.map((t) => (
        <Card key={t.key}>
          <CardHeader title={t.name} sub={`${t.uniqueValues} valores únicos · ${num(t.totalValues)} ocorrências`} />
          <ul className="space-y-2 p-4">
            {t.topValues.map((v) => {
              const p = (v.count / Math.max(1, t.totalValues)) * 100
              return (
                <li key={v.value} className="text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="truncate font-mono text-[12px]">{v.value}</span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {num(v.count)} · {p.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div className="h-full rounded-full bg-accent-500" style={{ width: `${p}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
    </div>
  )
}

export function EventsList({ path, onOpen }: { path: string; onOpen: (id: string) => void }) {
  const q = useInfiniteApi<Record<string, unknown>>(path)
  const events = q.data?.pages.flatMap((p) => p.data.map(normalizeEvent)) ?? []
  return (
    <Card className="overflow-hidden">
      {q.error ? <ErrorBox error={q.error} /> : null}
      {q.isLoading ? (
        <Loading />
      ) : !events.length ? (
        <Empty title="Nenhum evento" />
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {events.map((e) => {
            const tag = (k: string) => e.tags?.find((t) => t.key === k)?.value
            return (
              <li key={e.id}>
                <button onClick={() => onOpen(e.eventID)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                  <span className="w-40 shrink-0 text-xs text-zinc-500 tabular-nums">{fmtDate(e.dateCreated)}</span>
                  <span className="min-w-0 flex-1 truncate">{e.title || e.message}</span>
                  {tag('environment') && <Badge>{tag('environment')}</Badge>}
                  {tag('release') && <Badge tone="violet">{tag('release')}</Badge>}
                  {tag('user.email') || tag('user.id') ? (
                    <span className="hidden max-w-40 truncate text-xs text-zinc-500 md:block">{tag('user.email') ?? tag('user.id')}</span>
                  ) : null}
                  <span className="font-mono text-xs text-zinc-400">{e.eventID.slice(0, 8)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} />
    </Card>
  )
}

function Comments({ path, comments, loading }: { path: string; comments: Comment[]; loading: boolean }) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null)
  const add = useApiMutation<string>((t) => ({ path, method: 'POST', body: { data: { text: t } } }), {
    success: 'Comentário adicionado',
    onSuccess: () => setText(''),
  })
  const edit = useApiMutation<{ id: number; text: string }>(({ id, text }) => ({ path: `${path}${id}/`, method: 'PUT', body: { data: { text } } }), {
    success: 'Comentário atualizado',
    onSuccess: () => setEditing(null),
  })
  const del = useApiMutation<number>((id) => ({ path: `${path}${id}/`, method: 'DELETE' }), { success: 'Comentário removido' })
  return (
    <div className="max-w-3xl space-y-3">
      <Card className="p-3">
        <Textarea placeholder="Escreva um comentário… (markdown simples)" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex justify-end">
          <Button variant="primary" icon={<Send className="size-3.5" />} disabled={!text.trim()} loading={add.isPending} onClick={() => add.mutate(text)}>
            Comentar
          </Button>
        </div>
      </Card>
      {loading && <Loading />}
      {!loading && !comments.length && <Empty title="Sem comentários ainda" icon={<MessageSquare className="size-5" />} />}
      {comments.map((c) => (
        <Card key={c.id} className="p-4">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <Avatar name={c.user?.email} />
            <span className="font-medium">{c.user?.name || c.user?.email || 'alguém'}</span>
            <span className="text-xs text-zinc-500">{timeAgo(c.dateCreated)}</span>
            <div className="ml-auto flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEditing({ id: c.id, text: c.data.text })}>
                Editar
              </Button>
              <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => del.mutate(c.id)} confirmText="Remover?" />
            </div>
          </div>
          {editing?.id === c.id ? (
            <div>
              <Textarea value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
              <div className="mt-2 flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  Cancelar
                </Button>
                <Button size="sm" variant="primary" loading={edit.isPending} onClick={() => edit.mutate(editing)}>
                  Salvar
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm whitespace-pre-wrap">{c.data.text}</p>
          )}
        </Card>
      ))}
    </div>
  )
}

function Feedback({ reports }: { reports: UserReport[] }) {
  if (!reports.length)
    return (
      <Empty title="Nenhum feedback de usuário">
        Use o diálogo de feedback do SDK (showReportDialog) para coletar relatos de quem viu o erro.
      </Empty>
    )
  return (
    <div className="grid max-w-3xl gap-3">
      {reports.map((r) => (
        <Card key={r.id} className="p-4">
          <div className="mb-1 flex items-center gap-2 text-sm">
            <Avatar name={r.name || r.email} />
            <span className="font-medium">{r.name}</span>
            <span className="text-xs text-zinc-500">{r.email}</span>
            <span className="ml-auto text-xs text-zinc-500">{timeAgo(r.dateCreated)}</span>
          </div>
          <p className="text-sm whitespace-pre-wrap">{r.comments}</p>
          <div className="mt-2 font-mono text-[11px] text-zinc-400">evento {r.eventID}</div>
        </Card>
      ))}
    </div>
  )
}

function Hashes({ path, hashes, loading }: { path: string; hashes?: IssueHash[]; loading: boolean }) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const unmerge = useApiMutation<string[]>((ids) => ({ path, method: 'DELETE', query: { id: ids } }), {
    success: 'Hashes separados em novas issues',
    onSuccess: () => setSel(new Set()),
  })
  if (loading) return <Loading />
  if (!hashes?.length) return <Empty title="Nenhum hash" />
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Fingerprint className="size-4" /> Fingerprints agrupados nesta issue
          </span>
        }
        sub="Selecione hashes para desfazer a mesclagem (unmerge)."
        actions={
          <ConfirmButton size="sm" disabled={!sel.size || sel.size === hashes.length} onConfirm={() => unmerge.mutate([...sel])} confirmText="Separar?">
            Separar {sel.size || ''}
          </ConfirmButton>
        }
      />
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
        {hashes.map((h) => (
          <li key={h.id} className={cn('flex items-center gap-3 px-4 py-2.5 text-sm', sel.has(h.id) && 'bg-accent-500/5')}>
            <input
              type="checkbox"
              className="accent-accent-600"
              checked={sel.has(h.id)}
              onChange={() => {
                const n = new Set(sel)
                if (n.has(h.id)) n.delete(h.id)
                else n.add(h.id)
                setSel(n)
              }}
            />
            <span className="font-mono text-xs">{h.id}</span>
            <span className="min-w-0 flex-1 truncate text-zinc-500">{h.latestEvent?.title}</span>
            <span className="text-xs text-zinc-500">{h.latestEvent ? timeAgo(h.latestEvent.dateCreated) : ''}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
