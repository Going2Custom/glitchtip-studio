import { Code2, Lock, Play, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, CopyButton, ErrorBox, Input, JsonView, Loading, PageHeader, Segmented, Textarea, cn } from '../components/ui'
import { apiRequest, ApiError, buildQuery, type Query } from '../lib/api'
import { useActive, useApi, useConn } from '../lib/conn'

interface OApiParam {
  name: string
  in: 'path' | 'query' | 'header'
  required?: boolean
  schema?: Record<string, unknown>
  description?: string
}
interface OApiOp {
  operationId?: string
  summary?: string
  description?: string
  tags?: string[]
  parameters?: OApiParam[]
  requestBody?: { content: Record<string, { schema: Record<string, unknown> }> }
  security?: Record<string, unknown>[]
}
interface OpenApi {
  info: { title: string; version: string }
  paths: Record<string, Record<string, OApiOp>>
  components: { schemas: Record<string, Record<string, unknown>> }
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete']
const METHOD_TONE: Record<string, 'blue' | 'green' | 'amber' | 'red' | 'violet'> = {
  get: 'blue',
  post: 'green',
  put: 'amber',
  patch: 'amber',
  delete: 'red',
}

/** Endpoints that have a dedicated screen in GlitchTip Studio (path template + method). */
const COVERED: [string, string][] = [
  ['get', '/api/settings/'], ['get', '/api/0/'], ['get', '/api/0/api-tokens/'], ['post', '/api/0/api-tokens/'], ['delete', '/api/0/api-tokens/{token_id}/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/alerts/'], ['post', '/api/0/projects/{organization_slug}/{project_slug}/alerts/'],
  ['put', '/api/0/projects/{organization_slug}/{project_slug}/alerts/{alert_id}/'], ['delete', '/api/0/projects/{organization_slug}/{project_slug}/alerts/{alert_id}/'],
  ['post', '/api/0/projects/{organization_slug}/{project_slug}/alerts/{alert_id}/test/'],
  ['get', '/api/0/organizations/{organization_slug}/environments/'], ['get', '/api/0/projects/{organization_slug}/{project_slug}/environments/'],
  ['put', '/api/0/projects/{organization_slug}/{project_slug}/environments/{name}/'], ['post', '/api/0/import/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/comments/'], ['post', '/api/0/organizations/{organization_slug}/issues/{issue_id}/comments/'],
  ['put', '/api/0/organizations/{organization_slug}/issues/{issue_id}/comments/{comment_id}/'], ['delete', '/api/0/organizations/{organization_slug}/issues/{issue_id}/comments/{comment_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/events/'], ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/events/latest/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/events/{event_id}/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/events/'], ['get', '/api/0/projects/{organization_slug}/{project_slug}/events/{event_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/'], ['put', '/api/0/organizations/{organization_slug}/issues/{issue_id}/'],
  ['delete', '/api/0/organizations/{organization_slug}/issues/{issue_id}/'], ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/commits/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/'], ['put', '/api/0/organizations/{organization_slug}/issues/'], ['delete', '/api/0/organizations/{organization_slug}/issues/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/tags/'], ['get', '/api/0/organizations/{organization_slug}/issues-stats/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/user-reports/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/hashes/'], ['delete', '/api/0/organizations/{organization_slug}/issues/{issue_id}/hashes/'],
  ['get', '/api/0/organizations/{organization_slug}/logs/'], ['get', '/api/0/organizations/{organization_slug}/logs/{log_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/logs/stats/'], ['get', '/api/0/organizations/{organization_slug}/logs/resources/'],
  ['get', '/api/0/organizations/'], ['post', '/api/0/organizations/'], ['get', '/api/0/organizations/{organization_slug}/'],
  ['put', '/api/0/organizations/{organization_slug}/'], ['delete', '/api/0/organizations/{organization_slug}/'],
  ['get', '/api/0/organizations/{organization_slug}/members/'], ['post', '/api/0/organizations/{organization_slug}/members/'],
  ['get', '/api/0/teams/{organization_slug}/{team_slug}/members/'], ['put', '/api/0/organizations/{organization_slug}/members/{member_id}/'],
  ['delete', '/api/0/organizations/{organization_slug}/members/{member_id}/'], ['post', '/api/0/organizations/{organization_slug}/members/{member_id}/set_owner/'],
  ['get', '/api/0/organizations/{organization_slug}/social-apps/'], ['post', '/api/0/organizations/{organization_slug}/social-apps/'],
  ['delete', '/api/0/organizations/{organization_slug}/social-apps/{social_app_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/transaction-groups/'], ['get', '/api/0/organizations/{organization_slug}/transaction-groups/{id}/'],
  ['get', '/api/0/organizations/{organization_slug}/transaction-groups/{id}/spans/'], ['get', '/api/0/organizations/{organization_slug}/span-groups/'],
  ['get', '/api/0/organizations/{organization_slug}/n-plus-one/'], ['get', '/api/0/organizations/{organization_slug}/transaction-groups/{id}/trend/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/'], ['put', '/api/0/projects/{organization_slug}/{project_slug}/'],
  ['delete', '/api/0/projects/{organization_slug}/{project_slug}/'], ['get', '/api/0/teams/{organization_slug}/{team_slug}/projects/'],
  ['post', '/api/0/teams/{organization_slug}/{team_slug}/projects/'], ['get', '/api/0/organizations/{organization_slug}/projects/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/keys/'], ['post', '/api/0/projects/{organization_slug}/{project_slug}/keys/'],
  ['put', '/api/0/projects/{organization_slug}/{project_slug}/keys/{key_id}/'], ['delete', '/api/0/projects/{organization_slug}/{project_slug}/keys/{key_id}/'],
  ['get', '/api/0/users/{user_id}/notifications/alerts/'], ['put', '/api/0/users/{user_id}/notifications/alerts/'],
  ['get', '/api/0/organizations/{organization_slug}/stats_v2/'], ['get', '/api/0/organizations/{organization_slug}/repos/'],
  ['post', '/api/0/organizations/{organization_slug}/repos/'], ['get', '/api/0/teams/{organization_slug}/{team_slug}/'],
  ['put', '/api/0/teams/{organization_slug}/{team_slug}/'], ['delete', '/api/0/teams/{organization_slug}/{team_slug}/'],
  ['get', '/api/0/organizations/{organization_slug}/teams/'], ['post', '/api/0/organizations/{organization_slug}/teams/'],
  ['post', '/api/0/organizations/{organization_slug}/members/{member_id}/teams/{team_slug}/'],
  ['delete', '/api/0/organizations/{organization_slug}/members/{member_id}/teams/{team_slug}/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/teams/'], ['post', '/api/0/projects/{organization_slug}/{project_slug}/teams/{team_slug}/'],
  ['delete', '/api/0/projects/{organization_slug}/{project_slug}/teams/{team_slug}/'],
  ['get', '/api/0/organizations/{organization_slug}/monitors/'], ['post', '/api/0/organizations/{organization_slug}/monitors/'],
  ['get', '/api/0/organizations/{organization_slug}/monitors/{monitor_id}/'], ['put', '/api/0/organizations/{organization_slug}/monitors/{monitor_id}/'],
  ['delete', '/api/0/organizations/{organization_slug}/monitors/{monitor_id}/'], ['get', '/api/0/organizations/{organization_slug}/monitors/{monitor_id}/checks/'],
  ['get', '/api/0/organizations/{organization_slug}/status-pages/'], ['post', '/api/0/organizations/{organization_slug}/status-pages/'],
  ['get', '/api/0/users/'], ['get', '/api/0/users/{user_id}/'], ['delete', '/api/0/users/{user_id}/'], ['put', '/api/0/users/{user_id}/'],
  ['get', '/api/0/users/{user_id}/emails/'], ['post', '/api/0/users/{user_id}/emails/'], ['put', '/api/0/users/{user_id}/emails/'],
  ['delete', '/api/0/users/{user_id}/emails/'], ['post', '/api/0/users/{user_id}/emails/confirm/'],
  ['get', '/api/0/users/{user_id}/notifications/'], ['put', '/api/0/users/{user_id}/notifications/'],
  ['post', '/api/0/organizations/{organization_slug}/releases/'], ['get', '/api/0/organizations/{organization_slug}/releases/'],
  ['post', '/api/0/projects/{organization_slug}/{project_slug}/releases/'], ['get', '/api/0/projects/{organization_slug}/{project_slug}/releases/'],
  ['get', '/api/0/organizations/{organization_slug}/releases/{version}/'], ['put', '/api/0/organizations/{organization_slug}/releases/{version}/'],
  ['delete', '/api/0/organizations/{organization_slug}/releases/{version}/'], ['get', '/api/0/organizations/{organization_slug}/releases/{version}/files/'],
  ['delete', '/api/0/organizations/{organization_slug}/releases/{version}/files/{file_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/releases/{version}/files/{file_id}/'],
  ['get', '/api/0/organizations/{organization_slug}/issues/{issue_id}/events/{event_id}/json/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/issues/'], ['get', '/api/0/organizations/{organization_slug}/members/{member_id}/'],
  ['put', '/api/0/organizations/{organization_slug}/social-apps/{social_app_id}/'], ['get', '/api/0/projects/'], ['get', '/api/settings/{organization_slug}/'],
  ['get', '/api/0/projects/{organization_slug}/{project_slug}/keys/{key_id}/'],
  ['post', '/api/0/organizations/{organization_slug}/releases/{version}/deploys/'], ['get', '/api/0/organizations/{organization_slug}/releases/{version}/deploys/'],
  ['post', '/api/0/organizations/{organization_slug}/releases/{version}/commits/'], ['get', '/api/0/organizations/{organization_slug}/releases/{version}/commits/'],
]
const COVERED_SET = new Set(COVERED.map(([m, p]) => `${m} ${p}`))

/** The /api/0/issues/... routes are aliases of the org-scoped ones the UI uses. */
function isCovered(method: string, path: string) {
  if (COVERED_SET.has(`${method} ${path}`)) return true
  const alias = path
    .replace(/^\/api\/0\/issues\//, '/api/0/organizations/{organization_slug}/issues/')
    .replace(/^\/api\/0\/projects\/\{organization_slug\}\/\{project_slug\}\/releases\/\{version\}/, '/api/0/organizations/{organization_slug}/releases/{version}')
  return COVERED_SET.has(`${method} ${alias}`)
}

/** Ingest / SDK-only / browser-flow routes: not meant to be driven from a dashboard. */
const MACHINE_ONLY = /\/(store|security|envelope)\/$|chunk-upload|assemble|difs|dsyms|reprocessing|wizard|embed\/error-page|stripe|generate-recovery-codes|accept\/|heartbeat_check|instance-license/

function resolveRef(api: OpenApi, s: Record<string, unknown> | undefined, depth = 0): Record<string, unknown> | undefined {
  if (!s || depth > 6) return s
  if (typeof s.$ref === 'string') return resolveRef(api, api.components.schemas[s.$ref.split('/').pop()!], depth + 1)
  return s
}

function example(api: OpenApi, s: Record<string, unknown> | undefined, depth = 0): unknown {
  const r = resolveRef(api, s, depth)
  if (!r || depth > 4) return null
  if (r.default !== undefined) return r.default
  if (Array.isArray(r.enum)) return r.enum[0]
  if (Array.isArray(r.anyOf)) return example(api, (r.anyOf as Record<string, unknown>[]).find((x) => x.type !== 'null'), depth + 1)
  switch (r.type) {
    case 'object': {
      const props = (r.properties ?? {}) as Record<string, Record<string, unknown>>
      return Object.fromEntries(Object.entries(props).map(([k, v]) => [k, example(api, v, depth + 1)]))
    }
    case 'array':
      return [example(api, r.items as Record<string, unknown>, depth + 1)].filter((x) => x !== null)
    case 'integer':
    case 'number':
      return 0
    case 'boolean':
      return false
    case 'string':
      return r.format === 'date-time' ? new Date().toISOString() : ''
    default:
      return null
  }
}

interface Endpoint {
  key: string
  method: string
  path: string
  op: OApiOp
  covered: boolean
  sessionOnly: boolean
  machine: boolean
}

export function ExplorerPage() {
  const spec = useApi<OpenApi>('/api/openapi.json', undefined, { staleTime: Infinity })
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'covered' | 'uncovered'>('all')
  const [sel, setSel] = useState<string | null>(null)
  const api = spec.data?.data
  const endpoints = useMemo<Endpoint[]>(() => {
    if (!api) return []
    const out: Endpoint[] = []
    for (const [path, ops] of Object.entries(api.paths))
      for (const [method, op] of Object.entries(ops)) {
        if (!METHODS.includes(method)) continue
        const sessionOnly = !!op.security && op.security.every((s) => 'SessionAuth' in s)
        out.push({ key: `${method} ${path}`, method, path, op, covered: isCovered(method, path), sessionOnly, machine: MACHINE_ONLY.test(path) })
      }
    return out
  }, [api])
  const dashboardEndpoints = endpoints.filter((e) => !e.machine)
  const coveredCount = dashboardEndpoints.filter((e) => e.covered).length
  const shown = endpoints.filter(
    (e) =>
      (!q || e.path.toLowerCase().includes(q.toLowerCase()) || (e.op.summary ?? '').toLowerCase().includes(q.toLowerCase())) &&
      (filter === 'all' || (filter === 'covered' ? e.covered : !e.covered)),
  )
  const groups = useMemo(() => {
    const m = new Map<string, Endpoint[]>()
    shown.forEach((e) => {
      const tag = e.op.tags?.[0] ?? 'outros'
      m.set(tag, [...(m.get(tag) ?? []), e])
    })
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [shown])
  const current = endpoints.find((e) => e.key === sel)

  return (
    <div className="animate-in">
      <PageHeader
        icon={<Code2 className="size-5" />}
        title="API Explorer"
        sub={
          api
            ? `${endpoints.length} operações em ${Object.keys(api.paths).length} rotas · ${coveredCount}/${dashboardEndpoints.length} operações de dashboard têm tela dedicada no Studio; todas podem ser chamadas aqui`
            : 'Lendo o OpenAPI da instância…'
        }
      />
      {spec.error ? <ErrorBox error={spec.error} /> : null}
      {!api ? (
        <Loading />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(320px,420px)_1fr]">
          <Card className="flex max-h-[calc(100vh-180px)] flex-col overflow-hidden">
            <div className="space-y-2 border-b border-zinc-200 p-3 dark:border-zinc-800">
              <div className="relative">
                <Search className="absolute top-2 left-2.5 size-4 text-zinc-400" />
                <Input className="pl-8" placeholder="Filtrar rotas…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <Segmented
                size="sm"
                value={filter}
                onChange={setFilter}
                options={[
                  { id: 'all', label: 'Todas' },
                  { id: 'covered', label: 'Com tela' },
                  { id: 'uncovered', label: 'Só via explorer' },
                ]}
              />
            </div>
            <div className="flex-1 overflow-y-auto">
              {groups.map(([tag, list]) => (
                <div key={tag}>
                  <div className="sticky top-0 z-10 bg-zinc-50/95 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase backdrop-blur dark:bg-zinc-900/95">
                    {tag}
                  </div>
                  {list.map((e) => (
                    <button
                      key={e.key}
                      onClick={() => setSel(e.key)}
                      className={cn(
                        'flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/60',
                        sel === e.key && 'bg-accent-500/10',
                      )}
                    >
                      <Badge tone={METHOD_TONE[e.method]} className="w-14 justify-center font-mono uppercase">
                        {e.method}
                      </Badge>
                      <span className="min-w-0 flex-1 truncate font-mono text-[11.5px]">{e.path.replace('/api/0', '')}</span>
                      {e.sessionOnly && <Lock className="size-3 text-amber-500" />}
                      {e.covered && <span className="size-1.5 rounded-full bg-emerald-500" title="tem tela dedicada" />}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </Card>
          <div className="min-w-0">{current ? <Runner key={current.key} api={api} ep={current} /> : <Card className="p-10 text-center text-sm text-zinc-500">Escolha uma rota à esquerda para montar e executar a chamada.</Card>}</div>
        </div>
      )}
    </div>
  )
}

function Runner({ api, ep }: { api: OpenApi; ep: Endpoint }) {
  const { org } = useActive()
  const conn = useConn()
  const params = ep.op.parameters ?? []
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      params.map((p) => [
        p.name,
        p.name === 'organization_slug' ? org : p.name === 'user_id' ? 'me' : '',
      ]),
    ),
  )
  const bodySchema = ep.op.requestBody ? Object.values(ep.op.requestBody.content)[0]?.schema : undefined
  const [body, setBody] = useState(() => (bodySchema ? JSON.stringify(example(api, bodySchema), null, 2) : ''))
  const [res, setRes] = useState<{ status: number; ms: number; data: unknown; next?: string; prev?: string; hits?: number } | null>(null)
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const path = ep.path.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(values[k] ?? ''))
  const query: Query = Object.fromEntries(
    params
      .filter((p) => p.in === 'query' && values[p.name])
      .map((p) => {
        const isArray = resolveRef(api, p.schema)?.type === 'array' || JSON.stringify(p.schema ?? {}).includes('"array"')
        return [p.name, isArray ? values[p.name].split(',').map((s) => s.trim()) : values[p.name]]
      }),
  )
  const curl = `curl -X ${ep.method.toUpperCase()} '${conn.url}${path}${buildQuery(query)}' \\\n  -H 'Authorization: Bearer $GLITCHTIP_TOKEN'${body && ep.method !== 'get' ? ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${body.replace(/\n\s*/g, ' ')}'` : ''}`

  const run = async () => {
    setBusy(true)
    setErr(null)
    setRes(null)
    const t0 = performance.now()
    try {
      let parsed: unknown = undefined
      if (body.trim() && ep.method !== 'get') parsed = JSON.parse(body)
      const r = await apiRequest(conn, path, { method: ep.method.toUpperCase(), query, body: parsed })
      setRes({ status: 200, ms: performance.now() - t0, data: r.data, next: r.next, prev: r.prev, hits: r.hits })
    } catch (e) {
      if (e instanceof ApiError) setRes({ status: e.status, ms: performance.now() - t0, data: e.body })
      else setErr(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Badge tone={METHOD_TONE[ep.method]} className="font-mono uppercase">
                {ep.method}
              </Badge>
              <span className="font-mono text-[13px] break-all">{ep.path}</span>
            </span>
          }
          sub={ep.op.summary}
          actions={
            <Button variant="primary" icon={<Play className="size-4" />} loading={busy} onClick={run}>
              Executar
            </Button>
          }
        />
        <div className="space-y-3 p-4">
          {ep.sessionOnly && (
            <div className="flex items-center gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              <Lock className="size-3.5" /> Esta rota só aceita sessão de navegador; com token ela responde 401.
            </div>
          )}
          {ep.machine && (
            <div className="rounded-md bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              Rota de SDK/CLI (ingestão, uploads, billing ou fluxo de navegador): normalmente chamada pelas ferramentas do Sentry, não pelo dashboard.
            </div>
          )}
          {ep.op.description && <p className="text-xs whitespace-pre-wrap text-zinc-500">{ep.op.description}</p>}
          {params.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {params.map((p) => (
                <label key={p.name} className="block">
                  <span className="text-xs text-zinc-500">
                    <span className="font-mono">{p.name}</span> <span className="text-zinc-400">({p.in})</span>
                    {p.required && <span className="text-rose-500"> *</span>}
                  </span>
                  <Input
                    className="font-mono text-[12px]"
                    value={values[p.name] ?? ''}
                    placeholder={JSON.stringify(p.schema?.enum ?? p.schema?.default ?? '').replace(/^""$/, '')}
                    onChange={(e) => setValues({ ...values, [p.name]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          )}
          {bodySchema && (
            <div>
              <div className="mb-1 text-xs text-zinc-500">Body (JSON)</div>
              <Textarea className="min-h-40 font-mono text-[12px]" value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
          )}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-zinc-500">
              cURL <CopyButton text={curl} />
            </div>
            <pre className="overflow-x-auto rounded-md bg-zinc-950 p-3 font-mono text-[11.5px] text-zinc-100">{curl}</pre>
          </div>
        </div>
      </Card>
      {err ? <ErrorBox error={err} /> : null}
      {res && (
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Badge tone={res.status < 300 ? 'green' : 'red'}>{res.status < 300 ? '2xx' : res.status}</Badge>
                <span className="text-xs font-normal text-zinc-500">
                  {res.ms.toFixed(0)} ms {res.hits != null && `· x-hits ${res.hits}`} {res.next && '· tem próxima página'}
                </span>
              </span>
            }
            actions={<CopyButton text={JSON.stringify(res.data, null, 2)} label="copiar" />}
          />
          <div className="p-2">
            <JsonView value={res.data} />
          </div>
        </Card>
      )}
    </div>
  )
}
