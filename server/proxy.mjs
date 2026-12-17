// Tiny same-origin proxy: the browser calls /__gt/<path> with the header
// `x-gts-target: https://your-glitchtip`, and we forward it server-side.
// Needed because GlitchTip does not expose the Link / X-Hits headers over CORS,
// which breaks cursor pagination from a browser on another origin.
//
// GTS_ALLOWED_TARGETS="https://errors.a.com,https://glitchtip.b.com" restricts
// which instances can be reached (recommended whenever the server is exposed).
// GTS_DEFAULT_URL pre-fills the connect screen. Also serves /__health,
// /__gt-config and /__gt-login (email + password -> API token).

const PREFIX = '/__gt/'
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'proxy-authorization',
  'te', 'trailer', 'host', 'content-length', 'accept-encoding', 'cookie', 'origin', 'referer',
])

function allowedTargets() {
  return (process.env.GTS_ALLOWED_TARGETS ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

/** Validates the x-gts-target header against the allowlist; writes the error and returns null when invalid. */
function resolveTarget(req, res) {
  const target = String(req.headers['x-gts-target'] ?? '').replace(/\/+$/, '')
  let base
  try {
    base = new URL(target)
    if (!/^https?:$/.test(base.protocol)) throw new Error('protocol')
  } catch {
    json(res, 400, { detail: 'Missing or invalid x-gts-target header' })
    return null
  }
  const allow = allowedTargets()
  if (allow.length && !allow.includes(base.origin + base.pathname.replace(/\/+$/, ''))
      && !allow.includes(base.origin)) {
    json(res, 403, { detail: `Instance ${base.origin} is not in GTS_ALLOWED_TARGETS` })
    return null
  }
  return { target, base }
}

// Every scope GlitchTip knows: the token gets the same reach as the user's own role allows.
const ALL_SCOPES = [
  'project:read', 'project:write', 'project:admin', 'project:releases',
  'team:read', 'team:write', 'team:admin',
  'event:read', 'event:write', 'event:admin',
  'org:read', 'org:write', 'org:admin',
  'member:read', 'member:write', 'member:admin',
]

/**
 * POST /__gt-login {email, password, code?, label?} with x-gts-target.
 * Logs in with GlitchTip's browser session API (django-allauth headless), creates an
 * API token, logs out, and returns {token}. The password is never stored.
 */
async function handleLogin(req, res) {
  if (req.method !== 'POST') return json(res, 405, { detail: 'POST only' })
  const t = resolveTarget(req, res)
  if (!t) return
  const { target, base } = t
  const chunks = []
  for await (const c of req) chunks.push(c)
  let input
  try {
    input = JSON.parse(Buffer.concat(chunks).toString() || '{}')
  } catch {
    return json(res, 400, { detail: 'Invalid JSON' })
  }
  const jar = new Map()
  const call = async (path, method = 'GET', body) => {
    const headers = { accept: 'application/json', origin: base.origin, referer: `${base.origin}/` }
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
    if (jar.has('csrftoken')) headers['x-csrftoken'] = jar.get('csrftoken')
    if (body) headers['content-type'] = 'application/json'
    const r = await fetch(target + path, { method, headers, body: body && JSON.stringify(body), redirect: 'manual' })
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';')
      const i = kv.indexOf('=')
      jar.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim())
    }
    let data = null
    try { data = await r.json() } catch { /* non-JSON */ }
    return { status: r.status, data }
  }
  const allauthError = (r) => r.data?.errors?.map((e) => e.message).join(' ') || `HTTP ${r.status}`
  try {
    await call('/_allauth/browser/v1/auth/session')
    if (!jar.has('csrftoken')) return json(res, 502, { detail: 'A instância não retornou cookie CSRF. É um GlitchTip 5+?' })
    let r = await call('/_allauth/browser/v1/auth/login', 'POST', { email: input.email, password: input.password })
    const pending = r.data?.data?.flows?.find((f) => f.is_pending)?.id
    if (r.status === 401 && pending === 'mfa_authenticate') {
      if (!input.code) return json(res, 401, { detail: 'Código de dois fatores necessário', mfa: true })
      r = await call('/_allauth/browser/v1/auth/2fa/authenticate', 'POST', { code: String(input.code).trim() })
    }
    if (r.status !== 200) return json(res, r.status === 400 || r.status === 401 ? 401 : 502, { detail: allauthError(r), mfa: pending === 'mfa_authenticate' })
    const tok = await call('/api/0/api-tokens/', 'POST', { label: input.label || 'GlitchTip Studio', scopes: ALL_SCOPES })
    await call('/_allauth/browser/v1/auth/session', 'DELETE')
    if (tok.status >= 300 || !tok.data?.token) return json(res, 502, { detail: `Login ok, mas não foi possível criar o token: ${JSON.stringify(tok.data)}` })
    return json(res, 200, { token: tok.data.token, id: tok.data.id })
  } catch (e) {
    return json(res, 502, { detail: `Could not reach ${base.origin}: ${e?.cause?.code ?? e?.message ?? e}` })
  }
}

/** URL the connect screen pre-fills: GTS_DEFAULT_URL, or the only allowed target. */
function defaultUrl() {
  const allow = allowedTargets()
  return (process.env.GTS_DEFAULT_URL ?? '').trim().replace(/\/+$/, '') || (allow.length === 1 ? allow[0] : '')
}

export async function handleProxy(req, res) {
  if (req.url === '/__health') {
    json(res, 200, { ok: true })
    return true
  }
  if (req.url === '/__gt-config') {
    json(res, 200, { defaultUrl: defaultUrl(), restricted: allowedTargets().length > 0 })
    return true
  }
  if (req.url === '/__gt-login') {
    await handleLogin(req, res)
    return true
  }
  if (!req.url || !req.url.startsWith(PREFIX)) return false
  const t = resolveTarget(req, res)
  if (!t) return true
  const { target, base } = t
  const path = req.url.slice(PREFIX.length - 1)
  const url = target + path
  const headers = {}
  for (const [k, v] of Object.entries(req.headers)) {
    if (HOP_BY_HOP.has(k) || k.startsWith('x-gts-') || k.startsWith('sec-')) continue
    headers[k] = Array.isArray(v) ? v.join(', ') : v
  }
  const chunks = []
  for await (const c of req) chunks.push(c)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  try {
    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method ?? 'GET') ? undefined : body,
      redirect: 'manual',
    })
    const out = {}
    upstream.headers.forEach((v, k) => {
      if (['content-encoding', 'content-length', 'transfer-encoding', 'set-cookie', 'connection'].includes(k)) return
      out[k] = v
    })
    const buf = Buffer.from(await upstream.arrayBuffer())
    res.writeHead(upstream.status, out)
    res.end(buf)
  } catch (e) {
    res.writeHead(502, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ detail: `Could not reach ${base.origin}: ${e?.cause?.code ?? e?.message ?? e}` }))
  }
  return true
}
