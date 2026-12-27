import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity as ActivityGlyph,
  AlertTriangle,
  Bot,
  Check,
  ChevronRight,
  ClipboardList,
  FileText,
  Hash,
  LayoutDashboard,
  Loader2,
  Minus,
  Power,
  RefreshCw,
  RotateCw,
  Search,
  ScrollText,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Square,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import {
  BarChart3,
  Ban,
  Building2,
  CalendarDays,
  ClipboardCheck,
  TrendingUp,
} from 'lucide-react'
import { Award, Wallet, Palette, LifeBuoy, ShoppingBag, Calculator } from 'lucide-react'
import { bridge, EMPTY_STATE, type AntiLeakConfig, type BotState, type GuildChannel, type GuildData, type GuildMember, type GuildRole } from './types'
const Applications = lazy(() => import('./pages/Applications'))
const Reports = lazy(() => import('./pages/Reports'))
const Announcements = lazy(() => import('./pages/Announcements'))
const Statistics = lazy(() => import('./pages/Statistics'))
const Hires = lazy(() => import('./pages/Hires'))
const Departments = lazy(() => import('./pages/Departments'))
const Promotions = lazy(() => import('./pages/Promotions'))
const Points = lazy(() => import('./pages/Points'))
const ActivityPage = lazy(() => import('./pages/Activity'))
const Premiums = lazy(() => import('./pages/Premiums'))
const Design = lazy(() => import('./pages/Design'))
const Support = lazy(() => import('./pages/Support'))
const Exchange = lazy(() => import('./pages/Exchange'))
const Calc = lazy(() => import('./pages/Calc'))
import Select from './components/Select'
import { playTabSound } from './clickSound'

type Tab = 'overview' | 'members' | 'roles' | 'channels' | 'applications' | 'reports' | 'announcements' | 'statistics' | 'points' | 'calc' | 'activity' | 'premiums' | 'exchange' | 'design' | 'support' | 'hires' | 'departments' | 'promotions' | 'logs'

const NAV: { id: Tab; label: string; hint: string; icon: typeof Users }[] = [
  { id: 'overview', label: 'Обзор', hint: 'Сводка по серверу и боту', icon: LayoutDashboard },
  { id: 'members', label: 'Участники', hint: 'Состав сервера и роли', icon: Users },
  { id: 'roles', label: 'Роли', hint: 'Иерархия и права', icon: ShieldCheck },
  { id: 'channels', label: 'Каналы', hint: 'Текстовые и голосовые', icon: Hash },
  { id: 'applications', label: 'Анкеты', hint: 'Заявки кандидатов и одобрение', icon: ClipboardList },
  { id: 'reports', label: 'Отчёты', hint: 'Отчёты о событиях', icon: FileText },
  { id: 'hires', label: 'Кадровый аудит', hint: 'Приём в семью и журнал', icon: ClipboardCheck },
  { id: 'departments', label: 'Отделы', hint: 'Кнопки выбора отдела и формы', icon: Building2 },
  { id: 'promotions', label: 'Повышения', hint: 'Заявки на повышение и сводка по человеку', icon: TrendingUp },
  { id: 'announcements', label: 'Объявления', hint: 'Отправка важных объявлений', icon: Send },
  { id: 'statistics', label: 'Статистика', hint: 'Активность участников', icon: BarChart3 },
  { id: 'points', label: 'Балловая система', hint: 'Баллы за неделю и отчёт по событиям', icon: Award },
  { id: 'calc', label: 'Калькулятор баллов', hint: 'Быстрый подсчёт баллов за события', icon: Calculator },
  { id: 'activity', label: 'Активность членов', hint: 'Скриншоты участия из «моя-активность»', icon: ActivityGlyph },
  { id: 'premiums', label: 'Премии', hint: 'Ставки премий и список на выплату', icon: Wallet },
  { id: 'exchange', label: 'Обмен баллов', hint: 'Калькулятор обмена баллов на снаряжение', icon: ShoppingBag },
  { id: 'design', label: 'Дизайн', hint: 'Цвета и стиль кнопок панелей', icon: Palette },
  { id: 'support', label: 'Поддержка', hint: 'Обращения из «Техническая поддержка»', icon: LifeBuoy },
  { id: 'logs', label: 'Логи', hint: 'Журнал действий бота в Discord', icon: ScrollText },
]

const NAV_GROUPS: { label: string; ids: Tab[] }[] = [
  { label: 'Обзор', ids: ['overview'] },
  {
    label: 'Состав',
    ids: ['members', 'roles', 'channels', 'applications', 'hires', 'departments', 'promotions']
  },
  {
    label: 'Активность',
    ids: ['reports', 'statistics', 'points', 'calc', 'activity', 'premiums', 'exchange', 'announcements']
  },
  { label: 'Система', ids: ['support', 'design', 'logs'] }
]

function fmtDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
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

function roleStyle(color: string) {
  const safe = /^#[0-9a-f]{6}$/i.test(color) ? color : '#ff3052'
  return { borderColor: `${safe}55`, background: `${safe}18`, color: '#f2dfe5' }
}

function Logo({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-[12px] border border-[color:var(--fox-line-strong)] bg-black"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 64 64" width={size * 0.74} height={size * 0.74} aria-hidden="true">
        <defs>
          <linearGradient id="foxGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffb066" />
            <stop offset="55%" stopColor="#ff7a00" />
            <stop offset="100%" stopColor="#c73b00" />
          </linearGradient>
        </defs>
        <path d="M8 10l13 9h22l13-9-3 21c0 14-9 23-21 23S11 45 11 31L8 10z" fill="url(#foxGrad)" />
        <path d="M24 30h6l-3 4-3-4zm10 0h6l-3 4-3-4z" fill="#1a0d05" />
        <path d="M32 40l-5 5h10l-5-5z" fill="#1a0d05" opacity="0.75" />
      </svg>
    </div>
  )
}

function TabLoading() {
  return (
    <section className="panel flex items-center justify-center gap-2 p-14 text-[10px] text-white/30">
      <Loader2 className="size-4 fox-spin text-[color:var(--fox-accent)]" /> Загрузка раздела…
    </section>
  )
}

function StatusPill({ state }: { state: BotState }) {
  if (state.starting || (state.running && !state.ready)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2.5 py-1 text-[9.5px] font-semibold text-amber-200/75">
        <Loader2 className="size-3 fox-spin" /> Подключение
      </span>
    )
  }
  if (state.ready) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/[0.05] px-2.5 py-1 text-[9.5px] font-semibold text-emerald-200/70">
        <Wifi className="size-3" /> В сети
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-[9.5px] font-semibold text-white/35">
      <WifiOff className="size-3" /> Офлайн
    </span>
  )
}

function TitleBar({ state }: { state: BotState }) {
  const api = bridge()
  const label = state.ready ? 'бот в сети' : state.starting ? 'подключение' : 'офлайн'
  return (
    <div
      className="drag-region flex h-9 shrink-0 items-center gap-2.5 border-b border-[color:var(--fox-line)] bg-[#08070b] px-4"
      onDoubleClick={event => {
        if ((event.target as HTMLElement).closest('button')) return
        api?.winToggleMaximize()
      }}
    >
      <span
        className={`size-1.5 rounded-full ${
          state.ready ? 'bg-emerald-400' : state.starting ? 'bg-amber-300 fox-pulse' : 'bg-white/20'
        }`}
      />
      <span className="text-[8.5px] font-semibold tracking-[0.2em] text-white/30 uppercase">FoxBot · {label}</span>
      <span className="ml-3 hidden text-[8.5px] tracking-[0.12em] text-white/15 uppercase sm:block">
        локальный discord-бот
      </span>
      <div className="no-drag ml-auto flex items-center gap-0.5">
        <button type="button" onClick={() => api?.winMinimize()} title="Свернуть" className="win-btn">
          <Minus className="size-3.5" />
        </button>
        <button type="button" onClick={() => api?.winToggleMaximize()} title="Развернуть" className="win-btn">
          <Square className="size-3" />
        </button>
        <button type="button" onClick={() => api?.winClose()} title="Закрыть" className="win-btn win-btn-close">
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  )
}


function GameBar({
  state,
  tab,
  onTab,
  onPalette,
}: {
  state: BotState
  tab: Tab
  onTab: (tab: Tab) => void
  onPalette: () => void
}) {
  const api = bridge()
  const guild = state.guild
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const channelCount = guild ? guild.channels.filter(channel => channel.type !== 'category').length : 0
  const pendingApplications = state.applications?.filter(application => application.status === 'pending').length || 0
  const counts: Partial<Record<Tab, string>> = guild
    ? {
        members: String(guild.memberCount),
        roles: String(guild.roles.length),
        channels: String(channelCount),
        applications: pendingApplications > 0 ? String(pendingApplications) : undefined,
      }
    : {}
  const activeGroup = NAV_GROUPS.find(group => group.ids.includes(tab)) ?? NAV_GROUPS[0]
  const subItems = activeGroup.ids
    .map(id => NAV.find(entry => entry.id === id))
    .filter((entry): entry is (typeof NAV)[number] => Boolean(entry))

  return (
    <header className="mj-header shrink-0">
      <div className="mj-header-top">
        <div className="flex shrink-0 items-center gap-2.5">
          <Logo size={38} />
          <div>
            <div className="mj-brand">
              FOX<span>BOT</span>
            </div>
            <div className="mj-brand-sub">control center · gta rp</div>
          </div>
        </div>

        <nav className="mj-groups">
          {NAV_GROUPS.map(group => {
            const active = group.label === activeGroup.label
            const target = group.ids.includes(tab) ? tab : (group.ids[0] as Tab)
            return (
              <button
                key={group.label}
                type="button"
                disabled={!state.ready}
                onClick={() => onTab(target)}
                className={`mj-group ${active ? 'is-active' : ''}`}
              >
                {group.label}
              </button>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onPalette}
            className="flex h-8 items-center gap-2 rounded-[9px] border border-white/[0.08] bg-white/[0.03] px-2.5 text-[10px] text-white/40 transition-colors hover:border-[color:var(--fox-accent)]/50 hover:text-white/80"
            title="Быстрый переход (Ctrl+K)"
          >
            <Search className="size-3.5" />
            <span className="cmd-kbd">Ctrl K</span>
          </button>
          {guild && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Server className="size-3 text-white/35" />
              <Select
                value={state.guildId ?? guild.id}
                onChange={id => api?.selectGuild(id)}
                options={state.guilds.map(item => ({ value: item.id, label: item.name }))}
                className="no-drag w-[170px]"
                size="sm"
              />
            </div>
          )}
          <StatusPill state={state} />
          <span className="mj-clock hidden xl:inline">{now.toLocaleTimeString('ru-RU')}</span>
        </div>
      </div>

      <div className="mj-subbar">
        {subItems.map(item => {
          const Icon = item.icon
          const active = tab === item.id && state.ready
          return (
            <button
              key={item.id}
              type="button"
              disabled={!state.ready}
              onClick={() => onTab(item.id)}
              className={`mj-tab ${active ? 'is-active' : ''}`}
              title={item.hint}
            >
              <Icon className="size-3 shrink-0" />
              <span>{item.label}</span>
              {counts[item.id] && <span className="mj-tab-count">{counts[item.id]}</span>}
            </button>
          )
        })}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
          {state.ready ? (
            <>
              <button type="button" className="mj-icon-btn" title="Обновить" onClick={() => api?.refresh()}>
                <RefreshCw className="size-3.5" />
              </button>
              <button type="button" className="mj-icon-btn" title="Перезапустить" onClick={() => api?.restart()}>
                <RotateCw className="size-3.5" />
              </button>
              <button
                type="button"
                className="mj-icon-btn mj-icon-btn-danger"
                title="Остановить бота"
                onClick={() => api?.stop()}
              >
                <Power className="size-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="mj-icon-btn mj-icon-btn-pink"
              title={state.starting ? 'Подключение…' : 'Запустить бота'}
              disabled={state.starting || !state.configured}
              onClick={() => api?.start()}
            >
              {state.starting ? <Loader2 className="size-3.5 fox-spin" /> : <Power className="size-3.5" />}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

function ActivityDock({ state, onTab }: { state: BotState; onTab: (tab: Tab) => void }) {
  const api = bridge()
  const logs = state.logs ?? []
  const applications = state.applications ?? []
  const pending = applications.filter(application => application.status === 'pending').length
  const warnings = state.warnings?.length ?? 0

  return (
    <aside className="mj-dock hidden lg:flex">
      <div className="mj-dock-head">
        <span className={`mj-live-dot ${state.ready ? '' : 'opacity-30'}`} />
        LIVE · Активность
        <span className="ml-auto font-mono text-[8px] font-normal tracking-normal text-white/30">
          {state.ready ? 'online' : 'offline'}
        </span>
      </div>
      <div className="mj-dock-stats">
        <div>
          <b>{state.guild?.memberCount ?? '—'}</b>
          <span>состав</span>
        </div>
        <div>
          <b className={pending > 0 ? 'text-[color:var(--mj-pink)]' : ''}>{pending}</b>
          <span>заявки</span>
        </div>
        <div>
          <b className={warnings > 0 ? 'text-amber-300' : ''}>{warnings}</b>
          <span>тревоги</span>
        </div>
      </div>

      <div className="mj-dock-title">Лента событий</div>
      <div className="mj-feed">
        {logs.length === 0 && (
          <div className="px-2 py-6 text-center text-[9.5px] leading-relaxed text-white/30">
            Событий пока нет. Здесь появятся логи бота в реальном времени.
          </div>
        )}
        {logs.slice(0, 40).map((log, index) => (
          <div key={`${log.at}-${index}`} className={`mj-feed-item lvl-${log.level}`}>
            <div className="flex items-center gap-1.5">
              <span className="mj-feed-cat">{log.category}</span>
              <span className="mj-feed-time ml-auto">
                {new Date(log.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
            <div className="mj-feed-msg">{log.message}</div>
          </div>
        ))}
      </div>

      <div className="mj-dock-title">Быстрые действия</div>
      <div className="px-3 pb-2 grid grid-cols-2 gap-1.5">
        <button type="button" className="mj-dock-link" onClick={() => onTab('applications')}>
          Анкеты{pending > 0 ? ` · ${pending}` : ''}
        </button>
        <button type="button" className="mj-dock-link" onClick={() => onTab('support')}>
          Поддержка
        </button>
        <button type="button" className="mj-dock-link" onClick={() => onTab('reports')}>
          Отчёты
        </button>
        <button type="button" className="mj-dock-link" onClick={() => onTab('logs')}>
          Все логи
        </button>
      </div>
      <div className="mj-dock-foot">
        <button type="button" className="mj-icon-btn" title="Обновить" onClick={() => api?.refresh()}>
          <RefreshCw className="size-3.5" />
        </button>
        <button type="button" className="mj-icon-btn" title="Перезапустить" onClick={() => api?.restart()}>
          <RotateCw className="size-3.5" />
        </button>
        <span className="ml-auto truncate text-[8.5px] text-white/30">
          {state.bot?.name ?? 'FoxBot'} · {state.ready ? 'в сети' : 'офлайн'}
        </span>
      </div>
    </aside>
  )
}

function CommandPalette({
  open,
  current,
  ready,
  onClose,
  onPick,
}: {
  open: boolean
  current: Tab
  ready: boolean
  onClose: () => void
  onPick: (tab: Tab) => void
}) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return NAV.filter(item => !q || item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q))
  }, [query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setIndex(0)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    setIndex(0)
  }, [query])

  if (!open) return null

  const pick = (id: Tab) => {
    onPick(id)
    onClose()
  }

  return (
    <div className="cmd-overlay" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <div className="cmd-panel">
        <div className="flex items-center gap-3 px-5">
          <Search className="size-4 shrink-0 text-[color:var(--fox-accent-soft)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setIndex(value => (items.length ? (value + 1) % items.length : 0))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setIndex(value => (items.length ? (value - 1 + items.length) % items.length : 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const target = items[index]
                if (target && ready) pick(target.id)
              } else if (event.key === 'Escape') {
                onClose()
              }
            }}
            placeholder="Поиск раздела: участники, баллы, отчёты…"
            className="cmd-input"
          />
          <span className="cmd-kbd shrink-0">Esc</span>
        </div>
        <div className="cmd-list">
          {items.length === 0 && (
            <div className="px-3 py-6 text-center text-[10.5px] text-white/30">Ничего не найдено</div>
          )}
          {items.map((item, itemIndex) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                disabled={!ready}
                onMouseEnter={() => setIndex(itemIndex)}
                onClick={() => pick(item.id)}
                className={`cmd-item ${itemIndex === index ? 'cmd-item-active' : ''} ${!ready ? 'cursor-not-allowed opacity-35' : ''}`}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-[9px] border border-white/[0.07] bg-white/[0.03]">
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] font-semibold text-white/90">{item.label}</span>
                  <span className="block truncate text-[9px] text-white/35">{item.hint}</span>
                </span>
                {current === item.id && (
                  <span className="rounded-md bg-[color:var(--fox-accent)]/15 px-1.5 py-0.5 text-[8px] font-bold text-[color:var(--fox-accent-soft)]">
                    открыт
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Setup({ state }: { state: BotState }) {
  const api = bridge()
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [localError, setLocalError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (state.error) setSaving(false)
    if (state.configured && state.starting) setSaving(false)
  }, [state.error, state.configured, state.starting])

  const save = async () => {
    const serverUrl = url.trim().replace(/\/+$/, '')
    const apiKey = key.trim()
    if (!/^https?:\/\//i.test(serverUrl)) {
      setLocalError('Укажите адрес сервера, например https://bot-1234.bothost.tech')
      return
    }
    if (apiKey.length < 8) {
      setLocalError('Вставьте ключ API из переменной PANEL_API_KEY.')
      return
    }
    setLocalError('')
    setSaving(true)
    const result = await api?.saveRemoteConfig({ url: serverUrl, key: apiKey })
    if (!result?.ok) {
      setSaving(false)
      setLocalError(result?.error || 'Не удалось подключиться к серверу.')
      return
    }
    setKey('')
  }

  const steps: [string, string][] = [
    ['01', 'Bothost → бот → «Домен»: подключите домен, внутренний порт 3000.'],
    ['02', 'Bothost → «Переменные»: добавьте PANEL_API_KEY — длинный случайный ключ.'],
    ['03', 'Вставьте адрес домена и этот ключ сюда.'],
  ]

  return (
    <div className="mx-auto max-w-[860px] fox-rise">
      <div className="mb-5 flex items-center gap-3">
        <Logo size={46} />
        <div>
          <h2 className="text-[19px] font-bold tracking-tight">Подключение к серверу</h2>
          <p className="text-[10.5px] text-white/30">Приложение больше не запускает бота — оно подключается к нему на хостинге.</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.05fr_0.95fr]">
        <section className="panel p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-[color:var(--fox-accent)]" />
            <h3 className="text-[12px] font-bold">Что нужно на Bothost</h3>
          </div>
          <div className="mt-3 flex flex-col gap-1.5">
            {steps.map(([num, text]) => (
              <div key={num} className="flex gap-3 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
                <span className="font-mono text-[9px] text-[color:var(--fox-accent)]/80">{num}</span>
                <div className="text-[9.5px] leading-relaxed text-white/35">{text}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-5">
          <div className="flex items-center gap-2">
            <Server className="size-3.5 text-[color:var(--fox-accent)]" />
            <h3 className="text-[12px] font-bold">Сервер</h3>
          </div>
          <p className="mt-1.5 text-[9.5px] leading-relaxed text-white/30">
            Адрес API и ключ доступа. Хранятся зашифрованно на этом компьютере.
          </p>
          <input
            type="url"
            value={url}
            onChange={event => setUrl(event.target.value)}
            placeholder="https://bot-1234.bothost.tech"
            autoComplete="off"
            spellCheck={false}
            className="fox-input mt-3 font-mono"
          />
          <input
            type="password"
            value={key}
            onChange={event => setKey(event.target.value)}
            onKeyDown={event => event.key === 'Enter' && save()}
            placeholder="Ключ API (PANEL_API_KEY)"
            autoComplete="off"
            spellCheck={false}
            className="fox-input mt-2 font-mono"
          />
          {(localError || state.error) && (
            <div className="mt-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.05] px-2.5 py-2 text-[9.5px] leading-relaxed text-rose-200/75">
              {localError || state.error}
            </div>
          )}
          <button type="button" disabled={saving} onClick={save} className="fox-btn fox-btn-primary mt-3 w-full">
            {saving ? <Loader2 className="size-3.5 fox-spin" /> : <Power className="size-3.5" />}
            {saving ? 'Подключаю…' : 'Подключиться'}
          </button>
          <div className="mt-2 text-center text-[8.5px] text-white/30">
            Ключ не возвращается в интерфейс после сохранения
          </div>
        </section>
      </div>
    </div>
  )
}

function OfflineCard({ state }: { state: BotState }) {
  const api = bridge()
  const remote = Boolean(state.remote)
  const connecting = state.starting || (state.running && !state.ready)
  const title = connecting
    ? remote
      ? 'Подключаюсь к серверу'
      : 'Подключаю бота'
    : state.error
      ? remote
        ? 'Нет связи с сервером'
        : 'Не удалось подключиться'
      : remote
        ? 'Сервер не отвечает'
        : 'Бот не запущен'
  const text = connecting
    ? remote
      ? 'Запрашиваю состояние у сервера. Обычно это занимает пару секунд.'
      : 'Устанавливаю соединение с Discord. Обычно это занимает пару секунд.'
    : state.error ||
      (remote
        ? 'Проверьте адрес и ключ API, затем попробуйте снова.'
        : 'Токен сохранён. Запустите бота, чтобы открыть управление сервером.')

  return (
    <section className="panel max-w-2xl p-5 fox-rise">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[color:var(--fox-accent)]/20 bg-[#ff3052]/[0.07] text-[color:var(--fox-accent-soft)]">
          <Power className="size-4" />
        </span>
        <div>
          <h2 className="text-[13px] font-bold">{title}</h2>
          <p className="mt-1 max-w-xl text-[10.5px] leading-relaxed text-white/35">{text}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={connecting} onClick={() => api?.start()} className="fox-btn fox-btn-primary">
          {connecting ? <Loader2 className="size-3.5 fox-spin" /> : <Power className="size-3.5" />} {remote ? 'Переподключиться' : 'Запустить'}
        </button>
        {!remote && (
          <button type="button" onClick={() => api?.stop()} className="fox-btn fox-btn-ghost">
            Остановить
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (remote) {
              if (window.confirm('Отключить сервер?')) api?.clearRemoteConfig()
            } else if (window.confirm('Удалить сохранённый токен Discord?')) {
              api?.clearToken()
            }
          }}
          className="fox-btn fox-btn-ghost text-rose-200/60"
        >
          {remote ? 'Отключить сервер' : 'Удалить токен'}
        </button>
      </div>
    </section>
  )
}

function NoGuild() {
  const api = bridge()
  return (
    <section className="panel max-w-2xl p-5 fox-rise">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[color:var(--fox-accent)]/20 bg-[#ff3052]/[0.07] text-[color:var(--fox-accent-soft)]">
          <Server className="size-4" />
        </span>
        <div>
          <h2 className="text-[13px] font-bold">Бот не добавлен на сервер</h2>
          <p className="mt-1 max-w-xl text-[10.5px] leading-relaxed text-white/35">
            Добавь бота на семейный сервер через ссылку установки в Developer Portal, затем нажми «Обновить».
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => api?.openExternal('https://discord.com/developers/applications')}
          className="fox-btn fox-btn-primary"
        >
          Открыть Developer Portal
        </button>
        <button type="button" onClick={() => api?.refresh()} className="fox-btn fox-btn-ghost">
          <RefreshCw className="size-3.5" /> Обновить
        </button>
        <button type="button" onClick={() => api?.stop()} className="fox-btn fox-btn-ghost">
          Остановить
        </button>
      </div>
    </section>
  )
}

function Logs({ state }: { state: BotState }) {
  const api = bridge()
  const logs = state.logs ?? []
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [level, setLevel] = useState<'all' | 'info' | 'warn' | 'error'>('all')
  const [securityDraft, setSecurityDraft] = useState<AntiLeakConfig | null>(null)
  const [securityBusy, setSecurityBusy] = useState(false)
  const [securityNote, setSecurityNote] = useState('')

  useEffect(() => {
    let alive = true
    if (!api) return () => { alive = false }
    api
      .getAntiLeak()
      .then(result => {
        if (!alive || !result?.ok || !result.config) return
        setSecurityDraft(result.config)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [api])

  async function saveSecurity() {
    if (!api || !securityDraft) return
    setSecurityBusy(true)
    setSecurityNote('')
    try {
      const result = await api.saveAntiLeak(securityDraft)
      if (!result?.ok || !result.config) {
        setSecurityNote(result?.error || 'Не удалось сохранить')
        return
      }
      setSecurityDraft(result.config)
      setSecurityNote('Сохранено')
    } catch (caught) {
      setSecurityNote(String((caught as Error)?.message || caught))
    } finally {
      setSecurityBusy(false)
    }
  }

  const levelMeta: Record<string, { label: string; cls: string; dot: string }> = {
    info: { label: 'Информация', cls: 'border-sky-400/25 bg-sky-400/10 text-sky-300', dot: 'bg-sky-400' },
    warn: { label: 'Предупреждение', cls: 'border-amber-400/25 bg-amber-400/10 text-amber-300', dot: 'bg-amber-400' },
    error: { label: 'Ошибка', cls: 'border-rose-400/25 bg-rose-400/10 text-rose-300', dot: 'bg-rose-400' },
  }

  const catMeta: Record<string, { label: string; icon: typeof Hash; tint: string }> = {
    discord: { label: 'Бот', icon: Wifi, tint: 'text-emerald-300/90' },
    guild: { label: 'Сервер', icon: Server, tint: 'text-fuchsia-300/90' },
    message: { label: 'Сообщения', icon: Hash, tint: 'text-sky-300/90' },
    voice: { label: 'Голос', icon: Volume2, tint: 'text-violet-300/90' },
    channel: { label: 'Каналы', icon: Server, tint: 'text-amber-300/90' },
    member: { label: 'Участники', icon: Users, tint: 'text-emerald-300/90' },
    role: { label: 'Роли', icon: ShieldCheck, tint: 'text-rose-300/90' },
    ban: { label: 'Баны', icon: Ban, tint: 'text-red-300/90' },
    security: { label: 'Безопасность', icon: ShieldAlert, tint: 'text-rose-300/90' },
    application: { label: 'Анкеты', icon: ClipboardList, tint: 'text-cyan-300/90' },
    report: { label: 'Отчёты', icon: FileText, tint: 'text-orange-300/90' },
    interaction: { label: 'Действия', icon: Bot, tint: 'text-indigo-300/90' },
  }
  const cats = ['all', ...Object.keys(catMeta)]

  const filtered = logs.filter(entry => {
    if (cat !== 'all' && entry.category !== cat) return false
    if (level !== 'all' && entry.level !== level) return false
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      const hay = `${entry.message} ${entry.category} ${JSON.stringify(entry.details ?? '')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const grouped = useMemo(() => {
    const days = new Map<string, typeof filtered>()
    for (const entry of filtered) {
      const d = new Date(entry.at).toLocaleDateString('ru-RU', { day: '2-digit', month: 'long' })
      const list = days.get(d) ?? []
      list.push(entry)
      days.set(d, list)
    }
    return [...days.entries()].map(([label, entries]) => ({
      label,
      entries: [...entries].reverse(),
    })).reverse()
  }, [filtered])

  const counters = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const entry of logs) {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1
    }
    return counts
  }, [logs])

  return (
    <section className="panel p-4 fox-rise">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ScrollText className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Журнал Discord</h3>
        </div>
        <span className="text-[9px] text-white/30">{filtered.length} / {logs.length}</span>
      </div>

      {securityDraft && (
        <div className="mt-3 rounded-[11px] border border-rose-400/15 bg-rose-400/[0.03] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="size-3.5 text-rose-300/80" />
            <span className="text-[10px] font-bold">Антислив</span>
            <span className="text-[8.5px] text-white/30">серия удалений/банов/киков за окно</span>
            <button
              type="button"
              onClick={() => setSecurityDraft({ ...securityDraft, enabled: !securityDraft.enabled })}
              className={`ml-auto rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                securityDraft.enabled
                  ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200/80'
                  : 'border-white/[0.08] text-white/35'
              }`}
            >
              {securityDraft.enabled ? 'включён' : 'выключен'}
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-[8px] text-white/35">
              Окно, мин
              <input
                type="number"
                min={1}
                max={60}
                value={Math.round(securityDraft.windowSec / 60)}
                onChange={event =>
                  setSecurityDraft({
                    ...securityDraft,
                    windowSec: Math.max(1, Number(event.target.value) || 1) * 60
                  })
                }
                className="fox-input h-7 w-full font-mono text-[10px]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[8px] text-white/35">
              Кулдаун, мин
              <input
                type="number"
                min={1}
                max={1440}
                value={Math.round(securityDraft.cooldownSec / 60)}
                onChange={event =>
                  setSecurityDraft({
                    ...securityDraft,
                    cooldownSec: Math.max(1, Number(event.target.value) || 1) * 60
                  })
                }
                className="fox-input h-7 w-full font-mono text-[10px]"
              />
            </label>
            {([
              ['channelDelete', 'Удаление каналов'],
              ['roleDelete', 'Удаление ролей'],
              ['roleRemove', 'Снятие ролей'],
              ['ban', 'Баны'],
              ['kick', 'Кики'],
              ['bulkDelete', 'Масс. удаления'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex flex-col gap-1 text-[8px] text-white/35">
                {label}
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={securityDraft.thresholds[key]}
                  onChange={event =>
                    setSecurityDraft({
                      ...securityDraft,
                      thresholds: {
                        ...securityDraft.thresholds,
                        [key]: Math.max(2, Number(event.target.value) || 2)
                      }
                    })
                  }
                  className="fox-input h-7 w-full font-mono text-[10px]"
                />
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSecurityDraft({ ...securityDraft, stripRoles: !securityDraft.stripRoles })}
              className={`rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                securityDraft.stripRoles
                  ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200/80'
                  : 'border-white/[0.08] text-white/35'
              }`}
            >
              Снимать роли
            </button>
            <button
              type="button"
              onClick={() => setSecurityDraft({ ...securityDraft, kick: !securityDraft.kick })}
              className={`rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                securityDraft.kick
                  ? 'border-rose-400/30 bg-rose-400/10 text-rose-200/80'
                  : 'border-white/[0.08] text-white/35'
              }`}
            >
              Кикать
            </button>
            <button
              type="button"
              onClick={() => setSecurityDraft({ ...securityDraft, protectChannels: !securityDraft.protectChannels })}
              className={`rounded-[7px] border px-2 py-1 text-[8.5px] font-semibold ${
                securityDraft.protectChannels
                  ? 'border-sky-400/30 bg-sky-400/10 text-sky-200/80'
                  : 'border-white/[0.08] text-white/35'
              }`}
            >
              Восстанавливать каналы
            </button>
            <button
              type="button"
              onClick={() => void saveSecurity()}
              disabled={securityBusy}
              className="fox-btn fox-btn-primary ml-auto disabled:opacity-50"
            >
              {securityBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              Сохранить
            </button>
            {securityNote && <span className="text-[8.5px] text-white/40">{securityNote}</span>}
          </div>
          <div className="mt-2 text-[8px] leading-relaxed text-white/25">
            Владелец сервера и боты не учитываются. Порог — сколько действий одного человека за окно достаточно для реакции.
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute top-1/2 left-2 size-3 -translate-y-1/2 text-white/25" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Поиск по логам…"
            className="fox-input w-full pl-6 font-mono"
          />
        </div>
        {(['all', 'info', 'warn', 'error'] as const).map(item => (
          <button
            key={item}
            type="button"
            onClick={() => setLevel(item)}
            className={`fox-btn ${level === item ? 'fox-btn-primary' : 'fox-btn-ghost'}`}
          >
            {item === 'all' ? 'Все' : item}
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {cats.map(id => {
          const meta = catMeta[id]
          const Icon = meta?.icon ?? ScrollText
          const count = id === 'all' ? logs.length : counters[id] ?? 0
          return (
            <button
              key={id}
              type="button"
              onClick={() => setCat(id)}
              className={`flex items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[9px] ${
                cat === id
                  ? 'border-[color:var(--fox-accent)]/40 bg-[color:var(--fox-accent)]/10 text-white/85'
                  : 'border-white/[0.06] bg-white/[0.015] text-white/45'
              }`}
            >
              <Icon className={`size-3 ${meta?.tint ?? 'text-white/50'}`} />
              {meta?.label ?? 'Все'}
              <span className={`rounded-[5px] px-1 font-mono text-[7.5px] ${
                cat === id ? 'bg-white/10 text-white/70' : 'bg-white/[0.05] text-white/30'
              }`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-6 text-center text-[10px] text-white/30">
          Логов по фильтру нет.
        </div>
      ) : (
        <div className="mt-3 flex max-h-[calc(100vh-400px)] flex-col gap-3 overflow-y-auto pr-1">
          {grouped.map(group => (
            <div key={group.label}>
              <div className="flex items-center gap-2 px-0.5 pb-1.5">
                <CalendarDays className="size-3 text-white/25" />
                <span className="text-[9px] font-bold tracking-[0.14em] text-white/35 uppercase">{group.label}</span>
                <span className="h-px flex-1 bg-white/[0.06]" />
                <span className="font-mono text-[8px] text-white/25">{group.entries.length}</span>
              </div>
              <div className="flex flex-col gap-1">
                {group.entries.map(entry => {
                  const meta = catMeta[entry.category]
                  const Icon = meta?.icon ?? ScrollText
                  const lv = levelMeta[entry.level]
                  return (
                    <div
                      key={`${entry.at}-${entry.category}-${entry.message}`}
                      className="group flex items-start gap-2.5 rounded-[9px] border border-white/[0.05] bg-white/[0.015] px-2.5 py-2 transition-colors hover:border-white/[0.1] hover:bg-white/[0.03]"
                    >
                      <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-[7px] border ${
                        entry.level === 'error'
                          ? 'border-rose-400/20 bg-rose-400/[0.08]'
                          : entry.level === 'warn'
                            ? 'border-amber-400/20 bg-amber-400/[0.08]'
                            : 'border-white/[0.06] bg-white/[0.02]'
                      } ${meta?.tint ?? 'text-white/35'}`}>
                        <Icon className="size-3" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-[8.5px] text-white/25">
                            {new Date(entry.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                          {lv && (
                            <span className={`inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-px font-mono text-[7.5px] font-bold uppercase ${lv.cls}`}>
                              <span className={`size-1 rounded-full ${lv.dot}`} />
                              {lv.label}
                            </span>
                          )}
                          <span className={`font-mono text-[8.5px] ${meta?.tint ?? 'text-white/40'}`}>
                            {meta?.label ?? entry.category}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[9.5px] leading-snug break-words text-white/80">{entry.message}</div>
                        {entry.details && (
                          <div className="mt-0.5 font-mono text-[8.5px] break-all text-white/35">
                            {typeof entry.details === 'string' ? entry.details : JSON.stringify(entry.details)}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function Overview({ guild, state, onTab }: { guild: GuildData; state: BotState; onTab: (tab: Tab) => void }) {
  const owner = guild.members.find(member => member.id === guild.ownerId)
  const channelCount = guild.channels.filter(channel => channel.type !== 'category').length
  const pendingCount = state.applications?.filter(application => application.status === 'pending').length || 0
  const weekReports = (state.reports || []).filter(report => Date.now() - new Date(report.createdAt).getTime() < 7 * 86_400_000)
  const premiumTotal = (state as unknown as { premiums?: { total?: number } })?.premiums?.total ?? 0
  const recent = [...guild.members]
    .filter(member => Boolean(member.joinedAt) && !member.isBot)
    .sort((a, b) => String(b.joinedAt).localeCompare(String(a.joinedAt)))
    .slice(0, 6)

  const kpis = [
    { label: 'Участники', value: String(guild.memberCount), caption: `${guild.cachedMembers} загружено`, icon: Users, accent: '#8b7bff' },
    { label: 'Роли', value: String(guild.roles.length), caption: 'иерархия и права', icon: ShieldCheck, accent: '#ff3052' },
    { label: 'Каналы', value: String(channelCount), caption: 'текст и голос', icon: Hash, accent: '#39e6d0' },
    { label: 'Анкеты', value: String(pendingCount), caption: pendingCount ? 'ждут решения' : 'очередь пуста', icon: ClipboardList, accent: '#f5a524' }
  ]

  const quick = [
    ['points', 'Баллы недели', Award],
    ['calc', 'Калькулятор', Calculator],
    ['reports', 'Отчёты', FileText],
    ['applications', 'Анкеты', ClipboardList],
    ['premiums', 'Премии', Wallet],
    ['support', 'Обращения', AlertTriangle],
    ['logs', 'Логи', ScrollText]
  ] as const

  const facts = [
    ['Создан', fmtDate(guild.createdAt)],
    ['Владелец', owner ? owner.displayName : `ID ${guild.ownerId}`],
    ['Роли', String(guild.roles.length)],
    ['Каналы', String(channelCount)],
    ['Отчётов за неделю', String(weekReports.length)]
  ]

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="bento">
        <section className="bento-tile bento-hero">
          <div className="bento-glow" />
          <div className="relative flex items-center gap-4">
            {guild.icon ? (
              <img src={guild.icon} alt="" className="size-14 shrink-0 rounded-2xl border border-white/10 object-cover" />
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#ff3052]/25 to-[#8b7bff]/20 text-[16px] font-black text-white">
                {initials(guild.name)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="kpi-label">Сервер</div>
              <h2 className="mt-1 truncate text-[20px] leading-tight font-bold tracking-tight">{guild.name}</h2>
              <p className="mt-1 line-clamp-2 text-[9.5px] leading-relaxed text-white/35">
                {guild.description || 'Описание сервера не задано.'}
              </p>
            </div>
            <span className="hidden shrink-0 rounded-lg border border-white/10 bg-black/30 px-2 py-1 font-mono text-[8px] text-white/35 sm:block">
              ID {guild.id}
            </span>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-white/[0.06] bg-white/[0.06] sm:grid-cols-5">
            {facts.map(([label, value]) => (
              <div key={label} className="bg-[#12131c] px-3 py-2.5">
                <div className="text-[7px] tracking-[0.14em] text-white/30 uppercase">{label}</div>
                <div className="mt-1 truncate text-[10px] font-semibold text-white/70">{value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="bento-tile bento-side flex flex-col">
          <div className="flex items-center gap-2">
            <span className={`size-1.5 rounded-full ${state.ready ? 'bg-emerald-400' : 'bg-amber-300'}`} />
            <h3 className="text-[11px] font-bold">Бот</h3>
            <span className="ml-auto rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[8px] font-semibold text-white/45">
              {state.ready ? 'в сети' : 'офлайн'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              ['Имя', state.bot?.name ?? '—'],
              ['ID', state.bot?.id ?? '—'],
              ['Режим', 'Удалённый'],
              ['Сервер', String(state.guilds?.length ?? 1)]
            ].map(([label, value]) => (
              <div key={label} className="rounded-[10px] border border-white/[0.05] bg-white/[0.02] px-3 py-2">
                <div className="text-[7px] tracking-[0.14em] text-white/30 uppercase">{label}</div>
                <div className="mt-0.5 truncate font-mono text-[9.5px] text-white/70">{value}</div>
              </div>
            ))}
          </div>
          <div className="mt-auto pt-3 text-[8.5px] leading-relaxed text-white/30">
            Бот работает на сервере отдельно от приложения: пересборка интерфейса его не затрагивает.
          </div>
        </section>

        {kpis.map(item => {
          const Icon = item.icon
          return (
            <section key={item.label} className="bento-tile bento-kpi">
              <div className="flex items-start justify-between">
                <div>
                  <div className="kpi-label">{item.label}</div>
                  <div className="kpi-value mt-2">{item.value}</div>
                </div>
                <span
                  className="grid size-8 place-items-center rounded-[10px] border"
                  style={{ borderColor: `${item.accent}35`, background: `${item.accent}14`, color: item.accent }}
                >
                  <Icon className="size-3.5" />
                </span>
              </div>
              <div className="mt-2 text-[8.5px] text-white/30">{item.caption}</div>
            </section>
          )
        })}
      </div>

      <section className="bento-tile">
        <div className="flex items-center gap-2">
          <h3 className="text-[11px] font-bold">Быстрый доступ</h3>
          <span className="text-[8.5px] text-white/30">частые разделы в один клик</span>
          {premiumTotal > 0 && (
            <span className="ml-auto font-mono text-[9px] text-emerald-300/80">премии: {premiumTotal}</span>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {quick.map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => onTab(id)} className="quick-chip">
              <Icon className="size-3 text-[color:var(--fox-accent-soft)]" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="panel overflow-hidden">
          <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
            <div>
              <h3 className="text-[12px] font-bold">Недавно вступили</h3>
              <p className="mt-0.5 text-[9px] text-white/35">Последние участники сервера</p>
            </div>
            <button
              type="button"
              onClick={() => onTab('members')}
              className="fox-btn fox-btn-ghost ml-auto px-2.5 py-1.5 text-[9px]"
            >
              Все участники <ChevronRight className="size-3" />
            </button>
          </div>
          <div className="grid gap-1.5 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {recent.map(member => (
              <div
                key={member.id}
                className="flex items-center gap-2.5 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2"
              >
                {member.avatar ? (
                  <img src={member.avatar} alt="" className="size-7 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#ff3052]/[0.09] text-[9px] font-bold text-[#ffb3c2]">
                    {initials(member.displayName)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[10px] font-semibold text-white/65">{member.displayName}</span>
                  <span className="block truncate text-[8px] text-white/30">@{member.username}</span>
                </span>
                <span className="ml-auto shrink-0 text-[8px] text-white/30">{fmtDate(member.joinedAt)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function MembersTab({
  guild,
  roleMap,
  onRoles,
}: {
  guild: GuildData
  roleMap: Map<string, GuildRole>
  onRoles: (id: string) => void
}) {
  const api = bridge()
  const [query, setQuery] = useState('')
  const members = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return guild.members
    return guild.members.filter(
      member =>
        member.displayName.toLowerCase().includes(q) ||
        member.username.toLowerCase().includes(q) ||
        member.id.includes(q)
    )
  }, [guild.members, query])

  return (
    <section className="panel overflow-hidden fox-rise">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <div>
          <h2 className="text-[12px] font-bold">Участники</h2>
          <p className="mt-0.5 text-[9px] text-white/35">
            {guild.memberCount} на сервере · {guild.cachedMembers} загружено
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/35" />
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Имя, ник или ID"
              className="fox-input py-2 pl-8"
            />
          </div>
          <button type="button" onClick={() => api?.refresh()} title="Обновить состав" className="fox-icon-btn">
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </div>

      {guild.cachedMembers < guild.memberCount && (
        <div className="border-b border-amber-400/10 bg-amber-400/[0.03] px-4 py-1.5 text-[8.5px] text-amber-200/45">
          Загружено {guild.cachedMembers} из {guild.memberCount}. Нажми «Обновить», если кого-то не видно.
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="data-table w-full table-fixed text-left">
          <colgroup>
            <col className="w-[40%]" />
            <col className="w-[38%]" />
            <col className="w-[13%]" />
            <col className="w-[9%]" />
          </colgroup>
          <thead className="bg-white/[0.018]">
            <tr>
              <th className="px-4 py-2.5">Участник</th>
              <th className="px-3 py-2.5">Роли</th>
              <th className="px-3 py-2.5">Вступил</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {members.map(member => {
              const roles = member.roles.map(id => roleMap.get(id)).filter(Boolean) as GuildRole[]
              return (
                <tr key={member.id}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {member.avatar ? (
                        <img src={member.avatar} alt="" className="size-7 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#ff3052]/[0.09] text-[9px] font-bold text-[#ffb3c2]">
                          {initials(member.displayName)}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[10.5px] font-semibold text-white/70">{member.displayName}</span>
                          {member.isBot && (
                            <span className="rounded border border-[color:var(--fox-accent)]/25 px-1 text-[6.5px] font-bold text-[#ff9db0]/60">
                              BOT
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[8.5px] text-white/30">
                          @{member.username} · {member.id}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex max-w-72 flex-wrap gap-1">
                      {roles.slice(0, 3).map(role => (
                        <span
                          key={role.id}
                          title={role.name}
                          style={roleStyle(role.color)}
                          className="inline-block max-w-[150px] truncate rounded border px-1.5 py-0.5 text-[8px] font-semibold"
                        >
                          {role.name}
                        </span>
                      ))}
                      {roles.length > 3 && (
                        <span className="rounded border border-white/[0.08] px-1.5 py-0.5 text-[8px] text-white/35">
                          +{roles.length - 3}
                        </span>
                      )}
                      {!roles.length && <span className="text-[9px] text-white/25">—</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[9px] text-white/30">{fmtDate(member.joinedAt)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onRoles(member.id)}
                      className="rounded-md border border-[color:var(--fox-line)] px-2 py-1 text-[9px] font-semibold text-white/40 transition hover:border-[#ff3052]/40 hover:text-white"
                    >
                      Роли
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!members.length && <div className="px-4 py-9 text-center text-[10px] text-white/35">Никого не найдено</div>}
      </div>
    </section>
  )
}

function RolesTab({ guild }: { guild: GuildData }) {
  const [query, setQuery] = useState('')
  const roles = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return guild.roles
    return guild.roles.filter(role => role.name.toLowerCase().includes(q))
  }, [guild.roles, query])

  return (
    <section className="panel overflow-hidden fox-rise">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <div>
          <h2 className="text-[12px] font-bold">Роли</h2>
          <p className="mt-0.5 text-[9px] text-white/35">{guild.roles.length} на сервере</p>
        </div>
        <div className="relative ml-auto w-64">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-white/35" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Поиск роли"
            className="fox-input py-2 pl-8"
          />
        </div>
      </div>

      <div className="grid items-start gap-1.5 p-3 sm:grid-cols-2">
        {roles.map(role => (
          <div
            key={role.id}
            className="flex items-center gap-2.5 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5"
          >
            <span className="size-2 shrink-0 rounded-full" style={{ background: roleStyle(role.color).borderColor }} />
            <span className="min-w-0 flex-1 truncate text-[10.5px] font-semibold text-white/65">{role.name}</span>
            {role.managed && <span className="text-[7px] tracking-wide text-[#ff9db0]/40 uppercase">managed</span>}
            <span className="font-mono text-[8px] text-white/25">#{role.position}</span>
          </div>
        ))}
      </div>
      {!roles.length && <div className="px-4 pb-8 text-center text-[10px] text-white/35">Роли не найдены</div>}
      <p className="border-t border-white/5 px-4 py-2 text-[8.5px] text-white/30">
        Роли выше роли бота изменить нельзя. Роли интеграций отмечены managed.
      </p>
    </section>
  )
}

function ChannelsTab({ guild }: { guild: GuildData }) {
  const groups = useMemo(() => {
    const map = new Map<string, GuildChannel[]>()
    for (const channel of guild.channels) {
      if (channel.type === 'category') continue
      const key = channel.category || 'Без категории'
      if (!map.has(key)) map.set(key, [])
      map.get(key)?.push(channel)
    }
    return [...map.entries()]
  }, [guild.channels])

  const total = guild.channels.filter(channel => channel.type !== 'category').length

  return (
    <section className="panel overflow-hidden fox-rise">
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <div>
          <h2 className="text-[12px] font-bold">Каналы</h2>
          <p className="mt-0.5 text-[9px] text-white/35">{total} текстовых и голосовых</p>
        </div>
      </div>

      <div className="grid items-start gap-2 p-3 md:grid-cols-2">
        {groups.map(([category, channels]) => (
          <div key={category} className="rounded-[11px] border border-white/[0.06] bg-white/[0.015]">
            <div className="flex items-center gap-1.5 border-b border-white/5 px-3 py-2">
              <ChevronRight className="size-3 text-[color:var(--fox-accent)]/60" />
              <span className="truncate text-[9px] font-semibold tracking-[0.08em] text-white/35 uppercase">
                {category}
              </span>
              <span className="ml-auto font-mono text-[8px] text-white/25">{channels.length}</span>
            </div>
            <div className="p-1">
              {channels.map(channel => (
                <div
                  key={channel.id}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10px] text-white/45 transition hover:bg-white/[0.025]"
                >
                  {channel.type === 'voice' ? (
                    <Volume2 className="size-3.5 shrink-0 text-[#ff9db0]/45" />
                  ) : (
                    <Hash className="size-3.5 shrink-0 text-white/30" />
                  )}
                  <span className="truncate">{channel.name}</span>
                  <span className="ml-auto text-[7px] tracking-[0.1em] text-white/25 uppercase">
                    {channel.type === 'voice' ? 'голос' : 'текст'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!groups.length && <div className="px-4 pb-8 text-center text-[10px] text-white/35">Каналы не найдены</div>}
    </section>
  )
}

function MemberRoles({
  guild,
  member,
  onClose,
}: {
  guild: GuildData
  member: GuildMember
  onClose: () => void
}) {
  const api = bridge()
  const [local, setLocal] = useState<Set<string>>(() => new Set(member.roles))
  const [busy, setBusy] = useState('')

  useEffect(() => {
    setLocal(new Set(member.roles))
  }, [member.roles])

  const toggle = (role: GuildRole) => {
    if (role.managed || busy) return
    const has = local.has(role.id)
    setBusy(role.id)
    setLocal(current => {
      const next = new Set(current)
      if (has) next.delete(role.id)
      else next.add(role.id)
      return next
    })
    api
      ?.toggleRole({ guildId: guild.id, memberId: member.id, roleId: role.id, add: !has })
      .finally(() => window.setTimeout(() => setBusy(''), 600))
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fox-pop w-full max-w-[520px] overflow-hidden rounded-[18px] border border-[color:var(--fox-line)] bg-[color:var(--fox-panel)] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          {member.avatar ? (
            <img src={member.avatar} alt="" className="size-9 rounded-[10px] object-cover" />
          ) : (
            <span className="grid size-9 place-items-center rounded-[10px] bg-[#ff3052]/[0.09] text-[11px] font-bold text-[#ffb3c2]">
              {initials(member.displayName)}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-[12.5px] font-bold">{member.displayName}</h2>
            <p className="truncate text-[8.5px] text-white/35">
              @{member.username} · {member.id}
            </p>
          </div>
          <button type="button" onClick={onClose} className="fox-icon-btn ml-auto size-7">
            <X className="size-3.5" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-3">
          <div className="mb-2 px-1 text-[7.5px] font-semibold tracking-[0.16em] text-white/30 uppercase">
            Роли на сервере
          </div>
          <div className="flex flex-col gap-1">
            {guild.roles.map(role => {
              const has = local.has(role.id)
              return (
                <button
                  key={role.id}
                  type="button"
                  disabled={role.managed || Boolean(busy)}
                  onClick={() => toggle(role)}
                  className={`flex items-center gap-2.5 rounded-[10px] border px-3 py-2 text-left transition disabled:opacity-40 ${
                    has
                      ? 'border-[#ff3052]/40 bg-[#ff3052]/[0.07]'
                      : 'border-white/[0.06] bg-white/[0.012] hover:border-white/15'
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ background: roleStyle(role.color).borderColor }} />
                  <span className="min-w-0 flex-1 truncate text-[10.5px] font-semibold text-white/65">{role.name}</span>
                  {busy === role.id ? (
                    <Loader2 className="size-3.5 fox-spin text-[color:var(--fox-accent)]" />
                  ) : has ? (
                    <Check className="size-3.5 text-[color:var(--fox-accent)]" />
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-white/[0.08] px-4 py-3">
          <button type="button" onClick={onClose} className="fox-btn fox-btn-ghost">
            Готово
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const api = bridge()
  const [state, setState] = useState<BotState>(EMPTY_STATE)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('overview')
  const prevTab = useRef<Tab>(tab)
  useEffect(() => {
    if (prevTab.current !== tab) {
      prevTab.current = tab
      playTabSound()
    }
  }, [tab])
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(open => !open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!api) {
      setLoading(false)
      setNotice('Мост Electron не подключён. Запустите приложение через FoxBot Launcher.')
      return
    }
    let alive = true
    api.status().then(next => {
      if (!alive) return
      setState(next)
      setLoading(false)
    })
    const offState = api.onState(next => {
      if (!alive) return
      setState(next)
      setLoading(false)
    })
    const offError = api.onError(message => {
      if (!alive) return
      setNotice(message)
      window.setTimeout(() => setNotice(''), 5000)
    })
    return () => {
      alive = false
      offState()
      offError()
    }
  }, [api])

  useEffect(() => {
    setSelectedMemberId(null)
    setTab('overview')
  }, [state.guildId])

  useEffect(() => {
    if (!api) return
    let alive = true
    api
      .status()
      .then(next => {
        if (alive && next) setState(next)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [tab, api])

  const guild = state.guild
  const roleMap = useMemo(() => new Map((guild?.roles ?? []).map(role => [role.id, role])), [guild?.roles])
  const selectedMember = guild?.members.find(member => member.id === selectedMemberId) ?? null
  const showSetup = !state.configured
  const activeMeta = NAV.find(item => item.id === tab) ?? NAV[0]
  const title = showSetup ? 'Настройка' : !state.ready ? 'Подключение' : activeMeta.label
  const hint = showSetup
    ? 'Токен бота и первый запуск'
    : !state.ready
      ? 'Проверьте токен и интенты в Developer Portal'
      : activeMeta.hint

  async function dismissWarnings() {
    await api?.clearAntiLeakWarnings()
    const next = await api?.status()
    if (next) setState(next)
  }

  return (
    <div className="app-bg flex h-screen flex-col overflow-hidden">
      <TitleBar state={state} />
      <GameBar state={state} tab={tab} onTab={setTab} onPalette={() => setPaletteOpen(true)} />
      <div className="relative z-10 flex min-h-0 flex-1">
        <div className="mj-shell flex min-w-0 flex-1 flex-col">
          <main className="relative min-h-0 flex-1 overflow-y-auto">
            <div className="relative mx-auto w-full max-w-[1220px] px-6 py-5">
              <div className="mj-page-head">
                <h1>{title}</h1>
                <p>{hint}</p>
              </div>
              {state.warnings && state.warnings.length > 0 && (
                <div className="mb-3 flex items-start gap-2 rounded-[11px] border border-rose-400/30 bg-rose-500/[0.08] px-3 py-2.5 text-[9.5px] text-rose-100/85">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">Антислив: {state.warnings[0].actorName}</div>
                    <div className="mt-0.5 text-rose-200/70">
                      {state.warnings[0].typeLabel} — {state.warnings[0].count} за{' '}
                      {Math.round(state.warnings[0].windowSec / 60)} мин.
                      {state.warnings[0].stripRoles ? ' Роли сняты.' : ''}
                      {state.warnings[0].kick ? ' Пользователь кикнут.' : ''}
                      {state.warnings.length > 1 ? ` Ещё предупреждений: ${state.warnings.length - 1}.` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void dismissWarnings()}
                    className="fox-btn fox-btn-ghost shrink-0"
                  >
                    Понятно
                  </button>
                </div>
              )}
              {notice && (
                <div className="mb-3 flex items-start gap-2 rounded-[11px] border border-amber-400/20 bg-amber-400/[0.04] px-3 py-2.5 text-[9.5px] text-amber-200/70">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {notice}
                </div>
              )}

              {loading ? (
                <section className="panel flex items-center justify-center gap-2 p-12 text-[10px] text-white/30">
                  <Loader2 className="size-4 fox-spin text-[color:var(--fox-accent)]" /> Проверяю бота…
                </section>
              ) : showSetup ? (
                <Setup state={state} />
              ) : !state.running || !state.ready ? (
                <OfflineCard state={state} />
              ) : !guild ? (
                <NoGuild />
              ) : (
                <div key={tab} className="fox-tab">
                  <Suspense fallback={<TabLoading />}>
                    {tab === 'overview' && <Overview guild={guild} state={state} onTab={setTab} />}
                  {tab === 'members' && <MembersTab guild={guild} roleMap={roleMap} onRoles={setSelectedMemberId} />}
                  {tab === 'roles' && <RolesTab guild={guild} />}
                  {tab === 'channels' && <ChannelsTab guild={guild} />}
                  {tab === 'applications' && <Applications state={state} guild={guild} />}
                  {tab === 'reports' && <Reports state={state} />}
                  {tab === 'hires' && <Hires guild={guild} />}
                  {tab === 'departments' && <Departments guild={guild} />}
                  {tab === 'promotions' && <Promotions guild={guild} />}
                  {tab === 'announcements' && <Announcements state={state} guild={guild} />}
                  {tab === 'statistics' && <Statistics guild={guild} />}
                  {tab === 'points' && <Points state={state} guild={guild} />}
                  {tab === 'calc' && <Calc />}
                  {tab === 'activity' && <ActivityPage guild={guild} />}
                  {tab === 'premiums' && <Premiums />}
                  {tab === 'exchange' && <Exchange />}
                  {tab === 'design' && <Design />}
                  {tab === 'support' && <Support guild={guild} />}
                    {tab === 'logs' && <Logs state={state} />}
                  </Suspense>
                </div>
              )}
            </div>
          </main>
        </div>
        <ActivityDock state={state} onTab={setTab} />
      </div>

      {selectedMember && guild && (
        <MemberRoles guild={guild} member={selectedMember} onClose={() => setSelectedMemberId(null)} />
      )}
      <CommandPalette
        open={paletteOpen}
        current={tab}
        ready={state.ready}
        onClose={() => setPaletteOpen(false)}
        onPick={next => setTab(next)}
      />
    </div>
  )
}
