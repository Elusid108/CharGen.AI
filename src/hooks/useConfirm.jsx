/**
 * App-wide confirmation dialog. `await confirmAction({...})` resolves to the id of the chosen
 * action ('confirm', any extra action id) or null when cancelled. One <ConfirmHost/> lives in App.
 */

import React from 'react'
import { create } from 'zustand'
import Modal from '../components/shared/Modal'

export const useConfirmStore = create((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}))

/**
 * @param {{ title: string, message?: string, confirmLabel?: string, danger?: boolean,
 *   extraActions?: { id: string, label: string }[] }} opts
 * @returns {Promise<string|null>}
 */
export function confirmAction(opts) {
  return new Promise((resolve) => {
    const prev = useConfirmStore.getState().request
    if (prev) prev.resolve(null)
    useConfirmStore.getState().open({ ...opts, resolve })
  })
}

export function ConfirmHost() {
  const request = useConfirmStore((s) => s.request)
  const close = useConfirmStore((s) => s.close)
  if (!request) return null
  const done = (result) => {
    close()
    request.resolve(result)
  }
  return (
    <Modal
      open
      size="sm"
      title={request.title}
      onClose={() => done(null)}
      testId="confirm-dialog"
      footer={(
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" className="btn-secondary text-sm" onClick={() => done(null)}>Cancel</button>
          {(request.extraActions || []).map((a) => (
            <button key={a.id} type="button" className="btn-secondary text-sm" onClick={() => done(a.id)}>{a.label}</button>
          ))}
          <button type="button" className={`${request.danger ? 'btn-danger' : 'btn-primary'} text-sm`} onClick={() => done('confirm')} data-testid="confirm-ok">
            {request.confirmLabel || 'Continue'}
          </button>
        </div>
      )}
    >
      {request.message ? <p className="text-sm text-slate-300 whitespace-pre-line">{request.message}</p> : null}
    </Modal>
  )
}
