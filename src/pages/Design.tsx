import { useCallback, useEffect, useState } from 'react'
import { Loader2, Palette, RefreshCw } from 'lucide-react'
import { bridge, type DesignPanel } from '../types'

const PANELS: Array<{ id: string; label: string }> = [
  { id: 'apply', label: 'Анкеты кандидатов' },
  { id: 'reports', label: 'Отчёты о событиях' },
  { id: 'departments', label: 'Отделы' },
  { id: 'hires', label: 'Кадровый аудит' },
  { id: 'promotions', label: 'Повышения' },
  { id: 'mystats', label: 'Моя статистика' },
  { id: 'activity', label: 'Моя активность' },
  { id: 'premium', label: 'Моя премия' }
]

const COLORS = ['#ff3052', '#ff7a45', '#f0b429', '#35c26b', '#4dd4e0', '#7aa2ff', '#c084fc', '#ff69b4']
const STYLES: Array<{ id: DesignPanel['style']; label: string; className: string }> = [
  { id: 'primary', label: 'Синяя', className: 'bg-[#5865f2]' },
  { id: 'keep', label: 'Как в боте', className: 'bg-[#3a3b41]' },
  { id: 'secondary', label: 'Серая', className: 'bg-[#4e5058]' },
  { id: 'success', label: 'Зелёная', className: 'bg-[#248046]' },
  { id: 'danger', label: 'Красная', className: 'bg-[#da373c]' }
]

export default function Design() {
  const api = bridge()
  const [panels, setPanels] = useState<Record<string, DesignPanel>>({})
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!api) return
    setLoading(true)
    try {
      const result = await api.getDesign()
      if (result?.ok && result.panels) setPanels(result.panels)
      else setNote(result?.error || 'Не удалось загрузить дизайн')
    } catch (caught) {
      setNote(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }, [api])

  useEffect(() => {
    void load()
  }, [load])

  function patch(id: string, value: Partial<DesignPanel>) {
    setPanels(current => {
      const base: DesignPanel = current[id] || { color: '', style: 'primary' }
      return { ...current, [id]: { ...base, ...value } }
    })
    setNote(null)
  }

  async function save() {
    if (!api) return
    setLoading(true)
    setNote(null)
    try {
      const result = await api.saveDesign(panels)
      if (result?.ok && result.panels) setPanels(result.panels)
      setNote(result?.ok ? 'Дизайн сохранён — панели обновятся при следующей публикации/перезапуске.' : result?.error || 'Не удалось сохранить')
    } catch (caught) {
      setNote(String((caught as Error)?.message || caught))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fox-rise flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Palette className="size-3.5 text-[color:var(--fox-accent)]" />
        <h3 className="text-[12px] font-bold">Дизайн панелей</h3>
        <span className="text-[9px] text-white/30">цвет полосы и стиль кнопок · применяется к панелям</span>
        <button type="button" onClick={() => void save()} disabled={loading} className="fox-btn fox-btn-primary ml-auto flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50">
          {loading ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Сохранить
        </button>
        <button type="button" onClick={() => void load()} disabled={loading} className="fox-btn fox-btn-ghost flex h-8 items-center gap-1.5 px-2.5 text-[10px] disabled:opacity-50">
          <RefreshCw className="size-3.5" /> Обновить
        </button>
      </div>

      {note && (
        <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.015] px-3 py-2 text-[10px] text-white/45">{note}</div>
      )}

      <div className="grid gap-2 md:grid-cols-2">
        {PANELS.map(panel => {
          const value = panels[panel.id] || { color: '', style: 'primary' as const }
          return (
            <section key={panel.id} className="panel p-3">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: value.color || '#ff3052' }} />
                <h4 className="text-[10.5px] font-bold">{panel.label}</h4>
                <span className="ml-auto h-4 w-10 rounded-[4px]" style={{ background: value.color || '#ff3052' }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => patch(panel.id, { color })}
                    className={`size-6 rounded-[7px] border transition ${value.color === color ? 'border-white/70 scale-110' : 'border-white/15'}`}
                    style={{ background: color }}
                    title={color}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => patch(panel.id, { color: '' })}
                  className="rounded-[7px] border border-white/15 px-1.5 text-[7px] text-white/40"
                >
                  авто
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {STYLES.map(style => {
                  const active = value.style === style.id
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => patch(panel.id, { style: style.id })}
                      className={`flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[8px] font-semibold text-white/80 ${
                        active ? 'border-white/50' : 'border-white/[0.08] opacity-70'
                      }`}
                    >
                      <span className={`size-2 rounded-sm ${style.className}`} /> {style.label}
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <div className="text-[8px] text-white/25">
        Discord разрешает только 4 стиля кнопок; цвет полосы embed — любой из превью. Чтобы изменения применились к уже отправленным панелям, нажмите «Опубликовать» в соответствующем разделе.
      </div>
    </div>
  )
}
