import { ArrowLeft, Plus, Trash2, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar, Badge, Button, Card, CardHeader, ConfirmButton, Empty, ErrorBox, Field, Input, Loading, PageHeader, Select } from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { slugify, timeAgo } from '../lib/format'
import type { Member, Project, Team } from '../lib/types'

export function TeamsPage() {
  const { org, base } = useActive()
  const teams = useApi<Team[]>(`/api/0/organizations/${org}/teams/`)
  const [slug, setSlug] = useState('')
  const create = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/teams/`, method: 'POST', body: { slug: slugify(slug) } }), {
    success: 'Time criado',
    onSuccess: () => setSlug(''),
  })
  return (
    <div className="animate-in">
      <PageHeader
        icon={<UsersRound className="size-5" />}
        title="Times"
        sub="Times controlam quem enxerga quais projetos"
        actions={
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (slug) create.mutate()
            }}
          >
            <Input className="w-48" placeholder="slug-do-time" value={slug} onChange={(e) => setSlug(e.target.value)} />
            <Button variant="primary" icon={<Plus className="size-4" />} loading={create.isPending}>
              Criar time
            </Button>
          </form>
        }
      />
      {teams.error ? <ErrorBox error={teams.error} /> : null}
      {teams.isLoading ? (
        <Loading />
      ) : !teams.data?.data.length ? (
        <Empty title="Nenhum time" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {teams.data.data.map((t) => (
            <Link key={t.id} to={`${base}/teams/${t.slug}`}>
              <Card className="h-full p-4 transition hover:border-accent-400/60">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">#{t.slug}</span>
                  {t.isMember && <Badge tone="violet">você participa</Badge>}
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  {t.memberCount} membros · {t.projects?.length ?? 0} projetos · criado {timeAgo(t.dateCreated)}
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {t.projects?.slice(0, 6).map((p) => (
                    <Badge key={p.id}>{p.slug}</Badge>
                  ))}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function TeamDetailPage() {
  const { teamSlug } = useParams()
  const { org, base } = useActive()
  const nav = useNavigate()
  const tp = `/api/0/teams/${org}/${teamSlug}`
  const team = useApi<Team>(`${tp}/`)
  const members = useApi<Member[]>(`${tp}/members/`)
  const orgMembers = useApi<Member[]>(`/api/0/organizations/${org}/members/`)
  const projects = useApi<Project[]>(`${tp}/projects/`)
  const allProjects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const [newSlug, setNewSlug] = useState<string | null>(null)
  const [addMember, setAddMember] = useState('')
  const [addProject, setAddProject] = useState('')
  const rename = useApiMutation<void, Team>(() => ({ path: `${tp}/`, method: 'PUT', body: { slug: slugify(newSlug ?? '') } }), {
    success: 'Time renomeado',
    onSuccess: (t) => nav(`${base}/teams/${t.slug}`, { replace: true }),
  })
  const del = useApiMutation<void>(() => ({ path: `${tp}/`, method: 'DELETE' }), { success: 'Time excluído', onSuccess: () => nav(`${base}/teams`) })
  const membership = useApiMutation<{ memberId: string; method: string }>(
    ({ memberId, method }) => ({ path: `/api/0/organizations/${org}/members/${memberId}/teams/${teamSlug}/`, method }),
    { success: 'Membros atualizados' },
  )
  const projectLink = useApiMutation<{ slug: string; method: string }>(
    ({ slug, method }) => ({ path: `/api/0/projects/${org}/${slug}/teams/${teamSlug}/`, method }),
    { success: 'Projetos atualizados' },
  )
  if (team.error) return <ErrorBox error={team.error} />
  if (!team.data) return <Loading />
  const t = team.data.data
  const memberIds = new Set(members.data?.data.map((m) => m.id))
  const projectSlugs = new Set(projects.data?.data.map((p) => p.slug))
  return (
    <div className="animate-in">
      <Link to={`${base}/teams`} className="mb-3 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
        <ArrowLeft className="size-3" /> Times
      </Link>
      <PageHeader
        icon={<UsersRound className="size-5" />}
        title={`#${t.slug}`}
        sub={`criado ${timeAgo(t.dateCreated)}`}
        actions={<ConfirmButton variant="ghost" icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Excluir time?" />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={`Membros (${members.data?.data.length ?? 0})`}
            actions={
              <div className="flex gap-2">
                <Select className="h-7 w-48 text-xs" value={addMember} onChange={(e) => setAddMember(e.target.value)}>
                  <option value="">Adicionar membro…</option>
                  {orgMembers.data?.data
                    .filter((m) => !memberIds.has(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.user?.name || m.email}
                      </option>
                    ))}
                </Select>
                <Button size="sm" variant="primary" disabled={!addMember} onClick={() => (membership.mutate({ memberId: addMember, method: 'POST' }), setAddMember(''))}>
                  Adicionar
                </Button>
              </div>
            }
          />
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {members.data?.data.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Avatar name={m.user?.name || m.email} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.user?.name || m.email}</div>
                  <div className="text-xs text-zinc-500">{m.roleName}</div>
                </div>
                <ConfirmButton size="sm" variant="ghost" onConfirm={() => membership.mutate({ memberId: m.id, method: 'DELETE' })} confirmText="Remover?">
                  Remover
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title={`Projetos (${projects.data?.data.length ?? 0})`}
            actions={
              <div className="flex gap-2">
                <Select className="h-7 w-48 text-xs" value={addProject} onChange={(e) => setAddProject(e.target.value)}>
                  <option value="">Dar acesso a projeto…</option>
                  {allProjects.data?.data
                    .filter((p) => !projectSlugs.has(p.slug))
                    .map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                </Select>
                <Button size="sm" variant="primary" disabled={!addProject} onClick={() => (projectLink.mutate({ slug: addProject, method: 'POST' }), setAddProject(''))}>
                  Adicionar
                </Button>
              </div>
            }
          />
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {projects.data?.data.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Link to={`${base}/projects/${p.slug}`} className="flex-1 font-medium hover:underline">
                  {p.name}
                </Link>
                <ConfirmButton size="sm" variant="ghost" onConfirm={() => projectLink.mutate({ slug: p.slug, method: 'DELETE' })} confirmText="Remover?">
                  Remover
                </ConfirmButton>
              </li>
            ))}
            {!projects.data?.data.length && <li className="p-4 text-xs text-zinc-500">Nenhum projeto</li>}
          </ul>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Renomear" />
          <div className="flex max-w-lg items-end gap-2 p-4">
            <Field label="Slug">
              <Input className="font-mono" value={newSlug ?? t.slug} onChange={(e) => setNewSlug(e.target.value)} />
            </Field>
            <Button variant="primary" disabled={!newSlug || newSlug === t.slug} loading={rename.isPending} onClick={() => rename.mutate()}>
              Salvar
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
