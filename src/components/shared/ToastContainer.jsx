import React from 'react'
import { AlertCircle, CheckCircle, Info, AlertTriangle, X } from 'lucide-react'
import { useToastStore } from '../../hooks/useToast'

const ICON_MAP = {
  success: CheckCircle,
  error: AlertTriangle,
  warning: AlertCircle,
  info: Info,
}

const COLOR_MAP = {
  success: 'border-emerald-500 text-emerald-400',
  error: 'border-red-500 text-red-400',
  warning: 'border-amber-500 text-amber-400',
  info: 'border-blue-500 text-blue-400',
}

export default function ToastContainer() {
  const toasts = useToastStore(s => s.toasts)
  const removeToast = useToastStore(s => s.removeToast)

  return (
    <div className="fixed top-16 right-4 left-4 sm:left-auto z-[100] flex flex-col items-end gap-2 pointer-events-none" role="status" aria-live="polite">
      {toasts.map(toast => {
        const Icon = ICON_MAP[toast.type] || Info
        const colors = COLOR_MAP[toast.type] || COLOR_MAP.info

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 bg-slate-900/95 backdrop-blur-md border-l-4 ${colors} rounded-lg shadow-2xl animate-slide-in w-full sm:w-auto sm:min-w-[280px] max-w-[400px]`}
          >
            <Icon size={18} className="shrink-0" />
            <span className="text-sm text-slate-200 flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="p-1 -m-1 text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
