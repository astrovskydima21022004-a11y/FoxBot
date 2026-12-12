import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity as ActivityGlyph, Loader2, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import { bridge, type ActivityRecord, type GuildData } from '../types'
import Select from '../components/Select'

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

function fmtDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function Thumb({
  id,
  api,
  onOpen,
}: {
  id: string
  api: NonNullable<ReturnType<typeof bridge>>
  onOpen: (url: string) => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .getActivityImage(id)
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
    return (
      <span className="grid h-14 w-20 place-items-center rounded-[6px] bg-white/[0.04] text-center text-[7px] text-white/30">
        недоступно
      </span>
    )
  }
  if (!url) {
    return (
      <span className="grid h-14 w-20 place-items-center rounded-[6px] bg-white/[0.04]">
        <Loader2 className="size-3.5 animate-spin text-white/25" />
      </span>
    )
  }
  return (
    <button type="button" onClick={() => onOpen(url)} className="cursor-zoom-in overflow-hidden rounded-[6px]" title="Открыть">
      <img src={url} alt="" className="h-14 w-20 object-cover transition hover:opacity-80" />
    </button>
  )
}

export default function ActivityPage(_props: { guild: GuildData }) {
  const api = bridge()
  const [records, setRecords] = useState<ActivityRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [eventKey, setEventKey] = useState('all')
  const [query, setQuery] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishMessage, setPublishMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getActivity()
      if (!result?.ok) {
        setError(result?.error || 'Не удалось загрузить активность')
        return
      }
      setRecords(result.records || [])
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!preview) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  const labels = useMemo(() => {
    const map = new Map<string, string>()
    for (const record of records) map.set(record.key, record.label || record.key)
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [records])

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase()
    return records.filter(record => {
      if (eventKey !== 'all' && record.key !== eventKey) return false
      if (!text) return true
      return `${record.displayName} ${record.username}`.toLowerCase().includes(text)
    })
  }, [records, eventKey, query])

  const counts = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>()
    for (const record of records) {
      const entry = map.get(record.key) || { label: record.label || record.key, count: 0 }
      entry.count += 1
      map.set(record.key, entry)
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [records])

  async function remove(record: ActivityRecord) {
    if (!api || deleting) return
    const confirmed = window.confirm(`Удалить активность «${record.label}» у ${record.displayName || record.username}?`)
    if (!confirmed) return
    setDeleting(record.id)
    setError(null)
    try {
      const result = await api.deleteActivity(record.id)
      if (!result?.ok) {
        setError(result?.error || 'Не удалось удалить')
        return
      }
      setRecords(current => current.filter(item => item.id !== record.id))
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setDeleting(null)
    }
  }

  async function publish() {
    if (!api) return
    setPublishing(true)
    setPublishMessage(null)
    try {
      const result = await api.publishActivityPanel()
      setPublishMessage(result.ok ? 'Панель опубликована в «моя-активность»' : result.error || 'Не удалось опубликовать')
    } catch (caught) {
      setPublishMessage(String((caught as Error)?.message || caught))
    } finally {
      setPublishing(false)
    }
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <ActivityGlyph className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Активность членов</h3>
        </div>
        <span className="text-[9px] text-white/30">скриншоты участия из «моя-активность»</span>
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

      {publishMessage && (
        <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-2 text-[10px] text-white/45">
          {publishMessage}
        </div>
      )}
      {error && (
        <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
          {error}
        </div>
      )}

      {counts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {counts.map(item => (
            <span
              key={item.label}
              className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[8.5px] text-white/55"
            >
              {item.label}
              <span className="ml-1 font-mono text-white/75">{item.count}</span>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={eventKey}
          onChange={id => setEventKey(id)}
          options={[
            { value: 'all', label: `Все события (${records.length})` },
            ...labels.map(([key, label]) => ({ value: key, label })),
          ]}
          className="min-w-[210px]"
        />
        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Поиск по участнику…"
          className="fox-input h-8 min-w-[180px] flex-1 px-2.5 text-[10px]"
        />
        <span className="ml-auto font-mono text-[9px] text-white/30">{filtered.length}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {!filtered.length && (
          <div className="panel px-3 py-8 text-center text-[10px] text-white/35">
            {records.length ? 'По фильтру ничего нет.' : 'Пока никто не добавил активность.'}
          </div>
        )}
        {filtered.slice(0, 200).map(record => (
          <div
            key={record.id}
            className="panel flex items-center gap-2.5 px-3 py-2"
          >
            <Thumb id={record.id} api={api!} onOpen={setPreview} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="grid size-4 place-items-center rounded-full bg-white/[0.08] text-[6px] font-bold text-white/50">
                  {initials(record.displayName || record.username || '?')}
                </span>
                <span className="truncate text-[10px] font-semibold text-white/85">
                  {record.displayName || record.username}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[8.5px] text-white/40">
                <span className="rounded-full border border-[color:var(--fox-accent)]/25 bg-[color:var(--fox-accent)]/[0.06] px-1.5 py-0.5 text-[8px] font-semibold text-[color:var(--fox-accent-soft)]">
                  {record.label}
                </span>
                <span className="font-mono text-white/25">{fmtDate(record.createdAt)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void remove(record)}
              disabled={deleting === record.id}
              className="text-white/25 transition hover:text-rose-300 disabled:opacity-50"
              title="Удалить запись"
            >
              {deleting === record.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            </button>
          </div>
        ))}
        {filtered.length > 200 && (
          <div className="text-center text-[8px] text-white/25">Показаны первые 200 — уточните поиск.</div>
        )}
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setPreview(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="absolute top-4 right-4 grid size-9 place-items-center rounded-full border border-white/15 bg-black/50 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Закрыть"
          >
            <X className="size-4" />
          </button>
          <img
            src={preview}
            alt="Скриншот активности"
            onClick={event => event.stopPropagation()}
            className="max-h-[92vh] max-w-[94vw] rounded-[12px] border border-white/10 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
