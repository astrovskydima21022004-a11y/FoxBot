import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CalendarDays,
  Camera,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Trophy,
  X,
} from 'lucide-react'
import { bridge, type BotState, type EventReport } from '../types'
import { eventLabel, isVictoryEvent } from '../points'

function fmtDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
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

function pluralReports(count: number) {
  const value = Math.abs(count)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return 'отчёт'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'отчёта'
  return 'отчётов'
}

function reportDayKey(value?: string | null) {
  if (!value) return 'unknown'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'unknown'
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}

function reportDayLabel(value?: string | null) {
  if (!value) return 'Без даты'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Без даты'
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

type RatingRange = 'all' | 'month' | 'week'

type RatingEntry = {
  userId: string
  displayName: string
  username: string
  avatar?: string | null
  count: number
  lastAt: string
}

function ScreenshotCard({
  number,
  label,
  url,
  fallbackUrl,
}: {
  number: number
  label: string
  url?: string | null
  fallbackUrl?: string | null
}) {
  const api = bridge()
  const [failed, setFailed] = useState(!url)
  const target = failed ? fallbackUrl : url

  return (
    <button
      type="button"
      onClick={() => target && api?.openExternal(target)}
      className="group block w-full overflow-hidden rounded-[12px] border border-white/[0.07] bg-black/20 text-left transition hover:border-emerald-300/20"
    >
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2">
        <span className="grid size-5 place-items-center rounded-md bg-emerald-400/[0.08] text-[8px] font-bold text-emerald-200/80">
          {number}
        </span>
        <span className="text-[9px] font-semibold text-white/55">{label}</span>
        <ExternalLink className="ml-auto size-3 text-white/25" />
      </div>

      {failed || !url ? (
        <div className="flex h-36 flex-col items-center justify-center gap-1.5 text-center">
          <Camera className="size-4 text-white/20" />
          <span className="text-[9px] text-white/30">Скриншот недоступен</span>
          <span className="text-[8px] text-white/20">
            {fallbackUrl ? 'Открой сообщение в Discord' : 'Файл не прикреплён'}
          </span>
        </div>
      ) : (
        <div className="relative bg-black/30">
          <img
            src={url}
            alt={label}
            loading="lazy"
            onError={() => setFailed(true)}
            className="max-h-[300px] w-full object-contain"
          />
          <span className="pointer-events-none absolute right-2 bottom-2 rounded-md border border-white/10 bg-black/60 px-2 py-1 text-[8px] text-white/50 opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
            Открыть
          </span>
        </div>
      )}
    </button>
  )
}

function ReportModal({
  report,
  guildId,
  onClose,
}: {
  report: EventReport
  guildId?: string
  onClose: () => void
}) {
  const api = bridge()
  const discordUrl =
    report.channelId && report.messageId && guildId
      ? `https://discord.com/channels/${guildId}/${report.channelId}/${report.messageId}`
      : null
  const victory = isVictoryEvent(report.eventKey)
  const screenshots = [
    { number: 1, label: victory ? 'Скриншот победы' : 'Скриншот участия', url: report.participationUrl },
    ...(!victory && report.successUrl && report.successUrl !== report.participationUrl
      ? [{ number: 2, label: 'Скриншот успешного участия', url: report.successUrl }]
      : []),
  ]
  const fileCount = screenshots.length

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="fox-fade my-auto flex max-h-[calc(100vh_-_1.5rem)] w-full max-w-[720px] flex-col overflow-hidden rounded-[18px] border border-[color:var(--fox-line)] bg-[color:var(--fox-panel)] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          {report.avatar ? (
            <img src={report.avatar} alt="" className="size-10 rounded-[10px] object-cover" />
          ) : (
            <span className="grid size-10 place-items-center rounded-[10px] bg-[#34d399]/[0.09] text-[12px] font-bold text-emerald-200">
              {initials(report.displayName)}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[13px] font-bold">{report.displayName}</h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-1.5 py-0.5 text-[8px] font-semibold text-emerald-200/70">
                <span className="size-1 rounded-full bg-current opacity-80" /> Отчёт
              </span>
            </div>
            <p className="truncate text-[8.5px] text-white/30">
              @{report.username} · {fmtDate(report.createdAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="fox-icon-btn ml-auto size-7">
            <X className="size-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="rounded-[12px] border border-white/[0.06] bg-white/[0.015] p-3">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[7.5px] tracking-[0.14em] text-white/25 uppercase">Событие</div>
                <div className="mt-1 text-[14px] leading-snug font-semibold text-white/80">
                      {eventLabel(report.eventKey, report.eventName)}
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-[9px] border border-white/[0.06] bg-black/20 px-2.5 py-1.5">
                <Clock className="size-3.5 text-[#ff9db0]" />
                <div>
                  <div className="text-[7px] tracking-[0.12em] text-white/25 uppercase">Время</div>
                  <div className="font-mono text-[10px] text-white/60">{report.time}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[7.5px] tracking-[0.14em] text-white/25 uppercase">Скриншоты</span>
            <span className="text-[8px] text-white/20">
              {fileCount} {fileCount === 1 ? 'файл' : 'файла'}
            </span>
          </div>

          <div className="mt-2 flex flex-col gap-3">
            {screenshots.map(item => (
              <ScreenshotCard key={item.number} {...item} fallbackUrl={discordUrl} />
            ))}
          </div>

          {!report.successUrl && !isVictoryEvent(report.eventKey) && (
            <div className="mt-2 text-[8px] text-white/20">
              Скриншот успешного участия не приложен.
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/[0.08] px-4 py-3">
          {discordUrl && (
            <button type="button" onClick={() => api?.openExternal(discordUrl)} className="fox-btn fox-btn-ghost">
              <ExternalLink className="size-3.5" /> Открыть в Discord
            </button>
          )}
          <button type="button" onClick={onClose} className="fox-btn fox-btn-ghost ml-auto">
            Закрыть
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default function Reports({ state }: { state: BotState }) {
  const api = bridge()
  const reports = state.reports ?? []
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [digestBusy, setDigestBusy] = useState(false)
  const [ratingRange, setRatingRange] = useState<RatingRange>('all')
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase()
    if (!value) return reports
    return reports.filter(report =>
      [eventLabel(report.eventKey, report.eventName), report.displayName, report.username, report.time]
        .join(' ')
        .toLowerCase()
        .includes(value)
    )
  }, [reports, query])

  const groupedReports = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; items: EventReport[] }>()
    for (const report of filtered) {
      const key = reportDayKey(report.createdAt)
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: reportDayLabel(report.createdAt),
          items: [],
        })
      }
      groups.get(key)!.items.push(report)
    }
    return [...groups.values()]
  }, [filtered])

  const rating = useMemo<RatingEntry[]>(() => {
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const grouped = new Map<string, RatingEntry>()

    for (const report of reports) {
      const date = new Date(report.createdAt)
      if (Number.isNaN(date.getTime())) continue
      if (ratingRange === 'month' && (date < monthStart || date > now)) continue
      if (ratingRange === 'week' && (date < weekStart || date > now)) continue

      const current = grouped.get(report.userId)
      if (current) {
        current.count += 1
        if (String(report.createdAt) > current.lastAt) {
          current.lastAt = report.createdAt
          current.displayName = report.displayName
          current.username = report.username
          current.avatar = report.avatar
        }
      } else {
        grouped.set(report.userId, {
          userId: report.userId,
          displayName: report.displayName,
          username: report.username,
          avatar: report.avatar,
          count: 1,
          lastAt: report.createdAt,
        })
      }
    }

    return [...grouped.values()].sort(
      (a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName, 'ru')
    )
  }, [reports, ratingRange])

  const ratingMax = Math.max(1, ...rating.map(entry => entry.count))
  const ratingTotal = rating.reduce((sum, entry) => sum + entry.count, 0)
  const ratingCaption =
    ratingRange === 'month' ? 'за этот месяц' : ratingRange === 'week' ? 'за 7 дней' : 'за всё время'
  const podiumCols =
    rating.length >= 3 ? 'sm:grid-cols-3' : rating.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1'

  const selected = reports.find(report => report.id === selectedId) ?? null

  const publishPanel = async () => {
    setBusy(true)
    setNotice(null)
    const result = await api?.publishReportPanel()
    setBusy(false)
    if (!result?.ok) {
      setNotice({ kind: 'error', text: result?.error || 'Не удалось опубликовать кнопку.' })
      return
    }
    setNotice({ kind: 'ok', text: 'Кнопка «Оставить отчёт» опубликована в канале отчётов.' })
  }

  const sendDigest = async () => {
    setDigestBusy(true)
    setNotice(null)
    const result = await api?.sendReportDigest()
    setDigestBusy(false)
    if (!result?.ok) {
      setNotice({ kind: 'error', text: result?.error || 'Не удалось отправить сводку.' })
      return
    }
    const dateLabel = result.dateKey ? result.dateKey.split('-').reverse().join('.') : ''
    const count = result.count ?? 0
    setNotice({
      kind: 'ok',
      text: `Сводка${dateLabel ? ` за ${dateLabel}` : ''} отправлена: ${count} ${pluralReports(count)}.`,
    })
  }

  return (
    <div className="fox-rise">
      <section className="panel p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-emerald-400/15 bg-emerald-400/[0.05] text-emerald-200/70">
            <FileText className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[13px] font-bold">Отчёты о событиях</h2>
            <p className="mt-0.5 text-[9px] text-white/25">Архив отчётов · {reports.length} всего</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={digestBusy}
              onClick={sendDigest}
              title="Отправить сводку за сегодня"
              className="fox-btn fox-btn-ghost"
            >
              {digestBusy ? (
                <Loader2 className="size-3.5 fox-spin" />
              ) : (
                <CalendarDays className="size-3.5" />
              )}
              Сводка
            </button>
            <button type="button" disabled={busy} onClick={publishPanel} className="fox-btn fox-btn-primary">
              {busy ? <Loader2 className="size-3.5 fox-spin" /> : <Send className="size-3.5" />}
              Опубликовать кнопку
            </button>
            <button
              type="button"
              onClick={() => api?.refresh()}
              title="Обновить данные"
              className="fox-icon-btn"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="relative mt-3 max-w-md">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/25" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Событие, автор или время"
            className="fox-input py-2 pl-8"
          />
        </div>

        {notice && (
          <div
            className={`mt-2.5 rounded-[10px] border px-3 py-2 text-[9px] leading-relaxed ${
              notice.kind === 'ok'
                ? 'border-emerald-400/20 bg-emerald-400/[0.05] text-emerald-200/75'
                : 'border-rose-400/20 bg-rose-400/[0.05] text-rose-200/75'
            }`}
          >
            {notice.text}
          </div>
        )}
      </section>

      <section className="panel relative mt-2.5 overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-emerald-400/[0.06] blur-3xl" />
        <div className="relative p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-amber-300/15 bg-amber-300/[0.05] text-amber-200/80">
              <Trophy className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[13px] font-bold">Рейтинг авторов</h2>
                <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.05] px-1.5 py-0.5 text-[7px] font-semibold tracking-[0.1em] text-emerald-200/60 uppercase">
                  live
                </span>
              </div>
              <p className="mt-0.5 text-[9px] text-white/25">
                Кто сколько отчётов скинул · {ratingCaption}
              </p>
            </div>
            <div className="ml-auto inline-flex rounded-[10px] border border-white/[0.07] bg-black/20 p-0.5">
              {(
                [
                  ['all', 'Всё время'],
                  ['month', 'Месяц'],
                  ['week', 'Неделя'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRatingRange(key)}
                  className={`rounded-[8px] px-2.5 py-1 text-[8.5px] font-semibold transition ${
                    ratingRange === key
                      ? 'bg-emerald-400/[0.12] text-emerald-200'
                      : 'text-white/30 hover:text-white/60'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {rating.length ? (
            <>
              <div className={`mt-4 grid gap-2 ${podiumCols}`}>
                {rating.slice(0, 3).map((entry, index) => {
                  const podium = [
                    {
                      card: 'border-amber-300/20 bg-amber-300/[0.035]',
                      badge: 'border-amber-300/25 bg-amber-300/[0.12] text-amber-200',
                      bar: 'bg-amber-300/60',
                    },
                    {
                      card: 'border-white/[0.07] bg-white/[0.015]',
                      badge: 'border-white/10 bg-white/[0.06] text-white/60',
                      bar: 'bg-white/40',
                    },
                    {
                      card: 'border-orange-400/15 bg-orange-400/[0.025]',
                      badge: 'border-orange-400/20 bg-orange-400/[0.08] text-orange-200/80',
                      bar: 'bg-orange-400/50',
                    },
                  ][index]
                  return (
                    <div
                      key={entry.userId}
                      className={`relative overflow-hidden rounded-[12px] border p-3 ${podium.card}`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`grid size-5 shrink-0 place-items-center rounded-md border text-[8px] font-black ${podium.badge}`}
                        >
                          {index + 1}
                        </span>
                        {entry.avatar ? (
                          <img src={entry.avatar} alt="" className="size-8 rounded-lg object-cover" />
                        ) : (
                          <span className="grid size-8 place-items-center rounded-lg bg-white/[0.04] text-[9px] font-bold text-white/50">
                            {initials(entry.displayName)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[10px] font-semibold text-white/75">
                            {entry.displayName}
                          </div>
                          <div className="truncate text-[7.5px] text-white/25">@{entry.username}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[18px] leading-none font-black text-white/85">
                            {entry.count}
                          </div>
                          <div className="mt-0.5 text-[7px] text-white/25">
                            {pluralReports(entry.count)}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className={`h-full rounded-full ${podium.bar}`}
                          style={{
                            width: `${Math.max(8, Math.round((entry.count / ratingMax) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {rating.length > 3 && (
                <div className="mt-2 overflow-hidden rounded-[10px] border border-white/[0.05]">
                  {rating.slice(3, 10).map((entry, offset) => (
                    <div
                      key={entry.userId}
                      className="flex items-center gap-2.5 border-b border-white/[0.045] px-3 py-2 last:border-b-0"
                    >
                      <span className="w-5 text-center font-mono text-[9px] text-white/25">
                        {offset + 4}
                      </span>
                      {entry.avatar ? (
                        <img src={entry.avatar} alt="" className="size-7 rounded-md object-cover" />
                      ) : (
                        <span className="grid size-7 place-items-center rounded-md bg-white/[0.04] text-[8px] font-bold text-white/45">
                          {initials(entry.displayName)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[9.5px] font-semibold text-white/65">
                          {entry.displayName}
                        </div>
                        <div className="truncate text-[7.5px] text-white/20">@{entry.username}</div>
                      </div>
                      <div className="text-[10px] font-bold text-white/55">{entry.count}</div>
                      <div className="w-12 text-right text-[7px] text-white/20">
                        {pluralReports(entry.count)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-2.5 flex items-center justify-between text-[8px] text-white/20">
                <span>
                  {ratingTotal} {pluralReports(ratingTotal)} за период
                </span>
                <span>Авторов: {rating.length}</span>
              </div>
            </>
          ) : (
            <div className="mt-4 rounded-[10px] border border-dashed border-white/[0.08] p-5 text-center">
              <Trophy className="mx-auto size-5 text-white/15" />
              <div className="mt-1.5 text-[9.5px] text-white/30">За этот период отчётов нет</div>
              <div className="mt-0.5 text-[8px] text-white/20">
                Рейтинг появится после первых отчётов.
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="panel mt-2.5 overflow-hidden">
        {groupedReports.map(group => (
          <div key={group.key}>
            <div className="flex items-center gap-2 border-b border-white/[0.06] bg-white/[0.025] px-4 py-2">
              <CalendarDays className="size-3.5 text-[#ff9db0]/70" />
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/40 uppercase">
                {group.label}
              </span>
              <span className="ml-auto text-[8px] text-white/20">
                {group.items.length} {pluralReports(group.items.length)}
              </span>
            </div>
            {group.items.map(report => (
              <button
                key={report.id}
                type="button"
                onClick={() => setSelectedId(report.id)}
                className="flex w-full items-center gap-3 border-b border-white/[0.045] px-4 py-3 text-left transition last:border-b-0 hover:bg-white/[0.02]"
              >
                {report.avatar ? (
                  <img src={report.avatar} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#34d399]/[0.08] text-[9px] font-bold text-emerald-200/80">
                    {initials(report.displayName)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[10.5px] font-semibold text-white/70">
                  {eventLabel(report.eventKey, report.eventName)}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-1.5 py-0.5 text-[8px] font-semibold text-emerald-200/70">
                      Отчёт
                    </span>
                  </span>
                  <span className="block truncate text-[8.5px] text-white/25">
                    {report.time} · @{report.username} · {fmtDate(report.createdAt)}
                  </span>
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-white/20" />
              </button>
            ))}
          </div>
        ))}

        {!filtered.length && (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <FileText className="size-5 text-white/15" />
            <div className="text-[10px] text-white/30">
              {reports.length ? 'Ничего не найдено' : 'Отчётов пока нет'}
            </div>
            <div className="text-[8.5px] text-white/20">
              {reports.length
                ? 'Попробуй изменить запрос.'
                : 'Нажми «Оставить отчёт» в канале «Отчёты о событиях».'}
            </div>
          </div>
        )}
      </section>

      {selected && (
        <ReportModal report={selected} guildId={state.guild?.id} onClose={() => setSelectedId(null)} />
      )}
    </div>
  )
}
