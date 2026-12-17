import { Activity, ArrowLeft, Globe, HeartPulse, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LineChart } from '../components/charts'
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
  KV,
  Loading,
  Modal,
  PageHeader,
  Pager,
  Segmented,
  Select,
  Stat,
  StateTabs,
  Toggle,
  cn,
} from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { fmtDate, ms, timeAgo } from '../lib/format'
import type { Monitor, MonitorCheck, Project, StatusPage } from '../lib/types'

const TYPES = ['GET', 'POST', 'Ping', 'SSL', 'TCP Port', 'Heartbeat']
export const REASONS: Record<number, string> = {
  0: 'Desconhecido',
  1: 'Timeout',
  2: 'Status HTTP inesperado',
  3: 'Conteúdo esperado não encontrado',
  4: 'Erro de SSL',
  5: 'Erro de rede',
}

function StatusDot({ up, className }: { up: boolean | null; className?: string }) {
  return (
    <span className={cn('relative inline-flex size-3', className)}>
      {up === false && <span className="absolute inset-0 animate-ping rounded-full bg-rose-500/60" />}
      <span className={cn('relative size-3 rounded-full', up == null ? 'bg-zinc-400' : up ? 'bg-emerald-500' : 'bg-rose-500')} />
    </span>
  )
}

function CheckStrip({ checks, n = 40 }: { checks: MonitorCheck[]; n?: number }) {
  const list = [...checks].slice(0, n).reverse()
  const pad = Math.max(0, n - list.length)
  return (
    <div className="flex h-7 gap-[2px]">
      {Array.from({ length: pad }).map((_, i) => (
        <span key={`p${i}`} className="flex-1 rounded-sm bg-zinc-100 dark:bg-zinc-800" />
      ))}
      {list.map((c, i) => (
        <span
          key={i}
          title={`${fmtDate(c.startCheck)} · ${c.isUp ? 'no ar' : REASONS[c.reason ?? 0]}${c.responseTime != null ? ` · ${ms(c.responseTime)}` : ''}`}
          className={cn('flex-1 rounded-sm', c.isUp ? 'bg-emerald-500/80' : 'bg-rose-500')}
        />
      ))}
    </div>
  )
}

export function MonitorForm({ initial, onDone }: { initial?: Monitor; onDone: () => void }) {
  const { org } = useActive()
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const [m, setM] = useState({
    name: initial?.name ?? '',
    monitorType: initial?.monitorType ?? 'GET',
    url: initial?.url ?? '',
    expectedStatus: initial?.expectedStatus ?? 200,
    expectedBody: initial?.expectedBody ?? '',
    interval: initial?.interval ?? 60,
    timeout: initial?.timeout ?? 20,
    confirmationThreshold: initial?.confirmationThreshold ?? 1,
    project: initial?.projectID ? String(initial.projectID) : '',
  })
  const set = (patch: Partial<typeof m>) => setM({ ...m, ...patch })
  const save = useApiMutation<void>(
    () => ({
      path: initial ? `/api/0/organizations/${org}/monitors/${initial.id}/` : `/api/0/organizations/${org}/monitors/`,
      method: initial ? 'PUT' : 'POST',
      body: {
        ...m,
        url: m.monitorType === 'Heartbeat' ? null : m.url,
        expectedStatus: ['GET', 'POST'].includes(m.monitorType) ? m.expectedStatus : null,
        project: m.project || null,
      },
    }),
    { success: 'Monitor salvo', onSuccess: onDone },
  )
  const isHttp = ['GET', 'POST', 'Ping'].includes(m.monitorType)
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome">
          <Input required value={m.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Tipo">
          <Select value={m.monitorType} onChange={(e) => set({ monitorType: e.target.value })}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </div>
      {m.monitorType !== 'Heartbeat' ? (
        <Field label={m.monitorType === 'TCP Port' ? 'Host:porta' : 'URL'}>
          <Input required value={m.url} onChange={(e) => set({ url: e.target.value })} placeholder={m.monitorType === 'TCP Port' ? 'db.example.com:5432' : 'https://…'} />
        </Field>
      ) : (
        <p className="rounded-md bg-accent-500/5 p-2 text-xs text-zinc-600 dark:text-zinc-400">
          Heartbeat: seu cron/job faz um POST na URL gerada; se ficar sem sinal por mais que o intervalo, o monitor cai.
        </p>
      )}
      {isHttp && m.monitorType !== 'Ping' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status esperado">
            <Input type="number" value={m.expectedStatus ?? ''} onChange={(e) => set({ expectedStatus: Number(e.target.value) })} />
          </Field>
          <Field label="Corpo deve conter">
            <Input value={m.expectedBody} onChange={(e) => set({ expectedBody: e.target.value })} placeholder="opcional" />
          </Field>
        </div>
      )}
      <div className="grid grid-cols-3 gap-3">
        <Field label="Intervalo (s)">
          <Input type="number" min={1} value={m.interval} onChange={(e) => set({ interval: Number(e.target.value) })} />
        </Field>
        <Field label="Timeout (s)">
          <Input type="number" min={1} value={m.timeout ?? ''} onChange={(e) => set({ timeout: Number(e.target.value) })} />
        </Field>
        <Field label="Falhas p/ alertar">
          <Input type="number" min={1} value={m.confirmationThreshold} onChange={(e) => set({ confirmationThreshold: Number(e.target.value) })} />
        </Field>
      </div>
      <Field label="Projeto (usa os alertas de uptime dele)">
        <Select value={m.project} onChange={(e) => set({ project: e.target.value })}>
          <option value="">Nenhum</option>
          {projects.data?.data.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex justify-end">
        <Button variant="primary" loading={save.isPending}>
          Salvar monitor
        </Button>
      </div>
    </form>
  )
}

export function UptimePage() {
  const { org, base } = useActive()
  const [tab, setTab] = useState<'monitors' | 'status'>('monitors')
  const monitors = useApi<Monitor[]>(`/api/0/organizations/${org}/monitors/`, undefined, { refetchInterval: 30_000 })
  const [creating, setCreating] = useState(false)
  const list = monitors.data?.data ?? []
  const down = list.filter((m) => m.isUp === false).length
  return (
    <div className="animate-in">
      <PageHeader
        icon={<Activity className="size-5" />}
        title="Uptime"
        sub={list.length ? (down ? `${down} de ${list.length} fora do ar` : `Todos os ${list.length} monitores no ar`) : 'Monitore sites, APIs, portas, certificados e cron jobs'}
        actions={
          tab === 'monitors' && (
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Novo monitor
            </Button>
          )
        }
      />
      <StateTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'monitors', label: 'Monitores' },
          { id: 'status', label: 'Status pages' },
        ]}
      />
      {tab === 'monitors' &&
        (monitors.error ? (
          <ErrorBox error={monitors.error} />
        ) : monitors.isLoading ? (
          <Loading />
        ) : !list.length ? (
          <Empty title="Nenhum monitor" />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {list.map((m) => {
              const last = m.checks[0]
              return (
                <Link key={m.id} to={`${base}/uptime/${m.id}`}>
                  <Card className="p-4 transition hover:border-accent-400/60">
                    <div className="mb-3 flex items-center gap-3">
                      <StatusDot up={m.isUp} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{m.name}</div>
                        <div className="truncate font-mono text-xs text-zinc-500">{m.url ?? m.heartbeatEndpoint ?? m.monitorType}</div>
                      </div>
                      <Badge>{m.monitorType}</Badge>
                    </div>
                    <CheckStrip checks={m.checks} />
                    <div className="mt-2 flex justify-between text-xs text-zinc-500">
                      <span>
                        {m.isUp == null ? 'aguardando checagem' : m.isUp ? 'no ar' : `fora: ${REASONS[last?.reason ?? 0]}`}
                        {m.lastChange && ` · desde ${timeAgo(m.lastChange)}`}
                      </span>
                      <span>a cada {m.interval}s</span>
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        ))}
      {tab === 'status' && <StatusPages monitors={list} />}
      <Modal open={creating} onClose={() => setCreating(false)} title="Novo monitor">
        <MonitorForm onDone={() => setCreating(false)} />
      </Modal>
    </div>
  )
}

function StatusPages({ monitors }: { monitors: Monitor[] }) {
  const { org, conn } = useActive()
  const pages = useApi<StatusPage[]>(`/api/0/organizations/${org}/status-pages/`)
  const [name, setName] = useState('')
  const [isPublic, setPublic] = useState(true)
  const create = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/status-pages/`, method: 'POST', body: { name, isPublic } }), {
    success: 'Status page criada',
    onSuccess: () => setName(''),
  })
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-3 p-3">
        <Globe className="size-4 text-zinc-400" />
        <Input className="h-7 w-64 text-xs" placeholder="Nome da status page" value={name} onChange={(e) => setName(e.target.value)} />
        <Toggle checked={isPublic} onChange={setPublic} label="Pública" />
        <Button size="sm" variant="primary" disabled={!name} loading={create.isPending} onClick={() => create.mutate()}>
          Criar
        </Button>
      </Card>
      {pages.isLoading ? (
        <Loading />
      ) : !pages.data?.data.length ? (
        <Empty title="Nenhuma status page">
          Status pages mostram publicamente o estado dos seus monitores. A associação de monitores é feita no GlitchTip ({monitors.length} monitores disponíveis).
        </Empty>
      ) : (
        pages.data.data.map((p) => {
          const url = `${conn?.url}/${org}/status/${p.slug}/`
          return (
            <Card key={p.slug}>
              <CardHeader
                title={p.name}
                sub={
                  <span className="flex items-center gap-1 font-mono">
                    {url} <CopyButton text={url} />
                  </span>
                }
                actions={<Badge tone={p.isPublic ? 'green' : 'zinc'}>{p.isPublic ? 'pública' : 'privada'}</Badge>}
              />
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {(p.monitors ?? []).map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <StatusDot up={m.isUp} />
                    {m.name}
                  </li>
                ))}
                {!p.monitors?.length && <li className="px-4 py-3 text-xs text-zinc-500">Sem monitores associados</li>}
              </ul>
            </Card>
          )
        })
      )}
    </div>
  )
}

export function MonitorDetailPage() {
  const { monitorId } = useParams()
  const { org, base } = useActive()
  const nav = useNavigate()
  const mp = `/api/0/organizations/${org}/monitors/${monitorId}`
  const monitor = useApi<Monitor>(`${mp}/`, undefined, { refetchInterval: 30_000 })
  const [onlyChanges, setOnlyChanges] = useState<'all' | 'changes'>('all')
  const [cursor, setCursor] = useState<string | undefined>()
  const checks = useApi<MonitorCheck[]>(`${mp}/checks/`, { is_change: onlyChanges === 'changes' ? true : undefined, cursor, limit: 50 })
  const [editing, setEditing] = useState(false)
  const del = useApiMutation<void>(() => ({ path: `${mp}/`, method: 'DELETE' }), { success: 'Monitor removido', onSuccess: () => nav(`${base}/uptime`) })
  if (monitor.error) return <ErrorBox error={monitor.error} />
  if (!monitor.data) return <Loading />
  const m = monitor.data.data
  const cl = checks.data?.data ?? []
  const withTime = m.checks.filter((c) => c.responseTime != null)
  const avg = withTime.length ? withTime.reduce((a, c) => a + (c.responseTime ?? 0), 0) / withTime.length : null
  const upPct = m.checks.length ? (m.checks.filter((c) => c.isUp).length / m.checks.length) * 100 : null
  return (
    <div className="animate-in">
      <Link to={`${base}/uptime`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Uptime
      </Link>
      <PageHeader
        icon={<StatusDot up={m.isUp} />}
        title={m.name}
        sub={<span className="font-mono">{m.url ?? m.monitorType}</span>}
        actions={
          <>
            <Button icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Editar
            </Button>
            <ConfirmButton variant="ghost" icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Remover monitor?" />
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Estado" value={m.isUp == null ? '—' : m.isUp ? 'No ar' : 'Fora do ar'} tone={m.isUp === false ? 'red' : m.isUp ? 'green' : undefined} sub={m.lastChange ? `desde ${timeAgo(m.lastChange)}` : undefined} />
        <Stat label="Disponibilidade (checagens recentes)" value={upPct == null ? '—' : `${upPct.toFixed(1)}%`} />
        <Stat label="Tempo médio de resposta" value={ms(avg)} />
        <Stat label="Intervalo" value={`${m.interval}s`} sub={`timeout ${m.timeout ?? '—'}s · ${m.confirmationThreshold} falha(s)`} />
      </div>
      {m.monitorType === 'Heartbeat' && m.heartbeatEndpoint && (
        <Card className="mb-4 p-4">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium">
            <HeartPulse className="size-4 text-rose-500" /> URL de heartbeat
          </div>
          <div className="flex items-center gap-2 rounded-md bg-zinc-50 px-2.5 py-1.5 font-mono text-[12px] dark:bg-zinc-950">
            <span className="flex-1 truncate">{m.heartbeatEndpoint}</span>
            <CopyButton text={m.heartbeatEndpoint} />
          </div>
          <pre className="mt-2 rounded-md bg-zinc-950 p-2 font-mono text-[12px] text-zinc-100">curl -X POST {m.heartbeatEndpoint}</pre>
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Tempo de resposta" />
          <div className="p-4">
            <LineChart
              series={[{ name: 'resposta', color: '#10b981', points: withTime.map((c) => ({ t: new Date(c.startCheck).getTime(), v: c.responseTime ?? 0 })) }]}
              format={(v) => ms(v)}
            />
            <div className="mt-3">
              <CheckStrip checks={m.checks} n={60} />
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Configuração" />
          <KV
            rows={[
              ['tipo', m.monitorType],
              ['url', m.url],
              ['status esperado', m.expectedStatus],
              ['corpo esperado', m.expectedBody || '—'],
              ['projeto', m.projectName],
              ['ambiente', m.envName],
              ['criado', fmtDate(m.created)],
            ]}
          />
        </Card>
      </div>
      <Card className="mt-4 overflow-hidden">
        <CardHeader
          title="Histórico de checagens"
          actions={
            <Segmented
              size="sm"
              value={onlyChanges}
              onChange={(v) => (setOnlyChanges(v), setCursor(undefined))}
              options={[
                { id: 'all', label: 'Todas' },
                { id: 'changes', label: 'Só mudanças' },
              ]}
            />
          }
        />
        {checks.isLoading ? (
          <Loading />
        ) : !cl.length ? (
          <Empty title="Sem checagens" />
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {cl.map((c, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-2 text-sm">
                <StatusDot up={c.isUp} className="scale-75" />
                <span className="w-44 text-xs text-zinc-500 tabular-nums">{fmtDate(c.startCheck)}</span>
                <span className="flex-1">{c.isUp ? 'No ar' : REASONS[c.reason ?? 0]}</span>
                <span className="text-xs tabular-nums">{ms(c.responseTime)}</span>
              </li>
            ))}
          </ul>
        )}
        <Pager prev={checks.data?.prev} next={checks.data?.next} onPrev={() => setCursor(checks.data?.prev)} onNext={() => setCursor(checks.data?.next)} />
      </Card>
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar monitor">
        <MonitorForm initial={m} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  )
}
