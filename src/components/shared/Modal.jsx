import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const SIZES = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-xl', xl: 'max-w-3xl' }

/** Number of modals currently open; other code (Studio hotkeys) checks this to stand down. */
let openCount = 0
export function isAnyModalOpen() {
  return openCount > 0
}

/**
 * Every dialog goes through this. It renders into document.body so no ancestor with
 * backdrop-filter / transform can trap it, caps height to the viewport, and keeps the header and
 * footer fixed while only the body scrolls, so action buttons are always reachable.
 */
export default function Modal({
  open = true,
  onClose,
  title,
  eyebrow,
  description,
  icon = null,
  footer = null,
  size = 'md',
  dismissible = true,
  testId,
  children,
}) {
  const titleId = useId()
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    openCount += 1
    const prevFocus = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation()
        closeRef.current?.()
      }
    }
    window.addEventListener('keydown', onKey, true)
    const t = setTimeout(() => {
      const el = panelRef.current
      if (el && !el.contains(document.activeElement)) el.focus()
    }, 0)
    return () => {
      openCount = Math.max(0, openCount - 1)
      window.removeEventListener('keydown', onKey, true)
      clearTimeout(t)
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus()
    }
  }, [open, dismissible])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-2 sm:p-4"
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose?.()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        data-testid={testId}
        className={`bg-slate-900 border border-slate-700 rounded-xl w-full ${SIZES[size] || SIZES.md} shadow-2xl flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] outline-none`}
      >
        {(title || eyebrow) && (
          <div className="flex justify-between items-start gap-3 px-5 pt-4 pb-3 border-b border-slate-800 shrink-0">
            <div className="min-w-0">
              {eyebrow ? <p className="text-[11px] uppercase tracking-widest text-cyan-400 font-bold">{eyebrow}</p> : null}
              {title ? (
                <h2 id={titleId} className="text-lg font-bold text-white flex items-center gap-2">
                  {icon}
                  {title}
                </h2>
              ) : null}
              {description ? <p className="text-xs text-slate-400 mt-1">{description}</p> : null}
            </div>
            {dismissible && onClose ? (
              <button type="button" onClick={onClose} className="p-1.5 -m-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800" aria-label="Close">
                <X size={18} />
              </button>
            ) : null}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="shrink-0 border-t border-slate-800 px-5 py-3 bg-slate-900/95 rounded-b-xl">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
