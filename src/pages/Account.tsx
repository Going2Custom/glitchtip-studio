import { Bell, KeyRound, Mail, Plus, ShieldCheck, Trash2, UserCircle, Users } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Badge, Button, Card, CardHeader, ConfirmButton, CopyButton, Field, Input, KV, Loading, PageHeader, Select, Table, Td, Th, Toggle } from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { fmtDate, timeAgo } from '../lib/format'
import type { ApiRoot, ApiToken, Project, User } from '../lib/types'

const SCOPES = [
  'project:read', 'project:write', 'project:admin', 'project:releases',
  'team:read', 'team:write', 'team:admin',
  'event:read', 'event:write', 'event:admin',
  'org:read', 'org:write', 'org:admin',
  'member:read', 'member:write', 'member:admin',
]

export function AccountPage() {
  const { org } = useActive()
  const root = useApi<ApiRoot>('/api/0/')
  const me = useApi<User>('/api/0/users/me/')
  const emails = useApi<{ email: string; isPrimary: boolean; isVerified: boolean }[]>('/api/0/users/me/emails/')
  const notif = useApi<{ subscribeByDefault: boolean }>('/api/0/users/me/notifications/')
  const alertPrefs = useApi<Record<string, number>>('/api/0/users/me/notifications/alerts/')
  const projects = useApi<Project[]>(`/api/0/organizations/${org}/projects/`)
  const tokens = useApi<ApiToken[]>('/api/0/api-tokens/', undefined, { retry: false })
  const users = useApi<User[]>(me.data?.data.isSuperuser ? '/api/0/users/' : null)

  const [profile, setProfile] = useState<{ name: string; timezone: string; clock24Hours: boolean; stacktraceOrder: number } | null>(null)
  const u = me.data?.data
  const p = profile ?? {
    name: u?.name ?? '',
    timezone: u?.options.timezone ?? '',
    clock24Hours: u?.options.clock24Hours ?? true,
    stacktraceOrder: u?.options.stacktraceOrder ?? -1,
  }
  const saveProfile = useApiMutation<void>(
    () => ({
      path: '/api/0/users/me/',
      method: 'PUT',
      body: { name: p.name, options: { ...u?.options, timezone: p.timezone || null, clock24Hours: p.clock24Hours, stacktraceOrder: p.stacktraceOrder } },
    }),
    { success: 'Perfil salvo', onSuccess: () => setProfile(null) },
  )
  const [newEmail, setNewEmail] = useState('')
  const emailOp = useApiMutation<{ method: string; email: string; confirm?: boolean }>(
    ({ method, email, confirm }) => ({ path: `/api/0/users/me/emails/${confirm ? 'confirm/' : ''}`, method, body: { email } }),
    { success: 'E-mails atualizados', onSuccess: () => setNewEmail('') },
  )
  const setNotif = useApiMutation<boolean>((v) => ({ path: '/api/0/users/me/notifications/', method: 'PUT', body: { subscribeByDefault: v } }), {
    success: 'Preferência salva',
  })
  const setAlert = useApiMutation<{ project: string; status: number }>(
    ({ project, status }) => ({ path: '/api/0/users/me/notifications/alerts/', method: 'PUT', body: { [project]: status } }),
    { success: 'Alerta do projeto atualizado' },
  )
  const [label, setLabel] = useState('')
  const [scopes, setScopes] = useState<string[]>(['project:read', 'event:read', 'org:read', 'team:read', 'member:read'])
  const [created, setCreated] = useState<string | null>(null)
  const createToken = useApiMutation<void, ApiToken>(() => ({ path: '/api/0/api-tokens/', method: 'POST', body: { label, scopes } }), {
    success: 'Token criado',
    onSuccess: (t) => setCreated(t.token ?? null),
  })
  const delToken = useApiMutation<number>((id) => ({ path: `/api/0/api-tokens/${id}/`, method: 'DELETE' }), { success: 'Token revogado' })
  const delUser = useApiMutation<string>((id) => ({ path: `/api/0/users/${id}/`, method: 'DELETE' }), { success: 'Usuário removido' })

  if (!u) return <Loading />
  const auth = root.data?.data.auth
  return (
    <div className="animate-in">
      <PageHeader icon={<UserCircle className="size-5" />} title="Conta" sub={u.email} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Perfil" />
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-3">
                <Avatar name={u.name || u.email} className="size-12 text-base" />
                <div>
                  <div className="font-semibold">{u.name || u.email}</div>
                  <div className="text-xs text-zinc-500">
                    entrou {timeAgo(u.dateJoined)} {u.isSuperuser && <Badge tone="violet">superuser</Badge>}
                  </div>
                </div>
              </div>
              <Field label="Nome">
                <Input value={p.name} onChange={(e) => setProfile({ ...p, name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fuso horário">
                  <Input placeholder="America/Sao_Paulo" value={p.timezone} onChange={(e) => setProfile({ ...p, timezone: e.target.value })} />
                </Field>
                <Field label="Ordem do stacktrace">
                  <Select value={p.stacktraceOrder} onChange={(e) => setProfile({ ...p, stacktraceOrder: Number(e.target.value) })}>
                    <option value={-1}>Padrão</option>
                    <option value={1}>Mais recente primeiro</option>
                    <option value={2}>Mais antigo primeiro</option>
                  </Select>
                </Field>
              </div>
              <Toggle checked={p.clock24Hours} onChange={(v) => setProfile({ ...p, clock24Hours: v })} label="Relógio de 24h" />
              <div className="flex justify-end">
                <Button variant="primary" disabled={!profile} loading={saveProfile.isPending} onClick={() => saveProfile.mutate()}>
                  Salvar
                </Button>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Mail className="size-4" /> E-mails
                </span>
              }
            />
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {emails.data?.data.map((e) => (
                <li key={e.email} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <span className="flex-1">{e.email}</span>
                  {e.isPrimary && <Badge tone="violet">principal</Badge>}
                  {e.isVerified ? (
                    <Badge tone="green">verificado</Badge>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => emailOp.mutate({ method: 'POST', email: e.email, confirm: true })}>
                      Reenviar confirmação
                    </Button>
                  )}
                  {!e.isPrimary && e.isVerified && (
                    <Button size="sm" variant="ghost" onClick={() => emailOp.mutate({ method: 'PUT', email: e.email })}>
                      Tornar principal
                    </Button>
                  )}
                  {!e.isPrimary && (
                    <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => emailOp.mutate({ method: 'DELETE', email: e.email })} confirmText="Remover?" />
                  )}
                </li>
              ))}
            </ul>
            <div className="flex gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
              <Input className="h-7 text-xs" type="email" placeholder="novo@email.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              <Button size="sm" variant="primary" disabled={!newEmail} icon={<Plus className="size-3.5" />} onClick={() => emailOp.mutate({ method: 'POST', email: newEmail })}>
                Adicionar
              </Button>
            </div>
          </Card>
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Bell className="size-4" /> Notificações
                </span>
              }
            />
            <div className="border-b border-zinc-100 p-4 dark:border-zinc-800">
              <Toggle
                checked={notif.data?.data.subscribeByDefault ?? true}
                onChange={(v) => setNotif.mutate(v)}
                label="Receber alertas de novos projetos por padrão"
              />
            </div>
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {projects.data?.data.map((pr) => {
                const v = alertPrefs.data?.data[pr.id] ?? -1
                return (
                  <li key={pr.id} className="flex items-center justify-between px-4 py-2 text-sm">
                    <span>{pr.name}</span>
                    <Select className="h-7 w-40 text-xs" value={v} onChange={(e) => setAlert.mutate({ project: pr.id, status: Number(e.target.value) })}>
                      <option value={-1}>Padrão</option>
                      <option value={1}>Sempre</option>
                      <option value={0}>Nunca</option>
                    </Select>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4" /> Token em uso
                </span>
              }
            />
            <KV
              rows={[
                ['label', auth?.label],
                ['criado', fmtDate(auth?.created)],
                ['escopos', <div className="flex flex-wrap gap-1 font-sans">{auth?.scopes.map((s) => <Badge key={s}>{s}</Badge>)}</div>],
              ]}
            />
          </Card>
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <KeyRound className="size-4" /> Auth tokens
                </span>
              }
            />
            {tokens.error ? (
              <div className="p-4 text-sm text-zinc-500">
                O GlitchTip só permite listar e criar tokens com sessão de navegador (não com outro token). Gerencie-os em{' '}
                <span className="font-mono">Perfil → Auth Tokens</span> na interface original.
              </div>
            ) : (
              <>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {tokens.data?.data.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                      <span className="flex-1">{t.label}</span>
                      <span className="text-xs text-zinc-500">{t.scopes.length} escopos</span>
                      <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => delToken.mutate(t.id)} confirmText="Revogar?" />
                    </li>
                  ))}
                </ul>
                <div className="space-y-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
                  <Input placeholder="label" value={label} onChange={(e) => setLabel(e.target.value)} />
                  <div className="flex flex-wrap gap-1">
                    {SCOPES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setScopes(scopes.includes(s) ? scopes.filter((x) => x !== s) : [...scopes, s])}
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${scopes.includes(s) ? 'bg-accent-500/15 text-accent-700 dark:text-accent-300' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <Button size="sm" variant="primary" disabled={!label} onClick={() => createToken.mutate()}>
                    Criar token
                  </Button>
                  {created && (
                    <div className="flex items-center gap-2 rounded bg-emerald-500/10 p-2 font-mono text-xs">
                      <span className="flex-1 truncate">{created}</span>
                      <CopyButton text={created} />
                    </div>
                  )}
                </div>
              </>
            )}
          </Card>
          {u.isSuperuser && (
            <Card className="overflow-hidden">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <Users className="size-4" /> Usuários da instância
                  </span>
                }
                sub="Visível porque você é superuser"
              />
              <Table head={<><Th>Usuário</Th><Th>Último login</Th><Th /></>}>
                {users.data?.data.map((x) => (
                  <tr key={x.id}>
                    <Td>
                      <div className="font-medium">{x.name || x.email}</div>
                      <div className="text-xs text-zinc-500">
                        {x.email} {x.isSuperuser && '· superuser'} {!x.isActive && '· inativo'}
                      </div>
                    </Td>
                    <Td className="text-xs text-zinc-500">{x.lastLogin ? timeAgo(x.lastLogin) : 'nunca'}</Td>
                    <Td className="text-right">
                      {x.id !== u.id && (
                        <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => delUser.mutate(x.id)} confirmText="Excluir usuário?" />
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
