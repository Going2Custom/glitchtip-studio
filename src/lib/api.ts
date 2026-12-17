export interface Connection {
  id: string
  name: string
  url: string
  token: string
  defaultOrg?: string
}

export type QueryValue = string | number | boolean | null | undefined | Array<string | number>
export type Query = Record<string, QueryValue>

export interface Page<T> {
  data: T
  next?: string
  prev?: string
  hits?: number
}

export class ApiError extends Error {
  status: number
  body: unknown
  constructor(status: number, message: string, body: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

export function normalizeUrl(url: string) {
  let u = url.trim().replace(/\/+$/, '')
  if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`
  return u
}

export function buildQuery(query?: Query) {
  const qs = new URLSearchParams()
  if (!query) return ''
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach((x) => qs.append(k, String(x)))
    else qs.append(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/**
 * GlitchTip answers with a Sentry-style Link header. Some endpoints wrap it in a
 * Python set repr (`{'<...>; rel="next"...'}`), so parse it with a lenient regex.
 */
export function parseLink(header: string | null) {
  const out: { next?: string; prev?: string } = {}
  if (!header) return out
  const re = /<([^>]+)>;\s*rel="(next|previous)";\s*results="(true|false)"(?:;\s*cursor="([^"]*)")?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(header))) {
    if (m[3] !== 'true') continue
    let cursor: string | undefined = m[4]
    if (!cursor) {
      try {
        cursor = new URL(m[1]).searchParams.get('cursor') ?? undefined
      } catch {
        /* ignore */
      }
    }
    if (!cursor) continue
    if (m[2] === 'next') out.next = cursor
    else out.prev = cursor
  }
  return out
}

function errorMessage(status: number, body: unknown) {
  if (body && typeof body === 'object') {
    const d = (body as { detail?: unknown }).detail
    if (typeof d === 'string') return d
    if (Array.isArray(d))
      return d
        .map((x: { loc?: unknown[]; msg?: string }) => `${(x.loc ?? []).slice(1).join('.')}: ${x.msg}`)
        .join('; ')
    const first = Object.entries(body as Record<string, unknown>)[0]
    if (first) return `${first[0]}: ${JSON.stringify(first[1])}`
  }
  if (typeof body === 'string' && body.length < 300) return body
  return `HTTP ${status}`
}

export interface RequestOptions {
  method?: string
  query?: Query
  body?: unknown
  signal?: AbortSignal
  raw?: boolean
}

export async function apiRequest<T = unknown>(
  conn: Pick<Connection, 'url' | 'token'>,
  path: string,
  opts: RequestOptions = {},
): Promise<Page<T>> {
  // Requests go through the same-origin proxy (server/proxy.mjs) so that the
  // Link / X-Hits headers GlitchTip does not expose over CORS stay readable.
  const url = `/__gt${path}${buildQuery(opts.query)}`
  const headers: Record<string, string> = { Accept: 'application/json', 'x-gts-target': normalizeUrl(conn.url) }
  if (conn.token) headers.Authorization = `Bearer ${conn.token}`
  let body: BodyInit | undefined
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  let res: Response
  try {
    res = await fetch(url, { method: opts.method ?? 'GET', headers, body, signal: opts.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'Não foi possível conectar ao servidor do GlitchTip Studio.', null)
  }
  const text = await res.text()
  let data: unknown = text
  if (text && (res.headers.get('content-type') ?? '').includes('json')) {
    try {
      data = JSON.parse(text)
    } catch {
      /* keep text */
    }
  } else if (!text) data = null
  if (!res.ok) throw new ApiError(res.status, errorMessage(res.status, data), data)
  const link = parseLink(res.headers.get('link'))
  const hits = res.headers.get('x-hits')
  return { data: data as T, ...link, hits: hits ? Number(hits) : undefined }
}
