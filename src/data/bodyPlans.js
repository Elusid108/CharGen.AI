/**
 * Body plans and size categories. Pure data + helpers (no React, no store).
 *
 * The sheet used to assume every character is an upright human shape. A body plan says what
 * the body actually is, and the rest of the app reads it: which sheet fields apply, how the
 * reference images are posed, whether the body-lock shots are underwear or a natural hide, and
 * which Tripo skeleton to rig with. Size category drives miniature scale and base size.
 */

export const BODY_PLANS = {
  Humanoid: {
    rigType: 'biped',
    humanLimbs: true,
    humanLegs: true,
    humanFace: true,
    wearsClothes: true,
    phrase: '',
    pose: 'Symmetrical T-pose: both arms extended straight out to the sides, palms facing forward, legs shoulder-width apart, standing centered.',
    relaxedPose: 'neutral standing pose (not a T-pose), arms relaxed at the sides or loosely at rest',
  },
  'Tauric (humanoid torso)': {
    rigType: 'quadruped',
    humanLimbs: true,
    humanLegs: false,
    humanFace: true,
    wearsClothes: true,
    phrase: 'a tauric body: a humanoid upper torso, arms and head joined to a non-human lower body (horse, serpent, spider or fish, as the sheet describes)',
    pose: 'Reference pose: humanoid upper body with both arms extended straight out to the sides; the lower body stands square and level with every leg planted (or the tail laid out straight behind), nothing tucked under.',
    relaxedPose: 'neutral standing pose, arms relaxed at the sides, lower body square and level',
  },
  Quadruped: {
    rigType: 'quadruped',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a four-legged beast body plan, horizontal spine, not humanoid',
    pose: 'Reference pose: standing square on all four legs, legs straight and evenly spaced, head forward and level, tail extended straight behind. Nothing crossed or tucked.',
    relaxedPose: 'calm standing pose on all four legs, head level',
  },
  'Winged Quadruped': {
    rigType: 'quadruped',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a winged four-legged creature (true dragon, griffon, wyvern-like), not humanoid',
    pose: 'Reference pose: standing square on all four legs, wings spread fully out to the sides and level, neck and head forward, tail extended straight behind.',
    relaxedPose: 'calm standing pose on all four legs, wings folded against the body',
  },
  Avian: {
    rigType: 'avian',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a bird-like body plan: two legs, wings in place of arms, beak or beak-like face',
    pose: 'Reference pose: standing upright on both legs, wings spread fully out to the sides and level, head facing forward, tail feathers fanned behind.',
    relaxedPose: 'upright standing pose, wings folded',
  },
  Serpentine: {
    rigType: 'serpentine',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a limbless serpentine body (snake, wyrm, worm)',
    pose: 'Reference pose: body laid out in a single gentle S-curve on the ground, head raised and facing forward, no coils overlapping so the full length is readable.',
    relaxedPose: 'loosely coiled resting pose, head raised',
  },
  'Multi-Limbed': {
    rigType: 'hexapod',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a multi-limbed body (insectoid, arachnid or alien), six or more legs, not humanoid',
    pose: 'Reference pose: standing evenly on all legs, legs spread symmetrically to both sides and clearly separated, body level, head facing forward.',
    relaxedPose: 'standing evenly on all legs, body level',
  },
  Aquatic: {
    rigType: 'aquatic',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'an aquatic body plan (fish, cephalopod or eel-like) with fins or tentacles',
    pose: 'Reference pose: body level and straight as if hovering in water, fins spread, tentacles fanned out and separated, head facing forward.',
    relaxedPose: 'calm hovering pose, fins relaxed',
  },
  Amorphous: {
    rigType: 'others',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'an amorphous body with no fixed skeleton (ooze, swarm, living flame or cloud)',
    pose: 'Reference pose: the mass resting on the ground in a compact, readable silhouette, any pseudopods or features clearly visible.',
    relaxedPose: 'compact resting mass',
  },
  Floating: {
    rigType: 'others',
    humanLimbs: false,
    humanLegs: false,
    humanFace: false,
    wearsClothes: false,
    phrase: 'a floating body with no legs (orb, eye-tyrant, spirit or wisp), hovering above the ground',
    pose: 'Reference pose: hovering centered just above the ground, any eyestalks, tendrils or trailing parts spread out and clearly separated.',
    relaxedPose: 'calm hovering pose',
  },
}

export const BODY_PLAN_IDS = Object.keys(BODY_PLANS)
export const DEFAULT_BODY_PLAN = 'Humanoid'

/** Fields that only make sense for a human-shaped arm/torso. */
const HUMAN_TORSO_FIELDS = ['silhouette', 'chest_anatomy', 'chest_size', 'forearms', 'upper_arms', 'shoulders', 'neck', 'abs', 'back']
/** Fields that only make sense for human legs. */
const HUMAN_LEG_FIELDS = ['glutes', 'upper_legs', 'lower_legs']
/** Fields that only make sense for a human face / human population. */
const HUMAN_FACE_FIELDS = ['mustache', 'beard', 'race', 'ethnicity', 'facial_structure', 'eye_shape']
/** Clothing on the sheet. */
const CLOTHING_FIELDS = ['default_outfit']

function withCustom(ids) {
  return ids.flatMap((id) => [id, `${id}_custom`])
}

const TORSO_SET = new Set(withCustom(HUMAN_TORSO_FIELDS))
const LEG_SET = new Set(withCustom(HUMAN_LEG_FIELDS))
const FACE_SET = new Set(withCustom(HUMAN_FACE_FIELDS))
const CLOTHING_SET = new Set(withCustom(CLOTHING_FIELDS))

export function bodyPlanOf(character) {
  const v = character?.body_plan
  return BODY_PLANS[v] ? v : DEFAULT_BODY_PLAN
}

export function bodyPlanInfo(character) {
  return BODY_PLANS[bodyPlanOf(character)]
}

export function isHumanoidPlan(character) {
  return bodyPlanOf(character) === DEFAULT_BODY_PLAN
}

/** Does this sheet field apply to the character's body plan? Unknown fields always apply. */
export function fieldAppliesTo(fieldId, character) {
  const plan = bodyPlanInfo(character)
  if (TORSO_SET.has(fieldId)) return plan.humanLimbs
  if (LEG_SET.has(fieldId)) return plan.humanLegs
  if (FACE_SET.has(fieldId)) return plan.humanFace
  if (CLOTHING_SET.has(fieldId)) return plan.wearsClothes
  return true
}

/** Ids on the sheet that the current body plan hides (for prompts and rolls). */
export function hiddenFieldIds(character, allFieldIds) {
  return (allFieldIds || []).filter((id) => !fieldAppliesTo(id, character))
}

const SPECIES_BODY_PLAN = {
  'Non-Humanoid Alien': 'Multi-Limbed',
  Beast: 'Quadruped',
  'True Dragon': 'Winged Quadruped',
  'Centaur / Naga': 'Tauric (humanoid torso)',
  Merfolk: 'Tauric (humanoid torso)',
  Insectoid: 'Multi-Limbed',
  Aberration: 'Floating',
  Ooze: 'Amorphous',
}

/** Default body plan for a species. Deterministic (no RNG), so seeds stay stable. */
export function defaultBodyPlanForSpecies(species) {
  return SPECIES_BODY_PLAN[species] || DEFAULT_BODY_PLAN
}

/** Size categories (tabletop convention). `scale` multiplies the heroic-scale mini height. */
export const SIZE_CATEGORIES = {
  Tiny: { scale: 0.5, baseMm: 25, hint: 'Cat, sprite, pixie. Shares a space with others.' },
  Small: { scale: 0.75, baseMm: 25, hint: 'Halfling, goblin, gnome. Child-sized adults.' },
  Medium: { scale: 1, baseMm: 25, hint: 'Human-sized. The default.' },
  Large: { scale: 1.6, baseMm: 50, hint: 'Ogre, horse, troll, centaur. Fills a 2x2 square.' },
  Huge: { scale: 2.6, baseMm: 75, hint: 'Giant, young dragon, elephant. 3x3 squares.' },
  Gargantuan: { scale: 4, baseMm: 100, hint: 'Ancient dragon, kraken. 4x4 squares or more.' },
}

export const SIZE_IDS = Object.keys(SIZE_CATEGORIES)
export const DEFAULT_SIZE = 'Medium'

const SPECIES_SIZE = {
  'Fae/Fairy': 'Small',
  'Halfling / Gnome': 'Small',
  Goblinoid: 'Small',
  Giant: 'Huge',
  'True Dragon': 'Huge',
  Beast: 'Large',
  'Centaur / Naga': 'Large',
}

const HEIGHT_BUMP = { Towering: 1, Looming: 1, 'Very Short': -1 }

/** Size category from species and height. Deterministic (no RNG). */
export function defaultSizeFor(character) {
  const base = SPECIES_SIZE[character?.species] || DEFAULT_SIZE
  const i = SIZE_IDS.indexOf(base)
  const bump = HEIGHT_BUMP[character?.height] || 0
  // Only Medium creatures shift with height; species-set sizes already account for build.
  const next = base === DEFAULT_SIZE ? i + (bump > 0 ? 1 : 0) : i
  return SIZE_IDS[Math.max(0, Math.min(SIZE_IDS.length - 1, next))]
}

export function sizeOf(character) {
  const v = character?.size_category
  return SIZE_CATEGORIES[v] ? v : defaultSizeFor(character)
}

/** Tripo rig type that fits the body plan. */
export function rigTypeForCharacter(character) {
  return bodyPlanInfo(character).rigType
}

/** Fill body_plan / size_category when missing (old saves, imports). Never throws. */
export function normalizeBodyFields(attributes) {
  const a = attributes && typeof attributes === 'object' ? { ...attributes } : {}
  if (!BODY_PLANS[a.body_plan]) a.body_plan = defaultBodyPlanForSpecies(a.species)
  if (!SIZE_CATEGORIES[a.size_category]) a.size_category = defaultSizeFor(a)
  return a
}

/**
 * When species or height changes by hand, carry body plan / size along unless the user picked
 * them (a value that differs from what the old species implied) or locked them.
 * @returns {Record<string, string>} extra updates to merge
 */
export function followBodyDefaults(prev, next, lockedFields = {}) {
  const out = {}
  if (prev?.species !== next?.species && !lockedFields.body_plan) {
    const was = prev?.body_plan
    if (!was || was === defaultBodyPlanForSpecies(prev?.species)) out.body_plan = defaultBodyPlanForSpecies(next?.species)
  }
  if ((prev?.species !== next?.species || prev?.height !== next?.height) && !lockedFields.size_category) {
    const was = prev?.size_category
    if (!was || was === defaultSizeFor(prev)) out.size_category = defaultSizeFor(next)
  }
  return out
}
