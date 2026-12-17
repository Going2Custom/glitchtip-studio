import {
  Activity,
  Bug,
  ChevronsUpDown,
  Code2,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Rocket,
  ScrollText,
  Search,
  Server,
  Settings,
  Sun,
  UserCircle,
  Users,
  UsersRound,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useActive, useApi, useConnections } from '../lib/conn'
import type { InstanceSettings, Organization } from '../lib/types'
import { CommandPalette } from './CommandPalette'
import { cn } from './ui'

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('gts.theme', dark ? 'dark' : 'light')
  }, [dark])
  return [dark, setDark] as const
}

function NavItem({ to, icon, children, end }: { to: string; icon: ReactNode; children: ReactNode; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors',
          isActive
            ? 'bg-zinc-200/70 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white'
            : 'text-zinc-600 hover:bg-zinc-200/40 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-100',
        )
      }
    >
      <span className="[&>svg]:size-4">{icon}</span>
      {children}
    </NavLink>
  )
}

function Switcher() {
  const { conn, org, inst } = useActive()
  const { connections } = useConnections()
  const orgs = useApi<Organization[]>('/api/0/organizations/')
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  useEffect(() => {
    if (!open) return
    const h = () => setOpen(false)
    window.addEventListener('click', h)
    return () => window.removeEventListener('click', h)
  }, [open])
  const current = orgs.data?.data.find((o) => o.slug === org)
  return (
    <div className="relative">
      <button
        onClick={(e) => {
          e.stopPropagation()
          setOpen(!open)
        }}
        className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-600 text-sm font-bold text-white">
          {(current?.name ?? org).slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{current?.name ?? org}</span>
          <span className="block truncate text-xs text-zinc-500">{conn?.name}</span>
        </span>
        <ChevronsUpDown className="size-4 text-zinc-400" />
      </button>
      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-in absolute top-full right-0 left-0 z-40 mt-1 max-h-[70vh] overflow-auto rounded-lg border border-zinc-200 bg-white p-1 text-sm shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="px-2 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
            Organizações em {conn?.name}
          </div>
          {orgs.data?.data.map((o) => (
            <button
              key={o.slug}
              onClick={() => {
                setOpen(false)
                nav(`/${inst}/${o.slug}`)
              }}
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800',
                o.slug === org && 'font-medium text-accent-600 dark:text-accent-300',
              )}
            >
              {o.name}
            </button>
          ))}
          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />
          <div className="px-2 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">Instâncias</div>
          {connections.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setOpen(false)
                nav(`/${c.id}`)
              }}
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800',
                c.id === inst && 'font-medium',
              )}
            >
              <Server className="size-3.5 text-zinc-400" />
              <span className="truncate">{c.name}</span>
              <span className="ml-auto truncate text-xs text-zinc-400">{c.url.replace(/^https?:\/\//, '')}</span>
            </button>
          ))}
          <Link
            to="/connect"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded px-2 py-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Plus className="size-3.5" /> Adicionar instância
          </Link>
          <Link
            to="/"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded px-2 py-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Settings className="size-3.5" /> Gerenciar instâncias
          </Link>
        </div>
      )}
    </div>
  )
}

export function Layout() {
  const { base, conn } = useActive()
  const [dark, setDark] = useTheme()
  const [cmd, setCmd] = useState(false)
  const [mobile, setMobile] = useState(false)
  const settings = useApi<InstanceSettings>('/api/settings/')
  const features = settings.data?.data.enabledFeatures ?? []

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmd((v) => !v)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  if (!conn)
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <p className="mb-3 text-sm text-zinc-500">Instância não encontrada neste navegador.</p>
          <Link className="text-accent-600 underline" to="/">
            Voltar para as instâncias
          </Link>
        </div>
      </div>
    )

  const sidebar = (
    <aside className="flex h-full w-60 flex-col gap-4 border-r border-zinc-200 bg-zinc-100/50 p-3 dark:border-zinc-800/80 dark:bg-zinc-950">
      <Switcher />
      <button
        onClick={() => setCmd(true)}
        className="flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-500 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
      >
        <Search className="size-4" />
        Buscar…
        <kbd className="ml-auto rounded border border-zinc-200 px-1 text-[10px] dark:border-zinc-700">⌘K</kbd>
      </button>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto" onClick={() => setMobile(false)}>
        <NavItem to={base} end icon={<LayoutDashboard />}>
          Visão geral
        </NavItem>
        <NavItem to={`${base}/issues`} icon={<Bug />}>
          Issues
        </NavItem>
        <NavItem to={`${base}/performance`} icon={<Gauge />}>
          Performance
        </NavItem>
        {(features.includes('logs') || !features.length) && (
          <NavItem to={`${base}/logs`} icon={<ScrollText />}>
            Logs
          </NavItem>
        )}
        {(features.includes('uptime') || !features.length) && (
          <NavItem to={`${base}/uptime`} icon={<Activity />}>
            Uptime
          </NavItem>
        )}
        <NavItem to={`${base}/releases`} icon={<Rocket />}>
          Releases
        </NavItem>
        <div className="mt-4 mb-1 px-2.5 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">Organização</div>
        <NavItem to={`${base}/projects`} icon={<FolderKanban />}>
          Projetos
        </NavItem>
        <NavItem to={`${base}/teams`} icon={<UsersRound />}>
          Times
        </NavItem>
        <NavItem to={`${base}/members`} icon={<Users />}>
          Membros
        </NavItem>
        <NavItem to={`${base}/settings`} icon={<Settings />}>
          Configurações
        </NavItem>
        <div className="mt-4 mb-1 px-2.5 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">Você</div>
        <NavItem to={`${base}/account`} icon={<UserCircle />}>
          Conta
        </NavItem>
        <NavItem to={`${base}/explorer`} icon={<Code2 />}>
          API Explorer
        </NavItem>
      </nav>
      <div className="flex items-center justify-between border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
        <span title={conn.url}>GlitchTip {settings.data?.data.version ?? ''}</span>
        <button
          onClick={() => setDark(!dark)}
          className="rounded p-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-800"
          title="Alternar tema"
        >
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>
    </aside>
  )

  return (
    <div className="flex h-full">
      <div className="hidden md:block">{sidebar}</div>
      {mobile && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobile(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative h-full w-60" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </div>
        </div>
      )}
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-zinc-200 bg-white/80 px-4 py-2 backdrop-blur md:hidden dark:border-zinc-800 dark:bg-zinc-950/80">
          <button onClick={() => setMobile(true)} className="rounded p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Menu className="size-5" />
          </button>
          <span className="font-semibold">GlitchTip Studio</span>
        </div>
        <div className="mx-auto max-w-[1400px] px-4 py-6 md:px-8">
          <Outlet />
        </div>
      </main>
      <CommandPalette open={cmd} onClose={() => setCmd(false)} />
    </div>
  )
}
