import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, Lightbulb, Loader2, RefreshCw, Send, Trash2, Upload, X } from 'lucide-react'
import { bridge, type GuildData, type SupportRecord } from '../types'
import Select from '../components/Select'

function fmtDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || '?'
  )
}

function Shot({ id, api, onOpen }: { id: string; api: NonNullable<ReturnType<typeof bridge>>; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .getSupportImage(id)
      .then(result => {
        if (!alive) return
        if (result?.ok && result.dataUrl) setUrl(result.dataUrl)
        else setFailed(true)
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [api, id])

  if (failed) {
    return <span className="grid h-16 w-24 place-items-center rounded-[6px] bg-white/[0.04] text-[7px] text-white/30">недоступно</span>
  }
  if (!url) {
    return (
      <span className="grid h-16 w-24 place-items-center rounded-[6px] bg-white/[0.04]">
        <Loader2 className="size-3.5 animate-spin text-white/25" />
      </span>
    )
  }
  return (
    <button type="button" onClick={() => onOpen(url)} className="cursor-zoom-in overflow-hidden rounded-[6px]" title="Открыть">
      <img src={url} alt="" className="h-16 w-24 object-cover transition hover:opacity-80" />
    </button>
  )
}

export default function Support(_props: { guild: GuildData }) {
  const api = bridge()
  const [records, setRecords] = useState<SupportRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<'all' | 'bug' | 'idea'>('all')
  const [status, setStatus] = useState<'all' | 'new' | 'resolved'>('all')
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getSupport()
      if (result?.ok) setRecords(result.records || [])
      else setError(result?.error || 'Не удалось загрузить обращения')
    } catch (cause) {
      setError(String((cause as Error)?.message || cause))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!preview) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [preview])

  const filtered = useMemo(
    () =>
      records.filter(item => {
        if (kind !== 'all' && item.type !== kind) return false
        if (status !== 'all' && item.status !== status) return false
        return true
      }),
    [records, kind, status]
  )

  const counters = useMemo(
    () => ({
      all: records.length,
      bug: records.filter(item => item.type === 'bug').length,
      idea: records.filter(item => item.type === 'idea').length,
      fresh: records.filter(item => item.status === 'new').length
    }),
    [records]
  )

  async function toggle(item: SupportRecord) {
    if (!api) return
    setBusy(item.id)
    try {
      const next = item.status === 'resolved' ? 'new' : 'resolved'
      const result = await api.setSupportStatus(item.id, next)
      if (result?.ok) {
        setRecords(current => current.map(entry => (entry.id === item.id ? { ...entry, status: next } : entry)))
      } else {
        setError(result?.error || 'Не удалось изменить статус')
      }
    } catch (cause) {
      setError(String((cause as Error)?.message || cause))
    } finally {
      setBusy(null)
    }
  }

  async function remove(item: SupportRecord) {
    if (!api) return
    if (!window.confirm(`Удалить обращение «${item.title}»?`)) return
    setBusy(item.id)
    try {
      const result = await api.deleteSupport(item.id)
      if (result?.ok) setRecords(current => current.filter(entry => entry.id !== item.id))
      else setError(result?.error || 'Не удалось удалить обращение')
    } catch (cause) {
      setError(String((cause as Error)?.message || cause))
    } finally {
      setBusy(null)
    }
  }

  async function publish() {
    if (!api) return
    setPublishing(true)
    setNote(null)
    try {
      const result = await api.publishSupportPanel()
      setNote(result?.ok ? 'Панель опубликована в «Техническая поддержка»' : result?.error || 'Не удалось опубликовать панель')
    } catch (cause) {
      setNote(String((cause as Error)?.message || cause))
    } finally {
      setPublishing(false)
    }
  }

  const filters: Array<{ id: 'all' | 'bug' | 'idea'; label: string; count: number }> = [
    { id: 'all', label: 'Все', count: counters.all },
    { id: 'bug', label: 'Проблемы', count: counters.bug },
    { id: 'idea', label: 'Предложения', count: counters.idea }
  ]

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Техническая поддержка</h3>
        </div>
        <span className="text-[9px] text-white/30">обращения из канала «Техническая поддержка»</span>
        <button
          type="button"
          onClick={() => void publish()}
          disabled={publishing}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {publishing ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
          Опубликовать панель
        </button>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
      </div>

      {note && (
        <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-2 text-[10px] text-white/45">{note}</div>
      )}
      {error && (
        <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">{error}</div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {filters.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`h-7 rounded-full border px-2.5 text-[9px] font-semibold transition ${
                kind === item.id
                  ? 'border-[color:var(--fox-accent)]/40 bg-[color:var(--fox-accent)]/[0.12] text-[color:var(--fox-accent-soft)]'
                  : 'border-white/[0.07] bg-white/[0.02] text-white/45 hover:text-white/70'
              }`}
            >
              {item.label} · {item.count}
            </button>
          ))}
        </div>
        <span className="rounded-full border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1 text-[8.5px] text-amber-200/80">
          Новых: {counters.fresh}
        </span>
        <div className="ml-auto w-40">
          <Select
            value={status}
            onChange={value => setStatus(value as 'all' | 'new' | 'resolved')}
            options={[
              { value: 'all', label: 'Все статусы' },
              { value: 'new', label: 'Новые' },
              { value: 'resolved', label: 'Решённые' }
            ]}
          />
        </div>
        <span className="font-mono text-[9px] text-white/30">{filtered.length}</span>
      </div>

      <div className="grid gap-2 xl:grid-cols-2">
        {!filtered.length && (
          <div className="panel px-3 py-8 text-center text-[10px] text-white/35 xl:col-span-2">
            {records.length ? 'По фильтру ничего нет.' : 'Обращений пока нет — кнопки появятся в канале после публикации панели.'}
          </div>
        )}
        {filtered.map(item => (
          <article key={item.id} className="panel flex flex-col gap-2 px-3 py-2.5">
            <div className="flex items-start gap-2">
              <span
                className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-[6px] ${
                  item.type === 'idea' ? 'bg-emerald-400/10 text-emerald-300/90' : 'bg-rose-400/10 text-rose-300/90'
                }`}
              >
                {item.type === 'idea' ? <Lightbulb className="size-3.5" /> : <AlertCircle className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h4 className="truncate text-[11px] font-bold text-white/90">{item.title}</h4>
                  <span
                    className={`ml-auto shrink-0 rounded-full border px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-wide ${
                      item.status === 'resolved'
                        ? 'border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-300/80'
                        : 'border-amber-400/25 bg-amber-400/[0.08] text-amber-200/80'
                    }`}
                  >
                    {item.status === 'resolved' ? 'решено' : 'новое'}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[8.5px] text-white/35">
                  <span className="grid size-4 place-items-center rounded-full bg-white/[0.08] text-[6px] font-bold text-white/50">
                    {initials(item.displayName || item.username || '?')}
                  </span>
                  <span className="font-semibold text-white/55">{item.displayName || item.username}</span>
                  <span>·</span>
                  <span>{fmtDate(item.createdAt)}</span>
                </div>
              </div>
            </div>

            <p className="whitespace-pre-wrap text-[10px] leading-relaxed text-white/60">{item.text}</p>

            <div className="mt-auto flex items-center gap-2">
              {item.hasImage && api && <Shot id={item.id} api={api} onOpen={setPreview} />}
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggle(item)}
                  disabled={busy === item.id}
                  className="fox-btn fox-btn-ghost flex h-7 items-center gap-1 px-2 text-[9px] disabled:opacity-50"
                  title={item.status === 'resolved' ? 'Вернуть в новые' : 'Отметить решённым'}
                >
                  {busy === item.id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : item.status === 'resolved' ? (
                    <X className="size-3" />
                  ) : (
                    <Check className="size-3" />
                  )}
                  {item.status === 'resolved' ? 'Вернуть' : 'Решено'}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(item)}
                  disabled={busy === item.id}
                  className="fox-btn fox-btn-ghost flex h-7 items-center gap-1 px-2 text-[9px] text-rose-300/80 disabled:opacity-50"
                  title="Удалить обращение"
                >
                  <Trash2 className="size-3" />
                  Удалить
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6"
          onClick={() => setPreview(null)}
          role="presentation"
        >
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            title="Закрыть"
          >
            <X className="size-4" />
          </button>
          <img src={preview} alt="" className="max-h-full max-w-full rounded-[10px] object-contain" onClick={event => event.stopPropagation()} />
        </div>
      )}
    </div>
  )
}
