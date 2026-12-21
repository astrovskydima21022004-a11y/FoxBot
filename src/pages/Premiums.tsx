import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  Bold,
  EyeOff,
  Heading2,
  Italic,
  Image as ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  Wallet,
  X,
} from 'lucide-react'
import { bridge, type PremiumConfig, type PremiumItem, type PremiumReport, type PremiumUser } from '../types'

function AmountEdit({
  value,
  overridden,
  disabled,
  onCommit,
}: {
  value: number
  overridden: boolean
  disabled?: boolean
  onCommit: (next: number | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(String(value))

  useEffect(() => {
    if (!editing) setText(String(value))
  }, [value, editing])

  if (disabled) {
    return <span className="w-20 text-right font-mono text-[9px] text-white/40">{money(value)}</span>
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setText(String(value))
          setEditing(true)
        }}
        title="Нажмите, чтобы изменить сумму"
        className={`flex h-5 w-20 items-center justify-end gap-1 rounded px-1 font-mono text-[9px] hover:bg-white/[0.07] ${
          overridden ? 'text-amber-200' : 'text-emerald-200/80'
        }`}
      >
        {overridden && <span className="size-1.5 shrink-0 rounded-full bg-amber-300" />}
        {money(value)}
      </button>
    )
  }

  const commit = () => {
    const parsed = Math.max(0, Math.round(Number(text.replace(/\D/g, '')) || 0))
    setEditing(false)
    if (parsed !== value) onCommit(parsed)
  }

  return (
    <span className="flex w-24 items-center gap-1">
      <input
        autoFocus
        value={text}
        inputMode="numeric"
        onChange={event => setText(event.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={event => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') setEditing(false)
        }}
        className="h-5 w-full rounded border border-[color:var(--fox-accent)]/50 bg-black/40 px-1 text-right font-mono text-[9px] text-white outline-none"
      />
      {overridden && (
        <button
          type="button"
          onMouseDown={event => {
            event.preventDefault()
            setEditing(false)
            onCommit(null)
          }}
          title="Сбросить к расчёту по ставке"
          className="shrink-0 text-white/40 hover:text-white"
        >
          ×
        </button>
      )}
    </span>
  )
}

const ACTIVITIES: Array<{ key: string; label: string }> = [
  { key: 'bizwar_participation', label: 'Участие в бизваре' },
  { key: 'raid_participation', label: 'Участие в налёте' },
  { key: 'supply_participation', label: 'Участие в поставке/ограблении' },
  { key: 'airdrop_war_participation', label: 'Участие в войне за AIRDROP' },
  { key: 'kraz_war_participation', label: 'Участие в войне за КРАЗ' },
  { key: 'fsin_capture_participation', label: 'Участие в захвате ФСИНа' },
  { key: 'razboy_participation', label: 'Участие в Разбоях' },
  { key: 'robbery_participation', label: 'Участие в Грабежах' },
  { key: 'city_participation', label: 'Участие в Городах' },
  { key: 'capture_participation', label: 'Участие в точках' },
  { key: 'enterprise_participation', label: 'Участие в предприятиях' }
]

function money(value: number) {
  return `${Math.max(0, Math.round(Number(value) || 0)).toLocaleString('ru-RU')} ₽`
}

function Shot({ id, api, onOpen }: { id: string; api: NonNullable<ReturnType<typeof bridge>>; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    api
      .getActivityImage(id)
      .then(result => {
        if (alive && result?.ok && result.dataUrl) setUrl(result.dataUrl)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [api, id])
  if (!url) return null
  return (
    <button type="button" onClick={() => onOpen(url)} className="cursor-zoom-in overflow-hidden rounded-[5px]" title="Открыть">
      <img src={url} alt="" className="h-10 w-14 border border-white/[0.08] object-cover transition hover:opacity-80" />
    </button>
  )
}

export default function Premiums() {
  const api = bridge()
  const [report, setReport] = useState<PremiumReport | null>(null)
  const [draft, setDraft] = useState<PremiumConfig | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  const [preview, setPreview] = useState<string | null>(null)
  const fmtRef = useRef<HTMLTextAreaElement>(null)
  const dmFileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!preview) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  function insertFormat(before: string, after = before, placeholder = 'текст') {
    const area = fmtRef.current
    if (!area || !draft) return
    const start = area.selectionStart
    const end = area.selectionEnd
    const text = draft.payoutTemplate.text || ''
    const selected = text.slice(start, end) || placeholder
    const next = text.slice(0, start) + before + selected + after + text.slice(end)
    setDraft({ ...draft, payoutTemplate: { ...draft.payoutTemplate, text: next } })
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  function addImages(list: FileList | File[]) {
    if (!draft) return
    const current = draft.payoutTemplate.images || []
    const files = Array.from(list)
      .filter(file => file.type.startsWith('image/'))
      .slice(0, Math.max(0, 4 - current.length))
    for (const file of files) {
      const reader = new FileReader()
      reader.onload = () => {
        const data = String(reader.result || '').split(',')[1] || ''
        if (!data) return
        setDraft(state =>
          state
            ? {
                ...state,
                payoutTemplate: {
                  ...state.payoutTemplate,
                  images: [
                    ...(state.payoutTemplate.images || []),
                    { name: file.name || `image-${Date.now()}.png`, data }
                  ].slice(0, 4)
                }
              }
            : state
        )
      }
      reader.readAsDataURL(file)
    }
  }

  function removeImage(index: number) {
    if (!draft) return
    setDraft({
      ...draft,
      payoutTemplate: {
        ...draft.payoutTemplate,
        images: (draft.payoutTemplate.images || []).filter((_, i) => i !== index)
      }
    })
  }

  const apply = useCallback((payload: { ok: boolean; config?: PremiumConfig; report?: PremiumReport | null; error?: string }) => {
    if (!payload?.ok) {
      setError(payload?.error || 'Не удалось загрузить премии')
      return
    }
    if (payload.config) setDraft(payload.config)
    if (payload.report) setReport(payload.report)
  }, [])

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      apply(await api.getPremiums(weekOffset))
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api, apply, weekOffset])

  useEffect(() => {
    void load()
  }, [load])

  const visibleUsers = useMemo(
    () => (report?.users || []).filter(item => item.total > 0 && !report?.issued?.[item.userId]),
    [report]
  )
  const user = useMemo(() => visibleUsers.find(item => item.userId === selected) || null, [visibleUsers, selected])

  async function saveConfig() {
    if (!api || !draft) return
    setBusy(true)
    setNote(null)
    try {
      const result = await api.savePremiumConfig(draft)
      apply(result)
      setNote(result.ok ? 'Ставки сохранены' : result.error || 'Не удалось сохранить')
    } catch (caught) {
      setNote(String((caught as Error)?.message || caught))
    } finally {
      setBusy(false)
    }
  }

  async function setTotal(userId: string, amount: number | null) {
    if (!api) return
    const result = await api.setPremiumAdjustment({
      userId,
      itemId: '__total__',
      weekOffset,
      amount,
    })
    apply(result)
  }

  async function adjust(item: PremiumItem, patch: { removed?: boolean; count?: number; amount?: number | null }) {
    if (!api || !user) return
    const body: { userId: string; itemId: string; weekOffset: number; removed?: boolean; count?: number; amount?: number | null } = {
      userId: user.userId,
      itemId: item.id,
      weekOffset,
      ...patch,
    }
    if ('count' in patch) body.amount = null
    const result = await api.setPremiumAdjustment(body)
    apply(result)
  }

  async function payOut() {
    if (!api || !user) return
    setBusy(true)
    setNote(null)
    try {
      const result = await api.payPremium({ userId: user.userId, weekOffset })
      apply(result)
      if (result.ok) {
        const rest = (result.report?.users || []).filter(
          (item: PremiumUser) =>
            item.total > 0 && !result.report?.issued?.[item.userId] && item.userId !== user.userId
        )
        setSelected(rest[0]?.userId ?? null)
      }
      setNote(result.ok ? `Премия выдана: ${money(result.total || 0)}` : result.error || 'Не удалось выдать премию')
    } catch (caught) {
      setNote(String((caught as Error)?.message || caught))
    } finally {
      setBusy(false)
    }
  }

  async function publishPanel() {
    if (!api) return
    setBusy(true)
    setNote(null)
    try {
      const result = await api.publishPremiumPanel()
      setNote(result.ok ? 'Панель опубликована в «моя-премия»' : result.error || 'Не удалось опубликовать')
    } catch (caught) {
      setNote(String((caught as Error)?.message || caught))
    } finally {
      setBusy(false)
    }
  }

  const rates = draft?.rates || {}

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Премии</h3>
        </div>
        <span className="text-[9px] text-white/30">ставки · список на премии · корректировка</span>
        <div className="ml-auto flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
          <button type="button" onClick={() => setWeekOffset(v => v + 1)} className="px-2 py-1 text-[9px] text-white/45 hover:text-white">
            ←
          </button>
          <span className="px-1 font-mono text-[9px] text-white/60">{report?.label || '—'}</span>
          <button
            type="button"
            onClick={() => setWeekOffset(v => Math.max(0, v - 1))}
            disabled={weekOffset === 0}
            className="px-2 py-1 text-[9px] text-white/45 hover:text-white disabled:opacity-30"
          >
            →
          </button>
        </div>
        <button type="button" onClick={() => void publishPanel()} disabled={busy} className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px]">
          Опубликовать панель
        </button>
        <button type="button" onClick={() => void load()} disabled={loading} className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px]">
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
      </div>

      <section className="bento-tile flex flex-wrap items-center gap-4 py-3.5">
        <div className="bento-glow" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-[11px] border border-emerald-400/30 bg-emerald-400/[0.12] text-emerald-300">
            <Wallet className="size-4" />
          </span>
          <div>
            <div className="kpi-label">Сумма на премии за неделю</div>
            <div className="mt-1 font-mono text-[22px] leading-none font-bold text-white/90">
              {money(visibleUsers.reduce((sum, item) => sum + item.total, 0))}
            </div>
          </div>
        </div>
        <div className="relative ml-auto flex flex-wrap items-center gap-5 text-[9px] text-white/40">
          <div>
            <div className="kpi-label">Получателей</div>
            <div className="mt-1 font-mono text-[13px] font-bold text-white/75">{visibleUsers.length}</div>
          </div>
          <div>
            <div className="kpi-label">Неделя</div>
            <div className="mt-1 font-mono text-[11px] text-white/60">{report ? `${new Date(report.start).toLocaleDateString('ru-RU')} — ${new Date(report.end).toLocaleDateString('ru-RU')}` : '—'}</div>
          </div>
          <div>
            <div className="kpi-label">Выдано</div>
            <div className="mt-1 font-mono text-[13px] font-bold text-white/75">{Object.keys(report?.issued || {}).length}</div>
          </div>
        </div>
      </section>

      {(error || note) && (
        <div className={`rounded-[9px] border px-3 py-2 text-[10px] ${error ? 'border-rose-400/20 bg-rose-400/[0.06] text-rose-200/80' : 'border-white/[0.06] bg-white/[0.015] text-white/45'}`}>
          {error || note}
        </div>
      )}

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="panel p-3">
          <div className="flex items-center gap-2">
            <Award className="size-3.5 text-amber-300/80" />
            <h4 className="text-[11px] font-bold">Ставки</h4>
            <button type="button" onClick={() => void saveConfig()} disabled={busy || !draft} className="fox-btn fox-btn-primary ml-auto flex h-7 items-center px-2 text-[9px]">
              Сохранить ставки
            </button>
          </div>

          {draft && (
            <div className="mt-2 flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-1">
              {ACTIVITIES.map(item => (
                <label key={item.key} className="flex items-center gap-2 text-[9px] text-white/55">
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="w-24 shrink-0">
                    <input
                      type="number"
                      min={0}
                      value={rates[item.key] ?? 0}
                      onChange={event =>
                        setDraft(current =>
                          current ? { ...current, rates: { ...current.rates, [item.key]: Math.max(0, Number(event.target.value) || 0) } } : current
                        )
                      }
                      className="fox-input h-7 w-full px-2 text-right font-mono text-[9px]"
                    />
                  </span>
                </label>
              ))}
              <label className="mt-1 flex items-center gap-2 text-[9px] text-white/55">
                <span className="min-w-0 flex-1 truncate">За принятие участника</span>
                <span className="w-24 shrink-0">
                  <input
                    type="number"
                    min={0}
                    value={draft.hireRate}
                    onChange={event => setDraft({ ...draft, hireRate: Math.max(0, Number(event.target.value) || 0) })}
                    className="fox-input h-7 w-full px-2 text-right font-mono text-[9px]"
                  />
                </span>
              </label>

              <label className="mt-1 flex items-center gap-2 text-[9px] text-white/55">
                <span className="min-w-0 flex-1 truncate">За отчёт о событиях</span>
                <span className="w-24 shrink-0">
                  <input
                    type="number"
                    min={0}
                    value={draft.reportRate}
                    onChange={event => setDraft({ ...draft, reportRate: Math.max(0, Number(event.target.value) || 0) })}
                    className="fox-input h-7 w-full px-2 text-right font-mono text-[9px]"
                  />
                </span>
              </label>

              <div className="mt-2 text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Голос за неделю</div>
              {draft.voiceTiers.map((tier, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <span className="text-[8.5px] text-white/40">от</span>
                  <span className="w-14 shrink-0">
                    <input
                      type="number"
                      min={1}
                      value={tier.hours}
                      onChange={event =>
                        setDraft({
                          ...draft,
                          voiceTiers: draft.voiceTiers.map((item, i) =>
                            i === index ? { ...item, hours: Math.max(1, Number(event.target.value) || 1) } : item
                          ),
                        })
                      }
                      className="fox-input h-6 w-full px-1.5 text-right font-mono text-[9px]"
                    />
                  </span>
                  <span className="text-[8.5px] text-white/40">ч —</span>
                  <span className="w-20 shrink-0">
                    <input
                      type="number"
                      min={0}
                      value={tier.amount}
                      onChange={event =>
                        setDraft({
                          ...draft,
                          voiceTiers: draft.voiceTiers.map((item, i) =>
                            i === index ? { ...item, amount: Math.max(0, Number(event.target.value) || 0) } : item
                          ),
                        })
                      }
                      className="fox-input h-6 w-full px-1.5 text-right font-mono text-[9px]"
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, voiceTiers: draft.voiceTiers.filter((_, i) => i !== index) })}
                    className="text-white/25 hover:text-rose-300"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setDraft({ ...draft, voiceTiers: [...draft.voiceTiers, { hours: 10, amount: 0 }] })}
                className="mt-1 w-fit rounded-[6px] border border-white/[0.08] px-2 py-1 text-[8.5px] text-white/40 hover:text-white"
              >
                + порог
              </button>

              <div className="mt-3 flex items-center gap-2">
                <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Сообщение при выдаче</span>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, payoutTemplate: { ...draft.payoutTemplate, enabled: !draft.payoutTemplate.enabled } })}
                  className={`ml-auto rounded-[6px] border px-2 py-0.5 text-[8px] font-semibold ${
                    draft.payoutTemplate.enabled
                      ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200/80'
                      : 'border-white/[0.08] text-white/35'
                  }`}
                >
                  {draft.payoutTemplate.enabled ? 'отправляется' : 'выключено'}
                </button>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                <button type="button" title="Жирный" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('**')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Bold className="size-3" />
                </button>
                <button type="button" title="Курсив" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('*')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Italic className="size-3" />
                </button>
                <button type="button" title="Подчёркнутый" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('__')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Underline className="size-3" />
                </button>
                <button type="button" title="Зачёркнутый" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('~~')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Strikethrough className="size-3" />
                </button>
                <button type="button" title="Спойлер" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('||')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <EyeOff className="size-3" />
                </button>
                <button type="button" title="Заголовок" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('## ', '', 'Заголовок')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Heading2 className="size-3" />
                </button>
                <button type="button" title="Ссылка" onMouseDown={event => event.preventDefault()} onClick={() => insertFormat('[', '](https://)', 'текст ссылки')} className="grid size-6 place-items-center rounded-[6px] border border-white/[0.08] text-white/50 hover:text-white">
                  <Link2 className="size-3" />
                </button>
                <button type="button" title="Картинка" onMouseDown={event => event.preventDefault()} onClick={() => dmFileRef.current?.click()} className="grid size-6 place-items-center rounded-[6px] border border-[color:var(--fox-accent)]/40 bg-[color:var(--fox-accent)]/10 text-[color:var(--fox-accent-soft)]">
                  <ImageIcon className="size-3" />
                </button>
              </div>

              <input
                ref={dmFileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={event => {
                  if (event.target.files) addImages(event.target.files)
                  event.target.value = ''
                }}
              />

              {(draft.payoutTemplate.images || []).length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {(draft.payoutTemplate.images || []).map((image, index) => (
                    <div key={`${image.name}-${index}`} className="group relative overflow-hidden rounded-[6px] border border-white/[0.08]">
                      <img src={`data:image/png;base64,${image.data}`} alt="" className="h-12 w-16 object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-black/70 text-white/70 opacity-0 transition-opacity group-hover:opacity-100"
                        title="Удалить"
                      >
                        <X className="size-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={fmtRef}
                value={draft.payoutTemplate.text}
                onChange={event => setDraft({ ...draft, payoutTemplate: { ...draft.payoutTemplate, text: event.target.value } })}
                maxLength={4000}
                className="fox-input mt-1 min-h-[80px] w-full resize-y rounded-[8px] px-2 py-1.5 text-[10px] leading-relaxed"
              />
              <div className="mt-1 text-[8px] text-white/25">
                {'{ник}'}, {'{сумма}'}, {'{период}'}, {'{сервер}'} — подставятся автоматически.
              </div>
            </div>
          )}
        </section>

        <section className="panel p-3">
          <div className="flex items-center gap-2">
            <Wallet className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Список на премии</h4>
            <span className="ml-auto font-mono text-[9px] text-white/30">{visibleUsers.length}</span>
          </div>

          <div className="mt-2 grid gap-2 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
            <div className="flex max-h-[360px] flex-col gap-1 overflow-y-auto pr-1">
              {!visibleUsers.length && <div className="text-[9px] text-white/30">Нет начислений или все премии уже выданы.</div>}
              {visibleUsers.map(item => (
                <button
                  key={item.userId}
                  type="button"
                  onClick={() => setSelected(item.userId)}
                  className={`flex items-center gap-2 rounded-[8px] border px-2 py-1.5 text-left ${
                    selected === item.userId ? 'border-[color:var(--fox-accent)]/35 bg-[color:var(--fox-accent)]/[0.06]' : 'border-white/[0.05] hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate text-[9.5px] text-white/80">{item.name}</span>
                  <span className="shrink-0 font-mono text-[9px] text-emerald-200/80">{money(item.total)}</span>
                </button>
              ))}
            </div>

            <div className="flex min-h-0 flex-col">
              {!user ? (
                <div className="flex flex-1 items-center justify-center text-[9px] text-white/30">Выберите человека</div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/85">{user.name}</span>
                    <AmountEdit
                      value={user.total}
                      overridden={Boolean(user.totalOverridden)}
                      onCommit={next => void setTotal(user.userId, next)}
                    />
                    {user.totalOverridden && (
                      <span className="text-[8px] text-amber-200/70" title={`Расчёт по ставкам: ${money(user.calculatedTotal || 0)}`}>
                        ручная сумма
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void payOut()}
                      disabled={busy || Boolean(report?.issued?.[user.userId]) || user.total <= 0}
                      className="fox-btn fox-btn-primary flex h-6 items-center px-2.5 text-[8.5px] disabled:opacity-40"
                    >
                      {report?.issued?.[user.userId] ? 'Выдано ✓' : 'Выдано'}
                    </button>
                    {report?.issued?.[user.userId] && (
                      <span className="text-[8px] text-white/30">
                        выдано {new Date(report.issued[user.userId]).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-col gap-1">
                    {!user.items.length && <div className="text-[8.5px] text-white/30">Начислений нет</div>}
                    {user.items.map(item => (
                      <div key={item.id} className={`rounded-[8px] border px-2 py-1.5 ${item.removed ? 'border-rose-400/25 bg-rose-400/[0.04] opacity-70' : 'border-white/[0.06] bg-white/[0.012]'}`}>
                        <div className="flex items-center gap-1.5">
                          <span className="min-w-0 flex-1 truncate text-[9px] text-white/65">{item.label}</span>
                          {item.kind !== 'voice' && (
                            <>
                              <button type="button" onClick={() => void adjust(item, { count: Math.max(0, item.count - 1) })} className="size-4 rounded border border-white/[0.1] text-[9px] text-white/50">
                                −
                              </button>
                              <span className="w-5 text-center font-mono text-[9px] text-white/70">{item.count}</span>
                              <button
                                type="button"
                                onClick={() => void adjust(item, { count: Math.min(item.rawCount, item.count + 1) })}
                                className="size-4 rounded border border-white/[0.1] text-[9px] text-white/50"
                              >
                                +
                              </button>
                            </>
                          )}
                          <AmountEdit
                            value={item.total}
                            overridden={Boolean(item.overridden)}
                            disabled={item.removed}
                            onCommit={next => void adjust(item, { amount: next })}
                          />
                          <button
                            type="button"
                            onClick={() => void adjust(item, { removed: !item.removed })}
                            className="text-white/30 hover:text-rose-300"
                            title={item.removed ? 'Вернуть' : 'Убрать пункт'}
                          >
                            {item.removed ? <Undo2 className="size-3" /> : <Trash2 className="size-3" />}
                          </button>
                        </div>
                        {item.shots?.length > 0 && api && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.shots.slice(0, 6).map(shotId => (
                              <Shot key={shotId} id={shotId} api={api} onOpen={setPreview} />
                            ))}
                          </div>
                        )}
                        {item.urls && item.urls.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.urls.slice(0, 6).map(url => (
                              <button key={url} type="button" onClick={() => setPreview(url)} className="cursor-zoom-in overflow-hidden rounded-[5px]" title="Открыть">
                                <img src={url} alt="" className="h-10 w-14 border border-white/[0.08] object-cover transition hover:opacity-80" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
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
            className="absolute top-4 right-4 grid size-9 place-items-center rounded-full border border-white/15 bg-black/50 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Закрыть"
          >
            <X className="size-4" />
          </button>
          <img
            src={preview}
            alt="Скриншот"
            onClick={event => event.stopPropagation()}
            className="max-h-[92vh] max-w-[94vw] rounded-[12px] border border-white/10 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
