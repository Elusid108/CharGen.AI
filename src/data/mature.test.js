import { describe, it, expect } from 'vitest'
import { withoutMature, effectivePresentationMode, effectiveChatHeat, effectiveStoryTone, effectiveLens, MATURE_HEAT_IDS, MATURE_LENS_IDS, MATURE_TONE_VALUES } from './mature'
import { CHAT_HEATS } from '../utils/chatPrompt'
import { NARRATIVE_LENSES } from '../utils/storyBible'
import { SHEET_TABS } from './sheetTabs'

describe('mature gate', () => {
  it('names ids that really exist', () => {
    for (const id of MATURE_HEAT_IDS) expect(CHAT_HEATS.map((h) => h.id)).toContain(id)
    for (const id of MATURE_LENS_IDS) expect(NARRATIVE_LENSES.map((l) => l.id)).toContain(id)
    expect(SHEET_TABS.map((t) => t.id)).toContain('adult')
    expect(MATURE_TONE_VALUES.length).toBeGreaterThan(0)
  })

  it('filters lists only when off', () => {
    expect(withoutMature(CHAT_HEATS, MATURE_HEAT_IDS, false).map((h) => h.id)).not.toContain('filthy')
    expect(withoutMature(CHAT_HEATS, MATURE_HEAT_IDS, true)).toBe(CHAT_HEATS)
    expect(withoutMature([{ value: 'Romance' }, { value: 'Simple' }], MATURE_TONE_VALUES, false, 'value')).toEqual([{ value: 'Simple' }])
  })

  it('falls back to safe values when off and keeps choices when on', () => {
    expect(effectivePresentationMode('thirst', false)).toBe('canonical')
    expect(effectivePresentationMode('thirst', true)).toBe('thirst')
    expect(effectiveChatHeat('filthy', false)).toBe('flirty')
    expect(effectiveChatHeat('filthy', true)).toBe('filthy')
    expect(effectiveChatHeat('none', false)).toBe('none')
    expect(effectiveStoryTone('Locker Room', false)).toBe('Simple')
    expect(effectiveLens('dating', false)).toBe('random')
    expect(effectiveLens('dating', true)).toBe('dating')
  })
})
