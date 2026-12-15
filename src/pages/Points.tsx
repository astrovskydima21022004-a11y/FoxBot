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
  X,
} from 'lucide-react'
import { bridge, type BotState, type EventReport, type GuildData, type HireRecord } from '../types'
import Select from '../components/Select'
import {
  WEEK_MS,
  EVENT_LABELS,
  canonicalEventKey,
  eventLabel,
  eventRateLabel,
  formatRange,
  hirePoints,
  inRange,
  isVictoryEvent,
  pointsForReport,
  reportScreenshots,
  reportBelongsToWeek,
  weekKeyOf,
  weekRange,
} from '../points'

function pointsWord(value: number) {
  const n = Math.abs(Math.round(Number(value) || 0)) % 100
  const n1 = n % 10
  if (n > 10 && n < 20) return 'баллов'
  if (n1 === 1) return 'балл'
  if (n1 >= 2 && n1 <= 4) return 'балла'
  return 'баллов'
}

function shiftWeekKey(key: string, weeks: number) {
  const [year, month, day] = String(key || '').split('-').map(Number)
  if (!year || !month || !day) return ''
  const date = new Date(Date.UTC(year, month - 1, day + weeks * 7, 12))
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}-${m}-${d}`
}

function initials(name: string) {  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || '?'
  )
}

function HireShot({ id, url, api, onOpen }: { id: string; url: string; api: NonNullable<ReturnType<typeof bridge>>; onOpen: (value: string) => void }) {
  const [src, setSrc] = useState<string | null>(url || null)
  useEffect(() => {
    let alive = true
    api
      .getHireImage(id)
      .then(result => {
        if (alive && result?.ok && result.dataUrl) setSrc(result.dataUrl)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [api, id])
  if (!src) {
    return (
      <span className="grid h-12 w-16 place-items-center rounded-[5px] bg-white/[0.04] text-[7.5px] text-white/30">
        нет фото
      </span>
    )
  }
  return (
    <button type="button" onClick={() => onOpen(src)} className="cursor-zoom-in overflow-hidden rounded-[5px]" title="Открыть">
      <img src={src} alt="" className="h-12 w-16 object-cover transition hover:opacity-80" />
    </button>
  )
}

export default function Points(_props: { state: BotState; guild: GuildData }) {  const api = bridge()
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
  const [preview, setPreview] = useState<string | null>(null)
  const [broken, setBroken] = useState<string[]>([])
  const [ratesOpen, setRatesOpen] = useState(true)
  const [weekNote, setWeekNote] = useState<string | null>(null)
  const [weekBusy, setWeekBusy] = useState<string | null>(null)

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

  useEffect(() => {
    if (!preview) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  const range = useMemo(() => weekRange(Date.now() - weekOffset * WEEK_MS), [weekOffset])
  const rangeLabel = formatRange(range)

  const weekOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [{ value: '', label: 'По дате загрузки' }]
    for (let index = 0; index < 12; index += 1) {
      const base = Date.now() - index * WEEK_MS
      const week = weekRange(base)
      options.push({
        value: weekKeyOf(base),
        label: `${index === 0 ? 'Эта неделя · ' : ''}${formatRange(week)}`
      })
    }
    return options
  }, [])

  const weekReports = useMemo(
    () => reports.filter(report => reportBelongsToWeek(report, range)),
    [reports, range]
  )

  const weekHires = useMemo(() => hires.filter(hire => inRange(hire.createdAt, range)), [hires, range])

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; unit: number; unitLabel: string; reports: EventReport[]; total: number }
    >()
    for (const report of weekReports) {
      const canonical = canonicalEventKey(report.eventKey)
      const points = pointsForReport(report)
      const entry = map.get(canonical) || {
        key: canonical,
        label: eventLabel(report.eventKey, report.eventName),
        unit: points,
        unitLabel: String(points),
        reports: [],
        total: 0,
      }
      entry.reports.push(report)
      entry.total += points
      map.set(canonical, entry)
    }
    return [...map.values()].sort((a, b) => b.total - a.total)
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

  const reportsTotal = groups.reduce((sum, group) => sum + group.total, 0)
  const hireTotal = hirePoints(weekHires.length)
  const total = reportsTotal + hireTotal
  const reportsCount = weekReports.length

  const topUsers = useMemo(() => {
    const map = new Map<string, { name: string; points: number; reports: number }>()
    for (const report of weekReports) {
      const key = report.userId || report.username || '—'
      const entry = map.get(key) || { name: report.displayName || report.username || '—', points: 0, reports: 0 }
      entry.points += pointsForReport(report)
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

  async function removeHire(hire: HireRecord) {
    if (!api) return
    if (!window.confirm(`Удалить приём «${hire.hireeNick}» от ${hire.recruiterNick}? Он не попадёт в премию.`)) return
    const result = await api.deleteHire(hire.id)
    if (result?.ok) setHires(current => current.filter(item => item.id !== hire.id))
    else setError(result?.error || 'Не удалось удалить запись')
  }

  async function changeEvent(report: EventReport, eventKey: string) {
    if (!api) return
    try {
      const result = await api.setReportEvent(report.id, eventKey)
      if (!result?.ok) {
        setError(result?.error || 'Не удалось изменить категорию')
        return
      }
      if (Array.isArray(result.reports)) {
        setReports(result.reports)
        return
      }
      const status = await api.status().catch(() => null)
      if (status?.reports) setReports(status.reports)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    }
  }

  async function changeWeek(report: EventReport, weekStart: string) {
    if (!api) return
    try {
      const result = await api.setReportWeek(report.id, weekStart)
      if (!result?.ok) {
        setError(result?.error || 'Не удалось перенести отчёт')
        return
      }
      const status = await api.status().catch(() => null)
      if (status?.reports) setReports(status.reports)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    }
  }

  async function changeGroupWeek(group: { key?: string; reports: EventReport[] }, weekStart: string) {
    if (!api || !group.reports.length || !weekStart) return
    const ids = group.reports.map(report => report.id)
    setWeekBusy(group.key || 'bulk')
    setError(null)
    try {
      let result = await api.setReportsWeek(ids, weekStart)
      if (!result?.ok) {
        for (const id of ids) {
          const single = await api.setReportWeek(id, weekStart)
          result = single?.ok ? { ok: true } : single
          if (!result?.ok) break
        }
      }
      if (!result?.ok) {
        setError(result?.error || 'Не удалось перенести блок отчётов')
        return
      }
      setReports(current =>
        current.map(report => (ids.includes(report.id) ? { ...report, weekStart } : report))
      )
      setWeekNote(`Перенесено отчётов: ${ids.length} · неделя ${weekStart}`)
      window.setTimeout(() => setWeekNote(null), 4000)
      void api
        .status()
        .then(status => {
          if (status?.reports) setReports(status.reports)
        })
        .catch(() => {})
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setWeekBusy(null)
    }
  }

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
    const confirmed = window.confirm(
      `Удалить отчёт «${report.eventName || report.eventKey}» от ${
        report.displayName || report.username || 'участника'
      }? Баллы пересчитаются.`
    )
    if (!confirmed) return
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
          folder: `${group.label} (${group.total} ${pointsWord(group.total)})`,
          victory: isVictoryEvent(group.key),
          items: group.reports.flatMap((report, index) => {
            const name = `${report.displayName || report.username || 'участник'}-${index + 1}`
            const list: Array<{ url: string; name: string; reportId?: string; kind?: string }> = []
            if (report.participationUrl || report.pFile) list.push({ url: report.participationUrl, name: `${name}-участие`, reportId: report.id, kind: 'p' })
            if (!isVictoryEvent(report.eventKey) && report.successUrl && report.successUrl !== report.participationUrl) {
              list.push({ url: report.successUrl, name: `${name}-успех`, reportId: report.id, kind: 's' })
            }
            return list
          }),
        })),
        hiresFolder: `Принятие в семью (${hireTotal} ${pointsWord(hireTotal)})`,
        hiresItems: weekHires
          .map((hire, index) => ({
            url: hire.screenshotUrl,
            name: `${hire.hireeNick || 'принятый'}-${index + 1}`,
            hireId: hire.id
          }))
          .filter(item => item.url || item.hireId),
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

  function markBroken(url: string) {
    setBroken(current => (current.includes(url) ? current : [...current, url]))
  }

  function screenshotTile(url: string, onOpen: () => void) {
    if (broken.includes(url)) {
      return (
        <span
          key={url}
          className="grid h-12 w-16 place-items-center rounded-[5px] bg-white/[0.04] text-center text-[6.5px] leading-tight text-white/30"
        >
          скриншот
          <br />
          недоступен
        </span>
      )
    }
    return (
      <button
        key={url}
        type="button"
        onClick={onOpen}
        className="cursor-zoom-in overflow-hidden rounded-[5px]"
        title="Открыть скриншот"
      >
        <img
          src={url}
          alt=""
          loading="lazy"
          onError={() => markBroken(url)}
          className="h-12 w-16 object-cover transition hover:opacity-80"
        />
      </button>
    )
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
            disabled={generating || !root || (!groups.length && !weekHires.length)}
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

      <section className="panel p-3">
        <button
          type="button"
          onClick={() => setRatesOpen(open => !open)}
          className="flex w-full items-center gap-2 text-left"
        >
          <Award className="size-3.5 text-amber-300/80" />
          <h4 className="text-[11px] font-bold">Расценка баллов</h4>
          <span className="text-[8.5px] text-white/30">используется в расчёте</span>
          <ChevronDown
            className={`ml-auto size-3.5 text-white/25 transition-transform ${ratesOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {ratesOpen && (
          <>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {Object.entries(EVENT_LABELS).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center gap-2 rounded-[7px] border border-white/[0.05] bg-white/[0.012] px-2 py-1"
                >
                  <span className="min-w-0 flex-1 truncate text-[9px] text-white/65">{label}</span>
                  <span className="shrink-0 font-mono text-[9px] font-bold text-amber-200/85">
                    {eventRateLabel(key)}
                  </span>
                </div>
              ))}
              <div className="flex items-center gap-2 rounded-[7px] border border-white/[0.05] bg-white/[0.012] px-2 py-1">
                <span className="min-w-0 flex-1 truncate text-[9px] text-white/65">Принятие в семью</span>
                <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-200/85">15 чел. = 10</span>
              </div>
            </div>
            <div className="mt-1.5 text-[8px] leading-relaxed text-white/25">
              победа и участие — отдельные отчёты: победа даёт 6 баллов, участие — 2 балла, они не суммируются. Принятия: каждые 15 человек — 10
              баллов, следующие 15 — ещё 10.
            </div>
          </>
        )}
      </section>

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="panel p-3">
          <div className="flex items-center gap-2 px-1">
            <Award className="size-3.5 text-amber-300/80" />
            <h4 className="text-[11px] font-bold">События недели</h4>
            <span className="ml-auto text-[8.5px] text-white/30">
              {weekNote || 'неделю можно сменить у блока или у отчёта'}
            </span>
          </div>

          <div className="mt-2 flex max-h-[440px] flex-col gap-1.5 overflow-y-auto pr-1">
            {!groups.length && (
              <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-6 text-center text-[10px] text-white/35">
                За эту неделю отчётов нет.
              </div>
            )}
            {groups.map(group => {
              const open = openKey === group.key
              const weekValues = [...new Set(group.reports.map(report => report.weekStart || ''))]
              const groupWeekKey =
                weekValues.length === 1 && weekValues[0] ? weekValues[0] : weekKeyOf(range.start + 12 * 3_600_000)
              const previousWeekKey = shiftWeekKey(groupWeekKey, -1)
              return (
                <div key={group.key} className="rounded-[10px] border border-white/[0.06] bg-white/[0.015]">
                  <div className="flex items-center gap-2 px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => setOpenKey(open ? null : group.key)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/80">{group.label}</span>
                      <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[8px] text-white/45">
                        {group.unitLabel} × {group.reports.length}
                      </span>
                      <span className="w-10 shrink-0 text-right font-mono text-[10.5px] font-bold text-amber-200/90">
                        {group.total}
                      </span>
                      <ChevronDown className={`size-3.5 shrink-0 text-white/25 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void changeGroupWeek(group, previousWeekKey)}
                      disabled={!previousWeekKey || weekBusy === group.key}
                      className="fox-btn fox-btn-ghost flex h-7 shrink-0 items-center gap-1 px-2 text-[9px] disabled:opacity-40"
                      title={`Перенести все отчёты события на неделю ${previousWeekKey}`}
                    >
                      <ChevronLeft className="size-3" />
                      На прошлую неделю
                    </button>
                  </div>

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
                            <div className="mt-1 w-full">
                              <Select
                                value={report.eventKey}
                                onChange={value => void changeEvent(report, value)}
                                options={Object.entries(EVENT_LABELS).map(([key, label]) => ({ value: key, label }))}
                                className="w-full"
                              />
                            </div>
                            <div className="mt-1 w-full">
                              <div className="mb-0.5 text-[7px] text-white/30">Неделя отчёта</div>
                              <Select
                                value={report.weekStart || ''}
                                onChange={value => void changeWeek(report, value)}
                                options={weekOptions}
                                className="w-full"
                              />
                            </div>
                            <div className="flex gap-1">
                              {screenshots.map(url => screenshotTile(url, () => setPreview(url)))}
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
                              <span className="max-w-[80px] truncate">{report.displayName || report.username}</span>
                              {duplicate && <span className="font-semibold text-rose-300/90">дубль</span>}
                              <button
                                type="button"
                                onClick={() => void removeReport(report)}
                                disabled={deleting === report.id}
                                className="ml-auto text-white/25 transition hover:text-rose-300 disabled:opacity-50"
                                title="Удалить отчёт — баллы пересчитаются"
                              >
                                {deleting === report.id ? (
                                  <Loader2 className="size-2.5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-2.5" />
                                )}
                              </button>
                            </div>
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
                  <div key={hire.id} className="relative rounded-[8px] border border-white/[0.07] bg-black/20 p-1">
                    <button
                      type="button"
                      onClick={() => void removeHire(hire)}
                      className="absolute top-0.5 right-0.5 z-10 grid size-4 place-items-center rounded-full bg-black/70 text-white/60 hover:text-rose-300"
                      title="Удалить запись"
                    >
                      <Trash2 className="size-2.5" />
                    </button>
                    {api ? (
                      <HireShot id={hire.id} url={hire.screenshotUrl} api={api} onOpen={setPreview} />
                    ) : null}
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
            className="absolute top-4 right-4 grid size-9 place-items-center rounded-full border border-white/15 bg-black/50 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Закрыть"
          >
            <X className="size-4" />
          </button>
          <img
            src={preview}
            alt="Скриншот события"
            onClick={event => event.stopPropagation()}
            className="max-h-[92vh] max-w-[94vw] rounded-[12px] border border-white/10 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
