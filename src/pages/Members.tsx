import { Crown, MailPlus, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Badge, Button, Card, ConfirmButton, Empty, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, Table, Td, Th, Toggle } from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { timeAgo } from '../lib/format'
import type { Member, Team } from '../lib/types'

const ROLES = [
  { id: 'member', label: 'Member', desc: 'vê e trata issues dos times dele' },
  { id: 'admin', label: 'Admin', desc: 'gerencia projetos e times' },
  { id: 'manager', label: 'Manager', desc: 'gerencia membros e tudo da org' },
  { id: 'owner', label: 'Owner', desc: 'controle total, inclusive cobrança' },
]

export function MembersPage() {
  const { org } = useActive()
  const members = useApi<Member[]>(`/api/0/organizations/${org}/members/`)
  const teams = useApi<Team[]>(`/api/0/organizations/${org}/teams/`)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [inviteTeams, setInviteTeams] = useState<string[]>([])
  const [send, setSend] = useState(true)
  const invite = useApiMutation<void>(
    () => ({
      path: `/api/0/organizations/${org}/members/`,
      method: 'POST',
      body: { email, orgRole: role, teamRoles: inviteTeams.map((teamSlug) => ({ teamSlug })), sendInvite: send },
    }),
    { success: 'Convite enviado', onSuccess: () => (setInviting(false), setEmail(''), setInviteTeams([])) },
  )
  const update = useApiMutation<{ id: string; role: string }>(({ id, role }) => ({ path: `/api/0/organizations/${org}/members/${id}/`, method: 'PUT', body: { orgRole: role } }), {
    success: 'Papel atualizado',
  })
  const remove = useApiMutation<string>((id) => ({ path: `/api/0/organizations/${org}/members/${id}/`, method: 'DELETE' }), { success: 'Membro removido' })
  const owner = useApiMutation<string>((id) => ({ path: `/api/0/organizations/${org}/members/${id}/set_owner/`, method: 'POST' }), {
    success: 'Propriedade transferida',
  })
  const reinvite = useApiMutation<Member>(
    (m) => ({ path: `/api/0/organizations/${org}/members/`, method: 'POST', body: { email: m.email, orgRole: m.role, reinvite: true, sendInvite: true } }),
    { success: 'Convite reenviado' },
  )
  const [detail, setDetail] = useState<string | null>(null)
  return (
    <div className="animate-in">
      <PageHeader
        icon={<Users className="size-5" />}
        title="Membros"
        sub={`${members.data?.data.length ?? 0} pessoas na organização`}
        actions={
          <Button variant="primary" icon={<MailPlus className="size-4" />} onClick={() => setInviting(true)}>
            Convidar
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {members.error ? <ErrorBox error={members.error} /> : null}
        {members.isLoading ? (
          <Loading />
        ) : !members.data?.data.length ? (
          <Empty title="Nenhum membro" />
        ) : (
          <Table head={<><Th>Pessoa</Th><Th>Papel</Th><Th>Times</Th><Th>Entrou</Th><Th /></>}>
            {members.data.data.map((m) => (
              <tr key={m.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={m.user?.name || m.email} />
                    <div>
                      <button className="font-medium hover:text-accent-600 dark:hover:text-accent-300" onClick={() => setDetail(m.id)}>
                        {m.user?.name || m.email} {m.isOwner && <Crown className="inline size-3.5 text-amber-500" />}
                      </button>
                      <div className="text-xs text-zinc-500">{m.email}</div>
                    </div>
                    {m.pending && <Badge tone="amber">convite pendente</Badge>}
                  </div>
                </Td>
                <Td>
                  <Select className="h-7 w-32 text-xs" value={m.role} onChange={(e) => update.mutate({ id: m.id, role: e.target.value })}>
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </Select>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {m.teams?.map((t) => (
                      <Badge key={t}>#{t}</Badge>
                    ))}
                  </div>
                </Td>
                <Td className="text-xs text-zinc-500">{timeAgo(m.dateCreated)}</Td>
                <Td className="text-right whitespace-nowrap">
                  {m.pending && (
                    <Button size="sm" variant="ghost" onClick={() => reinvite.mutate(m)}>
                      Reenviar
                    </Button>
                  )}
                  {!m.isOwner && !m.pending && (
                    <ConfirmButton size="sm" variant="ghost" onConfirm={() => owner.mutate(m.id)} confirmText="Tornar owner?">
                      Tornar owner
                    </ConfirmButton>
                  )}
                  <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => remove.mutate(m.id)} confirmText="Remover?" />
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Membro">
        {detail && <MemberDetail id={detail} teams={teams.data?.data ?? []} />}
      </Modal>
      <Modal
        open={inviting}
        onClose={() => setInviting(false)}
        title="Convidar membro"
        footer={
          <Button variant="primary" disabled={!email} loading={invite.isPending} onClick={() => invite.mutate()}>
            Convidar
          </Button>
        }
      >
        <Field label="E-mail">
          <Input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Papel">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} — {r.desc}
              </option>
            ))}
          </Select>
        </Field>
        <div className="space-y-1">
          <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Times</div>
          <div className="flex flex-wrap gap-2">
            {teams.data?.data.map((t) => (
              <label key={t.slug} className="flex items-center gap-1.5 rounded-md border border-zinc-200 px-2 py-1 text-sm dark:border-zinc-800">
                <input
                  type="checkbox"
                  className="accent-accent-600"
                  checked={inviteTeams.includes(t.slug)}
                  onChange={(e) => setInviteTeams(e.target.checked ? [...inviteTeams, t.slug] : inviteTeams.filter((x) => x !== t.slug))}
                />
                #{t.slug}
              </label>
            ))}
          </div>
        </div>
        <Toggle checked={send} onChange={setSend} label="Enviar e-mail de convite" />
      </Modal>
    </div>
  )
}

function MemberDetail({ id, teams }: { id: string; teams: Team[] }) {
  const { org } = useActive()
  const m = useApi<Member>(`/api/0/organizations/${org}/members/${id}/`)
  const toggle = useApiMutation<{ slug: string; on: boolean }>(
    ({ slug, on }) => ({ path: `/api/0/organizations/${org}/members/${id}/teams/${slug}/`, method: on ? 'POST' : 'DELETE' }),
    { success: 'Times do membro atualizados' },
  )
  const role = useApiMutation<string>((r) => ({ path: `/api/0/organizations/${org}/members/${id}/`, method: 'PUT', body: { orgRole: r } }), { success: 'Papel atualizado' })
  if (!m.data) return <Loading />
  const d = m.data.data
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar name={d.user?.name || d.email} className="size-11 text-sm" />
        <div>
          <div className="font-semibold">{d.user?.name || d.email}</div>
          <div className="text-xs text-zinc-500">
            {d.email} · membro desde {timeAgo(d.dateCreated)} {d.pending && '· convite pendente'}
          </div>
        </div>
      </div>
      <Field label="Papel na organização">
        <Select value={d.role} onChange={(e) => role.mutate(e.target.value)}>
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} — {r.desc}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <div className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">Times</div>
        <div className="grid grid-cols-2 gap-2">
          {teams.map((t) => {
            const on = d.teams?.includes(t.slug) ?? false
            return (
              <label key={t.slug} className="flex items-center gap-2 rounded-md border border-zinc-200 px-2 py-1.5 text-sm dark:border-zinc-800">
                <input type="checkbox" className="accent-accent-600" checked={on} onChange={() => toggle.mutate({ slug: t.slug, on: !on })} />#{t.slug}
              </label>
            )
          })}
        </div>
      </div>
      {d.user && (
        <div className="text-xs text-zinc-500">
          último login {d.user.lastLogin ? timeAgo(d.user.lastLogin) : 'nunca'} · {d.user.hasPasswordAuth ? 'login com senha' : 'login social'}
        </div>
      )}
    </div>
  )
}
