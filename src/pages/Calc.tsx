import { useEffect, useMemo, useState } from 'react'
import { Calculator, Check, Copy, Minus, Plus, RotateCcw } from 'lucide-react'
import { EVENT_LABELS, REPORT_POINTS } from '../points'

const STORAGE_KEY = 'foxbot-points-calc'

type CalcGroup = { id: string; label: string; hint: string; keys: string[] }

function buildGroups(): CalcGroup[] {
  const keys = Object.keys(EVENT_LABELS).filter(key => Number(REPORT_POINTS[key] || 0) > 0)
  const wins = keys.filter(key => /_win$|_success$/.test(key))
  const parts = keys.filter(key => /_participation$/.test(key))
  const rest = keys.filter(key => !wins.includes(key) && !parts.includes(key))
  return [
    { id: 'wins', label: 'Победы и успешные события', hint: 'баллы за победу', keys: wins },
    { id: 'parts', label: 'Участие', hint: 'баллы за участие', keys: parts },
    { id: 'rest', label: 'Прочее', hint: 'остальные события', keys: rest }
  ]
}

function pluralPoints(value: number) {
  const n = Math.abs(value) % 100
  const n1 = n % 10
  if (n > 10 && n < 20) return 'баллов'
  if (n1 === 1) return 'балл'
  if (n1 >= 2 && n1 <= 4) return 'балла'
  return 'баллов'
}

function loadState(): { counts: Record<string, number>; hires: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    const counts: Record<string, number> = {}
    if (raw?.counts && typeof raw.counts === 'object') {
      for (const [key, value] of Object.entries(raw.counts)) {
        const count = Math.max(0, Math.min(999, Math.floor(Number(value) || 0)))
        if (count) counts[key] = count
      }
    }
    const hires = Math.max(0, Math.min(9999, Math.floor(Number(raw?.hires) || 0)))
    return { counts, hires }
  } catch {
    return { counts: {}, hires: 0 }
  }
}

function Stepper({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  return (
    <div className="flex h-7 shrink-0 items-stretch overflow-hidden rounded-[8px] border border-white/[0.09] bg-black/30">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={!value}
        className="grid w-7 place-items-center text-white/55 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
        title="Убрать одну"
      >
        <Minus className="size-3" />
      </button>
      <input
        value={value ? String(value) : ''}
        onChange={event => onChange(Math.max(0, Math.min(999, Math.floor(Number(event.target.value.replace(/\D/g, '')) || 0))))}
        inputMode="numeric"
        placeholder="0"
        className="h-full w-10 border-x border-white/[0.08] bg-transparent text-center font-mono text-[10px] text-white/85 outline-none placeholder:text-white/25"
      />
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        className="grid w-7 place-items-center text-white/55 transition hover:bg-white/[0.07] hover:text-white"
        title="Добавить одну"
      >
        <Plus className="size-3" />
      </button>
    </div>
  )
}

export default function Calc() {
  const initial = useMemo(loadState, [])
  const [counts, setCounts] = useState<Record<string, number>>(initial.counts)
  const [hires, setHires] = useState(initial.hires)
  const [copied, setCopied] = useState(false)

  const groups = useMemo(buildGroups, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ counts, hires }))
    } catch {}
  }, [counts, hires])

  function setCount(key: string, next: number) {
    setCopied(false)
    setCounts(current => {
      const copy = { ...current }
      if (!next) delete copy[key]
      else copy[key] = next
      return copy
    })
  }

  const selected = useMemo(
    () =>
      Object.entries(counts)
        .filter(([key, count]) => count > 0 && REPORT_POINTS[key])
        .map(([key, count]) => ({
          key,
          label: EVENT_LABELS[key] || key,
          price: Number(REPORT_POINTS[key] || 0),
          count,
          sum: Number(REPORT_POINTS[key] || 0) * count
        })),
    [counts]
  )

  const eventsTotal = selected.reduce((acc, item) => acc + item.sum, 0)
  const hireTotal = Math.floor(hires / 15) * 10
  const total = eventsTotal + hireTotal

  function reset() {
    setCounts({})
    setHires(0)
    setCopied(false)
  }

  async function copy() {
    if (!total) return
    const lines = ['Расчёт баллов:']
    for (const item of selected) lines.push(`• ${item.label} ×${item.count} — ${item.sum}`)
    if (hireTotal) lines.push(`• Принятие в семью (${hires} чел.) — ${hireTotal}`)
    lines.push('', `Итого: ${total} ${pluralPoints(total)}`)
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Калькулятор баллов</h3>
        </div>
        <span className="text-[9px] text-white/30">выберите события и количество — итог посчитается сразу</span>
        <button
          type="button"
          onClick={reset}
          disabled={!selected.length && !hires}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" />
          Сбросить
        </button>
      </div>

      <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-2.5">
          {groups.map(group => (
            <section key={group.id} className="panel p-3">
              <div className="flex items-baseline gap-2">
                <h4 className="text-[11px] font-bold text-white/85">{group.label}</h4>
                <span className="text-[8.5px] text-white/30">{group.hint}</span>
              </div>
              <div className="mt-2 flex flex-col gap-1">
                {group.keys.map(key => {
                  const price = Number(REPORT_POINTS[key] || 0)
                  const count = counts[key] || 0
                  return (
                    <div
                      key={key}
                      className={`flex items-center gap-2 rounded-[8px] border px-2 py-1.5 transition ${
                        count
                          ? 'border-[color:var(--fox-accent)]/30 bg-[color:var(--fox-accent)]/[0.07]'
                          : 'border-white/[0.05] bg-white/[0.015]'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/80">{EVENT_LABELS[key]}</span>
                      <span className="shrink-0 rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200/85">
                        {price} б.
                      </span>
                      <Stepper value={count} onChange={next => setCount(key, next)} />
                    </div>
                  )
                })}
              </div>
            </section>
          ))}

          <section className="panel p-3">
            <div className="flex items-baseline gap-2">
              <h4 className="text-[11px] font-bold text-white/85">Принятие в семью</h4>
              <span className="text-[8.5px] text-white/30">каждые 15 человек — 10 баллов</span>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-[8px] border border-white/[0.05] bg-white/[0.015] px-2 py-1.5">
              <span className="min-w-0 flex-1 text-[10px] font-semibold text-white/80">Принято людей</span>
              <span className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/[0.06] px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-200/85">
                {hireTotal} б.
              </span>
              <Stepper value={hires} onChange={value => { setCopied(false); setHires(value) }} />
            </div>
            {hires > 0 && (
              <div className="mt-1.5 text-[8.5px] text-white/30">
                {hires} чел. → {Math.floor(hires / 15)} × 10 = {hireTotal} {pluralPoints(hireTotal)}
              </div>
            )}
          </section>
        </div>

        <aside className="panel sticky top-3 flex flex-col gap-2 p-3">
          <div className="flex items-center gap-2">
            <Calculator className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Итог</h4>
          </div>

          <div className="rounded-[9px] border border-white/[0.06] bg-black/20 px-3 py-3">
            <div className="text-[8.5px] uppercase tracking-wide text-white/30">Всего баллов</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono text-[26px] font-bold leading-none text-white/90">{total}</span>
              <span className="text-[9px] text-white/35">{pluralPoints(total)}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-3 text-[8.5px] text-white/35">
              <span>События: <span className="font-mono text-white/65">{eventsTotal}</span></span>
              <span>Принятия: <span className="font-mono text-white/65">{hireTotal}</span></span>
            </div>
          </div>

          <div className="flex max-h-[38vh] flex-col gap-1 overflow-y-auto">
            {!selected.length && !hireTotal && (
              <p className="py-2 text-center text-[9px] text-white/30">Пока ничего не выбрано. Нажмите «+» у нужного события.</p>
            )}
            {selected.map(item => (
              <div key={item.key} className="flex items-start gap-1.5 text-[9px]">
                <span className="min-w-0 flex-1 truncate text-white/60">
                  {item.label} <span className="text-white/35">×{item.count}</span>
                </span>
                <span className="shrink-0 font-mono text-white/75">{item.sum}</span>
              </div>
            ))}
            {hireTotal > 0 && (
              <div className="flex items-start gap-1.5 text-[9px]">
                <span className="min-w-0 flex-1 truncate text-white/60">
                  Принятие в семью <span className="text-white/35">×{hires}</span>
                </span>
                <span className="shrink-0 font-mono text-white/75">{hireTotal}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void copy()}
            disabled={!total}
            className="fox-btn fox-btn-primary flex h-8 items-center justify-center gap-1.5 text-[10px] disabled:opacity-40"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Скопировано' : 'Скопировать расчёт'}
          </button>
        </aside>
      </div>
    </div>
  )
}
