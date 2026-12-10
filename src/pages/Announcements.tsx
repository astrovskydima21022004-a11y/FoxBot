import { useMemo, useRef, useState } from 'react'
import {
  Bold,
  Heading2,
  Image as ImageIcon,
  Italic,
  List,
  Loader2,
  Quote,
  Send,
  Trash2,
} from 'lucide-react'
import { bridge, type BotState, type GuildChannel, type GuildData } from '../types'

function wrap(text: string, before: string, after = before) {
  return `${before}${text}${after}`
}

export default function Announcements({ state, guild }: { state: BotState; guild: GuildData }) {
  const api = bridge()
  const fileRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [images, setImages] = useState<Array<{ data: string; name: string }>>([])
  const [channelId, setChannelId] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const textChannels = useMemo(
    () => guild.channels.filter(channel => channel.type === 'text'),
    [guild]
  )
  const lastAnnouncement = useMemo(
    () => textChannels.find(channel => /объявл|важн|новост/i.test(channel.name)),
    [textChannels]
  )

  function apply(before: string, after?: string) {
    const area = fileRef.current?.previousElementSibling as HTMLTextAreaElement | null
    const target = area ?? null
    const start = target?.selectionStart ?? text.length
    const end = target?.selectionEnd ?? text.length
    const selected = text.slice(start, end) || 'текст'
    const next = text.slice(0, start) + wrap(selected, before, after) + text.slice(end)
    setText(next)
    setDone(null)
    setError(null)
  }

  function onFiles(files: FileList | null) {
    if (!files) return
    const list: Array<{ data: string; name: string }> = []
    for (const file of Array.from(files).slice(0, 10 - images.length)) {
      if (!file.type.startsWith('image/')) continue
      const reader = new FileReader()
      reader.onload = () => {
        const data = String(reader.result || '').split(',')[1] || ''
        setImages(prev => [...prev, { data, name: file.name || `image-${Date.now()}.png` }])
      }
      reader.readAsDataURL(file)
    }
    void list
    setDone(null)
    setError(null)
  }

  async function send() {
    if (!api || !text.trim()) return
    setSending(true)
    setDone(null)
    setError(null)
    try {
      const result = await api.sendAnnouncement({
        channelId: channelId || lastAnnouncement?.id || undefined,
        text,
        imageUrls: images.map(item => item)
      })
      if (!result.ok) {
        setError(result.error || 'Не удалось отправить')
        return
      }
      setDone('Объявление отправлено')
      setText('')
      setImages([])
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      setSending(false)
    }
  }

  const preview = text
    .replace(/^### (.*)$/gm, '**$1**')
    .replace(/^## (.*)$/gm, '**$1**')
    .replace(/^# (.*)$/gm, '**$1**')
    .replace(/\*\*(.*?)\*\*/g, '**$1**')
    .replace(/\*(.*?)\*/g, '*$1*')
    .replace(/^&gt; (.*)$/gm, '» $1')
    .replace(/^- (.*)$/gm, '• $1')

  return (
    <section className="panel p-4 fox-rise">
      <div className="flex items-center gap-2">
        <Send className="size-3.5 text-[color:var(--fox-accent)]" />
        <h3 className="text-[12px] font-bold">Объявления</h3>
        <span className="ml-auto text-[9px] text-white/30">Отправка в важные-объявления</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => apply('**')}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Жирный"
        >
          <Bold className="size-3.5" /> Ж
        </button>
        <button
          type="button"
          onClick={() => apply('*')}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Курсив"
        >
          <Italic className="size-3.5" /> К
        </button>
        <button
          type="button"
          onClick={() => apply('\n## ')}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Заголовок"
        >
          <Heading2 className="size-3.5" /> H2
        </button>
        <button
          type="button"
          onClick={() => apply('\n> ')}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Цитата"
        >
          <Quote className="size-3.5" /> Цитата
        </button>
        <button
          type="button"
          onClick={() => apply('\n- ')}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Список"
        >
          <List className="size-3.5" /> Список
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="fox-btn fox-btn-ghost flex h-7 items-center gap-1.5 px-2 text-[10px]"
          title="Картинки"
        >
          <ImageIcon className="size-3.5" /> Картинка
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={event => onFiles(event.target.files)}
        />
      </div>

      <textarea
        value={text}
        onChange={event => {
          setText(event.target.value)
          setDone(null)
          setError(null)
        }}
        placeholder={'Текст объявления…\n\nПоддерживается: **жирный**, *курсив*, ## заголовок, > цитата, - список'}
        className="fox-input mt-2 min-h-[180px] w-full resize-y px-3 py-2 text-[12px] leading-relaxed"
      />

      {images.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {images.map((image, index) => (
            <div key={`${image.name}-${index}`} className="relative size-20 overflow-hidden rounded-[9px] border border-white/[0.08]">
              <img src={`data:image/png;base64,${image.data}`} alt={image.name} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setImages(prev => prev.filter((_, i) => i !== index))}
                className="absolute top-1 right-1 grid size-5 place-items-center rounded-md bg-black/60 text-white/80"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          value={channelId || lastAnnouncement?.id || ''}
          onChange={event => setChannelId(event.target.value)}
          className="fox-input h-9 flex-1 min-w-[180px] px-2.5 text-[11px]"
        >
          {lastAnnouncement && (
            <option value={lastAnnouncement.id}>#{lastAnnouncement.name} (авто)</option>
          )}
          {textChannels
            .filter(channel => channel.id !== lastAnnouncement?.id)
            .map(channel => (
              <option key={channel.id} value={channel.id}>#{channel.name}</option>
            ))}
        </select>
        <button
          type="button"
          onClick={send}
          disabled={sending || !text.trim()}
          className="fox-btn fox-btn-primary flex h-9 items-center gap-1.5 px-4 text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
          Отправить
        </button>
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

      {text.trim() && (
        <div className="mt-3 rounded-[11px] border border-white/[0.06] bg-white/[0.015] p-3">
          <div className="mb-1.5 text-[8px] font-semibold tracking-[0.16em] text-white/35 uppercase">Предпросмотр</div>
          <div className="whitespace-pre-wrap text-[12px] leading-relaxed break-words text-white/85">
            {preview.split('\n').map((line, index) => (
              <div key={index} className={line.startsWith('##') ? 'mt-1 mb-0.5 text-[14px] font-bold' : line.startsWith('» ') ? 'border-l-2 border-white/15 pl-2 text-white/60' : ''}>
                {line.replace(/^##\s*/, '').replace(/^\*\*/, '').replace(/\*\*$/, '')}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}