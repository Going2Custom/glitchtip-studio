import { ArrowRight, KeyRound, Pencil, Plus, Server, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, Card, ConfirmButton, Empty, ErrorBox, Field, Input, Loading, Segmented } from '../components/ui'
import { ApiError, apiRequest, normalizeUrl, type Connection } from '../lib/api'
import { useConnections } from '../lib/conn'
import { slugify, uid } from '../lib/format'
import type { ApiRoot, Organization } from '../lib/types'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.15),transparent_60%)]">
      <div className="mx-auto max-w-3xl px-4 py-14">
        <div className="mb-10 flex items-center gap-3">
          <img src="/favicon.svg" className="size-10" alt="" />
          <div>
            <div className="text-lg font-semibold tracking-tight">GlitchTip Studio</div>
            <div className="text-sm text-zinc-500">Um frontend moderno para qualquer instância GlitchTip</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

export function InstancesPage() {
  const { connections, remove } = useConnections()
  if (!connections.length) return <Navigate to="/connect" replace />
  return (
    <Shell>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Instâncias</h1>
        <Link to="/connect">
          <Button variant="primary" icon={<Plus className="size-4" />}>
            Adicionar
          </Button>
        </Link>
      </div>
      <div className="space-y-2">
        {connections.map((c) => (
          <Card key={c.id} className="flex items-center gap-3 p-4">
            <div className="grid size-10 place-items-center rounded-lg bg-accent-500/10 text-accent-600 dark:text-accent-300">
              <Server className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{c.name}</div>
              <div className="truncate text-sm text-zinc-500">{c.url}</div>
            </div>
            <Link to={`/connect/${c.id}`}>
              <Button variant="ghost" size="sm" icon={<Pencil className="size-3.5" />} />
            </Link>
            <ConfirmButton size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onConfirm={() => remove(c.id)} confirmText="Remover?" />
            <Link to={`/${c.id}`}>
              <Button variant="primary" size="sm">
                Abrir <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-xs text-zinc-500">
        Os tokens ficam salvos apenas no localStorage deste navegador. As chamadas passam pelo proxy do próprio GlitchTip Studio.
      </p>
    </Shell>
  )
}

export function ConnectPage() {
  const { id } = useParams()
  const { connections, save } = useConnections()
  const existing = connections.find((c) => c.id === id)
  const [name, setName] = useState(existing?.name ?? '')
  const [url, setUrl] = useState(existing?.url ?? '')
  const [token, setToken] = useState(existing?.token ?? '')
  const [mode, setMode] = useState<'login' | 'token'>(existing ? 'token' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [needsMfa, setNeedsMfa] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const nav = useNavigate()

  useEffect(() => {
    if (existing) return
    fetch('/__gt-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((c: { defaultUrl?: string } | null) => {
        if (c?.defaultUrl) setUrl((u) => u || c.defaultUrl!)
      })
      .catch(() => {})
  }, [existing])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      let tk = token.trim()
      if (mode === 'login') {
        const r = await fetch('/__gt-login', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-gts-target': normalizeUrl(url) },
          body: JSON.stringify({ email, password, code: code || undefined, label: `GlitchTip Studio (${location.host})` }),
        })
        const body = await r.json().catch(() => ({}))
        if (body.mfa) setNeedsMfa(true)
        if (!r.ok) throw new ApiError(r.status, body.detail || `Falha no login (HTTP ${r.status})`, body)
        tk = body.token
        setToken(tk)
        setPassword('')
      }
      const conn = { url: normalizeUrl(url), token: tk }
      const root = await apiRequest<ApiRoot>(conn, '/api/0/')
      if (!root.data.user) throw new Error('Token inválido: a API respondeu sem usuário autenticado.')
      const orgs = await apiRequest<Organization[]>(conn, '/api/0/organizations/')
      const host = new URL(conn.url).host
      const c: Connection = {
        id: existing?.id ?? `${slugify(name || host)}-${uid()}`,
        name: name || host,
        ...conn,
        defaultOrg: orgs.data[0]?.slug,
      }
      save(c)
      nav(orgs.data[0] ? `/${c.id}/${orgs.data[0].slug}` : '/')
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell>
      <Card className="p-6">
        <h1 className="mb-1 text-lg font-semibold">{existing ? 'Editar instância' : 'Conectar uma instância GlitchTip'}</h1>
        <div className="mb-4">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { id: 'login', label: 'E-mail e senha' },
            { id: 'token', label: 'Auth token' },
          ]}
        />
        </div>
        <p className="mb-5 text-sm text-zinc-500">
          {mode === 'login' ? (
            <>
              Use o mesmo login do GlitchTip. O Studio entra uma vez, cria um auth token na sua conta e encerra a sessão. A senha
              não é guardada; o token aparece em <b>Conta</b> no GlitchTip e pode ser revogado lá.
            </>
          ) : (
            <>
              Crie um token em <b>Perfil → Auth Tokens</b> no GlitchTip (marque todos os escopos de leitura e, se quiser editar
              pelo Studio, os de escrita/admin).
            </>
          )}
        </p>
        <form onSubmit={submit} className="space-y-4">
          <Field label="URL da instância">
            <Input required placeholder="https://glitchtip.minhaempresa.com" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <Field label="Nome (opcional)">
            <Input placeholder="Produção, Cliente X…" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {mode === 'login' ? (
            <>
              <Field label="E-mail">
                <Input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Senha">
                <Input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              {needsMfa && (
                <Field label="Código de dois fatores" hint="Do app autenticador ou um código de recuperação.">
                  <Input required inputMode="numeric" autoComplete="one-time-code" className="font-mono" value={code} onChange={(e) => setCode(e.target.value)} />
                </Field>
              )}
            </>
          ) : (
            <Field label="Auth token" hint="Enviado como Authorization: Bearer <token>.">
              <div className="relative">
                <KeyRound className="absolute top-2 left-2.5 size-4 text-zinc-400" />
                <Input required type="password" className="pl-8 font-mono" value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
            </Field>
          )}
          {err ? <ErrorBox error={err} /> : null}
          <div className="flex justify-end gap-2">
            {connections.length > 0 && (
              <Link to="/">
                <Button type="button" variant="ghost">
                  Cancelar
                </Button>
              </Link>
            )}
            <Button variant="primary" loading={busy}>
              {mode === 'login' ? 'Entrar' : existing ? 'Salvar' : 'Conectar'}
            </Button>
          </div>
        </form>
      </Card>
    </Shell>
  )
}

/** /:inst → redirect to its first organization. */
export function InstanceIndex() {
  const { inst } = useParams()
  const { connections } = useConnections()
  const conn = connections.find((c) => c.id === inst)
  const [orgs, setOrgs] = useState<Organization[] | null>(null)
  const [err, setErr] = useState<unknown>(null)
  useEffect(() => {
    if (!conn) return
    apiRequest<Organization[]>(conn, '/api/0/organizations/')
      .then((r) => setOrgs(r.data))
      .catch(setErr)
  }, [conn])
  if (!conn) return <Navigate to="/" replace />
  if (err) return <ErrorBox error={err} />
  if (!orgs) return <Loading />
  if (!orgs.length)
    return (
      <Shell>
        <Empty title="Nenhuma organização">Crie uma organização nesta instância para começar.</Empty>
      </Shell>
    )
  return <Navigate to={`/${inst}/${orgs[0].slug}`} replace />
}
