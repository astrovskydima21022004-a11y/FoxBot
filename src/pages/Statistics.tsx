import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Award,
  BarChart3,
  Clock,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Trophy,
  Volume2,
  X,
} from 'lucide-react'
import { bridge, type GuildData, type StatsPayload, type StatsUser } from '../types'

type Period = 'week' | 'month' | 'all'
type Metric = 'messages' | 'voice'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'all', label: 'Всё время' },
]

function fmtNumber(value: number) {
  return Number(value || 0).toLocaleString('ru-RU')
}

function fmtDuration(ms: number) {
  const value = Math.max(0, Number(ms) || 0)
  if (value < 60_000) return value > 0 ? '< 1 мин' : '0 мин'
  const totalMin = Math.round(value / 60_000)
  const hours = Math.floor(totalMin / 60)
  const minutes = totalMin % 60
  if (hours <= 0) return `${minutes} мин`
  if (minutes === 0) return `${hours} ч`
  return `${hours} ч ${minutes} мин`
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

function medal(index: number) {
  if (index === 0) return '🥇'
  if (index === 1) return '🥈'
  if (index === 2) return '🥉'
  return `#${index + 1}`
}

export default function Statistics({ guild }: { guild: GuildData }) {
  const api = bridge()
  const [data, setData] = useState<StatsPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('week')
  const [metric, setMetric] = useState<Metric>('messages')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [nowTick, setNowTick] = useState(() => Date.now())

  const load = useCallback(async (silent = false) => {
    if (!api) {
      setError('Мост приложения недоступен')
      return
    }
    if (!silent) setLoading(true)
    setError(null)
    try {
      const result = await api.getStats()
      if (!result?.ok) {
        setError(result?.error || 'Не удалось загрузить статистику')
        setData({ ok: false, users: [], activeVoice: 0, updatedAt: Date.now() })
        return
      }
      setData(result)
    } catch (caught) {
      setError(String((caught as Error)?.message || caught))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = setInterval(() => void load(true), 10_000)
    return () => clearInterval(timer)
  }, [load])

  const memberMap = useMemo(() => new Map(guild.members.map(member => [member.id, member])), [guild])
  const users = data?.users ?? []

  const activeMap = useMemo(
    () => new Map((data?.activeSessions ?? []).map(session => [session.userId, session.at])),
    [data]
  )

  const liveVoicePeriod = useCallback(
    (user: StatsUser, target: Period) => {
      let ms = user.voice[target]
      if (activeMap.has(user.userId)) {
        ms += Math.max(0, nowTick - (data?.updatedAt || nowTick))
      }
      return ms
    },
    [activeMap, nowTick, data]
  )

  const valueOf = useCallback(
    (user: StatsUser) => (metric === 'messages' ? user.messages[period] : liveVoicePeriod(user, period)),
    [metric, period, liveVoicePeriod]
  )

  const top = useMemo(() => {
    return [...users]
      .filter(user => valueOf(user) > 0)
      .sort((a, b) => valueOf(b) - valueOf(a))
      .slice(0, 12)
  }, [users, valueOf])

  const totalMetric = useMemo(
    () => users.reduce((sum, user) => sum + valueOf(user), 0),
    [users, valueOf]
  )

  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    return (
      users.find(user => user.name.toLowerCase().includes(q)) ||
      users.find(user => user.userId === q) ||
      null
    )
  }, [users, query])

  const profile = useMemo(() => {
    if (found) return found
    if (selected) return users.find(user => user.userId === selected) || null
    return null
  }, [found, selected, users])

  const maxValue = top.length ? valueOf(top[0]) : 1

  const pointsEvents = useMemo(
    () => [...(data?.points?.events ?? [])].sort((a, b) => b.points[period] - a.points[period]),
    [data, period]
  )
  const pointsUsers = useMemo(
    () =>
      [...(data?.points?.users ?? [])]
        .sort((a, b) => b.points[period] - a.points[period])
        .slice(0, 20),
    [data, period]
  )
  const pointsTotal = data?.points?.total?.[period] ?? 0
  const pointsReports = pointsEvents.reduce((sum, item) => sum + (item.count[period] || 0), 0)
  const pointsMax = pointsEvents.length ? Math.max(1, ...pointsEvents.map(item => item.points[period])) : 1

  function renderValue(user: StatsUser) {
    return metric === 'messages' ? fmtNumber(user.messages[period]) : fmtDuration(liveVoicePeriod(user, period))
  }

  function avatarOf(userId: string) {
    return memberMap.get(userId)?.avatar || null
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-3.5 text-[color:var(--fox-accent)]" />
          <h3 className="text-[12px] font-bold">Статистика</h3>
        </div>
        <span className="text-[9px] text-white/30">
          {data?.updatedAt ? `обновлено ${new Date(data.updatedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}` : 'нет данных'}
          {data?.activeVoice ? ` · в голосе сейчас: ${data.activeVoice}` : ''}
        </span>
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

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
          {([
            { id: 'messages', label: 'Сообщения', icon: MessageSquare },
            { id: 'voice', label: 'Голос', icon: Volume2 },
          ] as const).map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMetric(item.id)}
                className={`flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                  metric === item.id ? 'bg-[color:var(--fox-accent)]/15 text-white/90' : 'text-white/40 hover:text-white/70'
                }`}
              >
                <Icon className="size-3" />
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1 rounded-[9px] border border-white/[0.08] bg-white/[0.02] p-0.5">
          {PERIODS.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`rounded-[7px] px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                period === item.id ? 'bg-[color:var(--fox-accent)]/15 text-white/90' : 'text-white/40 hover:text-white/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <span className="ml-auto font-mono text-[9px] text-white/30">
          всего: {metric === 'messages' ? fmtNumber(totalMetric) : fmtDuration(totalMetric)}
        </span>
      </div>

      {error && (
        <div className="rounded-[9px] border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-[10px] text-rose-200/80">
          {error}
        </div>
      )}

      <section className="panel p-4">
        <div className="flex flex-wrap items-start gap-2">
          <Award className="mt-0.5 size-4 text-amber-300/80" />
          <div className="min-w-0">
            <h4 className="text-[11px] font-bold">
              Баллы за {period === 'week' ? 'неделю' : period === 'month' ? 'месяц' : 'всё время'}
            </h4>
            <div className="text-[8.5px] text-white/30">
              по отчётам о событиях · {fmtNumber(pointsReports)} отч.
            </div>
          </div>
          <div className="ml-auto text-right">
            <div className="font-mono text-[22px] leading-none font-bold text-amber-200/90">
              {fmtNumber(pointsTotal)}
            </div>
            <div className="mt-0.5 text-[8px] text-white/30">баллов</div>
          </div>
        </div>

        <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="flex max-h-[250px] flex-col gap-1 overflow-y-auto pr-1">
            {!pointsEvents.length && (
              <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-5 text-center text-[10px] text-white/35">
                Отчётов с баллами за этот период нет.
              </div>
            )}
            {pointsEvents.map(item => (
              <div key={item.key} className="rounded-[8px] border border-white/[0.05] bg-white/[0.012] px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[9.5px] text-white/70">{item.label}</span>
                  <span className="shrink-0 font-mono text-[10px] font-bold text-amber-200/90">
                    {fmtNumber(item.points[period])}
                  </span>
                  <span className="w-9 shrink-0 text-right font-mono text-[8px] text-white/25">
                    ×{item.count[period]}
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-[color:var(--fox-accent)]/60"
                    style={{ width: `${Math.round((item.points[period] / pointsMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex max-h-[250px] flex-col gap-0.5 overflow-y-auto pr-1">
            <div className="px-1 pb-1 text-[8px] font-semibold tracking-[0.14em] text-white/30 uppercase">
              Топ по баллам
            </div>
            {!pointsUsers.length && <div className="px-1 text-[9px] text-white/30">—</div>}
            {pointsUsers.map((user, index) => (
              <div
                key={`${user.userId}-${user.name}`}
                className="flex items-center gap-2 rounded-[8px] px-1.5 py-1 transition-colors hover:bg-white/[0.03]"
              >
                <span className="w-5 shrink-0 text-[8px] text-white/30">{medal(index)}</span>
                <span className="min-w-0 flex-1 truncate text-[9.5px] text-white/75">{user.name}</span>
                <span className="shrink-0 font-mono text-[9.5px] text-amber-200/80">
                  {fmtNumber(user.points[period])}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2 text-[8px] leading-relaxed text-white/25">
          ГМП считается по минимуму — 10 баллов. События без расценки в подсчёт не входят.
        </div>
      </section>

      <div className="grid gap-2.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section className="panel p-4">
          <div className="flex items-center gap-2">
            <Trophy className="size-3.5 text-amber-300/80" />
            <h4 className="text-[11px] font-bold">Топ · {metric === 'messages' ? 'сообщения' : 'время в голосе'}</h4>
            <span className="ml-auto text-[9px] text-white/30">{PERIODS.find(item => item.id === period)?.label}</span>
          </div>

          {loading && !top.length ? (
            <div className="mt-4 flex items-center justify-center gap-2 py-8 text-[10px] text-white/40">
              <Loader2 className="size-4 animate-spin" /> Загружаю…
            </div>
          ) : !top.length ? (
            <div className="mt-4 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-8 text-center text-[10px] text-white/35">
              Пока нет данных за этот период. Статистика начнёт собираться после запуска бота с новой версией.
            </div>
          ) : (
            <div className="fox-stagger mt-3 flex flex-col gap-1">
              {top.map((user, index) => {
                const avatar = avatarOf(user.userId)
                const isSelected = profile?.userId === user.userId
                const width = Math.max(4, Math.round((valueOf(user) / Math.max(1, maxValue)) * 100))
                return (
                  <button
                    key={user.userId}
                    type="button"
                    onClick={() => {
                      setSelected(user.userId)
                      setQuery('')
                    }}
                    className={`group flex items-center gap-2.5 rounded-[9px] border px-2.5 py-1.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[color:var(--fox-accent)]/35 bg-[color:var(--fox-accent)]/[0.07]'
                        : 'border-white/[0.05] bg-white/[0.015] hover:border-white/[0.12] hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className={`w-6 shrink-0 text-center text-[10px] ${index < 3 ? 'text-[12px]' : 'font-mono text-white/30'}`}>
                      {medal(index)}
                    </span>
                    {avatar ? (
                      <img src={avatar} alt="" className="size-6 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[8px] font-bold text-white/50">
                        {initials(user.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-[10.5px] font-semibold text-white/85">{user.name}</span>
                        <span className="ml-auto shrink-0 font-mono text-[10px] text-white/60">{renderValue(user)}</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#ff3052]/70 to-[#ff7a9c]/80"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className="panel p-4">
          <div className="flex items-center gap-2">
            <Clock className="size-3.5 text-[color:var(--fox-accent)]" />
            <h4 className="text-[11px] font-bold">Карточка участника</h4>
          </div>

          <div className="relative mt-2.5">
            <Search className="absolute top-1/2 left-2 size-3 -translate-y-1/2 text-white/25" />
            <input
              value={query}
              onChange={event => {
                setQuery(event.target.value)
                setSelected(null)
              }}
              placeholder="Найти участника по имени…"
              className="fox-input w-full pl-6 font-mono text-[11px]"
            />
            {(query || selected) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setSelected(null)
                }}
                className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 place-items-center rounded text-white/35 hover:text-white/70"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          {query.trim() && !found && (
            <div className="mt-2 rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-2 text-[10px] text-white/35">
              Никого не нашёл по запросу «{query.trim()}».
            </div>
          )}

          {profile ? (
            <div className="mt-3 flex flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                {avatarOf(profile.userId) ? (
                  <img src={avatarOf(profile.userId) || ''} alt="" className="size-10 rounded-full object-cover" />
                ) : (
                  <span className="grid size-10 place-items-center rounded-full bg-[#ff3052]/15 text-[12px] font-bold text-[#ffb3c2]">
                    {initials(profile.name)}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-bold text-white/90">{profile.name}</div>
                  <div className="font-mono text-[8.5px] text-white/30">ID {profile.userId}</div>
                </div>
              </div>

              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-2.5">
                <div className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.12em] text-white/40 uppercase">
                  <MessageSquare className="size-3" /> Сообщения
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {PERIODS.map(item => (
                    <div key={item.id} className="rounded-[7px] bg-white/[0.03] px-1.5 py-1 text-center">
                      <div className="font-mono text-[12px] font-bold text-white/85">{fmtNumber(profile.messages[item.id])}</div>
                      <div className="text-[8px] text-white/35">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.015] p-2.5">
                <div className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.12em] text-white/40 uppercase">
                  <Volume2 className="size-3" /> Время в голосе
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {PERIODS.map(item => (
                    <div key={item.id} className="rounded-[7px] bg-white/[0.03] px-1.5 py-1 text-center">
                      <div className="font-mono text-[11px] font-bold text-white/85">{fmtDuration(liveVoicePeriod(profile, item.id))}</div>
                      <div className="text-[8px] text-white/35">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            !query.trim() && (
              <div className="mt-3 rounded-[11px] border border-white/[0.06] bg-white/[0.015] px-3 py-8 text-center text-[10px] leading-relaxed text-white/35">
                Введите имя участника или нажмите на строку в топе —
                покажу его сообщения и время в голосе за неделю, месяц и всё время.
              </div>
            )
          )}
        </section>
      </div>
    </div>
  )
}
