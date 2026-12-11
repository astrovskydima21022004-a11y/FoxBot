import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ClipboardList,
  Loader2,
  MessageSquare,
  RefreshCw,
  TrendingUp,
  Upload,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react'
import { bridge, type GuildData, type PromotionEntry, type PromotionsPayload } from '../types'

const PERIODS: { id: 'week' | 'month' | 'all'; label: string }[] = [
  { id: 'week', label: 'неделя' },
  { id: 'month', label: 'месяц' },
  { id: 'all', label: 'всё время' },
]

function fmtDuration(ms: number) {
  const value = Math.max(0, Number(ms) || 0)
  if (value < 60_000) return value > 0 ? '< 1 мин' : '0 мин'
  const totalMin = Math.round(value / 60_000)
  const hours = Math.floor(totalMin / 60)
  const minutes = totalMin % 60
  if (hours <= 0) return `${minutes} мин`
  if (minutes === 0) return `${hours} ч`
  return `${hours} ч ${minutes} мин`
}

function fmtDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  pending: { label: 'в очереди', className: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-200/80' },
  approved: { label: 'одобрена', className: 'border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-200/80' },
  rejected: { label: 'отклонена', className: 'border-rose-400/25 bg-rose-400/[0.08] text-rose-200/80' },
}

export default function Promotions({ guild }: { guild: GuildData }) {
  const api = bridge()
  const [data, setData] = useState<PromotionsPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const [screenshotLoading, setScreenshotLoading] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [tab, setTab] = useState<'pending' | 'done'>('pending')
  const [deciding, setDeciding] = useState<'approved' | 'rejected' | null>(null)
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishMessage, setPublishMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getPromotions()
      if (!result?.ok) {
        setError(result?.error || 'Не удалось загрузить заявки')
        setData({ ok: false, entries: [], summaries: {} })
        return
      }
      setData(result)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  const entries = data?.entries ?? []
  const pendingEntries = useMemo(() => entries.filter(entry => entry.status === 'pending'), [entries])
  const doneEntries = useMemo(() => entries.filter(entry => entry.status !== 'pending'), [entries])
  const visibleEntries = tab === 'pending' ? pendingEntries : doneEntries
  const selected = useMemo(
    () => visibleEntries.find(entry => entry.id === selectedId) || visibleEntries[0] || null,
    [visibleEntries, selectedId]
  )
  const summary = selected ? data?.summaries?.[selected.userId] : null
  const member = selected ? guild.members.find(item => item.id === selected.userId) : null

  useEffect(() => {
    let cancelled = false
    setScreenshot(null)
    setScreenshotLoading(false)
    if (!api || !selected) return () => { cancelled = true }

    setScreenshotLoading(true)
    api
      .getPromotionScreenshot(selected.id)
      .then(result => {
        if (cancelled) return
        setScreenshot(result?.ok && result.dataUrl ? result.dataUrl : null)
      })
      .catch(() => {
        if (!cancelled) setScreenshot(null)
      })
      .finally(() => {
        if (!cancelled) setScreenshotLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [api, selected])

  useEffect(() => {
    if (!preview) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  async function decide(decision: 'approved' | 'rejected') {
    if (!api || !selected || deciding) return
    setDeciding(decision)
    setDecisionMessage(null)
    try {
      const result = await api.decidePromotion(selected.id, decision)
      if (!result?.ok) {
        setDecisionMessage(result?.error || 'Не удалось обработать заявку')
        return
      }
      setDecisionMessage(decision === 'approved' ? 'Заявка одобрена и убрана из очереди' : 'Заявка отклонена и убрана из очереди')
      setSelectedId(null)
      await load()
    } catch (caught) {
      setDecisionMessage(String((caught as Error)?.message || caught))
    } finally {
      setDeciding(null)
    }
  }

  async function publish() {
    if (!api) return
    setPublishing(true)
    setPublishMessage(null)
    try {
      const result = await api.publishPromotionPanel()
      setPublishMessage(
        result.ok ? 'Панель опубликована в канале повышений' : result.error || 'Не удалось опубликовать'
      )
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
          <TrendingUp className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Повышения</h3>
        </div>
        <span className="text-[9px] text-white/30">заявки из канала «отправить-на-повышение»</span>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
        <button
          type="button"
          onClick={() => void publish()}
          disabled={publishing}
          className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {publishing ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
          Опубликовать панель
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

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <section className="panel p-3">
          <div className="flex items-center gap-2 px-1">
            <ClipboardList className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Заявки</h4>
            <span className="ml-auto font-mono text-[9px] text-white/30">{visibleEntries.length}</span>
          </div>

          <div className="mt-2 flex items-center gap-1 px-1">
            {([
              ['pending', 'Очередь', pendingEntries.length],
              ['done', 'Решённые', doneEntries.length],
            ] as const).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id)
                  setSelectedId(null)
                  setDecisionMessage(null)
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-semibold transition ${
                  tab === id
                    ? 'border-[#ff3052]/35 bg-[#ff3052]/[0.08] text-[#ffb3c2]'
                    : 'border-white/[0.06] bg-white/[0.015] text-white/35 hover:text-white/70'
                }`}
              >
                {label} <span className="ml-0.5 font-mono text-[8px] opacity-60">{count}</span>
              </button>
            ))}
          </div>

          <div className="mt-2 flex max-h-[calc(100vh-290px)] flex-col gap-1 overflow-y-auto pr-1">
            {!visibleEntries.length && (
              <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-6 text-center text-[10px] text-white/35">
                {tab === 'pending'
                  ? 'Очередь пуста — новых заявок нет.'
                  : 'Решённых заявок пока нет.'}
              </div>
            )}
            {visibleEntries.map(entry => {
              const active = selected?.id === entry.id
              const status = STATUS_META[entry.status] || STATUS_META.pending
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(entry.id)
                    setDecisionMessage(null)
                  }}
                  className={`flex flex-col gap-0.5 rounded-[9px] border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-[color:var(--fox-accent)]/35 bg-[color:var(--fox-accent)]/[0.07]'
                      : 'border-white/[0.05] bg-white/[0.015] hover:border-white/[0.12] hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="truncate text-[10.5px] font-semibold text-white/85">{entry.nick || entry.username}</span>
                  <span className="truncate text-[9px] text-white/40">
                    {entry.position || 'должность не указана'} · {entry.days || '?'} дн.
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[8px] text-white/25">{fmtDate(entry.createdAt)}</span>
                    <span className={`rounded-full border px-1.5 py-0.5 text-[7.5px] font-semibold ${status.className}`}>
                      {status.label}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="panel p-4">
          {!selected ? (
            <div className="flex h-full min-h-[220px] items-center justify-center text-[10px] text-white/35">
              Выберите заявку слева
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="size-3.5 text-[color:var(--fox-accent)]" />
                  <h4 className="text-[11px] font-bold">Анкета · {selected.nick || selected.username}</h4>
                </div>
                {(() => {
                  const status = STATUS_META[selected.status] || STATUS_META.pending
                  return (
                    <span className={`ml-auto rounded-full border px-2 py-0.5 text-[8.5px] font-semibold ${status.className}`}>
                      {status.label}
                    </span>
                  )
                })()}
                <span className="font-mono text-[8.5px] text-white/25">{fmtDate(selected.createdAt)}</span>
              </div>

              <div className="mt-2.5 grid gap-1.5 sm:grid-cols-3">
                <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                  <div className="text-[8px] uppercase tracking-[0.12em] text-white/30">Игровой ник</div>
                  <div className="mt-0.5 truncate text-[11px] font-semibold text-white/85">{selected.nick || '—'}</div>
                </div>
                <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                  <div className="text-[8px] uppercase tracking-[0.12em] text-white/30">Должность</div>
                  <div className="mt-0.5 truncate text-[11px] font-semibold text-white/85">{selected.position || '—'}</div>
                </div>
                <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                  <div className="text-[8px] uppercase tracking-[0.12em] text-white/30">Дней на должности</div>
                  <div className="mt-0.5 truncate text-[11px] font-semibold text-white/85">{selected.days || '—'}</div>
                </div>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[9px] text-white/35">
                <span>
                  Discord: <span className="text-white/60">{member?.displayName || selected.username}</span>
                </span>
                {selected.screenshotUrl && (
                  <a
                    href={selected.screenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-300/70 underline decoration-sky-400/30 hover:text-sky-200"
                  >
                    скриншот активности
                  </a>
                )}
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-2.5">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">
                    <MessageSquare className="size-3" /> Отчёты
                  </div>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {PERIODS.map(item => (
                      <div key={item.id} className="flex items-baseline justify-between gap-2">
                        <span className="text-[9px] text-white/35">{item.label}</span>
                        <span className="font-mono text-[11px] font-bold text-white/85">
                          {summary?.reports?.[item.id] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-2.5">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">
                    <UserCheck className="size-3" /> Принял людей
                  </div>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {PERIODS.map(item => (
                      <div key={item.id} className="flex items-baseline justify-between gap-2">
                        <span className="text-[9px] text-white/35">{item.label}</span>
                        <span className="font-mono text-[11px] font-bold text-white/85">
                          {summary?.hires?.[item.id] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-2.5">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">
                    <Volume2 className="size-3" /> В войсе
                  </div>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {PERIODS.map(item => (
                      <div key={item.id} className="flex items-baseline justify-between gap-2">
                        <span className="text-[9px] text-white/35">{item.label}</span>
                        <span className="font-mono text-[10px] font-bold text-white/85">
                          {fmtDuration(summary?.voice?.[item.id] ?? 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {screenshot || selected.screenshotUrl ? (
                <button
                  type="button"
                  onClick={() => setPreview(screenshot || selected.screenshotUrl)}
                  className="group mt-3 block w-full cursor-zoom-in rounded-[10px] focus:outline-none"
                  title="Открыть скриншот на весь экран"
                >
                  <img
                    src={screenshot || selected.screenshotUrl}
                    alt="Скриншот активности"
                    className="max-h-[260px] w-full rounded-[10px] border border-white/[0.08] object-contain transition-colors group-hover:border-[color:var(--fox-accent)]/40"
                  />
                  <span className="mt-1 block text-center text-[8.5px] text-white/30 group-hover:text-white/50">
                    нажмите, чтобы увеличить
                  </span>
                </button>
              ) : screenshotLoading ? (
                <div className="mt-3 flex items-center gap-1.5 text-[9px] text-white/35">
                  <Loader2 className="size-3 animate-spin" /> Загрузка скриншота…
                </div>
              ) : (
                <div className="mt-3 rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-2 text-[9px] text-white/35">
                  Скриншот не сохранился — попросите отправить заявку ещё раз.
                </div>
              )}

              {selected.status === 'pending' ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void decide('approved')}
                    disabled={Boolean(deciding)}
                    className="fox-btn fox-btn-primary disabled:opacity-50"
                  >
                    {deciding === 'approved' ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <UserCheck className="size-3.5" />
                    )}
                    Одобрить
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide('rejected')}
                    disabled={Boolean(deciding)}
                    className="fox-btn fox-btn-ghost text-rose-200/60 disabled:opacity-50"
                  >
                    {deciding === 'rejected' ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <X className="size-3.5" />
                    )}
                    Отклонить
                  </button>
                  {decisionMessage && <span className="text-[9px] text-white/45">{decisionMessage}</span>}
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[9px] text-white/40">
                  {selected.status === 'approved' ? (
                    <UserCheck className="size-3.5 text-emerald-300/80" />
                  ) : (
                    <X className="size-3.5 text-rose-300/80" />
                  )}
                  {selected.status === 'approved' ? 'Заявка одобрена' : 'Заявка отклонена'}
                  {decisionMessage && <span className="text-white/30">· {decisionMessage}</span>}
                </div>
              )}
            </>
          )}
        </section>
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
            className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Закрыть"
          >
            <X className="size-4" />
          </button>
          <img
            src={preview}
            alt="Скриншот активности"
            className="max-h-[92vh] max-w-[94vw] rounded-[12px] border border-white/10 object-contain shadow-2xl"
            onClick={event => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
