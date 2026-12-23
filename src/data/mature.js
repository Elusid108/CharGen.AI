/**
 * Mature-content gate. One Settings switch (default off) hides adult material across the app.
 * Pure: callers pass the current `showMature` flag. Saved data is never deleted, only hidden
 * and kept out of prompts while the switch is off.
 */

export const MATURE_TAB_IDS = ['adult']
export const MATURE_TONE_VALUES = ['Romance', 'Locker Room']
export const MATURE_LENS_IDS = ['dating']
export const MATURE_HEAT_IDS = ['filthy']

/** Drop mature entries from a list of `{ id }` or `{ value }` options when the gate is off. */
export function withoutMature(list, matureIds, showMature, key = 'id') {
  if (showMature) return list
  const hide = new Set(matureIds)
  return (list || []).filter((item) => !hide.has(item?.[key]))
}

/** Thirst presentation is mature; with the gate off everything renders canonical. */
export function effectivePresentationMode(mode, showMature) {
  return showMature && mode === 'thirst' ? 'thirst' : 'canonical'
}

/** Filthy heat falls back to flirty when the gate is off; the saved choice is kept. */
export function effectiveChatHeat(heat, showMature) {
  if (!showMature && MATURE_HEAT_IDS.includes(heat)) return 'flirty'
  return heat || 'none'
}

/** A story tone or lens that is mature falls back to a neutral one when the gate is off. */
export function effectiveStoryTone(tone, showMature) {
  return !showMature && MATURE_TONE_VALUES.includes(tone) ? 'Simple' : tone
}

export function effectiveLens(lensId, showMature) {
  return !showMature && MATURE_LENS_IDS.includes(lensId) ? 'random' : lensId
}
