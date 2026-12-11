import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  ClipboardCheck,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings2,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
} from 'lucide-react'
import {
  bridge,
  type GuildData,
  type HireConfig,
  type HireField,
  type HiresPayload,
  type HireStat,
} from '../types'

type Period = 'week' | 'month' | 'all'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'all', label: 'Всё время' },
]

const ROLE_LABEL: Record<HireField['role'], string> = {
  recruiter: 'ваш ник',
  hiree: 'принятый',
  file: 'скриншот',
  extra: 'доп. поле',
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

function fmtDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function medal(index: number) {
  if (index === 0) return '🥇'
  if (index === 1) return '🥈'
  if (index === 2) return '🥉'
  return `#${index + 1}`
}

export default function Hires({ guild }: { guild: GuildData }) {
  const api = bridge()
  const fileRef = useRef<HTMLInputElement>(null)

  const [data, setData] = useState<HiresPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('week')

  const [config, setConfig] = useState<HireConfig | null>(null)
  const [draftFields, setDraftFields] = useState<HireField[]>([])
  const [channelId, setChannelId] = useState('')
  const [configSaving, setConfigSaving] = useState(false)
  const [configMessage, setConfigMessage] = useState<string | null>(null)
  const [showSettings, setShowSettings] = useState(false)

  const [memberId, setMemberId] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [image, setImage] = useState<{ data: string; name: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [publishMessage, setPublishMessage] = useState<string | null>(null)

  const members = useMemo(
    () =>
      [...guild.members]
        .filter(member => !member.isBot)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, 'ru')),
    [guild]
  )
  const memberMap = useMemo(() => new Map(guild.members.map(member => [member.id, member])), [guild])
  const textChannels = useMemo(() => guild.channels.filter(channel => channel.type === 'text'), [guild])

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getHires()
      if (!result?.ok) {
        setError(result?.error || 'Не удалось загрузить журнал')
        setData({ ok: false, entries: [], stats: [] })
        return
      }
      setData(result)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  const loadConfig = useCallback(async () => {
    if (!api) return
    try {
      const result = await api.getHireConfig()
      if (result?.ok && result.config) {
        setConfig(result.config)
        setDraftFields(result.config.fields)
        setChannelId(result.config.channelId || '')
      }
    } catch {}
  }, [api])

  useEffect(() => {
    void load()
    void loadConfig()
  }, [load, loadConfig])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('foxbot:hire:member')
      if (saved && guild.members.some(member => member.id === saved)) setMemberId(saved)
    } catch {}
  }, [guild])

  function pickMember(id: string) {
    setMemberId(id)
    setDone(null)
    setFormError(null)
    const found = guild.members.find(member => member.id === id)
    const recruiterField = draftFields.find(field => field.role === 'recruiter')
    if (found && recruiterField) {
      setValues(prev => ({ ...prev, [recruiterField.id]: found.displayName }))
    }
    try {
      window.localStorage.setItem('foxbot:hire:member', id)
    } catch {}
  }

  function addFile(file: File | null) {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const payload = String(reader.result || '').split(',')[1] || ''
      if (!payload) return
      setImage({ data: payload, name: file.name || `hire-${Date.now()}.png` })
      setDone(null)
      setFormError(null)
    }
    reader.readAsDataURL(file)
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer?.files?.[0]
    if (file) addFile(file)
  }

  async function send() {
    if (!api) return
    const recruiterField = draftFields.find(field => field.role === 'recruiter')
    const hireeField = draftFields.find(field => field.role === 'hiree')
    const fileField = draftFields.find(field => field.role === 'file')
    const recruiterNick = (recruiterField ? values[recruiterField.id] : '') || ''
    const hireeNick = (hireeField ? values[hireeField.id] : '') || ''

    if (!recruiterNick.trim()) {
      setFormError('Укажите ваш игровой ник.')
      return
    }
    if (!hireeNick.trim()) {
      setFormError('Укажите ник принятого игрока.')
      return
    }
    if (fileField?.required && !image) {
      setFormError('Приложите скриншот.')
      return
    }
    for (const field of draftFields) {
      if (field.role === 'extra' && field.required && !(values[field.id] || '').trim()) {
        setFormError(`Заполните поле «${field.label}».`)
        return
      }
    }

    const extras = draftFields
      .filter(field => field.role === 'extra')
      .map(field => ({ label: field.label, value: (values[field.id] || '').trim() }))
      .filter(item => item.value)

    setSending(true)
    setDone(null)
    setFormError(null)
    try {
      const result = await api.submitHire({
        recruiterId: memberId || undefined,
        recruiterNick,
        hireeNick,
        image: image || undefined,
        extras,
      })
      if (!result.ok) {
        setFormError(result.error || 'Не удалось отправить')
        return
      }
      setDone('Отчёт отправлен в «лог-принятых»')
      setValues({})
      setImage(null)
      void load()
    } catch (caught) {
      setFormError(String((caught as Error)?.message || caught))
    } finally {
      setSending(false)
    }
  }

  async function saveConfig() {
    if (!api) return
    setConfigSaving(true)
    setConfigMessage(null)
    try {
      const result = await api.saveHireConfig({ channelId, fields: draftFields })
      if (!result.ok) {
        setConfigMessage(result.error || 'Не удалось сохранить форму')
        return
      }
      if (result.config) {
        setConfig(result.config)
        setDraftFields(result.config.fields)
      }
      setConfigMessage('Форма сохранена')
      void loadConfig()
    } catch (caught) {
      setConfigMessage(String((caught as Error)?.message || caught))
    } finally {
      setConfigSaving(false)
    }
  }

  async function publishPanel() {
    if (!api) return
    setPublishing(true)
    setPublishMessage(null)
    try {
      const result = await api.publishHirePanel()
      setPublishMessage(
        result.ok ? 'Панель опубликована в канале «кадровый-аудит»' : result.error || 'Не удалось опубликовать'
      )
    } catch (caught) {
      setPublishMessage(String((caught as Error)?.message || caught))
    } finally {
      setPublishing(false)
    }
  }

  function addField() {
    setDraftFields(prev => [
      ...prev,
      {
        id: `extra-${Date.now()}`,
        role: 'extra',
        label: 'Новое поле',
        type: 'text',
        required: false,
        max: 100,
      },
    ])
  }

  function updateField(id: string, patch: Partial<HireField>) {
    setDraftFields(prev => prev.map(field => (field.id === id ? { ...field, ...patch } : field)))
  }

  function removeField(id: string) {
    setDraftFields(prev => prev.filter(field => field.id !== id))
  }

  const stats = data?.stats ?? []
  const total = useMemo(() => stats.reduce((sum, row) => sum + row[period], 0), [stats, period])
  const top = useMemo(
    () => [...stats].filter(row => row[period] > 0).sort((a, b) => b[period] - a[period]).slice(0, 12),
    [stats, period]
  )
  const maxValue = top.length ? top[0][period] : 1
  const fileField = draftFields.find(field => field.role === 'file')

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Кадровый аудит</h3>
        </div>
        <span className="text-[9px] text-white/30">приём в семью · журнал «лог-принятых»</span>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="fox-btn fox-btn-ghost ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Обновить
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2">
        <Upload className="size-3.5 text-[color:var(--fox-accent)]" />
        <span className="text-[10px] text-white/55">
          Кнопка «Оставить отчёт» в канале «кадровый-аудит» — автор определится автоматически.
        </span>
        <button
          type="button"
          onClick={() => void publishPanel()}
          disabled={publishing}
          className="fox-btn fox-btn-ghost ml-auto flex h-7 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50"
        >
          {publishing ? <Loader2 className="size-3 animate-spin" /> : <ClipboardCheck className="size-3" />}
          Опубликовать панель
        </button>
        {publishMessage && <span className="w-full text-[9px] text-white/40">{publishMessage}</span>}
      </div>

      <div className="grid gap-2.5 xl:grid-cols-2">
        <section className="panel p-4">
          <div className="flex items-center gap-2">
            <UserPlus className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Новый приём</h4>
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[8.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">Ваш Discord</span>
              <select
                value={memberId}
                onChange={event => pickMember(event.target.value)}
                className="fox-input h-9 w-full px-2.5 text-[11px]"
              >
                <option value="">— выберите себя —</option>
                {members.map(member => (
                  <option key={member.id} value={member.id}>
                    {member.displayName}
                  </option>
                ))}
              </select>
            </label>

            {draftFields.map(field => {
              if (field.role === 'file') {
                return (
                  <div key={field.id}>
                    <span className="text-[8.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">
                      {field.label}
                    </span>
                    <div
                      onDragOver={event => {
                        event.preventDefault()
                        setDragging(true)
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={onDrop}
                      className={`mt-1 flex items-center gap-2 rounded-[10px] border border-dashed px-2.5 py-2.5 transition-colors ${
                        dragging
                          ? 'border-[color:var(--fox-accent)]/60 bg-[color:var(--fox-accent)]/[0.06]'
                          : 'border-white/[0.12] bg-white/[0.015]'
                      }`}
                    >
                      {image ? (
                        <>
                          <img
                            src={`data:image/png;base64,${image.data}`}
                            alt=""
                            className="size-10 rounded-[7px] border border-white/[0.08] object-cover"
                          />
                          <span className="min-w-0 flex-1 truncate text-[10px] text-white/50">{image.name}</span>
                          <button
                            type="button"
                            onClick={() => setImage(null)}
                            className="grid size-6 place-items-center rounded-md text-white/40 hover:text-white/80"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="size-4 text-white/30" />
                          <span className="flex-1 text-[10px] text-white/35">Перетащите скриншот сюда или</span>
                          <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="fox-btn fox-btn-ghost h-7 px-2 text-[10px]"
                          >
                            выбрать
                          </button>
                        </>
                      )}
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={event => {
                          addFile(event.target.files?.[0] || null)
                          event.target.value = ''
                        }}
                      />
                    </div>
                  </div>
                )
              }
              return (
                <label key={field.id} className="flex flex-col gap-1">
                  <span className="text-[8.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  <input
                    value={values[field.id] || ''}
                    onChange={event => {
                      setValues(prev => ({ ...prev, [field.id]: event.target.value }))
                      setDone(null)
                      setFormError(null)
                    }}
                    placeholder={field.role === 'recruiter' ? 'Например: Dima Fox' : 'Например: Ivan Petrov'}
                    maxLength={field.max || 100}
                    className="fox-input h-9 w-full px-2.5 text-[11px]"
                  />
                </label>
              )
            })}

            <button
              type="button"
              onClick={send}
              disabled={sending}
              className="fox-btn fox-btn-primary mt-1 flex h-9 items-center justify-center gap-1.5 px-4 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
              Отправить в «лог-принятых»
            </button>

            {formError && (
              <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
                {formError}
              </div>
            )}
            {done && (
              <div className="rounded-[9px] border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-[10px] text-emerald-200/80">
                {done}
              </div>
            )}
          </div>
        </section>

        <section className="panel p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="size-3.5 text-amber-300/80" />
            <h4 className="text-[11px] font-bold">Кто сколько принял</h4>
            <div className="ml-auto flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
              {PERIODS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`rounded-[7px] px-2 py-0.5 text-[9.5px] font-semibold transition-colors ${
                    period === item.id
                      ? 'bg-[color:var(--fox-accent)]/15 text-white/90'
                      : 'text-white/40 hover:text-white/70'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-1 text-[9px] text-white/30">
            всего принято: <span className="font-mono text-white/60">{total}</span>
          </div>

          {error && (
            <div className="mt-2 rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
              {error}
            </div>
          )}

          {!top.length ? (
            <div className="mt-3 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-8 text-center text-[10px] text-white/35">
              Пока нет приёмов за этот период.
            </div>
          ) : (
            <div className="fox-stagger mt-2.5 flex flex-col gap-1">
              {top.map((row: HireStat, index) => {
                const member = memberMap.get(row.userId)
                const width = Math.max(4, Math.round((row[period] / Math.max(1, maxValue)) * 100))
                return (
                  <div
                    key={row.userId || row.name}
                    className="flex items-center gap-2.5 rounded-[9px] border border-white/[0.05] bg-white/[0.015] px-2.5 py-1.5"
                  >
                    <span
                      className={`w-6 shrink-0 text-center text-[10px] ${
                        index < 3 ? 'text-[12px]' : 'font-mono text-white/30'
                      }`}
                    >
                      {medal(index)}
                    </span>
                    {member?.avatar ? (
                      <img src={member.avatar} alt="" className="size-6 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[8px] font-bold text-white/50">
                        {initials(row.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-[10.5px] font-semibold text-white/85">{row.name}</span>
                        <span className="ml-auto shrink-0 font-mono text-[10px] text-white/60">{row[period]}</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400/60 to-emerald-300/80"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="mt-3">
            <div className="flex items-center gap-1.5 text-[8px] font-semibold tracking-[0.16em] text-white/30 uppercase">
              <ClipboardCheck className="size-3" /> Последние приёмы
            </div>
            <div className="fox-stagger mt-1.5 flex max-h-[200px] flex-col gap-1 overflow-y-auto pr-1">
              {(data?.entries ?? []).slice(0, 12).map(entry => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 rounded-[8px] border border-white/[0.04] bg-white/[0.012] px-2 py-1.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] text-white/75">
                      <span className="font-semibold">{entry.recruiterNick}</span> принял{' '}
                      <span className="font-semibold text-white/90">{entry.hireeNick}</span>
                    </div>
                    <div className="font-mono text-[8px] text-white/25">{fmtDate(entry.createdAt)}</div>
                  </div>
                  {entry.screenshotUrl && (
                    <a
                      href={entry.screenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-[8.5px] text-sky-300/70 underline decoration-sky-400/30 hover:text-sky-200"
                    >
                      скрин
                    </a>
                  )}
                </div>
              ))}
              {!(data?.entries ?? []).length && (
                <div className="rounded-[8px] border border-white/[0.04] bg-white/[0.012] px-2 py-3 text-center text-[9.5px] text-white/30">
                  Записей пока нет
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="panel p-4">
        <button
          type="button"
          onClick={() => setShowSettings(value => !value)}
          className="flex w-full items-center gap-2 text-left"
        >
          <Settings2 className="size-3.5 text-[color:var(--fox-accent)]" />
          <h4 className="text-[11px] font-bold">Настройка формы</h4>
          <span className="text-[9px] text-white/30">
            {showSettings ? 'скрыть' : 'поля, обязательность, канал'}
          </span>
        </button>

        {showSettings && (
          <div className="mt-3 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[8.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">
                Канал кадрового аудита
              </span>
              <select
                value={channelId}
                onChange={event => setChannelId(event.target.value)}
                className="fox-input h-9 w-full px-2.5 text-[11px]"
              >
                <option value="">автоматически (по имени «кадровый-аудит»)</option>
                {textChannels.map(channel => (
                  <option key={channel.id} value={channel.id}>
                    #{channel.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5">
              {draftFields.map(field => (
                <div
                  key={field.id}
                  className="flex flex-wrap items-center gap-2 rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-2.5 py-1.5"
                >
                  <span className="rounded-[5px] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[8px] text-white/45">
                    {ROLE_LABEL[field.role]}
                  </span>
                  <input
                    value={field.label}
                    onChange={event => updateField(field.id, { label: event.target.value.slice(0, 45) })}
                    className="fox-input h-7 min-w-[140px] flex-1 px-2 text-[10.5px]"
                  />
                  {field.type === 'text' && (
                    <>
                      <label className="flex items-center gap-1 text-[9px] text-white/45">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={event => updateField(field.id, { required: event.target.checked })}
                        />
                        обяз.
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={field.max || 100}
                        onChange={event => updateField(field.id, { max: Number(event.target.value) || 100 })}
                        className="fox-input h-7 w-16 px-1.5 text-[10px]"
                        title="Максимум символов"
                      />
                    </>
                  )}
                  {field.role === 'extra' && (
                    <button
                      type="button"
                      onClick={() => removeField(field.id)}
                      className="grid size-7 place-items-center rounded-md text-white/35 hover:text-rose-300"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addField}
                className="fox-btn fox-btn-ghost flex h-7 items-center gap-1 px-2.5 text-[10px]"
              >
                <Plus className="size-3" /> Добавить поле
              </button>
              <button
                type="button"
                onClick={() => void saveConfig()}
                disabled={configSaving}
                className="fox-btn fox-btn-primary flex h-7 items-center gap-1 px-2.5 text-[10px] disabled:opacity-50"
              >
                {configSaving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
                Сохранить форму
              </button>
              {configMessage && <span className="text-[9px] text-white/40">{configMessage}</span>}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
