/**
 * Tabletop miniature print presets. Pure: no React, no store.
 *
 * A "scale" is how tall a Medium (human-sized) figure stands. The character's size category
 * multiplies it, so a Large ogre on a 32 mm table comes out about 51 mm tall and sits on a 50 mm base.
 */

import { SIZE_CATEGORIES, sizeOf } from '../data/bodyPlans'

export const SCALE_PRESETS = [
  { id: '28', mm: 28, label: '28 mm', hint: 'Classic wargame scale.' },
  { id: '32', mm: 32, label: '32 mm heroic', hint: 'Most current tabletop minis.' },
  { id: '54', mm: 54, label: '54 mm', hint: 'Display and painting figures.' },
  { id: '75', mm: 75, label: '75 mm', hint: 'Large display busts and statues.' },
]
export const DEFAULT_SCALE_MM = 32
export const CUSTOM_SCALE = 'custom'

/** Round bases in mm. 0 = no base. */
export const BASE_SIZES_MM = [0, 25, 32, 40, 50, 60, 75, 100]
export const BASE_THICKNESS_MM = 3

export const MIN_PRINT_MM = 10
export const MAX_PRINT_MM = 1000

const clampMm = (n) => Math.min(MAX_PRINT_MM, Math.max(MIN_PRINT_MM, n))

export function scalePresetFor(mm) {
  return SCALE_PRESETS.find((p) => p.mm === Number(mm)) || null
}

/** Multiplier for the character's size category (Medium = 1). */
export function sizeScaleFor(character) {
  return SIZE_CATEGORIES[sizeOf(character)]?.scale || 1
}

/** Figure height in mm for a table scale and a size multiplier, rounded to 0.5 mm. */
export function figureHeightMm(scaleMm, sizeScale = 1) {
  const s = Number(scaleMm)
  const k = Number(sizeScale)
  if (!Number.isFinite(s) || s <= 0) return DEFAULT_SCALE_MM
  return clampMm(Math.round(s * (Number.isFinite(k) && k > 0 ? k : 1) * 2) / 2)
}

/** Nearest offered base to the size category's footprint. */
export function defaultBaseMm(character) {
  const want = SIZE_CATEGORIES[sizeOf(character)]?.baseMm || 25
  return BASE_SIZES_MM.filter((b) => b > 0).reduce((best, b) => (Math.abs(b - want) < Math.abs(best - want) ? b : best), 25)
}

/**
 * Dialog defaults for a character. A stored print spec wins so reopening keeps the last choice.
 * @returns {{ scaleMm: number, sizeScale: number, heightMm: number, baseMm: number, sizeId: string }}
 */
export function printDefaultsFor(character, printSpec = null) {
  const sizeScale = sizeScaleFor(character)
  // Only specs saved by the preset-aware print path count; a bare pre-1.14 { heightMm: 100 } does not.
  const saved = !!printSpec && (Number(printSpec.scaleMm) > 0 || !!printSpec.measured)
  const scaleMm = saved && Number(printSpec.scaleMm) > 0 ? Number(printSpec.scaleMm) : DEFAULT_SCALE_MM
  const heightMm = saved ? clampMm(Number(printSpec.heightMm) || figureHeightMm(scaleMm, sizeScale)) : figureHeightMm(scaleMm, sizeScale)
  const baseMm = saved && BASE_SIZES_MM.includes(Number(printSpec.baseMm)) ? Number(printSpec.baseMm) : defaultBaseMm(character)
  return { scaleMm, sizeScale, heightMm, baseMm, sizeId: sizeOf(character) }
}

export function baseLabel(mm) {
  return Number(mm) > 0 ? `${mm} mm round base` : 'No base'
}

/** Short file-name tag, e.g. "32mm" or "51mm_base50". */
export function printFileTag(printSpec) {
  const h = Math.round(Number(printSpec?.heightMm) || DEFAULT_SCALE_MM)
  const b = Number(printSpec?.baseMm) || 0
  return b > 0 ? `${h}mm_base${b}` : `${h}mm`
}
