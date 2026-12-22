import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Minus, Plus, RotateCcw, ShoppingBag } from 'lucide-react'
import { EXCHANGE_GROUPS, EXCHANGE_ITEMS } from '../exchange'

const STORAGE_KEY = 'foxbot-exchange-calc'
const AVAILABLE_KEY = 'foxbot-exchange-available'

function loadQuantities(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    if (!raw || typeof raw !== 'object') return {}
    const clean: Record<string, number> = {}
    for (const [key, value] of Object.entries(raw)) {
      const count = Math.max(0, Math.min(999, Math.floor(Number(value) || 0)))
      if (count) clean[key] = count
    }
    return clean
  } catch {
    return {}
  }
}

function pluralPoints(value: number) {
  const n = Math.abs(value) % 100
  const n1 = n % 10
  if (n > 10 && n < 20) return 'баллов'
  if (n1 === 1) return 'балл'
  if (n1 >= 2 && n1 <= 4) return 'балла'
  return 'баллов'
}

export default function Exchange() {
  const [quantities, setQuantities] = useState<Record<string, number>>(loadQuantities)
  const [available, setAvailable] = useState<number>(() => {
    try {
      return Math.max(0, Math.floor(Number(localStorage.getItem(AVAILABLE_KEY)) || 0))
    } catch {
      return 0
    }
  })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities))
    } catch {}
  }, [quantities])

  useEffect(() => {
    try {
      localStorage.setItem(AVAILABLE_KEY, String(available || 0))
    } catch {}
  }, [available])

  const selected = useMemo(
    () =>
      EXCHANGE_ITEMS.filter(item => (quantities[item.id] || 0) > 0).map(item => ({
        ...item,
        count: quantities[item.id] || 0,
        sum: item.price * (quantities[item.id] || 0)
      })),
    [quantities]
  )

  const total = selected.reduce((acc, item) => acc + item.sum, 0)
  const positions = selected.reduce((acc, item) => acc + item.count, 0)
  const remaining = available - total

  function change(id: string, delta: number) {
    setQuantities(current => {
      const next = Math.max(0, (current[id] || 0) + delta)
      const copy = { ...current }
      if (next === 0) delete copy[id]
      else copy[id] = next
      return copy
    })
    setCopied(false)
  }

  function setCount(id: string, raw: string) {
    const parsed = Math.max(0, Math.min(999, Math.floor(Number(raw.replace(/\D/g, '')) || 0)))
    setQuantities(current => {
      const copy = { ...current }
      if (!parsed) delete copy[id]
      else copy[id] = parsed
      return copy
    })
    setCopied(false)
  }

  function reset() {
    setQuantities({})
    setCopied(false)
  }

  async function copy() {
    if (!selected.length) return
    const lines = [
      'Обмен баллов:',
      ...selected.map(item => `• ${item.name} ×${item.count} — ${item.sum}`),
      '',
      `Итого: ${total} ${pluralPoints(total)}`
    ]
    if (available > 0) {
      lines.push(
        remaining >= 0
          ? `Остаток: ${remaining} ${pluralPoints(remaining)}`
          : `Не хватает: ${Math.abs(remaining)} ${pluralPoints(Math.abs(remaining))}`
      )
    }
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
          <ShoppingBag className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Обмен баллов</h3>
        </div>
        <span className="text-[9px] text-white/30">калькулятор: выберите позиции и количество</span>
        <button
          type="button"
          onClick={reset}
          disabled={!selected.length}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" />
          Сбросить
        </button>
      </div>

      <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-2.5">
          {EXCHANGE_GROUPS.map(group => (
            <section key={group.id} className="panel p-3">
              <div className="flex items-baseline gap-2">
                <h4 className="text-[11px] font-bold text-white/85">{group.label}</h4>
                <span className="text-[8.5px] text-white/30">{group.hint}</span>
                <span className="ml-auto font-mono text-[9px] text-white/25">
                  {group.items.filter(item => (quantities[item.id] || 0) > 0).length || ''}
                </span>
              </div>

              <div className="mt-2 flex flex-col gap-1">
                {group.items.map(item => {
                  const count = quantities[item.id] || 0
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-2 rounded-[8px] border px-2 py-1.5 transition ${
                        count
                          ? 'border-[color:var(--fox-accent)]/30 bg-[color:var(--fox-accent)]/[0.07]'
                          : 'border-white/[0.05] bg-white/[0.015]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10px] font-semibold text-white/80">{item.name}</div>
                        {item.note && <div className="truncate text-[8px] text-white/30">{item.note}</div>}
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200/85">
                        {item.price} б.
                      </span>
                      <div className="flex h-7 shrink-0 items-stretch overflow-hidden rounded-[8px] border border-white/[0.09] bg-black/30">
                        <button
                          type="button"
                          onClick={() => change(item.id, -1)}
                          disabled={!count}
                          className="grid w-7 place-items-center text-white/55 transition hover:bg-white/[0.07] hover:text-white disabled:opacity-25 disabled:hover:bg-transparent"
                          title="Убрать одну"
                        >
                          <Minus className="size-3" />
                        </button>
                        <input
                          value={count ? String(count) : ''}
                          onChange={event => setCount(item.id, event.target.value)}
                          inputMode="numeric"
                          placeholder="0"
                          aria-label={`Количество: ${item.name}`}
                          className="h-full w-10 border-x border-white/[0.08] bg-transparent text-center font-mono text-[10px] text-white/85 outline-none placeholder:text-white/25"
                        />
                        <button
                          type="button"
                          onClick={() => change(item.id, 1)}
                          className="grid w-7 place-items-center text-white/55 transition hover:bg-white/[0.07] hover:text-white"
                          title="Добавить одну"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>

        <aside className="panel sticky top-3 flex flex-col gap-2 p-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Итог</h4>
            <span className="ml-auto font-mono text-[9px] text-white/30">{positions} шт.</span>
          </div>

          <div className="rounded-[9px] border border-white/[0.06] bg-black/20 px-3 py-3">
            <div className="text-[8.5px] uppercase tracking-wide text-white/30">Сумма баллов</div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono text-[26px] font-bold leading-none text-white/90">{total}</span>
              <span className="text-[9px] text-white/35">{pluralPoints(total)}</span>
            </div>
          </div>

          <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[8.5px] uppercase tracking-wide text-white/30">Есть баллов</span>
              <input
                value={available ? String(available) : ''}
                onChange={event => {
                  setAvailable(Math.max(0, Math.min(9_999_999, Math.floor(Number(event.target.value.replace(/\D/g, '')) || 0))))
                  setCopied(false)
                }}
                inputMode="numeric"
                placeholder="0"
                aria-label="Сколько баллов есть"
                className="h-7 w-24 rounded-[7px] border border-white/[0.09] bg-black/30 px-2 text-right font-mono text-[11px] text-white outline-none placeholder:text-white/25 focus:border-[color:var(--fox-accent)]/50"
              />
            </div>
            {available > 0 && (
              <div className="mt-2 flex items-center justify-between gap-2 text-[9px]">
                <span className="text-white/35">Останется после обмена</span>
                <span className={`font-mono font-bold ${remaining < 0 ? 'text-rose-300' : 'text-emerald-300/85'}`}>
                  {remaining < 0 ? `не хватает ${Math.abs(remaining)}` : `${remaining} ${pluralPoints(remaining)}`}
                </span>
              </div>
            )}
          </div>

          <div className="flex max-h-[38vh] flex-col gap-1 overflow-y-auto">
            {!selected.length && (
              <p className="py-2 text-center text-[9px] text-white/30">
                Пока ничего не выбрано. Нажмите «+» у нужной позиции.
              </p>
            )}
            {selected.map(item => (
              <div key={item.id} className="flex items-start gap-1.5 text-[9px]">
                <span className="min-w-0 flex-1 truncate text-white/60">
                  {item.name} <span className="text-white/35">×{item.count}</span>
                </span>
                <span className="shrink-0 font-mono text-white/75">{item.sum}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void copy()}
            disabled={!selected.length}
            className="fox-btn fox-btn-primary flex h-8 items-center justify-center gap-1.5 text-[10px] disabled:opacity-40"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Скопировано' : 'Скопировать заявку'}
          </button>
          <p className="text-[8px] leading-relaxed text-white/25">
            Скопированный текст можно отправить в канал обмена — в нём уже будет список позиций и итог.
          </p>
        </aside>
      </div>
    </div>
  )
}
