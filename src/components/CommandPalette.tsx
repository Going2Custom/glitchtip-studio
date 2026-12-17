import { Bug, CornerDownLeft, FolderKanban, Hash, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActive, useApi } from '../lib/conn'
import type { Issue, Project } from '../lib/types'
import { cn, LevelDot } from './ui'

interface Item {
  id: string
  label: string
  hint?: string
  icon: ReactNode
  to: string
}

const PAGES: [string, string][] = [
  ['Visão geral', ''],
  ['Issues', '/issues'],
  ['Performance', '/performance'],
  ['Logs', '/logs'],
  ['Uptime', '/uptime'],
  ['Releases', '/releases'],
  ['Projetos', '/projects'],
  ['Times', '/teams'],
  ['Membros', '/members'],
  ['Configurações da organização', '/settings'],
  ['Conta / tokens / notificações', '/account'],
  ['API Explorer', '/explorer'],
]

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { base, org } = useActive()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [sel, setSel] = useState(0)
  const nav = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 200)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => {
    if (open) {
      setQ('')
      setSel(0)
    }
  }, [open])

  const projects = useApi<Project[]>(open ? `/api/0/organizations/${org}/projects/` : null)
  const issues = useApi<Issue[]>(open && debounced.length > 1 ? `/api/0/organizations/${org}/issues/` : null, {
    query: debounced,
    limit: 8,
  })

  const items = useMemo<Item[]>(() => {
    const ql = q.toLowerCase()
    const out: Item[] = []
    PAGES.filter(([l]) => l.toLowerCase().includes(ql)).forEach(([l, p]) =>
      out.push({ id: `p${p}`, label: l, icon: <Hash className="size-4" />, to: base + p }),
    )
    projects.data?.data
      .filter((p) => p.slug.includes(ql) || p.name.toLowerCase().includes(ql))
      .slice(0, 6)
      .forEach((p) =>
        out.push({ id: `pr${p.slug}`, label: p.name, hint: 'projeto', icon: <FolderKanban className="size-4" />, to: `${base}/projects/${p.slug}` }),
      )
    if (debounced.length > 1)
      issues.data?.data.forEach((i) =>
        out.push({
          id: `i${i.id}`,
          label: i.title,
          hint: i.shortId,
          icon: <LevelDot level={i.level} className="mx-1" />,
          to: `${base}/issues/${i.id}`,
        }),
      )
    if (/^\d+$/.test(q))
      out.push({ id: 'goto', label: `Abrir issue #${q}`, icon: <Bug className="size-4" />, to: `${base}/issues/${q}` })
    return out
  }, [q, debounced, projects.data, issues.data, base])

  if (!open) return null
  const go = (it?: Item) => {
    if (!it) return
    onClose()
    nav(it.to)
  }
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-zinc-950/50 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="animate-in h-fit w-full max-w-xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2 border-b border-zinc-200 px-3 dark:border-zinc-800">
          <Search className="size-4 text-zinc-400" />
          <input
            ref={input}
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setSel(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSel((s) => Math.min(items.length - 1, s + 1))
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSel((s) => Math.max(0, s - 1))
              }
              if (e.key === 'Enter') go(items[sel])
            }}
            placeholder="Buscar páginas, projetos, issues (texto, is:unresolved, ID)…"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-1">
          {items.length === 0 && <div className="p-6 text-center text-sm text-zinc-500">Nada encontrado</div>}
          {items.map((it, i) => (
            <button
              key={it.id}
              onMouseEnter={() => setSel(i)}
              onClick={() => go(it)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm',
                i === sel ? 'bg-zinc-100 dark:bg-zinc-800' : '',
              )}
            >
              <span className="text-zinc-400">{it.icon}</span>
              <span className="truncate">{it.label}</span>
              {it.hint && <span className="ml-auto shrink-0 font-mono text-xs text-zinc-400">{it.hint}</span>}
              {i === sel && <CornerDownLeft className="size-3.5 shrink-0 text-zinc-400" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
