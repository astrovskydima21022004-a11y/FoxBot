import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  ClipboardList,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { bridge, type Application, type ApplicationConfig, type ApplicationQuestion, type BotState, type GuildData } from '../types'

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

function statusMeta(status: Application['status']) {
  if (status === 'approved') {
    return { label: 'Одобрена', className: 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200/70' }
  }
  if (status === 'rejected') {
    return { label: 'Отклонена', className: 'border-rose-400/20 bg-rose-400/[0.06] text-rose-200/70' }
  }
  return { label: 'Ожидает', className: 'border-amber-400/20 bg-amber-400/[0.06] text-amber-200/70' }
}

function StatusBadge({ status }: { status: Application['status'] }) {
  const meta = statusMeta(status)
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[8px] font-semibold ${meta.className}`}>
      <span className="size-1 rounded-full bg-current opacity-80" />
      {meta.label}
    </span>
  )
}

function ReviewModal({
  application,
  config,
  busy,
  error,
  onClose,
  onApprove,
  onReject,
}: {
  application: Application
  config: ApplicationConfig | null
  busy: string
  error: string
  onClose: () => void
  onApprove: () => void
  onReject: () => void
}) {
  const pending = application.status === 'pending'
  const roles = config?.approveRoleIds?.length || 0
  const meta = statusMeta(application.status)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fox-fade w-full max-w-[560px] overflow-hidden rounded-[18px] border border-[color:var(--fox-line)] bg-[color:var(--fox-panel)] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          {application.avatar ? (
            <img src={application.avatar} alt="" className="size-10 rounded-[10px] object-cover" />
          ) : (
            <span className="grid size-10 place-items-center rounded-[10px] bg-[#ff3052]/[0.09] text-[12px] font-bold text-[#ffb3c2]">
              {initials(application.displayName)}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[13px] font-bold">{application.displayName}</h2>
              <StatusBadge status={application.status} />
            </div>
            <p className="truncate text-[8.5px] text-white/30">
              @{application.username} · {fmtDate(application.createdAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="fox-icon-btn ml-auto size-7">
            <X className="size-3.5" />
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-3">
          <div className="mb-1.5 px-1 text-[7.5px] font-semibold tracking-[0.16em] text-white/20 uppercase">Ответы кандидата</div>
          <div className="flex flex-col gap-1.5">
            {application.answers.map(answer => (
              <div key={answer.label} className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] px-3 py-2">
                <div className="text-[7.5px] tracking-[0.12em] text-white/25 uppercase">{answer.label}</div>
                <div className="mt-0.5 whitespace-pre-wrap text-[10.5px] leading-relaxed text-white/65">{answer.value || '—'}</div>
              </div>
            ))}
          </div>

          {application.reviewedBy && (
            <div className="mt-2 px-1 text-[8.5px] text-white/25">
              Рассмотрел: {application.reviewedBy} · {fmtDate(application.reviewedAt)}
            </div>
          )}

          {error && (
            <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2 text-[9px] leading-relaxed text-rose-200/75">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" /> {error}
            </div>
          )}

          {pending && !roles && (
            <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-amber-400/20 bg-amber-400/[0.04] px-3 py-2 text-[9px] leading-relaxed text-amber-200/70">
              <ShieldAlert className="mt-0.5 size-3 shrink-0" /> В настройках не выбраны роли — одобрение не выдаст роли.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] px-4 py-3">
          {pending ? (
            <>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={onApprove}
                className="fox-btn fox-btn-primary"
              >
                {busy === 'approve' ? <Loader2 className="size-3.5 fox-spin" /> : <UserCheck className="size-3.5" />}
                Одобрить
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={onReject}
                className="fox-btn fox-btn-ghost text-rose-200/60"
              >
                {busy === 'reject' ? <Loader2 className="size-3.5 fox-spin" /> : <X className="size-3.5" />}
                Отклонить
              </button>
            </>
          ) : (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[9px] font-semibold ${meta.className}`}>
              <Check className="size-3" /> {meta.label}
            </span>
          )}
          <button type="button" onClick={onClose} className="fox-btn fox-btn-ghost ml-auto">
            Закрыть
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Applications({ state, guild }: { state: BotState; guild: GuildData }) {
  const api = bridge()
  const config = state.applicationConfig ?? null
  const applications = state.applications ?? []
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, setDraft] = useState<ApplicationConfig>({
    applyChannelId: '',
    reviewChannelId: '',
    approveRoleIds: [],
    questions: [],
  })
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [reviewError, setReviewError] = useState('')

  const configKey = JSON.stringify(config)
  useEffect(() => {
    if (!config) return
    setDraft({
      applyChannelId: config.applyChannelId || '',
      reviewChannelId: config.reviewChannelId || '',
      approveRoleIds: [...(config.approveRoleIds || [])],
      questions: (config.questions || []).map(question => ({ ...question })),
    })
  }, [configKey])

  const counts = useMemo(
    () => ({
      pending: applications.filter(application => application.status === 'pending').length,
      approved: applications.filter(application => application.status === 'approved').length,
      rejected: applications.filter(application => application.status === 'rejected').length,
      all: applications.length,
    }),
    [applications]
  )

  const filtered = useMemo(
    () => (filter === 'all' ? applications : applications.filter(application => application.status === filter)),
    [applications, filter]
  )

  const selected = applications.find(application => application.id === selectedId) ?? null
  const textChannels = guild.channels.filter(channel => channel.type === 'text')
  const roles = guild.roles.filter(role => !role.managed)
  const blockedRoles = roles.filter(
    role => draft.approveRoleIds.includes(role.id) && guild.botRolePosition > 0 && role.position >= guild.botRolePosition
  )
  const needsSetup =
    !config?.applyChannelId ||
    !config?.reviewChannelId ||
    !(config?.approveRoleIds?.length) ||
    !(config?.questions?.length)

  const saveConfig = async () => {
    if (!draft.applyChannelId || !draft.reviewChannelId) {
      setNotice({ kind: 'error', text: 'Выберите канал с кнопкой и канал для анкет.' })
      return
    }
    const questions = draft.questions.map(question => ({ ...question, label: question.label.trim() }))
    if (!questions.length) {
      setNotice({ kind: 'error', text: 'Добавьте хотя бы один вопрос анкеты.' })
      return
    }
    if (questions.some(question => !question.label)) {
      setNotice({ kind: 'error', text: 'У каждого вопроса должен быть текст.' })
      return
    }
    setBusy('save')
    setNotice(null)
    const result = await api?.saveApplicationConfig({ ...draft, questions })
    setBusy('')
    if (!result?.ok) {
      setNotice({ kind: 'error', text: result?.error || 'Не удалось сохранить настройки.' })
      return
    }
    setNotice({ kind: 'ok', text: 'Настройки сохранены.' })
  }

  const publishPanel = async () => {
    setBusy('publish')
    setNotice(null)
    const result = await api?.publishApplicationPanel()
    setBusy('')
    if (!result?.ok) {
      setNotice({ kind: 'error', text: result?.error || 'Не удалось опубликовать кнопку.' })
      return
    }
    setNotice({ kind: 'ok', text: 'Кнопка «Вступить к нам» опубликована в канале.' })
  }

  const review = async (approve: boolean) => {
    if (!selected) return
    setBusy(approve ? 'approve' : 'reject')
    setReviewError('')
    const result = approve
      ? await api?.approveApplication(selected.id)
      : await api?.rejectApplication(selected.id)
    setBusy('')
    if (!result?.ok) {
      setReviewError(result?.error || 'Не удалось рассмотреть анкету.')
      return
    }
    setSelectedId(null)
    setNotice({
      kind: 'ok',
      text: approve ? 'Анкета одобрена, роли выданы.' : 'Анкета отклонена.',
    })
  }

  const toggleRole = (roleId: string) => {
    setDraft(current => {
      const exists = current.approveRoleIds.includes(roleId)
      return {
        ...current,
        approveRoleIds: exists
          ? current.approveRoleIds.filter(id => id !== roleId)
          : [...current.approveRoleIds, roleId],
      }
    })
  }

  const addQuestion = () => {
    setDraft(current => {
      if (current.questions.length >= 10) return current
      const id = `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      return {
        ...current,
        questions: [...current.questions, { id, label: '', style: 'short', max: 100 }],
      }
    })
  }

  const updateQuestion = (id: string, patch: Partial<ApplicationQuestion>) => {
    setDraft(current => ({
      ...current,
      questions: current.questions.map(question => {
        if (question.id !== id) return question
        const style = patch.style ?? question.style
        return { ...question, ...patch, style, max: style === 'paragraph' ? 500 : 100 }
      }),
    }))
  }

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setDraft(current => {
      const target = index + direction
      if (target < 0 || target >= current.questions.length) return current
      const questions = [...current.questions]
      const item = questions[index]
      questions[index] = questions[target]
      questions[target] = item
      return { ...current, questions }
    })
  }

  const removeQuestion = (id: string) => {
    setDraft(current => {
      if (current.questions.length <= 1) return current
      return { ...current, questions: current.questions.filter(question => question.id !== id) }
    })
  }

  return (
    <div className="fox-rise">
      <section className="panel p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[#ff3052]/20 bg-[#ff3052]/[0.07] text-[#ff9db0]">
            <ClipboardList className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[13px] font-bold">Анкеты кандидатов</h2>
            <p className="mt-0.5 text-[9px] text-white/25">
              Заявки из канала «анкеты-кандидатов» · {applications.length} всего
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setSettingsOpen(open => !open)} className="fox-btn fox-btn-ghost">
              <Settings2 className="size-3.5" /> Настройки
            </button>
            <button type="button" disabled={busy === 'publish'} onClick={publishPanel} className="fox-btn fox-btn-primary">
              {busy === 'publish' ? <Loader2 className="size-3.5 fox-spin" /> : <Send className="size-3.5" />}
              Опубликовать кнопку
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            ['Ожидают', counts.pending, 'text-amber-200/80'],
            ['Одобрены', counts.approved, 'text-emerald-200/80'],
            ['Отклонены', counts.rejected, 'text-rose-200/80'],
          ].map(([label, value, tone]) => (
            <div key={String(label)} className="rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
              <div className="text-[7.5px] tracking-[0.14em] text-white/25 uppercase">{label}</div>
              <div className={`mt-1 font-mono text-[18px] leading-none font-bold ${tone}`}>{value}</div>
            </div>
          ))}
        </div>

        {needsSetup && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[10px] border border-amber-400/20 bg-amber-400/[0.04] px-3 py-2 text-[9px] text-amber-200/70">
            <ShieldAlert className="size-3.5 shrink-0" />
            Настрой каналы и роли, иначе кнопка и одобрение не сработают.
            <button type="button" onClick={() => setSettingsOpen(true)} className="font-semibold text-amber-100/90 underline">
              Открыть настройки
            </button>
          </div>
        )}

        {blockedRoles.length > 0 && !settingsOpen && (
          <div className="mt-2.5 flex items-start gap-2 rounded-[10px] border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2 text-[9px] leading-relaxed text-rose-200/75">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
            Роль FoxBot ниже: {blockedRoles.map(role => role.name).join(', ')}. Discord не даст выдать эти роли — подними
            роль бота выше в настройках сервера.
          </div>
        )}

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

      {settingsOpen && (
        <section className="panel mt-2.5 p-4">
          <div className="flex items-center gap-2">
            <Settings2 className="size-3.5 text-[#ff9db0]" />
            <h3 className="text-[11px] font-bold">Настройки анкет</h3>
            <button type="button" onClick={() => setSettingsOpen(false)} className="fox-icon-btn ml-auto size-7">
              <X className="size-3.5" />
            </button>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="block">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Канал с кнопкой</span>
              <select
                value={draft.applyChannelId}
                onChange={event => setDraft(current => ({ ...current, applyChannelId: event.target.value }))}
                className="fox-input mt-1"
              >
                <option value="">— не выбран —</option>
                {textChannels.map(channel => (
                  <option key={channel.id} value={channel.id}>
                    {channel.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Канал для анкет</span>
              <select
                value={draft.reviewChannelId}
                onChange={event => setDraft(current => ({ ...current, reviewChannelId: event.target.value }))}
                className="fox-input mt-1"
              >
                <option value="">— не выбран —</option>
                {textChannels.map(channel => (
                  <option key={channel.id} value={channel.id}>
                    {channel.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-3">
            <div className="flex items-center gap-2">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Роли при одобрении</span>
              <span className="ml-auto text-[8px] text-white/25">выбрано: {draft.approveRoleIds.length}</span>
            </div>
            <div className="mt-1.5 grid max-h-48 gap-1 overflow-y-auto rounded-[10px] border border-white/[0.06] bg-black/20 p-1.5 sm:grid-cols-2">
              {roles.map(role => {
                const active = draft.approveRoleIds.includes(role.id)
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => toggleRole(role.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                      active
                        ? 'border-[#ff3052]/40 bg-[#ff3052]/[0.07]'
                        : 'border-white/[0.06] bg-white/[0.012] hover:border-white/15'
                    }`}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: role.color }} />
                    <span className="min-w-0 flex-1 truncate text-[9.5px] font-semibold text-white/60">{role.name}</span>
                    <span className="font-mono text-[7.5px] text-white/20">#{role.position}</span>
                    {active && <Check className="size-3 shrink-0 text-[#ff9db0]" />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Вопросы анкеты</span>
              <span className="text-[8px] text-white/25">{draft.questions.length}/10 · до 5 на шаг</span>
              <button
                type="button"
                onClick={addQuestion}
                disabled={draft.questions.length >= 10}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-white/[0.06] px-2 py-1 text-[9px] font-semibold text-white/45 transition hover:text-white disabled:opacity-30"
              >
                <Plus className="size-3" /> Добавить вопрос
              </button>
            </div>

            <div className="mt-1.5 flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
              {draft.questions.map((question, index) => (
                <div key={question.id} className="rounded-[10px] border border-white/[0.06] bg-black/20 p-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="w-4 shrink-0 text-center font-mono text-[8px] text-white/25">{index + 1}</span>
                    <input
                      value={question.label}
                      maxLength={45}
                      onChange={event => updateQuestion(question.id, { label: event.target.value })}
                      placeholder="Текст вопроса"
                      className="fox-input fox-input-inline py-1.5 text-[10px]"
                    />
                    <select
                      value={question.style}
                      onChange={event =>
                        updateQuestion(question.id, {
                          style: event.target.value === 'paragraph' ? 'paragraph' : 'short',
                        })
                      }
                      className="fox-input fox-input-compact py-1.5 text-[9px]"
                    >
                      <option value="short">Короткий</option>
                      <option value="paragraph">Абзац</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => moveQuestion(index, -1)}
                      disabled={index === 0}
                      title="Выше"
                      className="grid size-7 place-items-center rounded-md border border-white/[0.06] text-white/35 transition hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(index, 1)}
                      disabled={index === draft.questions.length - 1}
                      title="Ниже"
                      className="grid size-7 place-items-center rounded-md border border-white/[0.06] text-white/35 transition hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuestion(question.id)}
                      disabled={draft.questions.length <= 1}
                      title="Удалить"
                      className="grid size-7 place-items-center rounded-md border border-white/[0.06] text-rose-200/50 transition hover:text-rose-100 disabled:opacity-25"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                  <div className="mt-1 pl-5 text-[7.5px] text-white/20">
                    {question.style === 'paragraph' ? 'Многострочный ответ' : 'Короткий ответ'}
                  </div>
                </div>
              ))}
            </div>

            {draft.questions.length > 5 && (
              <div className="mt-2 rounded-[10px] border border-sky-400/15 bg-sky-400/[0.04] px-3 py-2 text-[8.5px] leading-relaxed text-sky-200/60">
                Вопросов больше пяти — форма будет разбита на {Math.ceil(draft.questions.length / 5)} этапов по 5 вопросов.
              </div>
            )}
            {!draft.questions.length && (
              <div className="mt-2 text-[8.5px] text-amber-200/60">Добавь хотя бы один вопрос.</div>
            )}
          </div>

          {blockedRoles.length > 0 && (
            <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-rose-400/20 bg-rose-400/[0.05] px-3 py-2 text-[9px] leading-relaxed text-rose-200/75">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
              Роль FoxBot ниже: {blockedRoles.map(role => role.name).join(', ')}. Discord не даст выдать эти роли — подними
              роль бота выше в настройках сервера.
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy === 'save'} onClick={saveConfig} className="fox-btn fox-btn-primary">
              {busy === 'save' ? <Loader2 className="size-3.5 fox-spin" /> : <Check className="size-3.5" />}
              Сохранить настройки
            </button>
            <span className="text-[8.5px] text-white/25">После смены канала нажми «Опубликовать кнопку».</span>
          </div>
        </section>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {[
          ['pending', 'Ожидают', counts.pending],
          ['approved', 'Одобрены', counts.approved],
          ['rejected', 'Отклонены', counts.rejected],
          ['all', 'Все', counts.all],
        ].map(([id, label, count]) => (
          <button
            key={String(id)}
            type="button"
            onClick={() => setFilter(id as typeof filter)}
            className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-semibold transition ${
              filter === id
                ? 'border-[#ff3052]/35 bg-[#ff3052]/[0.08] text-[#ffb3c2]'
                : 'border-white/[0.06] bg-white/[0.015] text-white/35 hover:text-white/70'
            }`}
          >
            {label} <span className="ml-0.5 font-mono text-[8px] opacity-60">{count}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => api?.refresh()}
          title="Обновить данные"
          className="fox-icon-btn ml-auto size-8"
        >
          <RefreshCw className="size-3.5" />
        </button>
      </div>

      <section className="panel mt-2 overflow-hidden">
        {filtered.map(application => {
          const firstAnswer = application.answers[0]?.value || ''
          return (
            <button
              key={application.id}
              type="button"
              onClick={() => {
                setReviewError('')
                setSelectedId(application.id)
              }}
              className="flex w-full items-center gap-3 border-b border-white/[0.045] px-4 py-3 text-left transition last:border-b-0 hover:bg-white/[0.02]"
            >
              {application.avatar ? (
                <img src={application.avatar} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#ff3052]/[0.09] text-[9px] font-bold text-[#ffb3c2]">
                  {initials(application.displayName)}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[10.5px] font-semibold text-white/70">{application.displayName}</span>
                  <StatusBadge status={application.status} />
                </span>
                <span className="block truncate text-[8.5px] text-white/25">
                  @{application.username} · {fmtDate(application.createdAt)}
                  {firstAnswer ? ` · ${firstAnswer}` : ''}
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-white/20" />
            </button>
          )
        })}
        {!filtered.length && (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <Clock className="size-5 text-white/15" />
            <div className="text-[10px] text-white/30">
              {filter === 'pending' ? 'Новых анкет пока нет' : 'В этом фильтре пусто'}
            </div>
            <div className="text-[8.5px] text-white/20">Заявки появятся здесь после заполнения формы.</div>
          </div>
        )}
      </section>

      {selected && (
        <ReviewModal
          application={selected}
          config={config}
          busy={busy}
          error={reviewError}
          onClose={() => setSelectedId(null)}
          onApprove={() => review(true)}
          onReject={() => review(false)}
        />
      )}
    </div>
  )
}
