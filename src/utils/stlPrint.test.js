import { describe, expect, it } from 'vitest'
import {
  cylinderTriangles,
  detectUpAxis,
  edgeReport,
  meshBounds,
  parseStl,
  preparePrintMesh,
  threeMfModelXml,
  threeMfPackageFiles,
  writeBinaryStl,
} from './stlPrint'
import { BASE_SIZES_MM, DEFAULT_SCALE_MM, defaultBaseMm, figureHeightMm, printDefaultsFor, printFileTag } from './printSpec'

/** Closed axis-aligned box as 12 outward-facing triangles. */
function box([x0, y0, z0], [x1, y1, z1]) {
  const v = [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ]
  const f = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ]
  return Float32Array.from(f.flatMap((t) => t.flatMap((i) => v[i])))
}

// A Tripo-like figure: Y-up, metres, pivot at centre-bottom. 0.5 wide, 1.8 tall, 0.3 deep.
const yUpFigure = () => box([-0.25, 0, -0.15], [0.25, 1.8, 0.15])

describe('STL parse and write', () => {
  it('round-trips binary STL', () => {
    const tris = yUpFigure()
    const back = parseStl(writeBinaryStl(tris))
    expect(back.length).toBe(tris.length)
    expect(Array.from(back)).toEqual(Array.from(tris))
  })

  it('reads ASCII STL', () => {
    const text = 'solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n'
    const tris = parseStl(new TextEncoder().encode(text))
    expect(Array.from(tris)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0])
  })

  it('rejects garbage', () => {
    expect(() => parseStl(new Uint8Array(4))).toThrow()
    expect(() => parseStl(new TextEncoder().encode('solid nothing here at all'))).toThrow()
  })
})

describe('up axis detection', () => {
  it('finds Y-up from the centre-bottom pivot', () => {
    expect(detectUpAxis(meshBounds(yUpFigure()))).toMatchObject({ axis: 1, sign: 1, method: 'pivot' })
  })

  it('finds Z-up from the pivot', () => {
    const zUp = box([-0.25, -0.15, 0], [0.25, 0.15, 1.8])
    expect(detectUpAxis(meshBounds(zUp))).toMatchObject({ axis: 2, sign: 1 })
  })

  it('uses viewer bounds when the pivot is not at the origin', () => {
    // Millimetre STL, Z-up, not centred: only the GLB reference can tell.
    const zUpMm = box([100, 100, 100], [600, 400, 1900])
    expect(detectUpAxis(meshBounds(zUpMm), [0.5, 1.8, 0.3])).toMatchObject({ axis: 2, method: 'reference', confident: true })
  })

  it('flags a guess when nothing fits', () => {
    const cube = box([3, 3, 3], [4, 4, 4])
    expect(detectUpAxis(meshBounds(cube))).toMatchObject({ confident: false, method: 'guess' })
  })
})

describe('preparePrintMesh', () => {
  it('scales a metre-unit Y-up figure to exactly 32 mm, Z-up, on the bed', () => {
    const { tris, report } = preparePrintMesh(yUpFigure(), { heightMm: 32 })
    const b = meshBounds(tris)
    expect(b.size[2]).toBeCloseTo(32, 3)
    expect(b.min[2]).toBeCloseTo(0, 5)
    expect(b.size[0]).toBeCloseTo((0.5 / 1.8) * 32, 3)
    expect(report).toMatchObject({ heightMm: 32, baseMm: 0, upAxis: '+y', openEdges: 0, nonManifoldEdges: 0 })
  })

  it('gives the same size whatever unit the STL came in', () => {
    const mm = box([-250, 0, -150], [250, 1800, 150])
    expect(preparePrintMesh(mm, { heightMm: 32 }).report.figureWidthMm).toBe(preparePrintMesh(yUpFigure(), { heightMm: 32 }).report.figureWidthMm)
  })

  it('fuses a round base under the figure', () => {
    const { tris, report } = preparePrintMesh(yUpFigure(), { heightMm: 32, baseMm: 25 })
    const b = meshBounds(tris)
    expect(b.min[2]).toBeCloseTo(0, 5)
    expect(report.baseMm).toBe(25)
    expect(report.widthMm).toBeCloseTo(25, 0)
    expect(report.totalHeightMm).toBeGreaterThan(32)
    expect(report.totalHeightMm).toBeLessThan(35.5)
    expect(report.triangles).toBe(12 + 64 * 4)
  })

  it('warns when the figure overhangs its base', () => {
    const wide = box([-1, 0, -1], [1, 1, 1])
    const { report } = preparePrintMesh(wide, { heightMm: 32, baseMm: 25 })
    expect(report.warnings.some((w) => /overhangs/.test(w))).toBe(true)
  })

  it('reports holes', () => {
    const open = yUpFigure().slice(0, 9 * 10)
    expect(preparePrintMesh(open, { heightMm: 32 }).report.openEdges).toBeGreaterThan(0)
  })

  it('throws without a height', () => {
    expect(() => preparePrintMesh(yUpFigure(), { heightMm: 0 })).toThrow()
  })
})

describe('base and edges', () => {
  it('builds a closed cylinder', () => {
    const cyl = cylinderTriangles(25, 0, 3, 32)
    expect(edgeReport(cyl)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 })
    const b = meshBounds(cyl)
    expect(b.size[0]).toBeCloseTo(25, 3)
    expect(b.size[2]).toBeCloseTo(3, 5)
  })
})

describe('3MF', () => {
  it('writes millimetre geometry with welded vertices', () => {
    const xml = threeMfModelXml(box([0, 0, 0], [1, 1, 1]), 'Test <figure>')
    expect(xml).toContain('unit="millimeter"')
    expect((xml.match(/<vertex /g) || []).length).toBe(8)
    expect((xml.match(/<triangle /g) || []).length).toBe(12)
    expect(xml).not.toContain('<figure>')
  })

  it('lists the package parts', () => {
    expect(Object.keys(threeMfPackageFiles(box([0, 0, 0], [1, 1, 1])))).toEqual(['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model'])
  })
})

describe('print presets', () => {
  it('scales the table height by size category', () => {
    expect(figureHeightMm(32, 1)).toBe(32)
    expect(figureHeightMm(32, 1.6)).toBe(51)
    expect(figureHeightMm(28, 0.75)).toBe(21)
  })

  it('derives defaults from the sheet', () => {
    expect(printDefaultsFor({ species: 'Human' })).toMatchObject({ scaleMm: DEFAULT_SCALE_MM, heightMm: 32, baseMm: 25, sizeId: 'Medium' })
    expect(printDefaultsFor({ species: 'True Dragon' })).toMatchObject({ heightMm: 83, baseMm: 75, sizeId: 'Huge' })
    expect(BASE_SIZES_MM).toContain(defaultBaseMm({ size_category: 'Gargantuan' }))
  })

  it('keeps a saved spec, but ignores old 100 mm defaults that predate presets', () => {
    expect(printDefaultsFor({ species: 'Human' }, { heightMm: 54, scaleMm: 54, baseMm: 32 })).toMatchObject({ heightMm: 54, baseMm: 32 })
    expect(printDefaultsFor({ species: 'Human' }, { heightMm: 100 })).toMatchObject({ heightMm: 32 })
  })

  it('tags files with height and base', () => {
    expect(printFileTag({ heightMm: 32, baseMm: 25 })).toBe('32mm_base25')
    expect(printFileTag({ heightMm: 51.4 })).toBe('51mm')
  })
})
