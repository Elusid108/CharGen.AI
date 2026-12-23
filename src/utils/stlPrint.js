/**
 * Client-side print finishing for STL meshes. Pure: works on ArrayBuffers and typed arrays.
 *
 * Tripo's convert endpoint does not document the unit or up axis of its STL output, so the app
 * does not trust a scale factor sent up front. Instead it measures the STL it got back, turns it
 * Z-up (what slicers expect), scales it to the exact figure height in millimetres, optionally
 * fuses a round base under it, and reports what it did.
 */

import { BASE_THICKNESS_MM } from './printSpec'

const AXES = ['x', 'y', 'z']

// --- Parse / write -------------------------------------------------------------------------------

/**
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {Float32Array} 9 floats per triangle (three xyz vertices)
 */
export function parseStl(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.byteLength < 15) throw new Error('That STL file is empty.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const binaryCount = bytes.byteLength >= 84 ? view.getUint32(80, true) : -1
  if (binaryCount >= 0 && 84 + binaryCount * 50 === bytes.byteLength) return parseBinary(view, binaryCount)

  const head = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.byteLength, 512)))
  if (/^\s*solid\b/i.test(head)) {
    const text = new TextDecoder().decode(bytes)
    if (/\bfacet\b/i.test(text)) return parseAscii(text)
  }
  if (binaryCount > 0) {
    const count = Math.min(binaryCount, Math.floor((bytes.byteLength - 84) / 50))
    if (count > 0) return parseBinary(view, count)
  }
  throw new Error('That file is not a readable STL.')
}

function parseBinary(view, count) {
  const out = new Float32Array(count * 9)
  for (let i = 0; i < count; i++) {
    const o = 84 + i * 50 + 12
    for (let j = 0; j < 9; j++) out[i * 9 + j] = view.getFloat32(o + j * 4, true)
  }
  return out
}

function parseAscii(text) {
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g
  const values = []
  let m
  while ((m = re.exec(text))) values.push(Number(m[1]), Number(m[2]), Number(m[3]))
  const usable = values.length - (values.length % 9)
  if (!usable) throw new Error('That STL file has no triangles.')
  return Float32Array.from(values.slice(0, usable))
}

/** Binary STL with recomputed facet normals. */
export function writeBinaryStl(tris, header = 'CharGen.AI print') {
  const count = Math.floor(tris.length / 9)
  const buf = new ArrayBuffer(84 + count * 50)
  const view = new DataView(buf)
  const head = new TextEncoder().encode(header.slice(0, 79))
  new Uint8Array(buf, 0, head.length).set(head)
  view.setUint32(80, count, true)
  for (let i = 0; i < count; i++) {
    const t = i * 9
    const o = 84 + i * 50
    const n = faceNormal(tris, t)
    view.setFloat32(o, n[0], true)
    view.setFloat32(o + 4, n[1], true)
    view.setFloat32(o + 8, n[2], true)
    for (let j = 0; j < 9; j++) view.setFloat32(o + 12 + j * 4, tris[t + j], true)
  }
  return buf
}

function faceNormal(p, t) {
  const ux = p[t + 3] - p[t], uy = p[t + 4] - p[t + 1], uz = p[t + 5] - p[t + 2]
  const vx = p[t + 6] - p[t], vy = p[t + 7] - p[t + 1], vz = p[t + 8] - p[t + 2]
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
  const len = Math.hypot(nx, ny, nz) || 1
  return [nx / len, ny / len, nz / len]
}

// --- Measure -------------------------------------------------------------------------------------

export function meshBounds(tris) {
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < tris.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      const v = tris[i + a]
      if (v < min[a]) min[a] = v
      if (v > max[a]) max[a] = v
    }
  }
  if (!Number.isFinite(min[0])) return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0] }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
}

/**
 * Which STL axis is "up", and whether it points the right way.
 *
 * 1. With the viewer's GLB bounds (Y-up, [w, h, d]) the STL is a uniformly scaled, axis-permuted
 *    copy, so the axis whose share of the box matches the GLB height wins.
 * 2. Otherwise the print convert always asks for pivot-at-centre-bottom, so the up axis is the one
 *    that starts at 0 while the other two are centred on 0.
 * 3. Otherwise Y (glTF convention), flagged as a guess.
 *
 * @returns {{ axis: 0|1|2, sign: 1|-1, confident: boolean, method: 'reference'|'pivot'|'guess' }}
 */
export function detectUpAxis(bounds, referenceBounds = null) {
  const { min, max, size } = bounds
  const ref = Array.isArray(referenceBounds) ? referenceBounds.map(Number) : null
  const sign = (a) => (Math.abs(max[a]) < Math.abs(min[a]) * 0.05 && min[a] < 0 ? -1 : 1)

  if (ref && ref.every((n) => Number.isFinite(n) && n > 0) && size.every((n) => n > 0)) {
    const scores = [0, 1, 2].map((a) => {
      const others = [0, 1, 2].filter((i) => i !== a)
      const pairs = [
        [[a, 1], [others[0], 0], [others[1], 2]],
        [[a, 1], [others[0], 2], [others[1], 0]],
      ]
      return Math.min(...pairs.map((pair) => {
        const r = pair.map(([s, g]) => size[s] / ref[g])
        const mean = (r[0] + r[1] + r[2]) / 3
        return (Math.max(...r) - Math.min(...r)) / mean
      }))
    })
    const order = [0, 1, 2].sort((p, q) => scores[p] - scores[q])
    if (scores[order[0]] < 0.06 && scores[order[1]] - scores[order[0]] > 0.03) {
      return { axis: order[0], sign: sign(order[0]), confident: true, method: 'reference' }
    }
  }

  const pivoted = [0, 1, 2].filter((a) => {
    if (!(size[a] > 0)) return false
    const atZero = Math.min(Math.abs(min[a]), Math.abs(max[a])) / size[a] < 0.02
    const centred = [0, 1, 2].filter((i) => i !== a).every((i) => size[i] === 0 || Math.abs(min[i] + max[i]) / size[i] < 0.06)
    return atZero && centred
  })
  if (pivoted.length === 1) return { axis: pivoted[0], sign: sign(pivoted[0]), confident: true, method: 'pivot' }

  return { axis: 1, sign: 1, confident: false, method: 'guess' }
}

// --- Transform -----------------------------------------------------------------------------------

/** Rotate in place so `up` becomes +Z (proper rotations only, so winding and normals stay valid). */
export function orientZUp(tris, up) {
  const { axis, sign } = up
  for (let i = 0; i < tris.length; i += 3) {
    let x = tris[i], y = tris[i + 1], z = tris[i + 2]
    if (axis === 1) [x, y, z] = [x, -z, y]
    else if (axis === 0) [x, y, z] = [y, z, x]
    if (sign < 0) [y, z] = [-y, -z]
    tris[i] = x
    tris[i + 1] = y
    tris[i + 2] = z
  }
  return tris
}

/** Closed cylinder centred on the origin, from z0 to z1. */
export function cylinderTriangles(diameterMm, z0, z1, segments = 64) {
  const r = diameterMm / 2
  const out = new Float32Array(segments * 4 * 9)
  let o = 0
  const put = (...v) => { out.set(v, o); o += 9 }
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2
    const a1 = ((i + 1) / segments) * Math.PI * 2
    const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r
    const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r
    put(0, 0, z1, x0, y0, z1, x1, y1, z1) // top, facing +Z
    put(0, 0, z0, x1, y1, z0, x0, y0, z0) // bottom, facing -Z
    put(x0, y0, z0, x1, y1, z0, x1, y1, z1) // side
    put(x0, y0, z0, x1, y1, z1, x0, y0, z1)
  }
  return out
}

/** Open (boundary) and non-manifold edge counts after welding coincident vertices. */
export function edgeReport(tris) {
  const ids = new Map()
  const index = new Uint32Array(tris.length / 3)
  const q = (v) => Math.round(v * 1e4)
  for (let i = 0, n = 0; i < tris.length; i += 3, n++) {
    const key = `${q(tris[i])},${q(tris[i + 1])},${q(tris[i + 2])}`
    let id = ids.get(key)
    if (id === undefined) {
      id = ids.size
      ids.set(key, id)
    }
    index[n] = id
  }
  const nv = ids.size
  const edges = new Map()
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e], b = index[t + ((e + 1) % 3)]
      if (a === b) continue
      const k = a < b ? a * nv + b : b * nv + a
      edges.set(k, (edges.get(k) || 0) + 1)
    }
  }
  let open = 0
  let nonManifold = 0
  for (const c of edges.values()) {
    if (c === 1) open++
    else if (c > 2) nonManifold++
  }
  return { vertices: nv, openEdges: open, nonManifoldEdges: nonManifold }
}

/**
 * Orient, scale and optionally base a mesh for printing.
 * @param {Float32Array} source triangles
 * @param {{ heightMm: number, baseMm?: number, referenceBounds?: number[]|null, checkEdges?: boolean }} opts
 * @returns {{ tris: Float32Array, report: object }}
 */
export function preparePrintMesh(source, { heightMm, baseMm = 0, referenceBounds = null, checkEdges = true } = {}) {
  const target = Number(heightMm)
  if (!(target > 0)) throw new Error('Pick a print height first.')
  if (!source?.length) throw new Error('That mesh has no triangles.')
  const tris = Float32Array.from(source)
  const up = detectUpAxis(meshBounds(tris), referenceBounds)
  orientZUp(tris, up)

  const b = meshBounds(tris)
  if (!(b.size[2] > 0)) throw new Error('That mesh is flat, so it cannot be scaled to a height.')
  const k = target / b.size[2]
  const cx = (b.min[0] + b.max[0]) / 2
  const cy = (b.min[1] + b.max[1]) / 2
  const base = Number(baseMm) > 0 ? Number(baseMm) : 0
  const sink = base ? Math.min(0.6, BASE_THICKNESS_MM * 0.3) : 0
  const lift = base ? BASE_THICKNESS_MM - sink : 0
  for (let i = 0; i < tris.length; i += 3) {
    tris[i] = (tris[i] - cx) * k
    tris[i + 1] = (tris[i + 1] - cy) * k
    tris[i + 2] = (tris[i + 2] - b.min[2]) * k + lift
  }

  const figure = { widthMm: b.size[0] * k, depthMm: b.size[1] * k, heightMm: target }
  const edges = checkEdges ? edgeReport(tris) : null
  let out = tris
  if (base) {
    const cyl = cylinderTriangles(base, 0, BASE_THICKNESS_MM)
    out = new Float32Array(tris.length + cyl.length)
    out.set(tris)
    out.set(cyl, tris.length)
  }
  const total = meshBounds(out)

  const warnings = []
  if (!up.confident) warnings.push('Could not tell which way is up; check the orientation in your slicer.')
  const footprint = Math.max(figure.widthMm, figure.depthMm)
  if (base && footprint > base * 1.15) warnings.push(`The figure is ${footprint.toFixed(0)} mm across and overhangs the ${base} mm base. Pick a bigger base or expect supports.`)
  if (!base && Math.min(figure.widthMm, figure.depthMm) < target * 0.2) warnings.push('Tall and narrow with no base: it may tip over. A base is recommended.')
  if (target < 40) warnings.push('Fine details under about 0.5 mm (fingers, weapons, hair) may not survive FDM printing at this scale. A resin printer handles it better.')
  if (edges?.openEdges) warnings.push(`${edges.openEdges.toLocaleString()} open edges: the mesh has holes. Most slicers repair this on import.`)
  if (edges?.nonManifoldEdges) warnings.push(`${edges.nonManifoldEdges.toLocaleString()} non-manifold edges. Run your slicer's repair if it reports errors.`)

  return {
    tris: out,
    report: {
      heightMm: round1(target),
      totalHeightMm: round1(total.size[2]),
      widthMm: round1(total.size[0]),
      depthMm: round1(total.size[1]),
      figureWidthMm: round1(figure.widthMm),
      figureDepthMm: round1(figure.depthMm),
      baseMm: base,
      triangles: out.length / 9,
      upAxis: `${up.sign < 0 ? '-' : '+'}${AXES[up.axis]}`,
      upMethod: up.method,
      openEdges: edges ? edges.openEdges : null,
      nonManifoldEdges: edges ? edges.nonManifoldEdges : null,
      warnings,
      measuredAt: Date.now(),
    },
  }
}

function round1(n) {
  return Math.round(n * 10) / 10
}

// --- 3MF -----------------------------------------------------------------------------------------

const fmt = (n) => (Math.round(n * 1e4) / 1e4).toString()

/** 3D/3dmodel.model XML in millimetres, with welded vertices. */
export function threeMfModelXml(tris, name = 'CharGen.AI figure') {
  const ids = new Map()
  const verts = []
  const faces = []
  for (let i = 0; i < tris.length; i += 9) {
    const f = []
    for (let v = 0; v < 3; v++) {
      const o = i + v * 3
      const key = `${fmt(tris[o])} ${fmt(tris[o + 1])} ${fmt(tris[o + 2])}`
      let id = ids.get(key)
      if (id === undefined) {
        id = ids.size
        ids.set(key, id)
        verts.push(`<vertex x="${fmt(tris[o])}" y="${fmt(tris[o + 1])}" z="${fmt(tris[o + 2])}"/>`)
      }
      f.push(id)
    }
    if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) faces.push(`<triangle v1="${f[0]}" v2="${f[1]}" v3="${f[2]}"/>`)
  }
  const safeName = String(name).replace(/[<>&"]/g, '')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    `<metadata name="Title">${safeName}</metadata>`,
    '<metadata name="Application">CharGen.AI</metadata>',
    '<resources>',
    `<object id="1" type="model" name="${safeName}"><mesh><vertices>`,
    verts.join(''),
    '</vertices><triangles>',
    faces.join(''),
    '</triangles></mesh></object>',
    '</resources>',
    '<build><item objectid="1"/></build>',
    '</model>',
  ].join('\n')
}

/** Every file inside a 3MF package, path → text. Zip it with any ZIP writer (STORE or DEFLATE). */
export function threeMfPackageFiles(tris, name) {
  return {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
    '3D/3dmodel.model': threeMfModelXml(tris, name),
  }
}
