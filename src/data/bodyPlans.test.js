import { describe, it, expect } from 'vitest'
import {
  BODY_PLAN_IDS, fieldAppliesTo, defaultBodyPlanForSpecies, defaultSizeFor, normalizeBodyFields,
  followBodyDefaults, rigTypeForCharacter, sizeOf, SIZE_IDS,
} from './bodyPlans'
import { RIG_TYPES } from '../utils/tripoEndpoints'
import { findOption } from './options'
import { buildImagePrompt } from '../utils/api'
import { getDefaultCharacter } from './schemas'

describe('body plans', () => {
  it('every plan maps to a real Tripo rig type and a sheet option', () => {
    for (const id of BODY_PLAN_IDS) {
      expect(RIG_TYPES).toContain(rigTypeForCharacter({ body_plan: id }))
      expect(findOption('body_plan', id)).not.toBeNull()
    }
    for (const id of SIZE_IDS) expect(findOption('size_category', id)).not.toBeNull()
  })

  it('hides human-only fields for non-humanoid plans, keeps them for humanoids', () => {
    const dragon = { body_plan: 'Winged Quadruped' }
    expect(fieldAppliesTo('beard', dragon)).toBe(false)
    expect(fieldAppliesTo('beard_custom', dragon)).toBe(false)
    expect(fieldAppliesTo('chest_anatomy', dragon)).toBe(false)
    expect(fieldAppliesTo('default_outfit', dragon)).toBe(false)
    expect(fieldAppliesTo('skin_texture', dragon)).toBe(true)
    expect(fieldAppliesTo('eye_color', dragon)).toBe(true)
    const centaur = { body_plan: 'Tauric (humanoid torso)' }
    expect(fieldAppliesTo('upper_arms', centaur)).toBe(true)
    expect(fieldAppliesTo('upper_legs', centaur)).toBe(false)
    for (const id of ['beard', 'chest_anatomy', 'upper_legs', 'default_outfit']) {
      expect(fieldAppliesTo(id, { body_plan: 'Humanoid' })).toBe(true)
      expect(fieldAppliesTo(id, {})).toBe(true)
    }
  })

  it('derives plan and size from species without randomness', () => {
    expect(defaultBodyPlanForSpecies('Human')).toBe('Humanoid')
    expect(defaultBodyPlanForSpecies('Beast')).toBe('Quadruped')
    expect(defaultBodyPlanForSpecies(undefined)).toBe('Humanoid')
    expect(defaultSizeFor({ species: 'Giant' })).toBe('Huge')
    expect(defaultSizeFor({ species: 'Human', height: 'Looming' })).toBe('Large')
    expect(defaultSizeFor({ species: 'Goblinoid', height: 'Looming' })).toBe('Small')
    expect(sizeOf({ size_category: 'bogus', species: 'Human' })).toBe('Medium')
  })

  it('normalizeBodyFields never throws and keeps valid picks', () => {
    expect(() => normalizeBodyFields(null)).not.toThrow()
    expect(normalizeBodyFields({ species: 'Ooze' }).body_plan).toBe('Amorphous')
    expect(normalizeBodyFields({ species: 'Ooze', body_plan: 'Floating' }).body_plan).toBe('Floating')
  })

  it('follows a hand-picked species change unless the plan was chosen or locked', () => {
    const prev = { species: 'Human', body_plan: 'Humanoid', size_category: 'Medium', height: 'Average' }
    expect(followBodyDefaults(prev, { ...prev, species: 'True Dragon' })).toEqual({ body_plan: 'Winged Quadruped', size_category: 'Huge' })
    expect(followBodyDefaults({ ...prev, body_plan: 'Avian' }, { ...prev, body_plan: 'Avian', species: 'True Dragon' }).body_plan).toBeUndefined()
    expect(followBodyDefaults(prev, { ...prev, species: 'Beast' }, { body_plan: true }).body_plan).toBeUndefined()
  })

  it('creature prompts drop the T-pose, underwear and human-only fields', () => {
    const c = { ...getDefaultCharacter(), species: 'True Dragon', body_plan: 'Winged Quadruped', beard: 'Full Beard', chest_anatomy: 'Breasts' }
    const front = buildImagePrompt(c, 'tpose')
    expect(front).toMatch(/all four legs/)
    expect(front).not.toMatch(/T-pose: both arms/)
    expect(front).not.toMatch(/underwear/i)
    expect(front).not.toMatch(/beard/i)
    const human = buildImagePrompt({ ...getDefaultCharacter(), species: 'Human', body_plan: 'Humanoid' }, 'tpose')
    expect(human).toMatch(/T-pose: both arms extended/)
    expect(human).toMatch(/underwear/)
  })
})
