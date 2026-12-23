import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/** Fullscreen image viewer. `src` is a ready URL (data: or blob:). Escape, click or X close it. */
export default function ImageLightbox({ src, alt = 'Full-size image', onClose }) {
  useEffect(() => {
    if (!src) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [src, onClose])

  if (!src) return null
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out"
      onClick={onClose}
    >
      <img src={src} alt={alt} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl border border-slate-700" />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onClose?.()
        }}
        className="absolute top-4 right-4 p-2 rounded-lg bg-black/60 text-white/70 hover:text-white"
        aria-label="Close image"
      >
        <X size={24} />
      </button>
      <p className="absolute bottom-6 text-slate-400 text-sm pointer-events-none">Click anywhere or press Escape to close</p>
    </div>,
    document.body,
  )
}
