import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bold,
  Check,
  ChevronRight,
  ClipboardList,
  Clock,
  Code2,
  EyeOff,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  Strikethrough,
  Trash2,
  Underline,
  UserCheck,
  X,
} from 'lucide-react'
import {
  bridge,
  type Application,
  type ApplicationApproveDm,
  type ApplicationConfig,
  type ApplicationQuestion,
  type BotState,
  type GuildData,
} from '../types'
import Select from '../components/Select'

function DmImageThumb({ item }: { item: { name: string; data?: string; file?: string } }) {
  const api = bridge()
  const [url, setUrl] = useState<string | null>(item.data ? `data:image/png;base64,${item.data}` : null)

  useEffect(() => {
    if (url || !item.file || !api) return
    let alive = true
    api
      .getDmImage(item.file)
      .then(result => {
        if (alive && result?.ok && result.dataUrl) setUrl(result.dataUrl)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [api, item.file, url])

  if (!url) {
    return <span className="grid h-14 w-20 place-items-center rounded-[8px] bg-white/[0.04] text-[7px] text-white/30">нет доступа</span>
  }
  return <img src={url} alt={item.name} className="h-14 w-20 object-cover" />
}

const DEFAULT_APPROVE_DM: ApplicationApproveDm = {
  enabled: true,
  mode: 'text',
  title: 'Заявка одобрена',
  color: '#35c26b',
  text: 'Здравствуйте, {фио}!\n\nВаша анкета на сервере «{сервер}» одобрена. Добро пожаловать!',
  text2: '',
  images: [],
  images2: [],
}

const DM_TOOL_CLASS =
  'grid size-7 place-items-center rounded-[7px] border border-white/[0.08] bg-white/[0.02] text-white/55 transition-colors hover:border-white/20 hover:text-white/85'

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
    approveDm: DEFAULT_APPROVE_DM,
    questions: [],
  })
  const [busy, setBusy] = useState('')
  const [dmPart, setDmPart] = useState<1 | 2>(1)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [reviewError, setReviewError] = useState('')

  const configKey = JSON.stringify(config)
  useEffect(() => {
    if (!config) return
    setDraft({
      applyChannelId: config.applyChannelId || '',
      reviewChannelId: config.reviewChannelId || '',
      approveRoleIds: [...(config.approveRoleIds || [])],
      approveDm: { ...DEFAULT_APPROVE_DM, ...(config.approveDm || {}) },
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

  const persistDraft = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!draft.applyChannelId || !draft.reviewChannelId) {
      return { ok: false, error: 'Выберите канал с кнопкой и канал для анкет.' }
    }
    const questions = draft.questions.map(question => ({ ...question, label: question.label.trim() }))
    if (!questions.length) {
      return { ok: false, error: 'Добавьте хотя бы один вопрос анкеты.' }
    }
    if (questions.some(question => !question.label)) {
      return { ok: false, error: 'У каждого вопроса должен быть текст.' }
    }
    const result = await api?.saveApplicationConfig({ ...draft, questions })
    if (!result?.ok) {
      return { ok: false, error: result?.error || 'Не удалось сохранить настройки.' }
    }
    return { ok: true }
  }

  const saveConfig = async () => {
    setBusy('save')
    setNotice(null)
    const result = await persistDraft()
    setBusy('')
    if (!result.ok) {
      setNotice({ kind: 'error', text: result.error || 'Не удалось сохранить настройки.' })
      return
    }
    setNotice({ kind: 'ok', text: 'Настройки сохранены.' })
  }

  const dmAreaRef = useRef<HTMLTextAreaElement>(null)
  const dmFileRef = useRef<HTMLInputElement>(null)
  const dmKey: 'text' | 'text2' = dmPart === 1 ? 'text' : 'text2'
  const dmValue = draft.approveDm[dmKey] || ''
  const dmImagesKey: 'images' | 'images2' = dmPart === 1 ? 'images' : 'images2'
  const dmImages = draft.approveDm[dmImagesKey] || []

  function dmSetText(value: string) {
    setDraft(current => ({ ...current, approveDm: { ...current.approveDm, [dmKey]: value } }))
    setNotice(null)
  }

  function dmApply(before: string, after = before, placeholder = 'текст') {
    const area = dmAreaRef.current
    if (!area) return
    const value = dmValue
    const start = area.selectionStart
    const end = area.selectionEnd
    const selected = value.slice(start, end) || placeholder
    dmSetText(value.slice(0, start) + before + selected + after + value.slice(end))
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  function dmToggle(before: string, after = before) {
    const area = dmAreaRef.current
    if (!area) return
    const value = dmValue
    const start = area.selectionStart
    const end = area.selectionEnd
    const selected = value.slice(start, end)
    if (!selected) {
      dmApply(before, after, 'текст')
      return
    }
    const outerBefore = value.slice(Math.max(0, start - before.length), start)
    const outerAfter = value.slice(end, end + after.length)
    if (outerBefore === before && outerAfter === after) {
      dmSetText(value.slice(0, start - before.length) + selected + value.slice(end + after.length))
      requestAnimationFrame(() => {
        area.focus()
        area.setSelectionRange(start - before.length, end - before.length)
      })
      return
    }
    if (selected.length >= before.length + after.length && selected.startsWith(before) && selected.endsWith(after)) {
      const inner = selected.slice(before.length, selected.length - after.length)
      dmSetText(value.slice(0, start) + inner + value.slice(end))
      requestAnimationFrame(() => {
        area.focus()
        area.setSelectionRange(start, start + inner.length)
      })
      return
    }
    dmApply(before, after, 'текст')
  }

  function dmLinePrefix(prefix: string) {
    const area = dmAreaRef.current
    if (!area) return
    const value = dmValue
    const start = area.selectionStart
    const end = area.selectionEnd
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const lineEndIdx = value.indexOf('\n', end)
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx
    const lines = value.slice(lineStart, lineEnd).split('\n')
    const meaningful = lines.filter(line => line.trim() !== '')
    const allHave = meaningful.length > 0 && meaningful.every(line => line.trimStart().startsWith(prefix))
    const updated = lines
      .map(line => {
        if (line.trim() === '') return line
        if (allHave) {
          const idx = line.indexOf(prefix)
          return line.slice(0, idx) + line.slice(idx + prefix.length)
        }
        return line.trimStart().startsWith(prefix) ? line : prefix + line
      })
      .join('\n')
    dmSetText(value.slice(0, lineStart) + updated + value.slice(lineEnd))
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(lineStart, lineStart + updated.length)
    })
  }

  function dmAddImages(list: FileList | File[]) {
    const current = dmImages
    const files = Array.from(list)
      .filter(file => file.type.startsWith('image/'))
      .slice(0, Math.max(0, 4 - current.length))
    for (const file of files) {
      const reader = new FileReader()
      reader.onload = () => {
        const data = String(reader.result || '').split(',')[1] || ''
        if (!data) return
        setDraft(state => ({
          ...state,
          approveDm: {
            ...state.approveDm,
            [dmImagesKey]: [
              ...(state.approveDm[dmImagesKey] || []),
              { name: file.name || `image-${Date.now()}.png`, data }
            ].slice(0, 4)
          }
        }))
        setNotice(null)
      }
      reader.readAsDataURL(file)
    }
  }

  function dmRemoveImage(index: number) {
    setDraft(state => ({
      ...state,
      approveDm: {
        ...state.approveDm,
        [dmImagesKey]: (state.approveDm[dmImagesKey] || []).filter((_, itemIndex) => itemIndex !== index)
      }
    }))
  }

  const publishPanel = async () => {
    setBusy('publish')
    setNotice(null)
    const saved = await persistDraft()
    if (!saved.ok) {
      setBusy('')
      setNotice({ kind: 'error', text: saved.error || 'Не удалось сохранить настройки.' })
      return
    }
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
              <Select
                value={draft.applyChannelId}
                onChange={value => setDraft(current => ({ ...current, applyChannelId: value }))}
                options={[
                  { value: '', label: '— не выбран —' },
                  ...textChannels.map(channel => ({ value: channel.id, label: channel.name }))
                ]}
                className="mt-1"
              />
            </label>

            <label className="block">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">Канал для анкет</span>
              <Select
                value={draft.reviewChannelId}
                onChange={value => setDraft(current => ({ ...current, reviewChannelId: value }))}
                options={[
                  { value: '', label: '— не выбран —' },
                  ...textChannels.map(channel => ({ value: channel.id, label: channel.name }))
                ]}
                className="mt-1"
              />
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

          <div className="mt-3 rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[8px] font-semibold tracking-[0.12em] text-white/30 uppercase">ЛС после одобрения</span>
              <button
                type="button"
                onClick={() =>
                  setDraft(current => ({
                    ...current,
                    approveDm: { ...current.approveDm, enabled: !current.approveDm.enabled }
                  }))
                }
                className={`rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                  draft.approveDm.enabled
                    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200/80'
                    : 'border-white/[0.08] text-white/35'
                }`}
              >
                {draft.approveDm.enabled ? 'отправляется' : 'выключено'}
              </button>
              <div className="ml-auto flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
                {(['embed', 'text'] as const).map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setDraft(current => ({
                        ...current,
                        approveDm: { ...current.approveDm, mode: item }
                      }))
                    }
                    className={`rounded-[7px] px-2 py-1 text-[9px] font-semibold ${
                      draft.approveDm.mode === item
                        ? 'bg-[color:var(--fox-accent)]/15 text-white/90'
                        : 'text-white/40 hover:text-white/70'
                    }`}
                  >
                    {item === 'embed' ? 'Красивое' : 'Обычное'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1">
              {([1, 2] as const).map(part => (
                <button
                  key={part}
                  type="button"
                  onClick={() => setDmPart(part)}
                  className={`rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                    dmPart === part
                      ? 'border-white/20 bg-white/[0.06] text-white/85'
                      : 'border-white/[0.06] text-white/35 hover:text-white/60'
                  }`}
                >
                  Сообщение {part}
                </button>
              ))}
              <span className="ml-1 text-[8px] text-white/25">
                {dmPart === 2 ? 'необязательное — не отправится, если пусто' : 'основное сообщение'}
              </span>
            </div>

            {draft.approveDm.enabled && (
              <>
                <div className="mt-2 flex flex-wrap gap-1">
                  <button type="button" title="Жирный" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('**')} className={DM_TOOL_CLASS}>
                    <Bold className="size-3.5" />
                  </button>
                  <button type="button" title="Курсив" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('*')} className={DM_TOOL_CLASS}>
                    <Italic className="size-3.5" />
                  </button>
                  <button type="button" title="Подчёркнутый" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('__')} className={DM_TOOL_CLASS}>
                    <Underline className="size-3.5" />
                  </button>
                  <button type="button" title="Зачёркнутый" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('~~')} className={DM_TOOL_CLASS}>
                    <Strikethrough className="size-3.5" />
                  </button>
                  <button type="button" title="Спойлер" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('||')} className={DM_TOOL_CLASS}>
                    <EyeOff className="size-3.5" />
                  </button>
                  <span className="mx-0.5 w-px self-stretch bg-white/10" />
                  <button type="button" title="Крупный текст" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('# ')} className={DM_TOOL_CLASS}>
                    <Heading1 className="size-3.5" />
                  </button>
                  <button type="button" title="Средний текст" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('## ')} className={DM_TOOL_CLASS}>
                    <Heading2 className="size-3.5" />
                  </button>
                  <button type="button" title="Мелкий заголовок" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('### ')} className={DM_TOOL_CLASS}>
                    <Heading3 className="size-3.5" />
                  </button>
                  <span className="mx-0.5 w-px self-stretch bg-white/10" />
                  <button type="button" title="Цитата" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('> ')} className={DM_TOOL_CLASS}>
                    <Quote className="size-3.5" />
                  </button>
                  <button type="button" title="Список" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('- ')} className={DM_TOOL_CLASS}>
                    <List className="size-3.5" />
                  </button>
                  <button type="button" title="Нумерованный список" onMouseDown={event => event.preventDefault()} onClick={() => dmLinePrefix('1. ')} className={DM_TOOL_CLASS}>
                    <ListOrdered className="size-3.5" />
                  </button>
                  <span className="mx-0.5 w-px self-stretch bg-white/10" />
                  <button type="button" title="Моноширинный" onMouseDown={event => event.preventDefault()} onClick={() => dmToggle('`')} className={DM_TOOL_CLASS}>
                    <Code2 className="size-3.5" />
                  </button>
                  <button type="button" title="Ссылка" onMouseDown={event => event.preventDefault()} onClick={() => dmApply('[', '](https://)', 'текст ссылки')} className={DM_TOOL_CLASS}>
                    <Link2 className="size-3.5" />
                  </button>
                  <span className="mx-0.5 w-px self-stretch bg-white/10" />
                  <button
                    type="button"
                    title="Добавить картинку"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => dmFileRef.current?.click()}
                    className={`${DM_TOOL_CLASS} border-[color:var(--fox-accent)]/40 bg-[color:var(--fox-accent)]/10 text-[color:var(--fox-accent-soft)]`}
                  >
                    <ImageIcon className="size-3.5" />
                  </button>
                </div>

                <input
                  ref={dmFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={event => {
                    if (event.target.files) dmAddImages(event.target.files)
                    event.target.value = ''
                  }}
                />

                {dmImages.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {dmImages.map((image, index) => (
                      <div
                        key={`${image.name}-${index}`}
                        className="group relative overflow-hidden rounded-[8px] border border-white/[0.08]"
                      >
                        <DmImageThumb item={image} />
                        <button
                          type="button"
                          onClick={() => dmRemoveImage(index)}
                          className="absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-black/70 text-white/70 opacity-0 transition-opacity group-hover:opacity-100"
                          title="Удалить"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {draft.approveDm.mode === 'embed' && dmPart === 1 && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      value={draft.approveDm.title}
                      onChange={event =>
                        setDraft(current => ({
                          ...current,
                          approveDm: { ...current.approveDm, title: event.target.value }
                        }))
                      }
                      placeholder="Заголовок сообщения"
                      maxLength={256}
                      className="fox-input h-8 flex-1 px-2.5 text-[11px]"
                    />
                    <input
                      type="color"
                      value={draft.approveDm.color}
                      onChange={event =>
                        setDraft(current => ({
                          ...current,
                          approveDm: { ...current.approveDm, color: event.target.value }
                        }))
                      }
                      className="h-8 w-10 cursor-pointer rounded-[7px] border border-white/[0.08] bg-transparent"
                      title="Цвет полосы"
                    />
                  </div>
                )}

                <div className="relative mt-2">
                  <textarea
                    ref={dmAreaRef}
                    value={dmValue}
                    onChange={event => dmSetText(event.target.value)}
                    onKeyDown={event => {
                      if (!(event.ctrlKey || event.metaKey)) return
                      const key = event.key.toLowerCase()
                      if (key === 'b') {
                        event.preventDefault()
                        dmToggle('**')
                      } else if (key === 'i') {
                        event.preventDefault()
                        dmToggle('*')
                      } else if (key === 'u') {
                        event.preventDefault()
                        dmToggle('__')
                      }
                    }}
                    maxLength={4000}
                    placeholder={
                      dmPart === 2
                        ? 'Второе сообщение — необязательно. Например, ссылка на Discord и правила.'
                        : 'Текст, который получит кандидат в ЛС…'
                    }
                    className="fox-input min-h-[150px] w-full resize-y rounded-[11px] px-3 py-2.5 text-[11px] leading-relaxed"
                  />
                  <div className="pointer-events-none absolute right-2 bottom-2 font-mono text-[9px] text-white/25">
                    {dmValue.length} / 4000
                  </div>
                </div>
                <div className="mt-1.5 text-[8px] leading-relaxed text-white/25">
                  Подстановки: {'{фио}'} — ФИО или ник из анкеты, {'{ник}'}, {'{сервер}'} — название сервера.
                  Картинки — до 4 на каждое сообщение: в «Красивом» первая станет обложкой. Крупный текст — кнопки H1–H3.
                </div>
              </>
            )}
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
                    <Select
                      value={question.style}
                      onChange={value =>
                        updateQuestion(question.id, {
                          style: value === 'paragraph' ? 'paragraph' : 'short',
                        })
                      }
                      options={[
                        { value: 'short', label: 'Короткий' },
                        { value: 'paragraph', label: 'Абзац' }
                      ]}
                      size="sm"
                      className="w-[112px]"
                    />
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
