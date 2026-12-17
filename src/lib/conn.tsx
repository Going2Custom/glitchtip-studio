import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { apiRequest, type Connection, type Page, type Query, type RequestOptions } from './api'
import { toast } from './toast'

const KEY = 'gts.connections'

function load(): Connection[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

interface ConnCtx {
  connections: Connection[]
  save: (c: Connection) => void
  remove: (id: string) => void
}

const Ctx = createContext<ConnCtx | null>(null)

export function ConnectionsProvider({ children }: { children: ReactNode }) {
  const [connections, setConnections] = useState<Connection[]>(load)
  const persist = useCallback((next: Connection[]) => {
    localStorage.setItem(KEY, JSON.stringify(next))
    setConnections(next)
  }, [])
  const value = useMemo<ConnCtx>(
    () => ({
      connections,
      save: (c) => {
        const exists = connections.some((x) => x.id === c.id)
        persist(exists ? connections.map((x) => (x.id === c.id ? c : x)) : [...connections, c])
      },
      remove: (id) => persist(connections.filter((x) => x.id !== id)),
    }),
    [connections, persist],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useConnections() {
  const c = useContext(Ctx)
  if (!c) throw new Error('ConnectionsProvider missing')
  return c
}

/** Active instance + organization, taken from the /:inst/:org/... URL. */
export function useActive() {
  const { inst, org } = useParams()
  const { connections } = useConnections()
  const conn = connections.find((c) => c.id === inst)
  return { conn, inst: inst ?? '', org: org ?? '', base: `/${inst}/${org}` }
}

export function useConn() {
  const { conn } = useActive()
  if (!conn) throw new Error('No active GlitchTip instance')
  return conn
}

export function useApi<T>(
  path: string | null,
  query?: Query,
  opts?: Partial<UseQueryOptions<Page<T>>> & { refetchInterval?: number },
) {
  const { conn } = useActive()
  return useQuery<Page<T>>({
    queryKey: [conn?.id, path, query],
    queryFn: ({ signal }) => apiRequest<T>(conn!, path!, { query, signal }),
    enabled: !!conn && !!path && (opts?.enabled ?? true),
    placeholderData: keepPreviousData,
    ...opts,
  })
}

/** Cursor-paginated list rendered as "load more". */
export function useInfiniteApi<T>(path: string | null, query?: Query) {
  const { conn } = useActive()
  return useInfiniteQuery({
    queryKey: [conn?.id, 'inf', path, query],
    queryFn: ({ pageParam, signal }) =>
      apiRequest<T[]>(conn!, path!, { query: { ...query, cursor: pageParam || undefined }, signal }),
    initialPageParam: '',
    getNextPageParam: (last) => last.next,
    enabled: !!conn && !!path,
  })
}

export function useApiMutation<TBody = unknown, TRes = unknown>(
  build: (vars: TBody) => { path: string } & RequestOptions,
  opts?: { success?: string | ((r: TRes) => string); invalidate?: boolean; onSuccess?: (r: TRes, v: TBody) => void },
) {
  const { conn } = useActive()
  const qc = useQueryClient()
  return useMutation<TRes, Error, TBody>({
    mutationFn: async (vars) => {
      const { path, ...rest } = build(vars)
      const r = await apiRequest<TRes>(conn!, path, rest)
      return r.data
    },
    onSuccess: (r, v) => {
      if (opts?.invalidate !== false) qc.invalidateQueries({ queryKey: [conn?.id] })
      const msg = typeof opts?.success === 'function' ? opts.success(r) : opts?.success
      if (msg) toast(msg)
      opts?.onSuccess?.(r, v)
    },
    onError: (e) => toast(e.message, 'error'),
  })
}
