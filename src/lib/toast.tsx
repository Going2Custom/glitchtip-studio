import { CheckCircle2, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

type Toast = { id: number; text: string; kind: 'ok' | 'error' }
let listeners: ((t: Toast[]) => void)[] = []
let items: Toast[] = []
let seq = 0

export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const t = { id: ++seq, text, kind }
  items = [...items, t]
  listeners.forEach((l) => l(items))
  setTimeout(() => {
    items = items.filter((x) => x.id !== t.id)
    listeners.forEach((l) => l(items))
  }, kind === 'error' ? 6000 : 3000)
}

export function Toaster() {
  const [list, setList] = useState<Toast[]>(items)
  useEffect(() => {
    listeners.push(setList)
    return () => {
      listeners = listeners.filter((l) => l !== setList)
    }
  }, [])
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[100] flex flex-col gap-2">
      {list.map((t) => (
        <div
          key={t.id}
          className="animate-in pointer-events-auto flex max-w-sm items-start gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
        >
          {t.kind === 'ok' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0 text-rose-500" />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  )
}
