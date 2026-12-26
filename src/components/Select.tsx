import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export type SelectOption = {
  value: string
  label: string
  hint?: string
}

type SelectProps = {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  className?: string
  size?: 'sm' | 'md'
  disabled?: boolean
  align?: 'left' | 'right'
}

type Placement = { left: number; top: number; width: number; up: boolean }

export default function Select({
  value,
  onChange,
  options,
  placeholder = 'Выберите…',
  className = '',
  size = 'md',
  disabled = false,
  align = 'left'
}: SelectProps) {
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target)) return
      if (listRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onScroll = (event: Event) => {
      const target = event.target as Node | null
      if (target && listRef.current?.contains(target)) return
      setOpen(false)
    }
    const onResize = () => setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [open])

  const current = useMemo(() => options.find(option => option.value === value) || null, [options, value])
  const height = size === 'sm' ? 'h-7 text-[10px]' : 'h-9 text-[11px]'

  function toggle() {
    if (disabled) return
    setOpen(state => {
      const next = !state
      if (next && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect()
        const width = Math.max(rect.width, 176)
        let left = align === 'right' ? rect.right - width : rect.left
        left = Math.max(8, Math.min(left, window.innerWidth - width - 8))
        const openUp = window.innerHeight - rect.bottom < 260 && rect.top > 260
        setPlacement({
          left,
          top: openUp ? rect.top - 6 : rect.bottom + 6,
          width,
          up: openUp
        })
      }
      return next
    })
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        className={`fox-select-trigger flex w-full items-center gap-2 px-2.5 ${height} ${
          open ? 'border-[color:var(--fox-accent)]/45' : ''
        } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      >
        <span className={`min-w-0 flex-1 truncate text-left ${current ? 'text-white/80' : 'text-white/35'}`}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          className={`size-3 shrink-0 text-white/35 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        placement &&
        createPortal(
          <div
            ref={listRef}
            className="fox-pop fixed z-[90] max-h-[260px] overflow-y-auto overscroll-contain rounded-[10px] border border-white/[0.1] bg-[#15121b] p-1 shadow-2xl"
            style={{
              left: placement.left,
              top: placement.top,
              width: placement.width,
              transform: placement.up ? 'translateY(-100%)' : undefined
            }}
          >
            {options.length === 0 && <div className="px-2 py-2 text-[10px] text-white/30">Нет вариантов</div>}
            {options.map(option => {
              const selected = option.value === value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center gap-2 rounded-[7px] px-2 py-1.5 text-left text-[10.5px] transition-colors ${
                    selected
                      ? 'bg-[color:var(--fox-accent)]/12 text-white/90'
                      : 'text-white/65 hover:bg-white/[0.05] hover:text-white/90'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.hint && <span className="shrink-0 font-mono text-[8.5px] text-white/30">{option.hint}</span>}
                  {selected && <Check className="size-3 shrink-0 text-[color:var(--fox-accent-soft)]" />}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </div>
  )
}
