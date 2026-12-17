import { Download, GitBranch, KeyRound, Plus, Settings, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart } from '../components/charts'
import { Badge, Button, Card, CardHeader, ConfirmButton, ErrorBox, Field, Input, KV, Loading, PageHeader, Segmented, Select } from '../components/ui'
import { useActive, useApi, useApiMutation } from '../lib/conn'
import { compact, fmtDate, intervalFor, PERIODS, periodRange, type Period } from '../lib/format'
import type { Environment, InstanceSettings, Organization, Repository, SocialApp, StatsV2 } from '../lib/types'

const CATEGORIES = [
  { id: 'error', label: 'Erros', color: '#f43f5e' },
  { id: 'transaction', label: 'Transações', color: '#8b5cf6' },
]

function Usage() {
  const { org } = useActive()
  const [period, setPeriod] = useState<Period>('30d')
  const { start, end, hours } = periodRange(period)
  const interval = intervalFor(hours) === '1m' ? '1h' : intervalFor(hours)
  const q = (category: string) => ({ category, interval, field: 'sum(quantity)', start, end })
  const err = useApi<StatsV2>(`/api/0/organizations/${org}/stats_v2/`, q('error'))
  const tx = useApi<StatsV2>(`/api/0/organizations/${org}/stats_v2/`, q('transaction'))
  const all = [err, tx]
  const series = CATEGORIES.map((c, i) => {
    const d = all[i].data?.data
    return {
      name: c.label,
      color: c.color,
      points: d ? d.intervals.map((t, j) => ({ t: new Date(t).getTime(), v: d.groups.reduce((a, g) => a + (Object.values(g.series)[0]?.[j] ?? 0), 0) })) : [],
    }
  }).filter((s) => s.points.length)
  return (
    <Card>
      <CardHeader
        title="Uso / volume recebido"
        sub={series.map((s) => `${s.name}: ${compact(s.points.reduce((a, p) => a + p.v, 0))}`).join(' · ')}
        actions={<Segmented size="sm" value={period} onChange={setPeriod} options={PERIODS.filter((p) => p.id !== '1h').map((p) => ({ id: p.id, label: p.label }))} />}
      />
      <div className="p-4">{err.isLoading ? <Loading /> : <BarChart series={series} height={180} />}</div>
    </Card>
  )
}

export function OrgSettingsPage() {
  const { org, inst } = useActive()
  const nav = useNavigate()
  const o = useApi<Organization>(`/api/0/organizations/${org}/`)
  const settings = useApi<InstanceSettings>('/api/settings/')
  const envs = useApi<Environment[]>(`/api/0/organizations/${org}/environments/`)
  const repos = useApi<Repository[]>(`/api/0/organizations/${org}/repos/`)
  const social = useApi<SocialApp[]>(`/api/0/organizations/${org}/social-apps/`, undefined, { retry: false })
  const [name, setName] = useState<string | null>(null)
  const save = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/`, method: 'PUT', body: { name } }), { success: 'Organização salva' })
  const del = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/`, method: 'DELETE' }), { success: 'Organização excluída', onSuccess: () => nav(`/${inst}`) })
  const [newOrg, setNewOrg] = useState('')
  const createOrg = useApiMutation<void, Organization>(() => ({ path: `/api/0/organizations/`, method: 'POST', body: { name: newOrg } }), {
    success: 'Organização criada',
    onSuccess: (r) => nav(`/${inst}/${r.slug}`),
  })
  const [repoName, setRepoName] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const addRepo = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/repos/`, method: 'POST', body: { name: repoName, url: repoUrl } }), {
    success: 'Repositório adicionado',
    onSuccess: () => (setRepoName(''), setRepoUrl('')),
  })
  const [sa, setSa] = useState({ name: '', provider: 'openid_connect', clientID: '', clientSecret: '', serverUrl: '' })
  const addSocial = useApiMutation<void>(() => ({ path: `/api/0/organizations/${org}/social-apps/`, method: 'POST', body: { ...sa, serverUrl: sa.serverUrl || null } }), {
    success: 'Provedor SSO adicionado',
  })
  const [editSa, setEditSa] = useState<{ id: number; name: string; clientID: string; clientSecret: string; serverUrl: string } | null>(null)
  const updSocial = useApiMutation<void>(
    () => ({
      path: `/api/0/organizations/${org}/social-apps/${editSa!.id}/`,
      method: 'PUT',
      body: { name: editSa!.name, clientID: editSa!.clientID, clientSecret: editSa!.clientSecret || null, serverUrl: editSa!.serverUrl || null },
    }),
    { success: 'Provedor atualizado', onSuccess: () => setEditSa(null) },
  )
  const loginButtons = useApi<{ socialApps: { name: string; provider: string }[] }>(`/api/settings/${org}/`)
  const delSocial = useApiMutation<number>((id) => ({ path: `/api/0/organizations/${org}/social-apps/${id}/`, method: 'DELETE' }), { success: 'Provedor removido' })
  const [imp, setImp] = useState({ url: '', authToken: '', organizationSlug: '' })
  const doImport = useApiMutation<void>(() => ({ path: `/api/0/import/`, method: 'POST', body: imp }), { success: 'Importação iniciada' })

  if (o.error) return <ErrorBox error={o.error} />
  if (!o.data) return <Loading />
  const d = o.data.data
  const envNames = [...new Set(envs.data?.data.map((e) => e.name))]
  return (
    <div className="animate-in">
      <PageHeader icon={<Settings className="size-5" />} title="Configurações da organização" sub={d.name} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Geral" />
            <div className="space-y-3 p-4">
              <Field label="Nome">
                <div className="flex gap-2">
                  <Input value={name ?? d.name} onChange={(e) => setName(e.target.value)} />
                  <Button variant="primary" disabled={!name || name === d.name} loading={save.isPending} onClick={() => save.mutate()}>
                    Salvar
                  </Button>
                </div>
              </Field>
            </div>
            <KV
              rows={[
                ['slug', d.slug],
                ['criada', fmtDate(d.dateCreated)],
                ['aceitando eventos', d.isAcceptingEvents ? 'sim' : 'não (limite atingido)'],
                ['2FA obrigatório', d.require2fa ? 'sim' : 'não'],
                ['throttle', `${d.eventThrottleRate}%`],
              ]}
            />
          </Card>
          <Usage />
          <Card>
            <CardHeader title="Ambientes" sub="Detectados automaticamente a partir dos eventos" />
            <div className="flex flex-wrap gap-2 p-4">
              {envNames.length ? envNames.map((e) => <Badge key={e}>{e}</Badge>) : <span className="text-sm text-zinc-500">Nenhum</span>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Instância" />
            <KV
              rows={[
                ['versão', settings.data?.data.version],
                ['recursos', settings.data?.data.enabledFeatures.join(', ')],
                ['registro aberto', settings.data?.data.enableUserRegistration ? 'sim' : 'não'],
                ['criação de orgs', settings.data?.data.enableOrganizationCreation ? 'sim' : 'não'],
                ['fuso do servidor', settings.data?.data.serverTimeZone],
              ]}
            />
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <GitBranch className="size-4" /> Repositórios
                </span>
              }
              sub="Usados para vincular commits às releases"
            />
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {repos.data?.data.map((r) => (
                <li key={r.id} className="px-4 py-2 text-sm">
                  <div className="font-medium">{r.name}</div>
                  <div className="font-mono text-xs text-zinc-500">{r.url}</div>
                </li>
              ))}
              {!repos.data?.data.length && <li className="px-4 py-3 text-xs text-zinc-500">Nenhum repositório</li>}
            </ul>
            <div className="flex gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
              <Input className="h-7 text-xs" placeholder="org/repo" value={repoName} onChange={(e) => setRepoName(e.target.value)} />
              <Input className="h-7 text-xs" placeholder="https://github.com/org/repo" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} />
              <Button size="sm" variant="primary" disabled={!repoName} icon={<Plus className="size-3.5" />} onClick={() => addRepo.mutate()} />
            </div>
          </Card>
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <KeyRound className="size-4" /> SSO da organização
                </span>
              }
              sub="Provedores OpenID Connect / Google para login"
            />
            {social.error ? (
              <div className="p-4 text-xs text-zinc-500">Indisponível para este token ({(social.error as Error).message}).</div>
            ) : (
              <>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {social.data?.data.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
                      <Badge>{s.provider}</Badge>
                      <span className="flex-1">{s.name}</span>
                      <Button size="sm" variant="ghost" onClick={() => setEditSa({ id: s.id, name: s.name, clientID: s.clientID, clientSecret: '', serverUrl: s.serverUrl ?? '' })}>
                        Editar
                      </Button>
                      <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => delSocial.mutate(s.id)} confirmText="Remover?" />
                    </li>
                  ))}
                  {!social.data?.data.length && <li className="px-4 py-3 text-xs text-zinc-500">Nenhum provedor</li>}
                </ul>
                {editSa && (
                  <div className="grid grid-cols-2 gap-2 border-t border-zinc-100 bg-accent-500/5 p-3 dark:border-zinc-800">
                    <Input className="h-7 text-xs" value={editSa.name} onChange={(e) => setEditSa({ ...editSa, name: e.target.value })} />
                    <Input className="h-7 text-xs" value={editSa.clientID} onChange={(e) => setEditSa({ ...editSa, clientID: e.target.value })} />
                    <Input className="h-7 text-xs" type="password" placeholder="novo secret (vazio = manter)" value={editSa.clientSecret} onChange={(e) => setEditSa({ ...editSa, clientSecret: e.target.value })} />
                    <Input className="h-7 text-xs" placeholder="server url" value={editSa.serverUrl} onChange={(e) => setEditSa({ ...editSa, serverUrl: e.target.value })} />
                    <Button size="sm" variant="ghost" onClick={() => setEditSa(null)}>
                      Cancelar
                    </Button>
                    <Button size="sm" variant="primary" loading={updSocial.isPending} onClick={() => updSocial.mutate()}>
                      Salvar provedor
                    </Button>
                  </div>
                )}
                <div className="px-4 py-2 text-xs text-zinc-500">
                  Botões de login exibidos para esta org:{' '}
                  {loginButtons.data?.data.socialApps.length ? loginButtons.data.data.socialApps.map((x) => x.name).join(', ') : 'nenhum'}
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800">
                  <Input className="h-7 text-xs" placeholder="nome" value={sa.name} onChange={(e) => setSa({ ...sa, name: e.target.value })} />
                  <Select className="h-7 text-xs" value={sa.provider} onChange={(e) => setSa({ ...sa, provider: e.target.value })}>
                    <option value="openid_connect">OpenID Connect</option>
                    <option value="google">Google</option>
                  </Select>
                  <Input className="h-7 text-xs" placeholder="client id" value={sa.clientID} onChange={(e) => setSa({ ...sa, clientID: e.target.value })} />
                  <Input className="h-7 text-xs" type="password" placeholder="client secret" value={sa.clientSecret} onChange={(e) => setSa({ ...sa, clientSecret: e.target.value })} />
                  <Input className="col-span-2 h-7 text-xs" placeholder="server url (OIDC)" value={sa.serverUrl} onChange={(e) => setSa({ ...sa, serverUrl: e.target.value })} />
                  <Button size="sm" variant="primary" className="col-span-2" disabled={!sa.name || !sa.clientID} onClick={() => addSocial.mutate()}>
                    Adicionar provedor
                  </Button>
                </div>
              </>
            )}
          </Card>
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Download className="size-4" /> Importar de Sentry/GlitchTip
                </span>
              }
              sub="Copia projetos, times e membros de outra instância"
            />
            <div className="space-y-2 p-4">
              <Input placeholder="URL de origem" value={imp.url} onChange={(e) => setImp({ ...imp, url: e.target.value })} />
              <Input placeholder="auth token de origem" type="password" value={imp.authToken} onChange={(e) => setImp({ ...imp, authToken: e.target.value })} />
              <Input placeholder="slug da organização de origem" value={imp.organizationSlug} onChange={(e) => setImp({ ...imp, organizationSlug: e.target.value })} />
              <div className="flex justify-end">
                <Button variant="primary" disabled={!imp.url || !imp.authToken} loading={doImport.isPending} onClick={() => doImport.mutate()}>
                  Importar
                </Button>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Nova organização" />
            <div className="flex gap-2 p-4">
              <Input placeholder="Nome" value={newOrg} onChange={(e) => setNewOrg(e.target.value)} />
              <Button variant="primary" disabled={!newOrg} onClick={() => createOrg.mutate()}>
                Criar
              </Button>
            </div>
          </Card>
          <Card className="border-rose-500/30">
            <CardHeader title={<span className="text-rose-600 dark:text-rose-400">Zona de perigo</span>} />
            <div className="flex items-center justify-between p-4 text-sm">
              <span className="text-zinc-500">Excluir a organização apaga todos os projetos, issues e eventos.</span>
              <ConfirmButton icon={<Trash2 className="size-4" />} onConfirm={() => del.mutate()} confirmText="Excluir tudo?">
                Excluir
              </ConfirmButton>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
