import { ArrowLeft, FileArchive, GitCommit, Plus, Rocket, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmButton,
  Empty,
  ErrorBox,
  Field,
  Input,
  KV,
  Loading,
  Modal,
  PageHeader,
  Pager,
  StateTabs,
  Table,
  Td,
  Textarea,
  Th,
} from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { bytes, fmtDate, timeAgo } from '../lib/format'
import type { Deploy, Project, Release, ReleaseCommit, ReleaseFile } from '../lib/types'

export function ReleasesPage() {
  const { org, base } = useActive()
  const [cursor, setCursor] = useState<string | undefined>()
  const rel = useApi<Release[]>(`/api/0/organizations/${org}/releases/`, { cursor, limit: 50 })
  const [creating, setCreating] = useState(false)
  return (
    <div className="animate-in">
      <PageHeader
        icon={<Rocket className="size-5" />}
        title="Releases"
        sub="Versões publicadas, deploys, commits e artefatos (source maps)"
        actions={
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            Nova release
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {rel.error ? <ErrorBox error={rel.error} /> : null}
        {rel.isLoading ? (
          <Loading />
        ) : !rel.data?.data.length ? (
          <Empty title="Nenhuma release">Configure `release` no SDK ou crie pela CLI/API.</Empty>
        ) : (
          <Table head={<><Th>Versão</Th><Th>Projetos</Th><Th>Criada</Th><Th>Lançada</Th><Th className="text-right">Deploys</Th><Th className="text-right">Commits</Th></>}>
            {rel.data.data.map((r) => (
              <tr key={r.version} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30">
                <Td>
                  <Link className="font-mono font-medium text-accent-600 hover:underline dark:text-accent-300" to={`${base}/releases/${encodeURIComponent(r.version)}`}>
                    {r.shortVersion}
                  </Link>
                  {r.ref && <div className="font-mono text-xs text-zinc-500">{r.ref}</div>}
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {r.projects.map((p) => (
                      <Badge key={p.slug}>{p.slug}</Badge>
                    ))}
                  </div>
                </Td>
                <Td className="text-zinc-500">{timeAgo(r.dateCreated)}</Td>
                <Td className="text-zinc-500">{r.dateReleased ? timeAgo(r.dateReleased) : '—'}</Td>
                <Td className="text-right tabular-nums">{r.deployCount}</Td>
                <Td className="text-right tabular-nums">{r.commitCount}</Td>
              </tr>
            ))}
          </Table>
        )}
        <Pager prev={rel.data?.prev} next={rel.data?.next} onPrev={() => setCursor(rel.data?.prev)} onNext={() => setCursor(rel.data?.next)} />
      </Card>
      <CreateRelease open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}

function CreateRelease({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { org, base } = useActive()
  const projects = useApi<Project[]>(open ? `/api/0/organizations/${org}/projects/` : null)
  const [version, setVersion] = useState('')
  const [ref, setRef] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const nav = useNavigate()
  const create = useApiMutation<void, Release>(
    () => ({ path: `/api/0/organizations/${org}/releases/`, method: 'POST', body: { version, ref: ref || null, projects: sel } }),
    { success: 'Release criada', onSuccess: (r) => (onClose(), nav(`${base}/releases/${encodeURIComponent(r.version)}`)) },
  )
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova release"
      footer={
        <Button variant="primary" disabled={!version || !sel.length} loading={create.isPending} onClick={() => create.mutate()}>
          Criar
        </Button>
      }
    >
      <Field label="Versão">
        <Input autoFocus value={version} onChange={(e) => setVersion(e.target.value)} placeholder="api@2.3.0 ou sha do commit" className="font-mono" />
      </Field>
      <Field label="Ref (opcional)">
        <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="sha / tag do git" className="font-mono" />
      </Field>
      <div className="space-y-1">
        <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Projetos</div>
        <div className="flex flex-wrap gap-2">
          {projects.data?.data.map((p) => (
            <label key={p.slug} className="flex items-center gap-1.5 rounded-md border border-zinc-200 px-2 py-1 text-sm dark:border-zinc-800">
              <input
                type="checkbox"
                className="accent-accent-600"
                checked={sel.includes(p.slug)}
                onChange={(e) => setSel(e.target.checked ? [...sel, p.slug] : sel.filter((x) => x !== p.slug))}
              />
              {p.slug}
            </label>
          ))}
        </div>
      </div>
    </Modal>
  )
}

type Tab = 'overview' | 'issues' | 'deploys' | 'commits' | 'files'

export function ReleaseDetailPage() {
  const { version: raw } = useParams()
  const version = raw!
  const { org, base } = useActive()
  const nav = useNavigate()
  const rp = `/api/0/organizations/${org}/releases/${encodeURIComponent(version)}`
  const [tab, setTab] = useState<Tab>('overview')
  const rel = useApi<Release>(`${rp}/`)
  const deploys = useApi<Deploy[]>(`${rp}/deploys/`)
  const commits = useApi<ReleaseCommit[]>(`${rp}/commits/`)
  const files = useApi<ReleaseFile[]>(tab === 'files' ? `${rp}/files/` : null)
  const [ref, setRef] = useState<string | null>(null)
  const update = useApiMutation<Record<string, unknown>>((body) => ({ path: `${rp}/`, method: 'PUT', body }), { success: 'Release atualizada' })
  const del = useApiMutation<void>(() => ({ path: `${rp}/`, method: 'DELETE' }), { success: 'Release excluída', onSuccess: () => nav(`${base}/releases`) })
  const [env, setEnv] = useState('')
  const [deployUrl, setDeployUrl] = useState('')
  const addDeploy = useApiMutation<void>(() => ({ path: `${rp}/deploys/`, method: 'POST', body: { environment: env, url: deployUrl || undefined, dateFinished: new Date().toISOString() } }), {
    success: 'Deploy registrado',
    onSuccess: () => (setEnv(''), setDeployUrl('')),
  })
  const [commitText, setCommitText] = useState('')
  const addCommits = useApiMutation<void>(
    () => ({
      path: `${rp}/commits/`,
      method: 'POST',
      body: commitText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [id, ...msg] = l.split(/\s+/)
          return { id, message: msg.join(' ') }
        }),
    }),
    { success: 'Commits adicionados', onSuccess: () => setCommitText('') },
  )
  const [fileId, setFileId] = useState<string | null>(null)
  const fileDetail = useApi<ReleaseFile>(fileId ? `${rp}/files/${fileId}/` : null)
  const delFile = useApiMutation<string>((id) => ({ path: `${rp}/files/${id}/`, method: 'DELETE' }), { success: 'Arquivo removido' })

  if (rel.error) return <ErrorBox error={rel.error} />
  if (!rel.data) return <Loading />
  const r = rel.data.data
  return (
    <div className="animate-in">
      <Link to={`${base}/releases`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Releases
      </Link>
      <PageHeader
        icon={<Rocket className="size-5" />}
        title={<span className="font-mono">{r.shortVersion}</span>}
        sub={`criada ${timeAgo(r.dateCreated)}${r.dateReleased ? ` · lançada ${timeAgo(r.dateReleased)}` : ''}`}
        actions={
          <>
            {!r.dateReleased && (
              <Button variant="primary" onClick={() => update.mutate({ dateReleased: new Date().toISOString(), ref: r.ref })}>
                Marcar como lançada
              </Button>
            )}
            <ConfirmButton variant="ghost" icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Excluir release?" />
          </>
        }
      />
      <StateTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Resumo' },
          { id: 'issues', label: 'Issues' },
          { id: 'deploys', label: `Deploys (${deploys.data?.data.length ?? r.deployCount})` },
          { id: 'commits', label: `Commits (${commits.data?.data.length ?? r.commitCount})` },
          { id: 'files', label: 'Artefatos' },
        ]}
      />
      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Detalhes" />
            <KV
              rows={[
                ['versão', r.version],
                ['projetos', r.projects.map((p) => p.slug).join(', ')],
                ['criada', fmtDate(r.dateCreated)],
                ['lançada', fmtDate(r.dateReleased)],
                ['url', r.url],
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="Ref" sub="SHA ou tag do git associado à release" />
            <div className="flex gap-2 p-4">
              <Input className="font-mono" value={ref ?? r.ref ?? ''} onChange={(e) => setRef(e.target.value)} />
              <Button variant="primary" onClick={() => update.mutate({ ref: ref ?? r.ref, dateReleased: r.dateReleased })}>
                Salvar
              </Button>
            </div>
          </Card>
        </div>
      )}
      {tab === 'issues' && <ReleaseIssues version={r.version} />}
      {tab === 'deploys' && (
        <Card>
          <CardHeader
            title="Deploys"
            actions={
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (env) addDeploy.mutate()
                }}
              >
                <Input className="h-7 w-32 text-xs" placeholder="ambiente" value={env} onChange={(e) => setEnv(e.target.value)} />
                <Input className="h-7 w-48 text-xs" placeholder="url (opcional)" value={deployUrl} onChange={(e) => setDeployUrl(e.target.value)} />
                <Button size="sm" variant="primary" icon={<Plus className="size-3.5" />} loading={addDeploy.isPending}>
                  Registrar
                </Button>
              </form>
            }
          />
          {!deploys.data?.data.length ? (
            <Empty title="Nenhum deploy" />
          ) : (
            <Table head={<><Th>Ambiente</Th><Th>Início</Th><Th>Fim</Th><Th>URL</Th></>}>
              {deploys.data.data.map((d) => (
                <tr key={d.id}>
                  <Td>
                    <Badge tone="green">{d.environment}</Badge>
                  </Td>
                  <Td className="text-zinc-500">{fmtDate(d.dateStarted)}</Td>
                  <Td className="text-zinc-500">{fmtDate(d.dateFinished ?? d.dateCreated)}</Td>
                  <Td className="font-mono text-xs">{d.url || '—'}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
      {tab === 'commits' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader title="Commits" />
            {!commits.data?.data.length ? (
              <Empty title="Nenhum commit" icon={<GitCommit className="size-5" />} />
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {commits.data.data.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <GitCommit className="size-4 text-zinc-400" />
                    <span className="font-mono text-xs">{c.id.slice(0, 10)}</span>
                    <span className="min-w-0 flex-1 truncate">{c.message}</span>
                    <span className="text-xs text-zinc-500">{c.authorName ?? c.authorEmail}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-4">
            <div className="mb-2 text-sm font-medium">Adicionar commits</div>
            <Textarea
              className="font-mono text-xs"
              rows={6}
              placeholder={'a1b2c3d Corrige timeout no checkout\ne4f5g6h Atualiza SDK'}
              value={commitText}
              onChange={(e) => setCommitText(e.target.value)}
            />
            <p className="mt-1 text-xs text-zinc-500">Um por linha: sha seguido da mensagem. Dica: git log --oneline</p>
            <div className="mt-2 flex justify-end">
              <Button variant="primary" size="sm" disabled={!commitText.trim()} loading={addCommits.isPending} onClick={() => addCommits.mutate()}>
                Adicionar
              </Button>
            </div>
          </Card>
        </div>
      )}
      <Modal open={!!fileId} onClose={() => setFileId(null)} title="Artefato">
        {fileDetail.isLoading ? (
          <Loading />
        ) : fileDetail.data ? (
          <KV
            rows={[
              ['nome', fileDetail.data.data.name],
              ['tamanho', bytes(fileDetail.data.data.size)],
              ['sha1', fileDetail.data.data.sha1],
              ['dist', fileDetail.data.data.dist ?? '—'],
              ['enviado', fmtDate(fileDetail.data.data.dateCreated)],
              ...Object.entries(fileDetail.data.data.headers ?? {}).map(([k, v]) => [`header ${k}`, v] as [string, string]),
            ]}
          />
        ) : null}
      </Modal>
      {tab === 'files' && (
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <FileArchive className="size-4" /> Artefatos / source maps
              </span>
            }
            sub="Envie com sentry-cli sourcemaps upload; aqui você vê e remove."
          />
          {files.isLoading ? (
            <Loading />
          ) : !files.data?.data.length ? (
            <Empty title="Nenhum artefato" />
          ) : (
            <Table head={<><Th>Nome</Th><Th>Tamanho</Th><Th>Dist</Th><Th>Enviado</Th><Th /></>}>
              {files.data.data.map((f) => (
                <tr key={f.id}>
                  <Td className="font-mono text-xs">{f.name}</Td>
                  <Td>{bytes(f.size)}</Td>
                  <Td>{f.dist ?? '—'}</Td>
                  <Td className="text-zinc-500">{timeAgo(f.dateCreated)}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setFileId(f.id)}>
                      Detalhes
                    </Button>
                    <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => delFile.mutate(f.id)} confirmText="Remover?" />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
    </div>
  )
}

function ReleaseIssues({ version }: { version: string }) {
  return (
    <div>
      <p className="mb-3 text-sm text-zinc-500">
        Issues com eventos na release <span className="font-mono">{version}</span>.
      </p>
      <IssueListForRelease version={version} />
    </div>
  )
}

function IssueListForRelease({ version }: { version: string }) {
  // IssueList reads its query from the URL; seed it with the release filter.
  const { base } = useActive()
  return (
    <Card className="p-4 text-sm">
      <Link
        className="text-accent-600 hover:underline dark:text-accent-300"
        to={`${base}/issues?query=${encodeURIComponent(`is:unresolved release:"${version}"`)}`}
      >
        Abrir lista de issues filtrada por release:&quot;{version}&quot; →
      </Link>
      <div className="mt-4">
        <IssueListInline query={`release:"${version}"`} />
      </div>
    </Card>
  )
}

function IssueListInline({ query }: { query: string }) {
  const { org, base } = useActive()
  const issues = useApi<{ id: string; title: string; shortId: string; count: string; level: string; lastSeen: string }[]>(`/api/0/organizations/${org}/issues/`, {
    query,
    limit: 25,
  })
  if (issues.isLoading) return <Loading />
  if (!issues.data?.data.length) return <Empty title="Nenhuma issue nesta release" />
  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
      {issues.data.data.map((i) => (
        <li key={i.id}>
          <Link to={`${base}/issues/${i.id}`} className="flex items-center gap-3 py-2 hover:text-accent-600 dark:hover:text-accent-300">
            <span className="font-mono text-xs text-zinc-500">{i.shortId}</span>
            <span className="min-w-0 flex-1 truncate">{i.title}</span>
            <span className="text-xs tabular-nums">{i.count}</span>
            <span className="w-24 text-right text-xs text-zinc-500">{timeAgo(i.lastSeen)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

