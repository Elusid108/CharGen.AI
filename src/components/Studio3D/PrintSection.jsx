import React, { useEffect, useState } from 'react'
import { AlertTriangle, Loader2, Printer, Ruler } from 'lucide-react'
import { BASE_SIZES_MM, CUSTOM_SCALE, MAX_PRINT_MM, MIN_PRINT_MM, SCALE_PRESETS, baseLabel, figureHeightMm } from '../../utils/printSpec'
import { PRINT_SOURCE_KEY } from '../../utils/tripoModels'

function canResize(record) {
  const files = record?.files || {}
  if (files[PRINT_SOURCE_KEY]?.stored) return true
  return !!files['convert.STL.stl']?.stored && !record?.printSpec?.measured?.baseMm
}

/**
 * The tabletop print path for one asset: make print files (billed, through the dialog), see the
 * measured size and printability notes, and resize or re-base for free from the stored STL.
 */
export default function PrintSection({ record, defaults, ready, busy, onMake, onResize }) {
  const measured = record?.printSpec?.measured || null
  const hasFiles = !!record?.files?.['convert.STL.stl'] || !!record?.files?.['convert.3MF.3mf']
  const resizable = canResize(record)
  const [scale, setScale] = useState(String(defaults.scaleMm))
  const [heightMm, setHeightMm] = useState(defaults.heightMm)
  const [baseMm, setBaseMm] = useState(String(defaults.baseMm))
  const [working, setWorking] = useState(false)

  useEffect(() => {
    setScale(SCALE_PRESETS.some((p) => p.mm === defaults.scaleMm) && figureHeightMm(defaults.scaleMm, defaults.sizeScale) === defaults.heightMm ? String(defaults.scaleMm) : CUSTOM_SCALE)
    setHeightMm(defaults.heightMm)
    setBaseMm(String(defaults.baseMm))
  }, [record?.id, defaults.scaleMm, defaults.heightMm, defaults.baseMm, defaults.sizeScale])

  const pickScale = (v) => {
    setScale(v)
    if (v !== CUSTOM_SCALE) setHeightMm(figureHeightMm(Number(v), defaults.sizeScale))
  }
  const h = Number(heightMm)
  const validHeight = Number.isFinite(h) && h >= MIN_PRINT_MM && h <= MAX_PRINT_MM
  const unchanged = measured && measured.heightMm === h && (measured.baseMm || 0) === Number(baseMm)

  const apply = async () => {
    setWorking(true)
    try {
      await onResize({ heightMm: h, baseMm: Number(baseMm), scaleMm: scale === CUSTOM_SCALE ? null : Number(scale) })
    } finally {
      setWorking(false)
    }
  }

  return (
    <section className="space-y-1.5" data-testid="print-section">
      <p className="text-[11px] uppercase tracking-widest text-slate-400 font-bold">Tabletop print</p>
      <button
        type="button"
        onClick={onMake}
        disabled={!ready || busy}
        data-testid="action-print"
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-xs text-left transition-colors disabled:opacity-40 disabled:pointer-events-none border-amber-700/50 bg-amber-950/30 hover:bg-amber-900/30 text-amber-100"
      >
        <Printer size={14} className="shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block truncate">{hasFiles ? 'Remake print files…' : 'Make print files…'}</span>
          <span className="block text-[11px] text-slate-400 line-clamp-2">STL + 3MF at {defaults.heightMm} mm on a {defaults.baseMm} mm base by default</span>
        </span>
      </button>

      {measured ? (
        <div className="rounded-lg border border-slate-700 bg-slate-800/40 p-2 space-y-1" data-testid="print-size">
          <p className="text-xs text-slate-200 flex items-center gap-1.5"><Ruler size={12} className="text-amber-300" />{measured.heightMm} mm figure, {baseLabel(measured.baseMm).toLowerCase()}</p>
          <p className="text-[11px] text-slate-400 font-mono">{measured.widthMm} x {measured.depthMm} x {measured.totalHeightMm} mm overall</p>
          {measured.warnings?.map((w) => (
            <p key={w} className="text-[11px] text-amber-300 flex items-start gap-1"><AlertTriangle size={11} className="shrink-0 mt-0.5" />{w}</p>
          ))}
          {!measured.warnings?.length ? <p className="text-[11px] text-emerald-400">No printability problems found.</p> : null}
        </div>
      ) : hasFiles ? (
        <p className="text-[11px] text-amber-300">These print files predate in-app scaling, so their size is unchecked. Resize below to set an exact height.</p>
      ) : null}

      {resizable ? (
        <div className="rounded-lg border border-slate-700 p-2 space-y-2">
          <p className="text-[11px] text-slate-400">Resize or change the base. Free: works on the stored STL, no Tripo call.</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] text-slate-400 block mb-0.5">Scale</span>
              <select className="input-field text-xs py-1" value={scale} onChange={(e) => pickScale(e.target.value)} aria-label="Table scale">
                {SCALE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                <option value={CUSTOM_SCALE}>Custom</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400 block mb-0.5">Height (mm)</span>
              <input
                type="number"
                className="input-field text-xs py-1"
                min={MIN_PRINT_MM}
                max={MAX_PRINT_MM}
                step="0.5"
                value={heightMm}
                onChange={(e) => {
                  setHeightMm(e.target.value)
                  setScale(CUSTOM_SCALE)
                }}
                aria-label="Figure height in millimetres"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-[11px] text-slate-400 block mb-0.5">Base</span>
            <select className="input-field text-xs py-1" value={baseMm} onChange={(e) => setBaseMm(e.target.value)} aria-label="Base size">
              {BASE_SIZES_MM.map((mm) => <option key={mm} value={String(mm)}>{baseLabel(mm)}</option>)}
            </select>
          </label>
          <button type="button" className="btn-secondary w-full text-xs py-1.5 flex items-center justify-center gap-1.5" onClick={apply} disabled={!validHeight || busy || working || unchanged} data-testid="print-resize">
            {working ? <Loader2 size={12} className="animate-spin" /> : <Ruler size={12} />}
            {unchanged ? 'Already this size' : 'Apply (no credits)'}
          </button>
        </div>
      ) : null}
    </section>
  )
}
