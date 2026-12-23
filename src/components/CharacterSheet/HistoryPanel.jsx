import React, { useState } from 'react'
import { Milestone, Shuffle, Plus, Lock, Unlock, Trash2, Pencil, Check, Sparkles } from 'lucide-react'
import { confirmAction } from '../../hooks/useConfirm'
import { useCharacterStore } from '../../hooks/useCharacter'
import { HISTORY_TAB } from '../../data/sheetTabs'
import { FIELD_BY_ID } from '../../utils/characterRoll'
import { findOption } from '../../data/options'
import { LEDGER_TONES } from '../../data/lifeEvents'
import { LEDGER_HARD_CAP } from '../../utils/ledger'

const TONE_STYLES = {
  wound: 'bg-red-500/15 text-red-300 border-red-500/30',
  loss: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  crime: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  turning: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  gift: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  bond: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  triumph: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
}

export function effectLabel(effect) {
  const field = FIELD_BY_ID[effect.field]
  const opt = findOption(effect.field, effect.value)
  return { field: field?.label || effect.field, value: opt?.label || effect.value }
}

function EventRow({ event, index, locked, onContext, onReroll, onToggleLock, onRemove, onEdit }) {
  const [editing, setEditing] = useState(false)
  const effects = event.effects.map(effectLabel)
  return (
    <li
      className={`relative pl-8 pb-6 last:pb-0 ${event.locked ? '' : ''}`}
      onMouseEnter={() => onContext(event, effects)}
    >
      <span className="absolute left-0 top-1 w-6 h-6 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-mono tabular-nums text-slate-300 flex items-center justify-center">
        {event.age}
      </span>
      <div className={`rounded-xl border p-3 space-y-2 ${event.locked ? 'border-amber-500/40 bg-amber-500/5' : 'border-slate-700 bg-slate-800/50'}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-[11px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${TONE_STYLES[event.tone] || TONE_STYLES.turning}`}>{event.tone}</span>
          {editing ? (
            <input
              value={event.title}
              onChange={(e) => onEdit({ title: e.target.value })}
              className="input-field flex-1 min-w-[10rem] text-sm py-1"
            />
          ) : (
            <h3 className="text-sm font-semibold text-white flex-1 min-w-0 truncate">{event.title}</h3>
          )}
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" title="Reroll this event" aria-label="Reroll this event" onClick={onReroll} disabled={event.locked} className="btn-icon"><Shuffle size={14} /></button>
            <button type="button" title={event.locked ? 'Unlock' : 'Lock'} aria-label={event.locked ? 'Unlock event' : 'Lock event'} aria-pressed={event.locked} onClick={onToggleLock} className="btn-icon">
              {event.locked ? <Lock size={14} className="text-amber-400" /> : <Unlock size={14} />}
            </button>
            <button type="button" title={editing ? 'Done editing' : 'Edit text'} aria-label={editing ? 'Done editing' : 'Edit event text'} onClick={() => setEditing((v) => !v)} className={`btn-icon ${editing ? 'text-sky-300' : ''}`}>{editing ? <Check size={14} /> : <Pencil size={14} />}</button>
            <button type="button" title="Delete" aria-label="Delete event" onClick={async () => {
              const ok = await confirmAction({ title: 'Delete this event?', message: `"${event.title}" is removed from the history.`, confirmLabel: 'Delete', danger: true })
              if (ok === 'confirm') onRemove()
            }} className="btn-icon hover:text-red-400"><Trash2 size={14} /></button>
          </div>
        </div>
        {editing ? (
          <div className="grid gap-2 sm:grid-cols-[1fr_6rem_8rem]">
            <textarea value={event.summary} onChange={(e) => onEdit({ summary: e.target.value })} rows={3} className="input-field w-full text-sm resize-y" />
            <label className="text-[11px] uppercase tracking-wider text-slate-400">Age
              <input type="number" min={0} value={event.age} onChange={(e) => onEdit({ age: Number(e.target.value) })} className="input-field w-full text-sm mt-1" />
            </label>
            <label className="text-[11px] uppercase tracking-wider text-slate-400">Tone
              <select value={event.tone} onChange={(e) => onEdit({ tone: e.target.value })} className="input-field w-full text-sm mt-1">
                {LEDGER_TONES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          </div>
        ) : (
          <p className="text-sm text-slate-300 leading-relaxed">{event.summary}</p>
        )}
        {effects.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {effects.map((e, i) => (
              <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-slate-950 border border-slate-700 text-slate-400">
                {e.field} <span className="text-slate-400">→</span> <span className="text-slate-200">{e.value}</span>
                {locked[event.effects[i].field] && <Lock size={9} className="inline ml-1 text-amber-400" />}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  )
}

export default function HistoryPanel({ onContextChange }) {
  const ledger = useCharacterStore((s) => s.ledger)
  const lockedFields = useCharacterStore((s) => s.lockedFields)
  const regenerateLedger = useCharacterStore((s) => s.regenerateLedger)
  const generateLedgerForCurrent = useCharacterStore((s) => s.generateLedgerForCurrent)
  const rerollLedgerEvent = useCharacterStore((s) => s.rerollLedgerEvent)
  const addLedgerEvent = useCharacterStore((s) => s.addLedgerEvent)
  const removeLedgerEvent = useCharacterStore((s) => s.removeLedgerEvent)
  const toggleLedgerEventLock = useCharacterStore((s) => s.toggleLedgerEventLock)
  const setLedgerEvent = useCharacterStore((s) => s.setLedgerEvent)
  const events = ledger?.events || []

  const handleContext = (event, effects) => {
    onContextChange?.({
      title: `Age ${event.age} — ${event.title}`,
      description: event.summary,
      tip: 'Reference this only when it would naturally surface; never recite it. It is why the sheet says what it says.',
      stats: effects.map((e) => ({ label: e.field, value: e.value })),
    })
  }

  return (
    <div className="max-w-5xl mx-auto animate-fade-in">
      <div className="mb-6 flex flex-wrap justify-between items-end gap-3 border-b border-slate-700 pb-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="sr-only">{HISTORY_TAB.label}</h2>
          <p className="text-slate-300 text-sm flex items-start gap-2"><Milestone size={16} className="text-sky-400 shrink-0 mt-0.5" /><span>{HISTORY_TAB.description} Locked events survive regeneration; rerolling one keeps its age.</span></p>
        </div>
        <div className="flex gap-2 shrink-0">
          {events.length === 0 ? (
            <button type="button" onClick={() => generateLedgerForCurrent()} className="btn-primary flex items-center gap-2 text-sm px-4 py-2">
              <Sparkles size={14} /> Generate history
            </button>
          ) : (
            <>
              <button type="button" onClick={async () => {
                const ok = await confirmAction({ title: 'Regenerate the history?', message: 'Every unlocked event is replaced. Lock the ones you want to keep first.', confirmLabel: 'Regenerate' })
                if (ok === 'confirm') regenerateLedger()
              }} className="btn-primary flex items-center gap-2 text-sm px-4 py-2">
                <Shuffle size={14} /> Regenerate unlocked
              </button>
              <button type="button" onClick={() => addLedgerEvent()} disabled={events.length >= LEDGER_HARD_CAP} className="btn-secondary flex items-center gap-2 text-sm px-4 py-2 disabled:opacity-50">
                <Plus size={14} /> Add event
              </button>
            </>
          )}
        </div>
      </div>

      {events.length === 0 ? (
        <p className="text-sm text-slate-400">No history yet. Randomize All writes one automatically; for an existing character, Generate history fills only blank fields on the sheet.</p>
      ) : (
        <ol className="relative border-l border-slate-800 ml-3">
          {events.map((event, i) => (
            <EventRow
              key={event.id}
              event={event}
              index={i}
              locked={lockedFields}
              onContext={handleContext}
              onReroll={() => rerollLedgerEvent(i)}
              onToggleLock={() => toggleLedgerEventLock(i)}
              onRemove={() => removeLedgerEvent(i)}
              onEdit={(patch) => setLedgerEvent(i, patch)}
            />
          ))}
        </ol>
      )}
    </div>
  )
}
