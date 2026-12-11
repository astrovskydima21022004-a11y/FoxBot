import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import {
  Bold,
  Check,
  Code2,
  EyeOff,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Send,
  Strikethrough,
  Trash2,
  Underline,
  X,
} from 'lucide-react'
import { bridge, type BotState, type GuildData } from '../types'
import Select from '../components/Select'

const COLORS = [
  { value: 0xff3052, label: 'Красный', cls: 'bg-[#ff3052]' },
  { value: 0x2ecc71, label: 'Зелёный', cls: 'bg-[#2ecc71]' },
  { value: 0x5865f2, label: 'Синий', cls: 'bg-[#5865f2]' },
  { value: 0x9b59b6, label: 'Фиолетовый', cls: 'bg-[#9b59b6]' },
  { value: 0xe67e22, label: 'Оранжевый', cls: 'bg-[#e67e22]' },
  { value: 0x95a5a6, label: 'Серый', cls: 'bg-[#95a5a6]' },
]

function parseInline(line: string, keyBase: string): ReactNode[] {
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(__[^_]+__)|(~~[^~]+~~)|(\|\|[^|]+\|\|)|(\[[^\]]+\]\([^)]+\))/g
  const nodes: ReactNode[] = []
  let last = 0
  let key = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(line))) {
    if (match.index > last) nodes.push(line.slice(last, match.index))
    const token = match[0]
    const k = `${keyBase}-${key++}`
    if (token.startsWith('`')) {
      nodes.push(<code key={k} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-rose-200">{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={k} className="font-bold text-white">{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('__')) {
      nodes.push(<span key={k} className="underline">{token.slice(2, -2)}</span>)
    } else if (token.startsWith('~~')) {
      nodes.push(<span key={k} className="line-through opacity-70">{token.slice(2, -2)}</span>)
    } else if (token.startsWith('||')) {
      nodes.push(<span key={k} className="rounded bg-white/15 px-1 text-transparent transition-colors hover:text-white/80">{token.slice(2, -2)}</span>)
    } else if (token.startsWith('*')) {
      nodes.push(<em key={k} className="italic">{token.slice(1, -1)}</em>)
    } else if (token.startsWith('[')) {
      const link = /\[([^\]]+)\]\(([^)]+)\)/.exec(token)
      nodes.push(
        <span key={k} className="text-sky-400 underline decoration-sky-400/40">{link?.[1] || token}</span>
      )
    }
    last = match.index + token.length
  }
  if (last < line.length) nodes.push(line.slice(last))
  return nodes
}

function renderMarkdown(text: string): ReactNode[] {
  const lines = text.split('\n')
  const out: ReactNode[] = []
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed.startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i])
        i++
      }
      i++
      out.push(
        <pre key={`code-${key++}`} className="my-1.5 overflow-x-auto rounded-md border border-white/10 bg-black/40 p-2 font-mono text-[10.5px] leading-relaxed text-white/70">
          {code.join('\n')}
        </pre>
      )
      continue
    }
    if (/^-{3,}$/.test(trimmed)) {
      out.push(<hr key={`hr-${key++}`} className="my-2 border-white/10" />)
      i++
      continue
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading) {
      const level = heading[1].length
      const size = level === 1 ? 'text-[17px]' : level === 2 ? 'text-[15px]' : 'text-[13.5px]'
      out.push(
        <div key={`h-${key++}`} className={`mt-1.5 mb-0.5 font-bold text-white ${size}`}>
          {parseInline(heading[2], `h${key}`)}
        </div>
      )
      i++
      continue
    }
    const quote = /^>\s?(.*)$/.exec(line)
    if (quote) {
      out.push(
        <div key={`q-${key++}`} className="my-0.5 border-l-2 border-white/25 pl-2 text-white/65">
          {parseInline(quote[1], `q${key}`)}
        </div>
      )
      i++
      continue
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line)
    if (bullet) {
      out.push(
        <div key={`b-${key++}`} className="flex gap-1.5 pl-1">
          <span className="text-white/40">•</span>
          <span>{parseInline(bullet[1], `b${key}`)}</span>
        </div>
      )
      i++
      continue
    }
    const numbered = /^(\d+)\.\s+(.*)$/.exec(line)
    if (numbered) {
      out.push(
        <div key={`n-${key++}`} className="flex gap-1.5 pl-1">
          <span className="text-white/40">{numbered[1]}.</span>
          <span>{parseInline(numbered[2], `n${key}`)}</span>
        </div>
      )
      i++
      continue
    }
    if (trimmed === '') {
      out.push(<div key={`e-${key++}`} className="h-1.5" />)
      i++
      continue
    }
    out.push(<div key={`p-${key++}`}>{parseInline(line, `p${key}`)}</div>)
    i++
  }
  return out
}

function ToolButton({
  icon: Icon,
  label,
  onClick,
  accent,
}: {
  icon: typeof Bold
  label: string
  onClick: () => void
  accent?: boolean
}) {
  return (
    <button
      type="button"
      title={label}
      onMouseDown={event => event.preventDefault()}
      onClick={onClick}
      className={`grid size-7 place-items-center rounded-[7px] border transition-colors ${
        accent
          ? 'border-[color:var(--fox-accent)]/40 bg-[color:var(--fox-accent)]/10 text-[color:var(--fox-accent-soft)]'
          : 'border-white/[0.08] bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white/85'
      }`}
    >
      <Icon className="size-3.5" />
    </button>
  )
}

export default function Announcements({ state, guild }: { state: BotState; guild: GuildData }) {
  const api = bridge()
  const fileRef = useRef<HTMLInputElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [mode, setMode] = useState<'text' | 'embed'>('embed')
  const [color, setColor] = useState(COLORS[0].value)
  const [images, setImages] = useState<Array<{ data: string; name: string }>>([])
  const [channelId, setChannelId] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [roleIds, setRoleIds] = useState<string[]>([])
  const [rolesOpen, setRolesOpen] = useState(false)

  const textChannels = useMemo(() => guild.channels.filter(channel => channel.type === 'text'), [guild])
  const autoChannel = useMemo(
    () => textChannels.find(channel => /объявл|важн|новост/i.test(channel.name)),
    [textChannels]
  )
  const limit = mode === 'embed' ? 4000 : 2000
  const preview = useMemo(() => renderMarkdown(text), [text])

  function resetFlags() {
    setDone(null)
    setError(null)
  }

  const roleOptions = useMemo(
    () => guild.roles.filter(role => role.id !== guild.id && !role.managed).slice(0, 60),
    [guild]
  )

  function toggleRole(id: string) {
    setRoleIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : prev.length >= 10 ? prev : [...prev, id]
    )
    setDone(null)
    setError(null)
  }

  function applyFormat(before: string, after = before, placeholder = 'текст') {
    const area = areaRef.current
    if (!area) return
    const start = area.selectionStart
    const end = area.selectionEnd
    const selected = text.slice(start, end) || placeholder
    const next = text.slice(0, start) + before + selected + after + text.slice(end)
    setText(next)
    resetFlags()
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  function toggleFormat(before: string, after = before, placeholder = 'текст') {
    const area = areaRef.current
    if (!area) return
    const start = area.selectionStart
    const end = area.selectionEnd
    const selected = text.slice(start, end)
    const outerBefore = text.slice(Math.max(0, start - before.length), start)
    const outerAfter = text.slice(end, end + after.length)

    if (outerBefore === before && outerAfter === after) {
      const next = text.slice(0, start - before.length) + selected + text.slice(end + after.length)
      setText(next)
      resetFlags()
      requestAnimationFrame(() => {
        area.focus()
        area.setSelectionRange(start - before.length, end - before.length)
      })
      return
    }
    if (
      selected.length >= before.length + after.length &&
      selected.startsWith(before) &&
      selected.endsWith(after)
    ) {
      const inner = selected.slice(before.length, selected.length - after.length)
      const next = text.slice(0, start) + inner + text.slice(end)
      setText(next)
      resetFlags()
      requestAnimationFrame(() => {
        area.focus()
        area.setSelectionRange(start, start + inner.length)
      })
      return
    }
    applyFormat(before, after, placeholder)
  }

  function toggleLinePrefix(prefix: string) {
    const area = areaRef.current
    if (!area) return
    const start = area.selectionStart
    const end = area.selectionEnd
    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const lineEndIdx = text.indexOf('\n', end)
    const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx
    const block = text.slice(lineStart, lineEnd)
    const lines = block.split('\n')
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
    const next = text.slice(0, lineStart) + updated + text.slice(lineEnd)
    setText(next)
    resetFlags()
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(lineStart, lineStart + updated.length)
    })
  }

  function addFiles(list: FileList | File[]) {
    const arr = Array.from(list)
      .filter(file => file.type.startsWith('image/'))
      .slice(0, Math.max(0, 10 - images.length))
    for (const file of arr) {
      const reader = new FileReader()
      reader.onload = () => {
        const data = String(reader.result || '').split(',')[1] || ''
        if (!data) return
        setImages(prev => [...prev, { data, name: file.name || `image-${Date.now()}.png` }])
        resetFlags()
      }
      reader.readAsDataURL(file)
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer?.files?.length) addFiles(event.dataTransfer.files)
  }

  async function send() {
    if (!api || !text.trim()) return
    setSending(true)
    resetFlags()
    try {
      const result = await api.sendAnnouncement({
        channelId: channelId || autoChannel?.id || undefined,
        text,
        imageUrls: images,
        mode,
        title: mode === 'embed' ? title : '',
        color,
        roleIds,
      })
      if (!result.ok) {
        setError(result.error || 'Не удалось отправить')
        return
      }
      setDone('Объявление отправлено')
      setText('')
      setTitle('')
      setImages([])
      setRoleIds([])
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="panel p-4 fox-rise">
      <div className="flex flex-wrap items-center gap-2">
        <Send className="size-3.5 text-[color:var(--fox-accent)]" />
        <h3 className="text-[12px] font-bold">Объявления</h3>
        <div className="ml-auto flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
          <button
            type="button"
            onClick={() => setMode('embed')}
            className={`rounded-[7px] px-2.5 py-1 text-[10px] font-semibold transition-colors ${
              mode === 'embed' ? 'bg-[color:var(--fox-accent)]/15 text-white/90' : 'text-white/40 hover:text-white/70'
            }`}
          >
            Красивое
          </button>
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`rounded-[7px] px-2.5 py-1 text-[10px] font-semibold transition-colors ${
              mode === 'text' ? 'bg-[color:var(--fox-accent)]/15 text-white/90' : 'text-white/40 hover:text-white/70'
            }`}
          >
            Обычное
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col">
          <div className="flex flex-wrap gap-1">
            <ToolButton icon={Bold} label="Жирный (Ctrl+B)" onClick={() => toggleFormat('**')} />
            <ToolButton icon={Italic} label="Курсив (Ctrl+I)" onClick={() => toggleFormat('*')} />
            <ToolButton icon={Underline} label="Подчёркнутый (Ctrl+U)" onClick={() => toggleFormat('__')} />
            <ToolButton icon={Strikethrough} label="Зачёркнутый" onClick={() => toggleFormat('~~')} />
            <ToolButton icon={EyeOff} label="Спойлер" onClick={() => toggleFormat('||')} />
            <span className="mx-0.5 w-px self-stretch bg-white/10" />
            <ToolButton icon={Heading1} label="Заголовок 1" onClick={() => toggleLinePrefix('# ')} />
            <ToolButton icon={Heading2} label="Заголовок 2" onClick={() => toggleLinePrefix('## ')} />
            <ToolButton icon={Heading3} label="Заголовок 3" onClick={() => toggleLinePrefix('### ')} />
            <span className="mx-0.5 w-px self-stretch bg-white/10" />
            <ToolButton icon={Quote} label="Цитата" onClick={() => toggleLinePrefix('> ')} />
            <ToolButton icon={List} label="Список" onClick={() => toggleLinePrefix('- ')} />
            <ToolButton icon={ListOrdered} label="Нумерованный список" onClick={() => toggleLinePrefix('1. ')} />
            <span className="mx-0.5 w-px self-stretch bg-white/10" />
            <ToolButton icon={Code2} label="Моноширинный" onClick={() => toggleFormat('`')} />
            <ToolButton icon={Minus} label="Блок кода" onClick={() => applyFormat('\n```\n', '\n```\n', 'код')} />
            <ToolButton icon={Link2} label="Ссылка" onClick={() => applyFormat('[', '](https://)', 'текст ссылки')} />
            <span className="mx-0.5 w-px self-stretch bg-white/10" />
            <ToolButton icon={ImageIcon} label="Добавить картинку" onClick={() => fileRef.current?.click()} accent />
            <ToolButton
              icon={Trash2}
              label="Очистить"
              onClick={() => {
                setText('')
                setTitle('')
                setImages([])
                resetFlags()
              }}
            />
          </div>

          {mode === 'embed' && (
            <input
              value={title}
              onChange={event => {
                setTitle(event.target.value)
                resetFlags()
              }}
              placeholder="Заголовок объявления (необязательно)"
              maxLength={256}
              className="fox-input mt-2 h-9 w-full px-2.5 text-[12px]"
            />
          )}

          <div
            onDragOver={event => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`relative mt-2 flex-1 ${dragging ? 'ring-2 ring-[color:var(--fox-accent)]/50' : ''}`}
          >
            <textarea
              ref={areaRef}
              value={text}
              onKeyDown={event => {
                if (!(event.ctrlKey || event.metaKey)) return
                const key = event.key.toLowerCase()
                if (key === 'b') {
                  event.preventDefault()
                  toggleFormat('**')
                } else if (key === 'i') {
                  event.preventDefault()
                  toggleFormat('*')
                } else if (key === 'u') {
                  event.preventDefault()
                  toggleFormat('__')
                }
              }}
              onPaste={event => {
                const files = event.clipboardData?.files
                if (files?.length) {
                  event.preventDefault()
                  addFiles(files)
                }
              }}
              onChange={event => {
                setText(event.target.value)
                resetFlags()
              }}
              placeholder={'Текст объявления…\n\nВыделите текст и нажмите кнопку — форматирование применится к выделению. Перетащите картинку прямо в поле или вставьте из буфера.'}
              className="fox-input min-h-[210px] w-full resize-y rounded-[11px] px-3 py-2.5 text-[12px] leading-relaxed"
            />
            <div className={`pointer-events-none absolute right-2 bottom-2 font-mono text-[9px] ${text.length > limit ? 'text-rose-300' : 'text-white/25'}`}>
              {text.length} / {limit}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={event => {
                if (event.target.files) addFiles(event.target.files)
                event.target.value = ''
              }}
            />
            <Select
              value={channelId || autoChannel?.id || ''}
              onChange={id => setChannelId(id)}
              options={[
                ...(autoChannel ? [{ value: autoChannel.id, label: `#${autoChannel.name} (авто)` }] : []),
                ...textChannels
                  .filter(channel => channel.id !== autoChannel?.id)
                  .map(channel => ({ value: channel.id, label: `#${channel.name}` }))
              ]}
              className="min-w-[170px] flex-1"
            />
            {mode === 'embed' && (
              <div className="flex items-center gap-1.5">
                {COLORS.map(item => (
                  <button
                    key={item.value}
                    type="button"
                    title={item.label}
                    onClick={() => setColor(item.value)}
                    className={`size-5 rounded-full ${item.cls} ${color === item.value ? 'ring-2 ring-white/70 ring-offset-1 ring-offset-[#12121a]' : 'opacity-60 hover:opacity-100'}`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={send}
              disabled={sending || !text.trim() || text.length > limit}
              className="fox-btn fox-btn-primary flex h-9 items-center gap-1.5 px-4 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
              Отправить
            </button>
          </div>

          <div className="mt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[8.5px] font-semibold tracking-[0.14em] text-white/35 uppercase">
                Упомянуть роли
              </span>
              {roleIds.map(id => {
                const role = guild.roles.find(item => item.id === id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleRole(id)}
                    className="flex items-center gap-1 rounded-[7px] border border-[color:var(--fox-accent)]/30 bg-[color:var(--fox-accent)]/10 px-1.5 py-0.5 text-[9.5px] text-white/80"
                  >
                    @{role?.name || id}
                    <X className="size-2.5" />
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => setRolesOpen(value => !value)}
                className="fox-btn fox-btn-ghost h-6 px-2 text-[9.5px]"
              >
                {rolesOpen ? 'скрыть' : '+ роль'}
              </button>
            </div>
            {rolesOpen && (
              <div className="fox-pop mt-1 max-h-[180px] w-[280px] overflow-y-auto rounded-[10px] border border-white/[0.1] bg-[#15121b] p-1">
                {roleOptions.map(role => {
                  const selected = roleIds.includes(role.id)
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => toggleRole(role.id)}
                      className={`flex w-full items-center gap-2 rounded-[7px] px-2 py-1 text-left text-[10px] transition-colors ${
                        selected
                          ? 'bg-[color:var(--fox-accent)]/12 text-white/90'
                          : 'text-white/65 hover:bg-white/[0.05] hover:text-white/90'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{role.name}</span>
                      {selected && <Check className="size-3 shrink-0 text-[color:var(--fox-accent-soft)]" />}
                    </button>
                  )
                })}
                {!roleOptions.length && (
                  <div className="px-2 py-2 text-[10px] text-white/30">Роли не найдены</div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="mt-2 rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
              {error}
            </div>
          )}
          {done && (
            <div className="mt-2 rounded-[9px] border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2 text-[10px] text-emerald-200/80">
              {done}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[8px] font-semibold tracking-[0.16em] text-white/35 uppercase">Предпросмотр</span>
            <span className="text-[9px] text-white/25">{mode === 'embed' ? 'как объявление' : 'как сообщение'}</span>
          </div>

          {mode === 'embed' ? (
            <div className="flex min-h-[210px] flex-col rounded-[11px] border border-white/[0.06] bg-[#1c1d22]">
              <div className="flex gap-2.5 p-3">
                <div className="w-1 shrink-0 rounded-full" style={{ backgroundColor: `#${color.toString(16).padStart(6, '0')}` }} />
                <div className="min-w-0 flex-1">
                  {title && <div className="mb-1 text-[12.5px] font-bold text-white">{title}</div>}
                  <div className="text-[12px] leading-relaxed break-words text-white/85">
                    {text.trim() ? preview : <span className="text-white/30">Здесь появится объявление…</span>}
                  </div>
                  {roleIds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {roleIds.map(id => (
                        <span key={id} className="rounded bg-[#5865f2]/20 px-1.5 py-0.5 text-[10px] text-[#c9cdfb]">
                          @{guild.roles.find(role => role.id === id)?.name || id}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {images.length > 0 && (
                <div className="px-3 pb-3">
                  <img
                    src={`data:image/png;base64,${images[0].data}`}
                    alt=""
                    className="max-h-[220px] w-full rounded-[7px] object-cover"
                  />
                </div>
              )}
              <div className="mt-auto px-3 pb-2 text-[8.5px] text-white/30">FoxBot • объявление</div>
            </div>
          ) : (
            <div className="min-h-[210px] rounded-[11px] border border-white/[0.06] bg-[#1c1d22] p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <span className="grid size-5 place-items-center rounded-full bg-[#ff3052]/20 text-[8px] font-bold text-[#ffb3c2]">F</span>
                <span className="text-[10.5px] font-bold text-white/85">FoxBot</span>
                <span className="rounded bg-[#5865f2] px-1 py-px text-[7px] font-bold text-white">БОТ</span>
              </div>
              <div className="text-[12px] leading-relaxed break-words text-white/85">
                {text.trim() ? preview : <span className="text-white/30">Здесь появится сообщение…</span>}
              </div>
              {roleIds.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {roleIds.map(id => (
                    <span key={id} className="rounded bg-[#5865f2]/20 px-1.5 py-0.5 text-[10px] text-[#c9cdfb]">
                      @{guild.roles.find(role => role.id === id)?.name || id}
                    </span>
                  ))}
                </div>
              )}
              {images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {images.map((image, index) => (
                    <img
                      key={`${image.name}-${index}`}
                      src={`data:image/png;base64,${image.data}`}
                      alt=""
                      className="max-h-[120px] rounded-[6px] object-cover"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {images.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {images.map((image, index) => (
                <div key={`${image.name}-${index}`} className="relative">
                  <img
                    src={`data:image/png;base64,${image.data}`}
                    alt={image.name}
                    className="size-12 rounded-[7px] border border-white/[0.08] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setImages(prev => prev.filter((_, i) => i !== index))}
                    className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-black/80 text-white/70 hover:text-white"
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
