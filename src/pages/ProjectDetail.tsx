import { ArrowLeft, Bell, Key, Plus, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EventView } from '../components/EventView'
import { IssueList } from '../components/IssueList'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmButton,
  CopyButton,
  Empty,
  ErrorBox,
  Field,
  Input,
  JsonView,
  LoadMore,
  Loading,
  Modal,
  PageHeader,
  Select,
  StateTabs,
  Table,
  Td,
  Th,
  Toggle,
} from '../components/ui'
import { useActive, useApi, useApiMutation, useInfiniteApi } from '../lib/conn'
import { fmtDate, timeAgo } from '../lib/format'
import {
  normalizeEvent,
  type AlertRecipient,
  type Environment,
  type GTEvent,
  type Project,
  type ProjectAlert,
  type ProjectKey,
  type Release,
  type Team,
} from '../lib/types'
import { PLATFORMS, PlatformIcon } from './Projects'

type Tab = 'issues' | 'events' | 'releases' | 'alerts' | 'keys' | 'environments' | 'teams' | 'settings'

export function ProjectDetailPage() {
  const { slug } = useParams()
  const { org, base } = useActive()
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') ?? 'issues') as Tab
  const setTab = (t: Tab) => setSp(t === 'issues' ? {} : { tab: t }, { replace: true })
  const pp = `/api/0/projects/${org}/${slug}`
  const project = useApi<Project>(`${pp}/`)
  if (project.error) return <ErrorBox error={project.error} />
  if (!project.data) return <Loading />
  const p = project.data.data
  return (
    <div className="animate-in">
      <Link to={`${base}/projects`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Projetos
      </Link>
      <PageHeader icon={<PlatformIcon platform={p.platform} />} title={p.name} sub={`${p.platform ?? 'sem plataforma'} · criado ${timeAgo(p.dateCreated)}`} />
      <StateTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'issues', label: 'Issues' },
          { id: 'events', label: 'Eventos' },
          { id: 'releases', label: 'Releases' },
          { id: 'alerts', label: 'Alertas' },
          { id: 'keys', label: 'Chaves / DSN' },
          { id: 'environments', label: 'Ambientes' },
          { id: 'teams', label: 'Times' },
          { id: 'settings', label: 'Configurações' },
        ]}
      />
      {tab === 'issues' && <IssueList projectId={p.id} projectSlug={p.slug} />}
      {tab === 'events' && <ProjectEvents pp={pp} />}
      {tab === 'releases' && <ProjectReleases pp={pp} />}
      {tab === 'alerts' && <Alerts pp={pp} />}
      {tab === 'keys' && <Keys pp={pp} platform={p.platform} />}
      {tab === 'environments' && <Environments pp={pp} />}
      {tab === 'teams' && <ProjectTeams pp={pp} />}
      {tab === 'settings' && <ProjectSettings pp={pp} project={p} />}
    </div>
  )
}

function ProjectEvents({ pp }: { pp: string }) {
  const q = useInfiniteApi<Record<string, unknown>>(`${pp}/events/`)
  const [open, setOpen] = useState<string | null>(null)
  const ev = useApi<GTEvent>(open ? `${pp}/events/${open}/` : null)
  const { base } = useActive()
  const events = q.data?.pages.flatMap((p) => p.data.map(normalizeEvent)) ?? []
  return (
    <Card className="overflow-hidden">
      {q.error ? <ErrorBox error={q.error} /> : null}
      {q.isLoading ? (
        <Loading />
      ) : !events.length ? (
        <Empty title="Nenhum evento recebido" />
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {events.map((e) => (
            <li key={e.id}>
              <button onClick={() => setOpen(e.eventID)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                <span className="w-40 shrink-0 text-xs text-zinc-500 tabular-nums">{fmtDate(e.dateCreated)}</span>
                <Badge tone={e.type === 'error' ? 'red' : 'zinc'}>{e.type}</Badge>
                <span className="min-w-0 flex-1 truncate">{e.title || e.message}</span>
                <span className="font-mono text-xs text-zinc-400">{e.eventID.slice(0, 8)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()} />
      <Modal
        wide
        open={!!open}
        onClose={() => setOpen(null)}
        title={ev.data?.data.title ?? 'Evento'}
        footer={
          ev.data?.data.groupID && (
            <Link to={`${base}/issues/${ev.data.data.groupID}/events/${ev.data.data.eventID}`}>
              <Button variant="primary">Abrir issue</Button>
            </Link>
          )
        }
      >
        {ev.isLoading ? <Loading /> : ev.data ? <EventView event={ev.data.data} /> : null}
      </Modal>
    </Card>
  )
}

function ProjectReleases({ pp }: { pp: string }) {
  const { base } = useActive()
  const rel = useApi<Release[]>(`${pp}/releases/`)
  const [version, setVersion] = useState('')
  const create = useApiMutation<void>(() => ({ path: `${pp}/releases/`, method: 'POST', body: { version } }), {
    success: 'Release criada',
    onSuccess: () => setVersion(''),
  })
  return (
    <Card>
      <CardHeader
        title="Releases do projeto"
        actions={
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (version) create.mutate()
            }}
          >
            <Input className="h-7 w-48 text-xs" placeholder="nova versão (ex: 1.2.0)" value={version} onChange={(e) => setVersion(e.target.value)} />
            <Button size="sm" variant="primary" icon={<Plus className="size-3.5" />} loading={create.isPending}>
              Criar
            </Button>
          </form>
        }
      />
      {rel.isLoading ? (
        <Loading />
      ) : !rel.data?.data.length ? (
        <Empty title="Nenhuma release" />
      ) : (
        <Table head={<><Th>Versão</Th><Th>Criada</Th><Th>Lançada</Th><Th>Deploys</Th><Th>Commits</Th></>}>
          {rel.data.data.map((r) => (
            <tr key={r.version} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
              <Td>
                <Link className="font-mono text-accent-600 hover:underline dark:text-accent-300" to={`${base}/releases/${encodeURIComponent(r.version)}`}>
                  {r.shortVersion}
                </Link>
              </Td>
              <Td className="text-zinc-500">{timeAgo(r.dateCreated)}</Td>
              <Td className="text-zinc-500">{r.dateReleased ? timeAgo(r.dateReleased) : '—'}</Td>
              <Td>{r.deployCount}</Td>
              <Td>{r.commitCount}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  )
}

const RECIPIENT_TYPES = [
  { id: 'email', label: 'E-mail (membros do projeto)' },
  { id: 'webhook', label: 'Webhook (Slack, Mattermost, Teams…)' },
  { id: 'discord', label: 'Discord' },
  { id: 'googlechat', label: 'Google Chat' },
]

function AlertForm({ initial, onSave, saving }: { initial?: ProjectAlert; onSave: (a: Omit<ProjectAlert, 'id'>) => void; saving: boolean }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [uptime, setUptime] = useState(initial?.uptime ?? false)
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1)
  const [timespan, setTimespan] = useState(initial?.timespanMinutes ?? 1)
  const [recipients, setRecipients] = useState<AlertRecipient[]>(initial?.alertRecipients ?? [{ recipientType: 'email', url: '' }])
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({ name, uptime, quantity, timespanMinutes: timespan, alertRecipients: recipients.map(({ recipientType, url }) => ({ recipientType, url })) })
      }}
    >
      <Field label="Nome">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Pico de erros" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quando houver ao menos (eventos)">
          <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
        </Field>
        <Field label="Em uma janela de (minutos)">
          <Input type="number" min={1} value={timespan} onChange={(e) => setTimespan(Number(e.target.value))} />
        </Field>
      </div>
      <Toggle checked={uptime} onChange={setUptime} label="Também alertar quando monitores de uptime deste projeto caírem" />
      <div className="space-y-2">
        <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Destinatários</div>
        {recipients.map((r, i) => (
          <div key={i} className="flex gap-2">
            <Select
              className="w-56"
              value={r.recipientType}
              onChange={(e) => setRecipients(recipients.map((x, j) => (j === i ? { ...x, recipientType: e.target.value } : x)))}
            >
              {RECIPIENT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
            {r.recipientType !== 'email' && (
              <Input
                placeholder="https://hooks…"
                value={r.url}
                onChange={(e) => setRecipients(recipients.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
              />
            )}
            <Button type="button" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => setRecipients(recipients.filter((_, j) => j !== i))} />
          </div>
        ))}
        <Button type="button" size="sm" variant="ghost" icon={<Plus className="size-3.5" />} onClick={() => setRecipients([...recipients, { recipientType: 'webhook', url: '' }])}>
          Adicionar destinatário
        </Button>
      </div>
      <div className="flex justify-end">
        <Button variant="primary" loading={saving}>
          Salvar alerta
        </Button>
      </div>
    </form>
  )
}

function Alerts({ pp }: { pp: string }) {
  const alerts = useApi<ProjectAlert[]>(`${pp}/alerts/`)
  const [editing, setEditing] = useState<ProjectAlert | 'new' | null>(null)
  const save = useApiMutation<Omit<ProjectAlert, 'id'>>(
    (body) => (editing && editing !== 'new' ? { path: `${pp}/alerts/${editing.id}/`, method: 'PUT', body } : { path: `${pp}/alerts/`, method: 'POST', body }),
    { success: 'Alerta salvo', onSuccess: () => setEditing(null) },
  )
  const del = useApiMutation<number>((id) => ({ path: `${pp}/alerts/${id}/`, method: 'DELETE' }), { success: 'Alerta removido' })
  const test = useApiMutation<number>((id) => ({ path: `${pp}/alerts/${id}/test/`, method: 'POST' }), { success: 'Notificação de teste enviada' })
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Bell className="size-4" /> Regras de alerta
          </span>
        }
        actions={
          <Button size="sm" variant="primary" icon={<Plus className="size-3.5" />} onClick={() => setEditing('new')}>
            Novo alerta
          </Button>
        }
      />
      {alerts.error ? <ErrorBox error={alerts.error} /> : null}
      {alerts.isLoading ? (
        <Loading />
      ) : !alerts.data?.data.length ? (
        <Empty title="Nenhum alerta configurado">Crie um alerta para ser avisado por e-mail ou webhook quando um erro disparar.</Empty>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {alerts.data.data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.name || `Alerta #${a.id}`}</div>
                <div className="text-xs text-zinc-500">
                  ≥ {a.quantity} eventos em {a.timespanMinutes} min {a.uptime && '· inclui uptime'}
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {a.alertRecipients.map((r, i) => (
                  <Badge key={i} tone="blue">
                    {r.recipientType}
                  </Badge>
                ))}
              </div>
              <Button size="sm" variant="ghost" icon={<Send className="size-3.5" />} onClick={() => test.mutate(a.id)}>
                Testar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>
                Editar
              </Button>
              <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => del.mutate(a.id)} confirmText="Remover?" />
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Novo alerta' : 'Editar alerta'}>
        {editing && <AlertForm initial={editing === 'new' ? undefined : editing} onSave={(a) => save.mutate(a)} saving={save.isPending} />}
      </Modal>
    </Card>
  )
}

function snippet(platform: string | null, dsn: string) {
  const p = (platform ?? '').split('-')[0]
  if (p === 'python')
    return `import sentry_sdk\n\nsentry_sdk.init(\n    dsn="${dsn}",\n    traces_sample_rate=0.1,\n    enable_logs=True,\n)`
  if (p === 'javascript' || p === 'react' || p === 'node')
    return `import * as Sentry from "@sentry/${p === 'node' ? 'node' : 'browser'}";\n\nSentry.init({\n  dsn: "${dsn}",\n  tracesSampleRate: 0.1,\n});`
  if (p === 'php') return `\\Sentry\\init(['dsn' => '${dsn}']);`
  if (p === 'ruby') return `Sentry.init do |config|\n  config.dsn = '${dsn}'\nend`
  if (p === 'go') return `sentry.Init(sentry.ClientOptions{\n    Dsn: "${dsn}",\n})`
  if (p === 'csharp' || p === 'dotnet') return `SentrySdk.Init(o => {\n    o.Dsn = "${dsn}";\n});`
  return `SENTRY_DSN=${dsn}`
}

function Keys({ pp, platform }: { pp: string; platform: string | null }) {
  const keys = useApi<ProjectKey[]>(`${pp}/keys/`)
  const [name, setName] = useState('')
  const create = useApiMutation<void>(() => ({ path: `${pp}/keys/`, method: 'POST', body: { name: name || null } }), {
    success: 'Chave criada',
    onSuccess: () => setName(''),
  })
  const update = useApiMutation<{ id: string; body: unknown }>(({ id, body }) => ({ path: `${pp}/keys/${id}/`, method: 'PUT', body }), { success: 'Chave atualizada' })
  const del = useApiMutation<string>((id) => ({ path: `${pp}/keys/${id}/`, method: 'DELETE' }), { success: 'Chave removida' })
  const [inspect, setInspect] = useState<string | null>(null)
  const keyDetail = useApi<ProjectKey>(inspect ? `${pp}/keys/${inspect}/` : null)
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <Key className="size-4 text-zinc-400" />
        <span className="text-sm font-medium">Nova chave (DSN)</span>
        <Input className="h-7 w-56 text-xs" placeholder="nome opcional" value={name} onChange={(e) => setName(e.target.value)} />
        <Button size="sm" variant="primary" loading={create.isPending} onClick={() => create.mutate()} icon={<Plus className="size-3.5" />}>
          Criar
        </Button>
      </Card>
      {keys.isLoading && <Loading />}
      <Modal wide open={!!inspect} onClose={() => setInspect(null)} title="Chave">
        {keyDetail.isLoading ? <Loading /> : <JsonView value={keyDetail.data?.data} />}
      </Modal>
      {keys.data?.data.map((k) => (
        <Card key={k.id}>
          <CardHeader
            title={k.name || k.label || 'Chave padrão'}
            sub={`criada ${timeAgo(k.dateCreated)}`}
            actions={
              <>
                <Button size="sm" variant="ghost" onClick={() => setInspect(k.id)}>
                  JSON
                </Button>
                <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => del.mutate(k.id)} confirmText="Revogar?" />
              </>
            }
          />
          <div className="space-y-3 p-4">
            {[
              ['DSN', k.dsn.public],
              ['Endpoint CSP / security', k.dsn.security],
              ['Chave pública', k.public],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="mb-1 text-xs text-zinc-500">{l}</div>
                <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[12px] dark:border-zinc-800 dark:bg-zinc-950">
                  <span className="min-w-0 flex-1 truncate">{v}</span>
                  <CopyButton text={v} />
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Rate limit (eventos)">
                <Input
                  type="number"
                  className="w-32"
                  defaultValue={k.rateLimit?.count ?? ''}
                  placeholder="sem limite"
                  onBlur={(e) => {
                    const count = Number(e.target.value)
                    update.mutate({ id: k.id, body: { name: k.name, rateLimit: count ? { count, window: k.rateLimit?.window ?? 60 } : null } })
                  }}
                />
              </Field>
              <Field label="Janela (segundos)">
                <Input
                  type="number"
                  className="w-32"
                  defaultValue={k.rateLimit?.window ?? 60}
                  onBlur={(e) => k.rateLimit && update.mutate({ id: k.id, body: { name: k.name, rateLimit: { count: k.rateLimit.count, window: Number(e.target.value) } } })}
                />
              </Field>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
                Configuração do SDK <CopyButton text={snippet(platform, k.dsn.public)} />
              </div>
              <pre className="overflow-x-auto rounded-md bg-zinc-950 p-3 font-mono text-[12px] text-zinc-100">{snippet(platform, k.dsn.public)}</pre>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

function Environments({ pp }: { pp: string }) {
  const envs = useApi<Environment[]>(`${pp}/environments/`, { visibility: 'all' })
  const update = useApiMutation<Environment>((e) => ({ path: `${pp}/environments/${encodeURIComponent(e.name)}/`, method: 'PUT', body: { name: e.name, isHidden: !e.isHidden } }), {
    success: 'Ambiente atualizado',
  })
  return (
    <Card>
      <CardHeader title="Ambientes" sub="Ambientes ocultos somem dos filtros, mas os eventos continuam sendo recebidos." />
      {envs.isLoading ? (
        <Loading />
      ) : !envs.data?.data.length ? (
        <Empty title="Nenhum ambiente ainda" />
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {envs.data.data.map((e) => (
            <li key={e.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="font-mono">{e.name}</span>
              <Toggle checked={!e.isHidden} onChange={() => update.mutate(e)} label={e.isHidden ? 'oculto' : 'visível'} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ProjectTeams({ pp }: { pp: string }) {
  const { org } = useActive()
  const teams = useApi<Team[]>(`${pp}/teams/`)
  const all = useApi<Team[]>(`/api/0/organizations/${org}/teams/`)
  const [add, setAdd] = useState('')
  const link = useApiMutation<{ slug: string; method: string }>(({ slug, method }) => ({ path: `${pp}/teams/${slug}/`, method }), { success: 'Times atualizados' })
  const current = new Set(teams.data?.data.map((t) => t.slug))
  return (
    <Card>
      <CardHeader
        title="Times com acesso"
        actions={
          <div className="flex gap-2">
            <Select className="h-7 w-44 text-xs" value={add} onChange={(e) => setAdd(e.target.value)}>
              <option value="">Adicionar time…</option>
              {all.data?.data
                .filter((t) => !current.has(t.slug))
                .map((t) => (
                  <option key={t.id} value={t.slug}>
                    #{t.slug}
                  </option>
                ))}
            </Select>
            <Button size="sm" variant="primary" disabled={!add} onClick={() => (link.mutate({ slug: add, method: 'POST' }), setAdd(''))}>
              Adicionar
            </Button>
          </div>
        }
      />
      {!teams.data?.data.length ? (
        <Empty title="Nenhum time" />
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {teams.data.data.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="font-medium">#{t.slug}</span>
              <span className="text-xs text-zinc-500">{t.memberCount} membros</span>
              <ConfirmButton className="ml-auto" size="sm" variant="ghost" onConfirm={() => link.mutate({ slug: t.slug, method: 'DELETE' })} confirmText="Remover?">
                Remover
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ProjectSettings({ pp, project }: { pp: string; project: Project }) {
  const { base } = useActive()
  const nav = useNavigate()
  const [name, setName] = useState(project.name)
  const [slug, setSlug] = useState(project.slug)
  const [platform, setPlatform] = useState(project.platform ?? '')
  const [throttle, setThrottle] = useState(project.eventThrottleRate ?? 0)
  const save = useApiMutation<void, Project>(
    () => ({ path: `${pp}/`, method: 'PUT', body: { name, slug, platform: platform || null, eventThrottleRate: throttle } }),
    { success: 'Projeto salvo', onSuccess: (p) => p.slug !== project.slug && nav(`${base}/projects/${p.slug}?tab=settings`, { replace: true }) },
  )
  const del = useApiMutation<void>(() => ({ path: `${pp}/`, method: 'DELETE' }), { success: 'Projeto excluído', onSuccess: () => nav(`${base}/projects`) })
  return (
    <div className="grid max-w-2xl gap-4">
      <Card>
        <CardHeader title="Geral" />
        <form
          className="space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <Field label="Nome">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Slug" hint="Muda as URLs e o identificador usado pelo sentry-cli.">
            <Input value={slug} onChange={(e) => setSlug(e.target.value)} className="font-mono" />
          </Field>
          <Field label="Plataforma">
            <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="">—</option>
              {[...new Set([...(project.platform ? [project.platform] : []), ...PLATFORMS])].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Throttle de eventos (%)" hint="Descarta esta porcentagem de eventos recebidos. 0 = aceita tudo.">
            <Input type="number" min={0} max={100} value={throttle} onChange={(e) => setThrottle(Number(e.target.value))} />
          </Field>
          <div className="flex justify-end">
            <Button variant="primary" loading={save.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      </Card>
      <Card className="border-rose-500/30">
        <CardHeader title={<span className="text-rose-600 dark:text-rose-400">Zona de perigo</span>} />
        <div className="flex items-center justify-between gap-3 p-4 text-sm">
          <span className="text-zinc-500">Excluir o projeto apaga todas as issues e eventos dele.</span>
          <ConfirmButton icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Excluir definitivamente?">
            Excluir projeto
          </ConfirmButton>
        </div>
      </Card>
    </div>
  )
}
