import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Loader2,
  RefreshCw,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { bridge, type BotState, type EventReport, type GuildData, type HireRecord } from '../types'
import {
  WEEK_MS,
  formatRange,
  hirePoints,
  inRange,
  pointsForEvent,
  reportScreenshots,
  weekRange,
} from '../points'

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

export default function Points(_props: { state: BotState; guild: GuildData }) {
  const api = bridge()
  const [reports, setReports] = useState<EventReport[]>([])
  const [hires, setHires] = useState<HireRecord[]>([])
  const [root, setRoot] = useState('')
  const [weekOffset, setWeekOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<{ path: string; saved: number; skipped: number } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [hiresOpen, setHiresOpen] = useState(false)

  const refresh = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const [status, hiresPayload, rootPayload] = await Promise.all([
        api.status(),
        api.getHires(),
        api.getReportRoot(),
      ])
      setReports(status?.reports ?? [])
      setHires(hiresPayload?.entries ?? [])
      if (rootPayload?.ok && rootPayload.root) setRoot(rootPayload.root)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const range = useMemo(() => weekRange(Date.now() - weekOffset * WEEK_MS), [weekOffset])
  const rangeLabel = formatRange(range)

  const weekReports = useMemo(
    () => reports.filter(report => inRange(report.createdAt, range)),
    [reports, range]
  )
  const weekHires = useMemo(() => hires.filter(hire => inRange(hire.createdAt, range)), [hires, range])

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; unit: number; reports: EventReport[] }>()
    for (const report of weekReports) {
      const unit = pointsForEvent(report.eventKey)
      const entry = map.get(report.eventKey) || {
        key: report.eventKey,
        label: report.eventName || report.eventKey,
        unit,
        reports: [],
      }
      entry.reports.push(report)
      map.set(report.eventKey, entry)
    }
    return [...map.values()].sort((a, b) => b.unit * b.reports.length - a.unit * a.reports.length)
  }, [weekReports])

  const duplicateIds = useMemo(() => {
    const seen = new Set<string>()
    const duplicates = new Set<string>()
    for (const report of weekReports) {
      for (const url of reportScreenshots(report)) {
        if (seen.has(url)) duplicates.add(report.id)
        else seen.add(url)
      }
    }
    return duplicates
  }, [weekReports])

  const reportsTotal = groups.reduce((sum, group) => sum + group.unit * group.reports.length, 0)
  const hireTotal = hirePoints(weekHires.length)
  const total = reportsTotal + hireTotal
  const reportsCount = weekReports.length

  const topUsers = useMemo(() => {
    const map = new Map<string, { name: string; points: number; reports: number }>()
    for (const report of weekReports) {
      const key = report.userId || report.username || '—'
      const entry = map.get(key) || { name: report.displayName || report.username || '—', points: 0, reports: 0 }
      entry.points += pointsForEvent(report.eventKey)
      entry.reports += 1
      map.set(key, entry)
    }
    const recruiterCounts = new Map<string, { name: string; count: number }>()
    for (const hire of weekHires) {
      const key = hire.recruiterId || hire.recruiterNick || '—'
      const entry = recruiterCounts.get(key) || { name: hire.recruiterNick || '—', count: 0 }
      entry.count += 1
      recruiterCounts.set(key, entry)
    }
    for (const [key, entry] of recruiterCounts) {
      const award = hirePoints(entry.count)
      if (!award) continue
      const current = map.get(key) || { name: entry.name, points: 0, reports: 0 }
      current.points += award
      map.set(key, current)
    }
    return [...map.values()].sort((a, b) => b.points - a.points).slice(0, 15)
  }, [weekReports, weekHires])

  async function pickRoot() {
    if (!api) return
    setError(null)
    try {
      const response = await api.pickReportRoot()
      if (!response?.ok) {
        if (response?.error && response.error !== 'Отменено') setError(response.error)
        return
      }
      if (response.root) setRoot(response.root)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    }
  }

  async function removeReport(report: EventReport) {
    if (!api || deleting) return
    setDeleting(report.id)
    setError(null)
    try {
      const response = await api.deleteReport(report.id)
      if (!response?.ok) {
        setError(response?.error || 'Не удалось удалить отчёт')
        return
      }
      const status = await api.status()
      setReports(status?.reports ?? [])
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setDeleting(null)
    }
  }

  async function generate() {
    if (!api) return
    if (!root) {
      setError('Сначала выберите папку для отчётов.')
      return
    }
    setGenerating(true)
    setError(null)
    setResult(null)
    try {
      const payload = {
        root,
        weekLabel: `Отчет за ${rangeLabel}`,
        groups: groups.map(group => ({
          label: group.label,
          folder: `${group.label} (${group.unit} баллов)`,
          items: group.reports.flatMap((report, index) => {
            const name = `${report.displayName || report.username || 'участник'}-${index + 1}`
            const list: Array<{ url: string; name: string }> = []
            if (report.participationUrl) list.push({ url: report.participationUrl, name: `${name}-участие` })
            if (report.successUrl) list.push({ url: report.successUrl, name: `${name}-успех` })
            return list
          }),
        })),
        hiresFolder: `Принятие в семью (${hireTotal} баллов)`,
        hiresItems: weekHires
          .map((hire, index) => ({
            url: hire.screenshotUrl,
            name: `${hire.hireeNick || 'принятый'}-${index + 1}`,
          }))
          .filter(item => item.url),
      }
      const response = await api.generateReport(payload)
      if (!response?.ok) {
        setError(response?.error || 'Не удалось сформировать отчёт')
        return
      }
      setResult({ path: response.path || '', saved: response.saved || 0, skipped: response.skipped || 0 })
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Award className="size-3.5 text-amber-300/80" />
          <h3 className="text-[12px] font-bold">Балловая система</h3>
        </div>
        <span className="text-[9px] text-white/30">баллы за неделю по отчётам и отчёт с папками</span>

        <div className="ml-auto flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
          <button
            type="button"
            onClick={() => setWeekOffset(offset => offset + 1)}
            className="grid size-7 place-items-center rounded-[7px] text-white/45 hover:bg-white/[0.06] hover:text-white"
            title="Предыдущая неделя"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <span className="px-2 font-mono text-[9.5px] text-white/60">{rangeLabel}</span>
          <button
            type="button"
            onClick={() => setWeekOffset(offset => Math.max(0, offset - 1))}
            disabled={weekOffset === 0}
            className="grid size-7 place-items-center rounded-[7px] text-white/45 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
            title="Следующая неделя"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
      </div>

      {error && (
        <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
          {error}
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="panel p-3">
          <div className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Всего баллов</div>
          <div className="mt-1 font-mono text-[24px] leading-none font-bold text-amber-200/90">{total}</div>
          <div className="mt-1 text-[8.5px] text-white/30">отчётов: {reportsCount}</div>
        </div>
        <div className="panel p-3">
          <div className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">События</div>
          <div className="mt-1 font-mono text-[24px] leading-none font-bold text-white/85">{reportsTotal}</div>
          <div className="mt-1 text-[8.5px] text-white/30">по {groups.length} видам</div>
        </div>
        <div className="panel p-3">
          <div className="text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">Принятия</div>
          <div className="mt-1 font-mono text-[24px] leading-none font-bold text-emerald-200/85">{hireTotal}</div>
          <div className="mt-1 text-[8.5px] text-white/30">
            {weekHires.length} чел. · 10 баллов за каждые 15
          </div>
        </div>
      </div>

      <section className="panel p-3">
        <div className="flex flex-wrap items-center gap-2">
          <FolderOpen className="size-3.5 text-[color:var(--fox-accent)]" />
          <h4 className="text-[11px] font-bold">Папка отчётов</h4>
          <span className="min-w-0 flex-1 truncate font-mono text-[8.5px] text-white/35" title={root}>
            {root || 'не выбрана'}
          </span>
          <button
            type="button"
            onClick={() => void pickRoot()}
            className="fox-btn fox-btn-ghost flex h-7 items-center gap-1 px-2 text-[9px]"
          >
            Выбрать папку
          </button>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={generating || !root || !groups.length && !weekHires.length}
            className="fox-btn fox-btn-primary flex h-7 items-center gap-1 px-2.5 text-[9px] disabled:opacity-40"
          >
            {generating ? <Loader2 className="size-3 animate-spin" /> : <Award className="size-3" />}
            Сформировать отчёт
          </button>
        </div>
        {result && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-[9px] border border-emerald-400/20 bg-emerald-400/[0.05] px-3 py-2 text-[9px] text-emerald-100/80">
            <span>
              Готово: сохранено {result.saved}, пропущено {result.skipped}.
            </span>
            <span className="truncate font-mono text-[8px] text-white/40">{result.path}</span>
            <button
              type="button"
              onClick={() => result.path && api?.openPath(result.path)}
              className="fox-btn fox-btn-ghost ml-auto flex h-6 items-center gap-1 px-2 text-[8.5px]"
            >
              <FolderOpen className="size-3" /> Открыть папку
            </button>
          </div>
        )}
      </section>

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="panel p-3">
          <div className="flex items-center gap-2 px-1">
            <Award className="size-3.5 text-amber-300/80" />
            <h4 className="text-[11px] font-bold">События недели</h4>
            <span className="ml-auto text-[8.5px] text-white/30">нажмите, чтобы увидеть скриншоты</span>
          </div>

          <div className="mt-2 flex max-h-[440px] flex-col gap-1.5 overflow-y-auto pr-1">
            {!groups.length && (
              <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-6 text-center text-[10px] text-white/35">
                За эту неделю отчётов нет.
              </div>
            )}
            {groups.map(group => {
              const open = openKey === group.key
              return (
                <div key={group.key} className="rounded-[10px] border border-white/[0.06] bg-white/[0.015]">
                  <button
                    type="button"
                    onClick={() => setOpenKey(open ? null : group.key)}
                    className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
                  >
                    <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/80">{group.label}</span>
                    <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[8px] text-white/45">
                      {group.unit} × {group.reports.length}
                    </span>
                    <span className="w-10 shrink-0 text-right font-mono text-[10.5px] font-bold text-amber-200/90">
                      {group.unit * group.reports.length}
                    </span>
                    <ChevronDown className={`size-3.5 shrink-0 text-white/25 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>

                  {open && (
                    <div className="flex flex-wrap gap-1.5 border-t border-white/[0.06] p-2">
                      {group.reports.map(report => {
                        const duplicate = duplicateIds.has(report.id)
                        const screenshots = reportScreenshots(report)
                        return (
                          <div
                            key={report.id}
                            className={`relative rounded-[8px] border p-1 ${
                              duplicate ? 'border-rose-400/45 bg-rose-400/[0.04]' : 'border-white/[0.07] bg-black/20'
                            }`}
                          >
                            <div className="flex gap-1">
                              {screenshots.map(url => (
                                <img
                                  key={url}
                                  src={url}
                                  alt=""
                                  loading="lazy"
                                  className="h-12 w-16 rounded-[5px] object-cover"
                                />
                              ))}
                              {!screenshots.length && (
                                <span className="grid h-12 w-16 place-items-center rounded-[5px] bg-white/[0.04] text-[7.5px] text-white/30">
                                  нет фото
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-[7.5px] text-white/40">
                              {report.avatar ? (
                                <img src={report.avatar} alt="" className="size-3.5 rounded-full object-cover" />
                              ) : (
                                <span className="grid size-3.5 place-items-center rounded-full bg-white/[0.08] text-[6px] font-bold">
                                  {initials(report.displayName || report.username || '?')}
                                </span>
                              )}
                              <span className="max-w-[92px] truncate">{report.displayName || report.username}</span>
                              {duplicate && <span className="font-semibold text-rose-300/90">дубль</span>}
                            </div>
                            {duplicate && (
                              <button
                                type="button"
                                onClick={() => void removeReport(report)}
                                disabled={deleting === report.id}
                                className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border border-rose-300/40 bg-rose-500 text-white transition hover:bg-rose-400 disabled:opacity-50"
                                title="Удалить дубль — баллы пересчитаются"
                              >
                                {deleting === report.id ? (
                                  <Loader2 className="size-2.5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-2.5" />
                                )}
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <div className="flex flex-col gap-2.5">
          <section className="panel p-3">
            <div className="flex items-center gap-2">
              <UserCheck className="size-3.5 text-emerald-300/80" />
              <h4 className="text-[11px] font-bold">Принятие в семью</h4>
              <span className="ml-auto font-mono text-[10.5px] font-bold text-emerald-200/85">{hireTotal}</span>
            </div>
            <div className="mt-1 text-[8.5px] text-white/30">
              {weekHires.length} принято · 15 человек = 10 баллов, каждые следующие 15 — ещё 10
            </div>
            {weekHires.length > 0 && (
              <button
                type="button"
                onClick={() => setHiresOpen(open => !open)}
                className="mt-2 flex items-center gap-1 rounded-[7px] border border-white/[0.08] px-2 py-1 text-[8.5px] font-semibold text-white/45 hover:text-white"
              >
                {hiresOpen ? 'Скрыть скриншоты' : 'Показать скриншоты'}
                <ChevronDown className={`size-3 transition-transform ${hiresOpen ? 'rotate-180' : ''}`} />
              </button>
            )}
            {hiresOpen && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekHires.map(hire => (
                  <div key={hire.id} className="rounded-[8px] border border-white/[0.07] bg-black/20 p-1">
                    {hire.screenshotUrl ? (
                      <img src={hire.screenshotUrl} alt="" loading="lazy" className="h-12 w-16 rounded-[5px] object-cover" />
                    ) : (
                      <span className="grid h-12 w-16 place-items-center rounded-[5px] bg-white/[0.04] text-[7.5px] text-white/30">
                        нет фото
                      </span>
                    )}
                    <div className="mt-1 max-w-[80px] truncate text-[7.5px] text-white/40">{hire.hireeNick || 'принятый'}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel p-3">
            <div className="flex items-center gap-2">
              <Award className="size-3.5 text-[color:var(--fox-accent)]" />
              <h4 className="text-[11px] font-bold">Топ по баллам</h4>
            </div>
            <div className="mt-2 flex flex-col gap-0.5">
              {!topUsers.length && <div className="text-[9px] text-white/30">Пока никого</div>}
              {topUsers.map((user, index) => (
                <div key={`${user.name}-${index}`} className="flex items-center gap-2 rounded-[7px] px-1 py-0.5 text-[9.5px]">
                  <span className="w-5 shrink-0 text-[8px] text-white/30">
                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-white/75">{user.name}</span>
                  <span className="shrink-0 font-mono text-[9.5px] text-amber-200/85">{user.points}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
