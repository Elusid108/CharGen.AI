/**
 * Schema-driven option dialogs for every billed Tripo job. Pure: no DOM, no store.
 * The options modal renders `fields`, the hook turns values into start-job arguments.
 */

import {
  TRIPO_MODELS,
  MODEL_IDS,
  RIG_TYPES,
  RIG_SPECS,
  CONVERT_FORMATS,
  CONVERT_FORMAT_IDS,
  ANIMATION_PRESETS,
  ANIMATION_CATEGORIES,
  MAX_PRESETS_PER_RETARGET,
  TEXTURE_QUALITIES,
  GEOMETRY_QUALITIES,
  TEXTURE_ALIGNMENTS,
  ORIENTATIONS,
  presetsForRigType,
  buildConvertPayload,
  clampFaceLimit,
} from './tripoEndpoints'
import { estimateJobCredits } from './tripoCredits'
import { MESH_PROFILES, PROFILE_IDS, printScaleFactor } from './meshProfiles'
import { BASE_SIZES_MM, BASE_THICKNESS_MM, CUSTOM_SCALE, MAX_PRINT_MM, MIN_PRINT_MM, SCALE_PRESETS, baseLabel, figureHeightMm, printDefaultsFor, scalePresetFor } from './printSpec'

export const JOB_KIND_LABELS = {
  mesh: 'Generate 3D mesh',
  texture: 'Re-texture',
  rig: 'Rig',
  retarget: 'Animate',
  convert: 'Convert / export',
  decimate: 'Build LOD',
  segment: 'Segment parts',
  complete: 'Complete parts',
  print: 'Make print files',
}

const TEXTURED_FORMATS = ['GLTF', 'FBX', 'USDZ', 'OBJ']
const PRINT_FORMATS = ['STL', '3MF', 'OBJ']
// STL and 3MF come from "Make print files" (exact mm, base, free 3MF), so Convert does not offer them.
const PRINT_ONLY_FORMATS = ['STL', '3MF']
const ANIMATABLE_FORMATS = ['FBX', 'GLTF', 'USDZ']

function opt(id, label, hint) {
  return { id, label, hint }
}

const isLowPoly = (v) => !!TRIPO_MODELS[v.model]?.lowPoly
const isImageSource = (_, ctx) => ctx?.source === 'image'

export const JOB_OPTION_SCHEMAS = {
  mesh: {
    fields: [
      { id: 'profile', type: 'radio', inline: true, label: 'Mesh profile', options: PROFILE_IDS.map((id) => opt(id, MESH_PROFILES[id].label, MESH_PROFILES[id].hint)) },
      { id: 'prompt', type: 'textarea', label: 'Prompt', placeholder: 'A stylised robot fox with brass joints, full body, neutral pose', visibleWhen: (_, ctx) => ctx?.slot === 'concept' },
      { id: 'negativePrompt', type: 'text', label: 'Negative prompt', placeholder: 'blurry, extra limbs', visibleWhen: (_, ctx) => ctx?.slot === 'concept' },
      { id: 'model', advanced: true, type: 'select', label: 'Model version', options: MODEL_IDS.map((id) => opt(id, TRIPO_MODELS[id].label, TRIPO_MODELS[id].hint)) },
      { id: 'texture', type: 'toggle', label: 'Texture / PBR', hint: 'Off = untextured geometry (cheaper, what a printer needs).', visibleWhen: (v) => !isLowPoly(v) },
      { id: 'textureQuality', advanced: true, type: 'radio', label: 'Texture quality', inline: true, options: TEXTURE_QUALITIES.map((q) => opt(q, q)), visibleWhen: (v) => !isLowPoly(v) && v.texture !== false },
      { id: 'geometryQuality', advanced: true, type: 'radio', label: 'Geometry quality', inline: true, options: GEOMETRY_QUALITIES.map((q) => opt(q, q)), visibleWhen: (v) => !isLowPoly(v) },
      { id: 'faceLimit', advanced: true, type: 'range', label: 'Face limit', step: 500, visibleWhen: isLowPoly, range: (v) => TRIPO_MODELS[v.model]?.faceLimit || { min: 1000, max: 20000 } },
      { id: 'quad', advanced: true, type: 'toggle', label: 'Quad topology', hint: 'Quad-dominant output for sculpting / subdivision.', visibleWhen: (v) => !isLowPoly(v) },
      { id: 'orientation', advanced: true, type: 'select', label: 'Orientation', options: ORIENTATIONS.map((o) => opt(o, o === 'align_image' ? 'Align to image' : 'Default')), visibleWhen: isImageSource },
      { id: 'textureAlignment', advanced: true, type: 'select', label: 'Texture alignment', options: TEXTURE_ALIGNMENTS.map((o) => opt(o, o === 'original_image' ? 'Match source image' : 'Geometry')), visibleWhen: (v, ctx) => isImageSource(v, ctx) && v.texture !== false },
      { id: 'autoSize', advanced: true, type: 'toggle', label: 'Auto size', hint: 'Scale the result to real-world size (metres).' },
      { id: 'modelSeed', advanced: true, type: 'number', label: 'Model seed', placeholder: 'random', hint: 'Set a number to reproduce a shape.' },
    ],
  },
  texture: {
    fields: [
      { id: 'prompt', type: 'textarea', label: 'Texture prompt', placeholder: 'Weathered brass, matte black rubber joints, glowing cyan eyes' },
      { id: 'textureQuality', type: 'radio', label: 'Texture quality', inline: true, options: TEXTURE_QUALITIES.map((q) => opt(q, q)) },
      { id: 'textureAlignment', advanced: true, type: 'select', label: 'Texture alignment', options: TEXTURE_ALIGNMENTS.map((o) => opt(o, o === 'original_image' ? 'Match source image' : 'Geometry')) },
    ],
  },
  rig: {
    fields: [
      { id: 'rigType', type: 'select', label: 'Rig type', options: [opt('auto', 'Auto-detect (rig-check)'), ...RIG_TYPES.map((t) => opt(t, t))] },
      { id: 'spec', type: 'radio', label: 'Skeleton spec', inline: true, options: RIG_SPECS.map((s) => opt(s, s === 'mixamo' ? 'Mixamo (Unity / Unreal humanoid)' : 'Tripo')) },
      { id: 'outFormat', advanced: true, type: 'radio', label: 'Rig output', inline: true, options: [opt('glb', 'GLB'), opt('fbx', 'FBX')] },
    ],
  },
  retarget: {
    fields: [
      { id: 'presets', type: 'multiselect', label: 'Animation clips', max: MAX_PRESETS_PER_RETARGET, hint: `Up to ${MAX_PRESETS_PER_RETARGET} clips per job. Each clip is billed separately.`, options: (ctx) => presetsForRigType(ctx?.rigType || 'biped').map((p) => ({ id: p.id, label: p.label, group: p.category })), groups: ANIMATION_CATEGORIES },
    ],
  },
  convert: {
    fields: [
      { id: 'format', type: 'select', label: 'Format', hint: 'For STL / 3MF miniatures use Make print files: exact size in mm and an optional base.', options: CONVERT_FORMAT_IDS.filter((id) => !PRINT_ONLY_FORMATS.includes(id)).map((id) => opt(id, CONVERT_FORMATS[id].label)) },
      { id: 'withAnimation', type: 'toggle', label: 'Include rig + animations', hint: 'Converts the rigged task instead of the raw mesh.', visibleWhen: (v, ctx) => !!ctx?.hasRig && ANIMATABLE_FORMATS.includes(v.format) },
      { id: 'animateInPlace', advanced: true, type: 'toggle', label: 'Animate in place', visibleWhen: (v, ctx) => !!ctx?.hasRig && v.withAnimation && ANIMATABLE_FORMATS.includes(v.format) },
      { id: 'fbxPreset', advanced: true, type: 'select', label: 'FBX preset', options: [opt('none', 'Generic'), opt('mixamo', 'Mixamo (Unity / Unreal)')], visibleWhen: (v) => v.format === 'FBX' },
      { id: 'textureSize', advanced: true, type: 'select', label: 'Texture size', options: [1024, 2048, 4096].map((n) => opt(String(n), `${n} px`)), visibleWhen: (v) => TEXTURED_FORMATS.includes(v.format) },
      { id: 'textureFormat', advanced: true, type: 'select', label: 'Texture format', options: ['PNG', 'JPEG', 'WEBP'].map((f) => opt(f, f)), visibleWhen: (v) => TEXTURED_FORMATS.includes(v.format) },
      { id: 'heightMm', type: 'number', label: 'Print height (mm)', min: 10, max: 1000, hint: 'Needs the mesh opened in the viewport once so its real height is known.', visibleWhen: (v) => PRINT_FORMATS.includes(v.format) },
      { id: 'flattenBottom', advanced: true, type: 'toggle', label: 'Flatten bottom (+5)', visibleWhen: (v) => PRINT_FORMATS.includes(v.format) },
      { id: 'pivotToCenterBottom', advanced: true, type: 'toggle', label: 'Pivot at centre-bottom (+5)', visibleWhen: (v) => PRINT_FORMATS.includes(v.format) },
      { id: 'faceLimit', advanced: true, type: 'number', label: 'Face limit', placeholder: 'keep', min: 500, max: 500000 },
      { id: 'quad', advanced: true, type: 'toggle', label: 'Quad topology (+5)' },
      { id: 'packUv', advanced: true, type: 'toggle', label: 'Pack UVs (+5)', visibleWhen: (v) => TEXTURED_FORMATS.includes(v.format) },
      { id: 'forceSymmetry', advanced: true, type: 'toggle', label: 'Force symmetry (+5)' },
      { id: 'bake', advanced: true, type: 'toggle', label: 'Bake textures (+5)', visibleWhen: (v) => TEXTURED_FORMATS.includes(v.format) },
    ],
  },
  decimate: {
    fields: [
      { id: 'faceLimit', type: 'range', label: 'Target faces', step: 250, range: () => ({ min: 500, max: 50000 }) },
      { id: 'quad', type: 'toggle', label: 'Quad topology' },
    ],
  },
  segment: {
    fields: [{ id: 'note', type: 'note', text: 'Splits the mesh into named parts (head, torso, limbs…). Output is a new GLB stored on this asset.' }],
  },
  complete: {
    fields: [{ id: 'partNames', type: 'text', label: 'Part names (optional)', placeholder: 'left_arm, right_arm', hint: 'Comma-separated. Leave blank to complete every part.' }],
  },
  print: {
    fields: [
      {
        id: 'scale',
        type: 'radio',
        inline: true,
        label: 'Table scale',
        options: () => [...SCALE_PRESETS.map((p) => opt(p.id, p.label, `${p.hint} A human-sized figure stands ${p.mm} mm.`)), opt(CUSTOM_SCALE, 'Custom', 'Type the figure height yourself.')],
      },
      {
        id: 'heightMm',
        type: 'number',
        label: 'Figure height (mm)',
        min: MIN_PRINT_MM,
        max: MAX_PRINT_MM,
        hint: (v) => (v.sizeId && v.sizeId !== 'Medium' && v.scale !== CUSTOM_SCALE ? `${v.sizeId} size: ${v.sizeScale}x the table scale. Height of the figure itself, not counting the base.` : 'Height of the figure itself, not counting the base.'),
      },
      { id: 'baseMm', type: 'select', label: 'Base', hint: `Round, ${BASE_THICKNESS_MM} mm thick, fused under the feet. Defaults to the size category.`, options: () => BASE_SIZES_MM.map((mm) => opt(String(mm), baseLabel(mm))) },
      { id: 'formats', type: 'multiselect', label: 'Files', max: 2, options: () => [opt('STL', 'STL'), opt('3MF', '3MF (built in the app, no extra credits)')] },
      { id: 'note', type: 'note', text: 'Tripo converts the mesh to STL once. The app then stands it upright, scales it to the exact height, adds the base, and checks for holes. Resizing later is free.' },
    ],
  },
}

export const JOB_COPY = {
  mesh: (ctx) => ({
    title: ctx?.slot === 'concept' ? 'Generate 3D model from text?' : ctx?.slot === 'lock' ? 'Generate 3D model from the turnaround?' : 'Generate 3D model from this image?',
    description: ctx?.slot === 'lock'
      ? 'Uploads the front T-pose plus side / back views to Tripo and starts a billed job.'
      : ctx?.slot === 'concept'
        ? 'Sends your prompt to Tripo text-to-model. No character images are uploaded.'
        : ctx?.slot === 'outfit'
          ? 'Uploads this look\'s 2D image to Tripo and starts a billed job.'
          : 'Uploads the mannequin image to Tripo and starts a billed job.',
    confirmLabel: 'Generate 3D',
  }),
  texture: () => ({ title: 'Re-texture this mesh?', description: 'Creates a new textured version (PBR) of the current geometry. The original stays in history.', confirmLabel: 'Re-texture' }),
  rig: () => ({ title: 'Rig this mesh?', description: 'A free rig-check runs first. If Tripo cannot rig the mesh you are not charged.', confirmLabel: 'Rig mesh' }),
  retarget: () => ({ title: 'Add animation clips?', description: 'Retargets Tripo preset clips onto the rig. Each clip becomes a playable GLB in the viewport and an export file.', confirmLabel: 'Animate' }),
  convert: () => ({ title: 'Convert this asset?', description: 'Tripo converts the stored task — nothing is re-generated. Paid flags add 5 credits each.', confirmLabel: 'Convert' }),
  decimate: () => ({ title: 'Build a LOD?', description: 'Decimates the mesh to a face budget. Keeps textures. Stored as an extra LOD file on this asset.', confirmLabel: 'Build LOD' }),
  segment: () => ({ title: 'Segment this mesh?', description: 'Splits the mesh into semantic parts.', confirmLabel: 'Segment' }),
  complete: () => ({ title: 'Complete hidden parts?', description: 'Fills in occluded / missing geometry per part.', confirmLabel: 'Complete' }),
  print: () => ({ title: 'Make print files?', description: 'A tabletop miniature in STL and 3MF, scaled to the exact height in millimetres.', confirmLabel: 'Make print files' }),
}

function profileDefaults(profile) {
  const p = MESH_PROFILES[profile] || MESH_PROFILES.animation
  const g = { ...p.generation }
  return {
    profile: p.id,
    model: g.model,
    texture: g.texture !== false,
    textureQuality: g.textureQuality || 'standard',
    geometryQuality: g.geometryQuality || 'standard',
    quad: !!g.quad,
    autoSize: g.autoSize !== false,
    orientation: g.orientation || 'default',
    textureAlignment: g.textureAlignment || 'original_image',
    faceLimit: TRIPO_MODELS[g.model]?.faceLimit?.def ?? 5000,
  }
}

/** @param {string} kind @param {object} ctx @param {object} preset values to overlay */
export function defaultJobValues(kind, ctx = {}, preset = {}) {
  switch (kind) {
    case 'mesh':
      return { ...profileDefaults(preset.profile || 'animation'), prompt: '', negativePrompt: '', modelSeed: '', ...preset }
    case 'texture':
      return { prompt: '', textureQuality: 'detailed', textureAlignment: 'original_image', ...preset }
    case 'rig':
      return { rigType: ctx.suggestedRigType || 'auto', spec: ctx.suggestedRigType ? 'tripo' : 'mixamo', outFormat: 'glb', ...preset }
    case 'retarget':
      return { presets: [], ...preset }
    case 'convert':
      return {
        format: 'FBX',
        withAnimation: !!ctx.hasRig,
        animateInPlace: false,
        fbxPreset: 'mixamo',
        textureSize: '2048',
        textureFormat: 'PNG',
        heightMm: ctx.record?.printSpec?.heightMm || 100,
        flattenBottom: false,
        pivotToCenterBottom: false,
        faceLimit: '',
        quad: false,
        packUv: false,
        forceSymmetry: false,
        bake: false,
        ...preset,
      }
    case 'decimate':
      return { faceLimit: 4000, quad: false, ...preset }
    case 'segment':
      return { ...preset }
    case 'complete':
      return { partNames: '', ...preset }
    case 'print': {
      const d = ctx.printDefaults || printDefaultsFor({}, ctx.record?.printSpec)
      return {
        scale: scalePresetFor(d.scaleMm) && figureHeightMm(d.scaleMm, d.sizeScale) === d.heightMm ? String(d.scaleMm) : CUSTOM_SCALE,
        heightMm: d.heightMm,
        baseMm: String(d.baseMm),
        sizeScale: d.sizeScale,
        sizeId: d.sizeId,
        formats: ['STL', '3MF'],
        ...preset,
      }
    }
    default:
      return { ...preset }
  }
}

/** Apply one field change, cascading dependent defaults (profile → generation defaults, model → face limit). */
export function applyJobValue(kind, values, fieldId, value) {
  const next = { ...values, [fieldId]: value }
  if (kind === 'mesh') {
    if (fieldId === 'profile') return { ...next, ...profileDefaults(value), prompt: values.prompt, negativePrompt: values.negativePrompt, modelSeed: values.modelSeed }
    if (fieldId === 'model') {
      const info = TRIPO_MODELS[value]
      if (info?.lowPoly) next.faceLimit = clampFaceLimit(value, values.faceLimit)
      if (info?.family === 'p2') next.quad = true
    }
  }
  if (kind === 'print') {
    if (fieldId === 'scale' && value !== CUSTOM_SCALE) next.heightMm = figureHeightMm(Number(value), values.sizeScale)
    if (fieldId === 'heightMm' && values.scale !== CUSTOM_SCALE && Number(value) !== figureHeightMm(Number(values.scale), values.sizeScale)) next.scale = CUSTOM_SCALE
  }
  if (kind === 'convert' && fieldId === 'format') {
    const print = PRINT_FORMATS.includes(value)
    if (print) {
      next.flattenBottom = true
      next.pivotToCenterBottom = true
    }
  }
  return next
}

export function visibleFields(kind, values, ctx = {}) {
  const schema = JOB_OPTION_SCHEMAS[kind]
  if (!schema) return []
  return schema.fields
    .filter((f) => !f.visibleWhen || f.visibleWhen(values, ctx))
    .map((f) => (typeof f.hint === 'function' ? { ...f, hint: f.hint(values, ctx) } : f))
}

/** Split visible fields into the always-shown set and the collapsible "Advanced" set. */
export function splitAdvancedFields(fields) {
  const basic = []
  const advanced = []
  for (const f of fields || []) (f.advanced ? advanced : basic).push(f)
  return { basic, advanced }
}

/** How many advanced fields are switched away from their defaults (shown on the collapsed header). */
export function changedAdvancedCount(kind, values, ctx = {}) {
  const defaults = defaultJobValues(kind, ctx, values?.profile ? { profile: values.profile } : {})
  const { advanced } = splitAdvancedFields(visibleFields(kind, values, ctx))
  return advanced.filter((f) => f.type !== 'note' && String(values?.[f.id] ?? '') !== String(defaults[f.id] ?? '')).length
}

export function fieldOptions(field, ctx = {}) {
  return typeof field.options === 'function' ? field.options(ctx) : field.options || []
}

function numOrUndef(v) {
  if (v === '' || v == null) return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

function splitNames(s) {
  return String(s || '').split(',').map((x) => x.trim()).filter(Boolean)
}

/** Build the convert options (camelCase, for startConvertJob) from dialog values. */
export function convertOptionsFromValues(values, ctx = {}) {
  const fmt = String(values.format || 'FBX').toUpperCase()
  const print = PRINT_FORMATS.includes(fmt)
  const textured = TEXTURED_FORMATS.includes(fmt)
  const anim = !!ctx.hasRig && !!values.withAnimation && ANIMATABLE_FORMATS.includes(fmt)
  const heightMm = numOrUndef(values.heightMm)
  const scaleFactor = print && heightMm ? printScaleFactor(ctx.stats || ctx.record?.stats, heightMm) : null
  return {
    quad: !!values.quad,
    faceLimit: numOrUndef(values.faceLimit),
    textureSize: textured ? numOrUndef(values.textureSize) : undefined,
    textureFormat: textured ? values.textureFormat : undefined,
    flattenBottom: print && !!values.flattenBottom,
    flattenBottomThreshold: print && values.flattenBottom ? 0.01 : undefined,
    pivotToCenterBottom: print && !!values.pivotToCenterBottom,
    withAnimation: anim,
    animateInPlace: anim && !!values.animateInPlace,
    packUv: textured && !!values.packUv,
    forceSymmetry: !!values.forceSymmetry,
    bake: textured && !!values.bake,
    scaleFactor: scaleFactor || undefined,
    fbxPreset: fmt === 'FBX' && values.fbxPreset === 'mixamo' ? 'mixamo' : undefined,
  }
}

/** @returns {{ credits: number, approx: boolean, notes: string[] }} */
export function jobEstimate(kind, values, ctx = {}) {
  const notes = []
  switch (kind) {
    case 'mesh': {
      const est = estimateJobCredits('mesh', { model: values.model, texture: values.texture !== false, textureQuality: values.textureQuality, geometryQuality: values.geometryQuality })
      return { ...est, notes }
    }
    case 'retarget': {
      const n = (values.presets || []).length
      if (!n) notes.push('Pick at least one clip.')
      return { ...estimateJobCredits('retarget', { presets: values.presets || [] }), notes }
    }
    case 'convert': {
      const options = convertOptionsFromValues(values, ctx)
      const payload = buildConvertPayload({ taskId: 'estimate', format: values.format || 'FBX', ...options })
      if (PRINT_FORMATS.includes(String(values.format).toUpperCase()) && !options.scaleFactor) notes.push('Open the mesh in the viewport first so the print height can be applied; otherwise the model keeps its native scale.')
      return { ...estimateJobCredits('convert', { payload }), notes }
    }
    case 'print': {
      // One STL convert; the 3MF is built locally from it.
      const payload = buildConvertPayload({ taskId: 'estimate', format: 'STL', flattenBottom: true, pivotToCenterBottom: true })
      const credits = estimateJobCredits('convert', { payload }).credits
      return { credits, approx: false, notes }
    }
    default:
      return { ...estimateJobCredits(kind, values), notes }
  }
}

/** Arguments for the matching start function in tripoJobs.js (target is merged by the caller). */
export function jobCallArgs(kind, values, ctx = {}) {
  switch (kind) {
    case 'mesh': {
      const seed = numOrUndef(values.modelSeed)
      return {
        profile: values.profile || 'animation',
        prompt: values.prompt || '',
        negativePrompt: values.negativePrompt || '',
        options: {
          model: values.model,
          texture: values.texture !== false,
          textureQuality: values.textureQuality,
          geometryQuality: values.geometryQuality,
          faceLimit: isLowPoly(values) ? numOrUndef(values.faceLimit) : undefined,
          quad: !!values.quad,
          autoSize: values.autoSize !== false,
          orientation: values.orientation,
          textureAlignment: values.textureAlignment,
          seeds: seed == null ? undefined : { model: Math.round(seed) },
        },
      }
    }
    case 'texture':
      return { prompt: values.prompt || '', textureQuality: values.textureQuality || 'standard', textureAlignment: values.textureAlignment }
    case 'rig':
      return { rigType: values.rigType || 'auto', spec: values.spec || 'mixamo', outFormat: values.outFormat || 'glb' }
    case 'retarget':
      return { presets: values.presets || [] }
    case 'convert':
      return { format: String(values.format || 'FBX').toUpperCase(), options: convertOptionsFromValues(values, ctx) }
    case 'decimate':
      return { faceLimit: numOrUndef(values.faceLimit) || 4000, quad: !!values.quad }
    case 'segment':
      return {}
    case 'complete':
      return { partNames: splitNames(values.partNames) }
    case 'print':
      return {
        heightMm: numOrUndef(values.heightMm) || 32,
        baseMm: BASE_SIZES_MM.includes(Number(values.baseMm)) ? Number(values.baseMm) : 0,
        scaleMm: values.scale && values.scale !== CUSTOM_SCALE ? Number(values.scale) : null,
        formats: values.formats?.length ? values.formats : ['STL', '3MF'],
      }
    default:
      return { ...values }
  }
}

/** Validation message or null. */
export function jobValuesError(kind, values, ctx = {}) {
  if (kind === 'mesh' && ctx.slot === 'concept' && !String(values.prompt || '').trim()) return 'Write a prompt first.'
  if (kind === 'retarget' && !(values.presets || []).length) return 'Pick at least one clip.'
  if (kind === 'retarget' && (values.presets || []).length > MAX_PRESETS_PER_RETARGET) return `At most ${MAX_PRESETS_PER_RETARGET} clips per job.`
  if (kind === 'print' && !(values.formats || []).length) return 'Pick at least one file type.'
  if (kind === 'print') {
    const h = Number(values.heightMm)
    if (!Number.isFinite(h) || h < MIN_PRINT_MM || h > MAX_PRINT_MM) return `Figure height must be ${MIN_PRINT_MM}–${MAX_PRINT_MM} mm.`
  }
  return null
}

export { ANIMATION_PRESETS }
