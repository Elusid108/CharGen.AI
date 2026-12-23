import { printDefaultsFor } from './printSpec'
import { describe, it, expect } from 'vitest'
import {
  JOB_OPTION_SCHEMAS,
  defaultJobValues,
  applyJobValue,
  visibleFields,
  fieldOptions,
  jobEstimate,
  jobCallArgs,
  jobValuesError,
  convertOptionsFromValues,
  splitAdvancedFields,
  changedAdvancedCount,
} from './tripoJobSchemas'

describe('tripoJobSchemas', () => {
  it('keeps the mesh dialog short: only profile and texture are basic for image sources', () => {
    const ctx = { slot: 'mannequin', source: 'image' }
    const v = defaultJobValues('mesh', ctx, { profile: 'print' })
    const { basic, advanced } = splitAdvancedFields(visibleFields('mesh', v, ctx))
    expect(basic.map((f) => f.id)).toEqual(['profile', 'texture'])
    expect(advanced.map((f) => f.id)).toContain('modelSeed')
    expect(changedAdvancedCount('mesh', v, ctx)).toBe(0)
    expect(changedAdvancedCount('mesh', { ...v, quad: true }, ctx)).toBe(1)
  })

  it('rig defaults to the body plan skeleton for non-humanoids', () => {
    expect(defaultJobValues('rig', {}).rigType).toBe('auto')
    const quad = defaultJobValues('rig', { suggestedRigType: 'quadruped' })
    expect(quad.rigType).toBe('quadruped')
    expect(quad.spec).toBe('tripo')
  })

  it('convert keeps format, animation and print height basic', () => {
    const ctx = { hasRig: true }
    const v = applyJobValue('convert', defaultJobValues('convert', ctx), 'format', 'STL')
    const { basic } = splitAdvancedFields(visibleFields('convert', v, ctx))
    expect(basic.map((f) => f.id)).toEqual(['format', 'heightMm'])
  })

  it('has a schema for every job kind', () => {
    expect(Object.keys(JOB_OPTION_SCHEMAS).sort()).toEqual(['complete', 'convert', 'decimate', 'mesh', 'print', 'retarget', 'rig', 'segment', 'texture'])
  })

  it('mesh defaults follow the profile and cascade on profile change', () => {
    const anim = defaultJobValues('mesh', { slot: 'lock', source: 'multiview' })
    expect(anim.profile).toBe('animation')
    expect(anim.texture).toBe(true)
    expect(anim.textureQuality).toBe('detailed')
    const print = applyJobValue('mesh', { ...anim, prompt: 'keep me' }, 'profile', 'print')
    expect(print.texture).toBe(false)
    expect(print.geometryQuality).toBe('detailed')
    expect(print.prompt).toBe('keep me')
    const p1 = applyJobValue('mesh', anim, 'model', 'P1-20260311')
    expect(p1.faceLimit).toBe(5000)
    const ids = visibleFields('mesh', p1, { slot: 'lock', source: 'multiview' }).map((f) => f.id)
    expect(ids).toContain('faceLimit')
    expect(ids).not.toContain('textureQuality')
    expect(ids).not.toContain('orientation')
    expect(visibleFields('mesh', anim, { slot: 'mannequin', source: 'image' }).map((f) => f.id)).toContain('orientation')
    expect(visibleFields('mesh', anim, { slot: 'concept', source: 'text' }).map((f) => f.id)).toContain('prompt')
  })

  it('estimates mesh and retarget costs', () => {
    const anim = defaultJobValues('mesh', {})
    expect(jobEstimate('mesh', anim).credits).toBeGreaterThan(0)
    expect(jobEstimate('retarget', { presets: ['idle', 'walk', 'run'] }).credits).toBe(30)
    expect(jobEstimate('retarget', { presets: [] }).notes.length).toBe(1)
    expect(jobValuesError('retarget', { presets: [] })).toMatch(/at least one/)
    expect(jobValuesError('retarget', { presets: ['a', 'b', 'c', 'd', 'e', 'f'] })).toMatch(/At most 5/)
  })

  it('filters retarget presets by rig type', () => {
    const field = JOB_OPTION_SCHEMAS.retarget.fields[0]
    expect(fieldOptions(field, { rigType: 'quadruped' }).map((o) => o.id)).toEqual(['quadruped-walk'])
    expect(fieldOptions(field, { rigType: 'biped' }).length).toBe(11)
  })

  it('builds convert options, applies print scale, and prices paid flags', () => {
    const ctx = { hasRig: true, stats: { bounds: [0.5, 1.8, 0.4] } }
    const v = applyJobValue('convert', defaultJobValues('convert', ctx), 'format', 'STL')
    expect(v.flattenBottom).toBe(true)
    const opts = convertOptionsFromValues({ ...v, heightMm: 180 }, ctx)
    expect(opts.scaleFactor).toBeCloseTo(0.1, 6)
    expect(opts.withAnimation).toBe(false)
    expect(jobEstimate('convert', { ...v, heightMm: 180 }, ctx).credits).toBe(15)
    const fbx = defaultJobValues('convert', ctx)
    expect(fbx.withAnimation).toBe(true)
    const args = jobCallArgs('convert', fbx, ctx)
    expect(args.format).toBe('FBX')
    expect(args.options.withAnimation).toBe(true)
    expect(args.options.fbxPreset).toBe('mixamo')
    expect(args.options.textureSize).toBe(2048)
    expect(jobEstimate('convert', fbx, ctx).credits).toBe(5)
    expect(jobEstimate('convert', { ...v, heightMm: 180 }, { hasRig: false }).notes.length).toBe(1)
  })

  it('prices print files as one flagged STL convert, with the 3MF built locally', () => {
    const est = jobEstimate('print', defaultJobValues('print', { record: { printSpec: { heightMm: 120 } } }), {})
    expect(est.credits).toBe(15)
    expect(est.notes).toEqual([])
    expect(jobCallArgs('print', { heightMm: '150', formats: ['STL'] }).heightMm).toBe(150)
  })

  it('print defaults to 32 mm heroic and scales by size category', () => {
    const human = defaultJobValues('print', { printDefaults: printDefaultsFor({ species: 'Human' }) })
    expect(human).toMatchObject({ scale: '32', heightMm: 32, baseMm: '25' })
    const ogre = defaultJobValues('print', { printDefaults: printDefaultsFor({ size_category: 'Large' }) })
    expect(ogre).toMatchObject({ scale: '32', heightMm: 51, baseMm: '50' })
    const at28 = applyJobValue('print', ogre, 'scale', '28')
    expect(at28.heightMm).toBe(45)
    const typed = applyJobValue('print', at28, 'heightMm', 60)
    expect(typed.scale).toBe('custom')
    expect(jobCallArgs('print', typed)).toEqual({ heightMm: 60, baseMm: 50, scaleMm: null, formats: ['STL', '3MF'] })
    expect(jobCallArgs('print', at28).scaleMm).toBe(28)
    expect(jobValuesError('print', { ...typed, heightMm: 2 })).toMatch(/mm/)
    expect(visibleFields('print', ogre, {}).find((f) => f.id === 'heightMm').hint).toMatch(/Large size/)
  })

  it('convert no longer offers STL / 3MF', () => {
    const ids = fieldOptions(JOB_OPTION_SCHEMAS.convert.fields[0], {}).map((o) => o.id)
    expect(ids).not.toContain('STL')
    expect(ids).not.toContain('3MF')
    expect(ids).toContain('OBJ')
  })

  it('maps mesh values to start-job args', () => {
    const v = { ...defaultJobValues('mesh', {}), modelSeed: '42', model: 'P1-20260311', faceLimit: 3000 }
    const args = jobCallArgs('mesh', v)
    expect(args.options.seeds).toEqual({ model: 42 })
    expect(args.options.faceLimit).toBe(3000)
    expect(jobCallArgs('complete', { partNames: 'a, b ,,c' }).partNames).toEqual(['a', 'b', 'c'])
    expect(jobValuesError('mesh', { prompt: ' ' }, { slot: 'concept' })).toMatch(/prompt/)
  })
})
