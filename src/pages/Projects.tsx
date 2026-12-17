import { FolderKanban, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Toggle } from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { timeAgo } from '../lib/format'
import type { Project, Team } from '../lib/types'

export const PLATFORMS = [
  'python', 'python-django', 'python-flask', 'python-fastapi', 'javascript', 'javascript-react', 'javascript-vue',
  'javascript-angular', 'javascript-nextjs', 'node', 'node-express', 'php', 'php-laravel', 'ruby', 'ruby-rails',
  'go', 'java', 'java-spring-boot', 'csharp', 'dotnet', 'elixir', 'rust', 'dart', 'flutter', 'react-native',
  'android', 'apple-ios', 'other',
]

export function PlatformIcon({ platform }: { platform?: string | null }) {
  const p = (platform ?? '').split('-')[0]
  const colors: Record<string, string> = {
    python: 'from-sky-500 to-yellow-400', javascript: 'from-yellow-400 to-amber-500', node: 'from-green-600 to-lime-500',
    php: 'from-indigo-500 to-violet-500', ruby: 'from-rose-600 to-red-500', go: 'from-cyan-500 to-sky-400',
    java: 'from-orange-500 to-red-500', csharp: 'from-violet-600 to-purple-500', dotnet: 'from-violet-600 to-purple-500',
    elixir: 'from-purple-600 to-fuchsia-500', rust: 'from-orange-700 to-amber-600', dart: 'from-sky-600 to-cyan-400',
    flutter: 'from-sky-600 to-cyan-400', react: 'from-cyan-400 to-sky-500', android: 'from-green-500 to-emerald-400',
    apple: 'from-zinc-600 to-zinc-400',
  }
  return (
    <span
      className={`grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-[11px] font-bold text-white uppercase ${colors[p] ?? 'from-zinc-500 to-zinc-400'}`}
    >
      {(p || '?').slice(0, 2)}
    </span>
  )
}

export function CreateProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { org, base } = useActive()
  const teams = useApi<Team[]>(open ? `/api/0/organizations/${org}/teams/` : null)
  const [team, setTeam] = useState('')
  const [name, setName] = useState('')
  const [platform, setPlatform] = useState('')
  const nav = useNavigate()
  const create = useApiMutation<void, Project>(
    () => ({ path: `/api/0/teams/${org}/${team || teams.data?.data[0]?.slug}/projects/`, method: 'POST', body: { name, platform: platform || null } }),
    { success: 'Projeto criado', onSuccess: (p) => (onClose(), nav(`${base}/projects/${p.slug}?tab=keys`)) },
  )
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo projeto"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!name} loading={create.isPending} onClick={() => create.mutate()}>
            Criar
          </Button>
        </>
      }
    >
      <Field label="Nome">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="checkout-api" />
      </Field>
      <Field label="Plataforma">
        <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="">—</option>
          {PLATFORMS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </Field>
      <Field label="Time">
        <Select value={team} onChange={(e) => setTeam(e.target.value)}>
          {teams.data?.data.map((t) => (
            <option key={t.id} value={t.slug}>
              #{t.slug}
            </option>
          ))}
        </Select>
      </Field>
    </Modal>
  )
}

export function ProjectsPage() {
  const { org, base, inst } = useActive()
  const [allOrgs, setAllOrgs] = useState(false)
  const projects = useApi<Project[]>(allOrgs ? '/api/0/projects/' : `/api/0/organizations/${org}/projects/`)
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const list = (projects.data?.data ?? []).filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.slug.includes(q))
  return (
    <div className="animate-in">
      <PageHeader
        icon={<FolderKanban className="size-5" />}
        title="Projetos"
        sub={`${projects.data?.data.length ?? 0} projetos ${allOrgs ? 'em todas as organizações' : 'nesta organização'}`}
        actions={
          <>
            <Toggle checked={allOrgs} onChange={setAllOrgs} label="Todas as orgs" />
            <div className="relative">
              <Search className="absolute top-2 left-2.5 size-4 text-zinc-400" />
              <Input className="w-56 pl-8" placeholder="Filtrar…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Novo projeto
            </Button>
          </>
        }
      />
      {projects.error ? <ErrorBox error={projects.error} /> : null}
      {projects.isLoading ? (
        <Loading />
      ) : !list.length ? (
        <Empty title="Nenhum projeto" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <Link key={p.id} to={p.organization && p.organization.slug !== org ? `/${inst}/${p.organization.slug}/projects/${p.slug}` : `${base}/projects/${p.slug}`}>
              <Card className="group h-full p-4 transition hover:border-accent-400/60 hover:shadow-md hover:shadow-accent-900/5">
                <div className="flex items-center gap-3">
                  <PlatformIcon platform={p.platform} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold group-hover:text-accent-600 dark:group-hover:text-accent-300">{p.name}</div>
                    <div className="truncate text-xs text-zinc-500">{p.platform ?? 'sem plataforma'}</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {p.teams?.map((t) => (
                    <Badge key={t.id}>#{t.slug}</Badge>
                  ))}
                  {!p.isMember && <Badge tone="amber">não é membro</Badge>}
                  {allOrgs && p.organization && <Badge tone="violet">{p.organization.name}</Badge>}
                  <span className="ml-auto text-xs text-zinc-500">{p.firstEvent ? `1º evento ${timeAgo(p.firstEvent)}` : 'aguardando eventos'}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <CreateProjectModal open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
