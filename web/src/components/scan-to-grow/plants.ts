import { MODULES, type Bar } from './ean13'

/** How tall a barcode bar stands, as a share of the field's height. */
export const BAR_RATIO = 0.34

export type Leaf = { at: number; side: 1 | -1; size: number; tilt: number; tone: string }
export type Head = { droop: number; size: number; flip: 1 | -1 }
export type Tiller = {
  /** Center, in % of the clump's width. */
  left: number
  /** In % of the clump's height. */
  height: number
  /** Fan angle once grown, in degrees. */
  fan: number
  blade: boolean
  leaves: Leaf[]
  head: Head | null
}
export type Clump = {
  id: string
  /** Left edge and width, in % of the barcode's width (exactly the bar's). */
  left: number
  width: number
  /** The bar's center, 0–1 from the left: when the laser reads it. */
  center: number
  /** Grown height, as a share of the field's height. */
  r: number
  tillers: Tiller[]
  /** The clump's own wind spring: taller clumps swing slower. */
  stiffness: number
  phase: number
  sway: number
}

// mulberry32, seeded from a string: the same product always grows the same field.
function seeded(seed: string) {
  let a = 0
  for (let i = 0; i < seed.length; i++) a = (Math.imul(31, a) + seed.charCodeAt(i)) | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const BASE_HEIGHT = [0, 0.56, 0.74, 0.86, 0.95]

// [height range on the stem (%), size range, color]: darker and larger low down.
const LEAF_LEVELS: [[number, number], [number, number], string][] = [
  [[3, 10], [0.95, 1.15], '#2d6a4f'],
  [[22, 34], [0.8, 1], '#40916c'],
  [[44, 56], [0.6, 0.8], '#52b788'],
]

/**
 * Every bar becomes a clump of rice: one tiller per module of its width,
 * so a 1-module bar is a single blade and a 4-module bar a full clump with heads.
 */
export function growField(productId: string, bars: Bar[]): Clump[] {
  return bars.map((bar, i) => {
    const rand = seeded(`${productId}:${i}`)
    const between = (min: number, max: number) => min + (max - min) * rand()
    const center = (bar.start + bar.width / 2) / MODULES
    const hill = 0.88 + 0.12 * Math.sin(center * Math.PI)
    const r = Math.min(1, BASE_HEIGHT[bar.width] * hill + between(-0.05, 0.04))
    const mid = (bar.width - 1) / 2
    const tallestAt = Math.round(mid)

    const tillers = Array.from({ length: bar.width }, (_, j): Tiller => {
      const tallest = j === tallestAt
      const blade = bar.width === 1
      const side: 1 | -1 = j < mid ? -1 : j > mid ? 1 : rand() < 0.5 ? -1 : 1
      // Long blades from low on the stem, alternating sides: a clump, not a stick.
      const leaves = LEAF_LEVELS.slice(0, blade ? 2 : 3).map(
        ([at, size, tone], k): Leaf => ({
          at: between(at[0], at[1]),
          side: k % 2 === 0 ? side : side === 1 ? -1 : 1,
          size: between(size[0], size[1]) * (blade ? 0.8 : 1),
          tilt: between(2, 14) - k * 3,
          tone,
        }),
      )
      return {
        left: ((j + 0.5) / bar.width) * 100,
        height: tallest ? 100 : between(74, 92),
        fan: (j - mid) * between(4, 6.5) + between(-2.5, 2.5),
        blade,
        leaves,
        head:
          blade || (!tallest && rand() < 0.45)
            ? null
            : { droop: between(-6, 10), size: between(0.85, 1.12), flip: rand() < 0.3 ? -1 : 1 },
      }
    })

    return {
      id: `${productId}-${i}`,
      left: (bar.start / MODULES) * 100,
      width: (bar.width / MODULES) * 100,
      center,
      r,
      tillers,
      stiffness: 70 + (1 - r) * 90 + between(-8, 8),
      phase: between(0, Math.PI * 2),
      sway: 1.1 + r * 1.5,
    }
  })
}

// The rice head (panicle): a stem arching over and drooping, grains along it.
type Pt = readonly [number, number]
type Seg = readonly [Pt, Pt, Pt, Pt]
const SEG_UP: Seg = [[2, 44], [3, 26], [9, 9], [19, 6]]
const SEG_DOWN: Seg = [[19, 6], [23, 5], [25.5, 9], [24.5, 16]]
export const PANICLE_STEM = 'M2 44 C3 26 9 9 19 6 C23 5 25.5 9 24.5 16'

function at([p0, p1, p2, p3]: Seg, t: number) {
  const u = 1 - t
  const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
  const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI }
}

export const GRAINS = [
  ...[0.5, 0.66, 0.82, 0.97].map((t) => at(SEG_UP, t)),
  ...[0.22, 0.48, 0.74, 1].map((t) => at(SEG_DOWN, t)),
].map(({ x, y, angle }, i) => {
  const side = i % 2 === 0 ? 1 : -1
  const normal = ((angle + 90) * Math.PI) / 180
  return {
    cx: +(x + Math.cos(normal) * 1.7 * side).toFixed(2),
    cy: +(y + Math.sin(normal) * 1.7 * side).toFixed(2),
    rotate: +(angle - 90 + side * 28).toFixed(1),
  }
})
