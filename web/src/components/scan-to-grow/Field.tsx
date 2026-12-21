import { useEffect, useMemo } from 'react'
import {
  animate,
  motion,
  useMotionValue,
  usePresence,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { ease, useMotionTokens, useShouldReduceMotion } from '@animate-ui/react/utils/motion'
import { encodeEan13 } from './ean13'
import { BAR_RATIO, GRAINS, PANICLE_STEM, growField, type Clump, type Head, type Leaf, type Tiller } from './plants'

/** bar: the barcode stands in the soil · reading: the laser sweeps · beep: read · done */
export type Stage = 'bar' | 'reading' | 'beep' | 'done'

type Signals = {
  stage: Stage
  /** Seconds the laser takes to cross the barcode. */
  sweep: number
  /** Seconds of sway, advanced only while the field is on screen. */
  time: MotionValue<number>
  /** Pointer position across the barcode (0–1) and whether it's blowing (0/1). */
  pointerX: MotionValue<number>
  presence: MotionValue<number>
  /** A breeze crossing the field after each sale (its front, 0–1 across the barcode). */
  breeze: MotionValue<number>
}

const RISE = 0.3 // s: the barcode rises out of the soil from left to right
const HARVEST = 0.25 // s: harvested from left to right, like a combine
const INK = '#10231a'

/** One product's barcode, growing into its field. Harvested (sunk back) when it leaves. */
export function Field({ productId, code, ...signals }: Signals & { productId: string; code: string }) {
  const clumps = useMemo(() => growField(productId, encodeEan13(code)), [productId, code])
  return clumps.map((clump) => <ClumpView key={clump.id} clump={clump} {...signals} />)
}

function ClumpView({ clump, stage, sweep, time, pointerX, presence, breeze }: Signals & { clump: Clump }) {
  const reduce = useShouldReduceMotion()
  const { spring, transition } = useMotionTokens()
  const [isPresent, safeToRemove] = usePresence()
  // Reduced motion: nothing rises, grows or sways; the bar fades out as the grown plant fades in.
  const grown = reduce ? stage === 'beep' || stage === 'done' : stage !== 'bar'
  const barLift = BAR_RATIO / clump.r

  // How much of the plant stands above the soil: 0 buried, barLift a barcode bar, 1 grown.
  const lift = useMotionValue(reduce || grown ? 1 : 0)
  const ink = useMotionValue(grown || reduce ? 0 : 1)
  const shown = useMotionValue(reduce && !grown ? 0 : 1)
  const ripe = useMotionValue(grown ? 1 : 0)

  useEffect(() => {
    if (!isPresent) {
      const leave: Promise<unknown> = reduce
        ? Promise.all([animate(shown, 0, transition.reveal).finished, animate(ink, 0, transition.reveal).finished])
        : animate(lift, 0, { ...spring.reflow, delay: clump.center * HARVEST }).finished
      leave.then(() => safeToRemove?.())
      return
    }
    if (reduce) {
      animate(shown, grown ? 1 : 0, transition.reveal)
      animate(ink, grown ? 0 : 1, transition.reveal)
      ripe.jump(1)
      return
    }
    if (!grown) {
      animate(lift, barLift, { ...spring.entrance, delay: 0.1 + clump.center * RISE })
      return
    }
    // The laser reads the bar: its ink clears and it shoots up into a clump, then ripens.
    const readAt = clump.center * sweep
    animate(lift, 1, { ...spring.bounce, delay: readAt })
    animate(ink, 0, { ...transition.reveal, delay: readAt })
    animate(ripe, 1, { duration: 1.2, ease: ease.color, delay: readAt + 0.9 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent, grown, reduce])

  const flex = useTransform(lift, [barLift, 1], [0, 1], { clamp: true })
  const rise = useTransform(lift, (l) => `${((1 - l) * 100).toFixed(3)}%`)
  // The printed bar rises with the plant only up to a bar's height, then dissolves in place.
  const inkRise = useTransform(lift, (l) => `${((1 - Math.min(l, barLift) / barLift) * 100).toFixed(3)}%`)
  const plant = useTransform(ink, (v) => 1 - v)
  // Wind from the pointer: clumps on either side lean away from it, most at ~9% of the width.
  // The sale's breeze bows each clump forward as its front passes.
  const wind = useTransform([pointerX, presence, breeze], ([px, on, front]: number[]) => {
    const d = (clump.center - px) / 0.09
    const b = (clump.center - front) / 0.12
    return on * 26 * d * Math.exp((-d * d) / 2) + 10 * Math.exp(-b * b)
  })
  const gust = useSpring(wind, { stiffness: clump.stiffness, damping: 7 })
  const bend = useTransform([flex, time, gust], ([f, t, g]: number[]) => {
    if (reduce || f === 0) return 'none'
    const wave = Math.sin((t / 3.4) * Math.PI * 2 - clump.center * 7)
    const flutter = 0.35 * Math.sin((t / 1.9) * Math.PI * 2 + clump.phase)
    return `rotate(${(f * (clump.sway * (wave + flutter) + g)).toFixed(3)}deg)`
  })

  return (
    <div className="absolute bottom-0 h-full" style={{ left: `${clump.left}%`, width: `${clump.width}%` }}>
      <motion.div className="absolute inset-0" style={{ transform: bend, transformOrigin: '50% 100%', opacity: shown }}>
        <motion.div className="absolute inset-x-0 bottom-0" style={{ height: `${clump.r * 100}%`, y: rise }}>
          <motion.div className="absolute inset-0" style={{ opacity: plant }}>
            {clump.tillers.map((tiller, j) => (
              <TillerView key={j} tiller={tiller} flex={flex} ripe={ripe} />
            ))}
          </motion.div>
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute inset-x-0 bottom-0"
        style={{ height: `${BAR_RATIO * 100}%`, background: INK, opacity: ink, y: inkRise }}
      />
    </div>
  )
}

function TillerView({ tiller, flex, ripe }: { tiller: Tiller; flex: MotionValue<number>; ripe: MotionValue<number> }) {
  // The clump opens like a fan as it grows.
  const transform = useTransform(flex, (f) => `translateX(-50%) rotate(${(tiller.fan * f).toFixed(2)}deg)`)
  return (
    <motion.div
      className="absolute bottom-0"
      style={{
        left: `${tiller.left}%`,
        height: `${tiller.height}%`,
        width: 'max(1.5px, 0.42cqw)',
        transform,
        transformOrigin: '50% 100%',
      }}
    >
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,#1b4332,#2d6a4f_45%,#52b788)]"
        style={
          tiller.blade
            ? { clipPath: 'polygon(50% 0, 100% 7%, 100% 100%, 0 100%, 0 7%)' }
            : { borderRadius: '999px 999px 0 0' }
        }
      />
      {tiller.leaves.map((leaf, k) => (
        <LeafView key={k} leaf={leaf} flex={flex} />
      ))}
      {tiller.head && <HeadView head={tiller.head} flex={flex} ripe={ripe} />}
    </motion.div>
  )
}

function LeafView({ leaf, flex }: { leaf: Leaf; flex: MotionValue<number> }) {
  // Folded against the stem, the leaf unfurls outward as the clump grows.
  const transform = useTransform(
    flex,
    (f) => `rotate(${(-36 * (1 - f) + leaf.tilt * f).toFixed(2)}deg) scale(${f.toFixed(3)})`,
  )
  return (
    <span
      className="absolute left-1/2"
      style={{ bottom: `${leaf.at}%`, transform: leaf.side < 0 ? 'scaleX(-1)' : undefined }}
    >
      <motion.svg
        viewBox="0 0 40 64"
        aria-hidden
        className="absolute bottom-0 left-0 overflow-visible"
        style={{
          width: `calc(9.4cqh * ${leaf.size})`,
          height: `calc(15cqh * ${leaf.size})`,
          transform,
          transformOrigin: '0% 100%',
        }}
      >
        <path d="M0 64C6 42 18 18 40 0C24 20 12 42 5 64Z" fill={leaf.tone} />
        <path d="M2.5 64C9 42 20 19 40 0" fill="none" stroke="#95d5b2" strokeWidth="1.2" opacity={0.55} />
      </motion.svg>
    </span>
  )
}

function HeadView({ head, flex, ripe }: { head: Head; flex: MotionValue<number>; ripe: MotionValue<number> }) {
  // The head swells out of the tip, then bows as it ripens: the fuller the ear, the lower it bows.
  const transform = useTransform([flex, ripe], ([f, r]: number[]) => {
    const s = Math.min(1, Math.max(0, (f - 0.55) / 0.45))
    return `scaleX(${head.flip}) rotate(${(head.droop + r * 26).toFixed(2)}deg) scale(${s.toFixed(3)})`
  })
  const k = head.size
  return (
    <motion.svg
      viewBox="0 0 26 44"
      aria-hidden
      className="absolute bottom-full left-1/2 overflow-visible"
      style={{
        width: `calc(9.5cqh * ${k})`,
        height: `calc(16cqh * ${k})`,
        marginLeft: `calc(-0.73cqh * ${k})`,
        marginBottom: `calc(-0.5cqh * ${k})`,
        transform,
        transformOrigin: '8% 100%',
      }}
    >
      <Panicle stem="#52b788" grain="#95d5b2" />
      {/* Ripening: the gold head fades in over the green one. */}
      <motion.g style={{ opacity: ripe }}>
        <Panicle stem="#b08451" grain="#e9c46a" edge="#c08f4f" />
      </motion.g>
    </motion.svg>
  )
}

function Panicle({ stem, grain, edge }: { stem: string; grain: string; edge?: string }) {
  return (
    <>
      <path d={PANICLE_STEM} fill="none" stroke={stem} strokeWidth="1.3" strokeLinecap="round" />
      {GRAINS.map((g, i) => (
        <ellipse
          key={i}
          cx={g.cx}
          cy={g.cy}
          rx="1.5"
          ry="3.1"
          fill={grain}
          stroke={edge}
          strokeWidth={edge ? 0.5 : 0}
          transform={`rotate(${g.rotate} ${g.cx} ${g.cy})`}
        />
      ))}
    </>
  )
}
