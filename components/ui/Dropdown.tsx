'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

/**
 * Desktop dropdown shell. Opens on hover, on click (Safari never focuses a clicked button, so
 * focus-only menus did nothing there), and on keyboard focus; closes on Escape, on a click
 * outside, and when focus leaves. The panel hangs from a padded wrapper (pt-2) instead of a
 * margin, so the pointer never crosses a gap that would close the menu on its way down.
 */
export default function Dropdown({
  button,
  buttonClassName,
  align = 'left',
  width = 'w-52',
  children,
}: {
  button: ReactNode
  buttonClassName: string
  align?: 'left' | 'right'
  width?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  // True while the pointer is over the menu: a click then keeps it open instead of toggling it
  // shut (hover already opened it; touch browsers also fire mouseenter before the click).
  const hovering = useRef(false)
  const id = useId()
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={() => {
        hovering.current = true
        setOpen(true)
      }}
      onMouseLeave={() => {
        hovering.current = false
        setOpen(false)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        type="button"
        className={buttonClassName}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => (hovering.current ? true : !o))}
      >
        {button}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div
        id={id}
        className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full pt-2 z-50 ${open ? 'block' : 'hidden'}`}
      >
        <div className={`${width} rounded-md border border-gray-200 bg-white shadow-lg py-1`}>{children(close)}</div>
      </div>
    </div>
  )
}
