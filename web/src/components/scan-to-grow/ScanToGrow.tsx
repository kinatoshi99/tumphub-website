import { useCallback, useEffect, useRef, useState, type ComponentProps, type PointerEvent } from 'react'
import {
  AnimatePresence,
  animate,
  inView,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { Button } from '@animate-ui/react/primitives/buttons/button'
import { RollingText } from '@animate-ui/react/primitives/texts/rolling'
import { SlidingNumber } from '@animate-ui/react/primitives/texts/sliding-number'
import {
  ReducedMotionConfig,
  blur,
  scale,
  shift,
  useMotionTokens,
  useShouldReduceMotion,
} from '@animate-ui/react/utils/motion'
import { DIGIT_CENTERS, MODULES } from './ean13'
import { Field, type Stage } from './Field'
import { BAR_RATIO } from './plants'
import { PRODUCTS, START_TOTAL, type Product } from './products'

const SWEEP = 1.5 // s: the laser reads at a scanner's steady speed (linear)

/**
 * Scan to Grow: a POS display where every barcode scanned grows into a rice field.
 * The barcode is a real EAN-13; the laser reads it bar by bar, each bar sprouts into
 * a clump (one tiller per module of its width), ripens, and sways in the pointer's wind.
 */
export default function ScanToGrow() {
  return (
    <ReducedMotionConfig remount>
      <ScanToGrowSection />
    </ReducedMotionConfig>
  )
}

function ScanToGrowSection() {
  const reduce = useShouldReduceMotion()
  const { spring, transition } = useMotionTokens()
  const sceneRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const visible = useInView(sceneRef)

  const [scan, setScan] = useState<{ uid: number; index: number } | null>(null)
  const [stage, setStage] = useState<Stage>('bar')
  const [total, setTotal] = useState(START_TOTAL)
  const [chip, setChip] = useState<{ uid: number; price: number } | null>(null)
  const [status, setStatus] = useState('')
  const [greened, setGreened] = useState(false)
  const totalRef = useRef(START_TOTAL)

  const product = scan ? PRODUCTS[scan.index] : null
  const sweep = reduce ? 0.6 : SWEEP

  // A new scan harvests the field at once, wherever it is, and plants the next barcode.
  const scanNext = useCallback(() => {
    setScan((s) => ({ uid: (s?.uid ?? 0) + 1, index: s ? (s.index + 1) % PRODUCTS.length : 0 }))
    setStage('bar')
    setChip(null)
  }, [])

  // Delight on arrival: the first product is scanned once the scene is in view
  // (or focus enters it first). Later arrivals leave the field as it is.
  const scanFirst = useCallback(() => {
    setScan((s) => s ?? { uid: 1, index: 0 })
  }, [])
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    return inView(scene, () => scanFirst(), { amount: 0.45 })
  }, [scanFirst])

  useEffect(() => {
    if (!scan) return
    const item = PRODUCTS[scan.index]
    const readAt = reduce ? 0.5 : 0.85
    const timers = [
      window.setTimeout(() => setStage('reading'), readAt * 1000),
      window.setTimeout(() => {
        totalRef.current += item.price
        setStage('beep')
        setTotal(totalRef.current)
        setChip({ uid: scan.uid, price: item.price })
        setGreened(true)
        setStatus(
          `สแกน ${item.name} ราคา ${item.price.toLocaleString('th-TH')} บาท ยอดขายวันนี้ ${totalRef.current.toLocaleString('th-TH')} บาท`,
        )
      }, (readAt + sweep) * 1000),
      window.setTimeout(() => setStage('done'), (readAt + sweep + 0.45) * 1000),
      window.setTimeout(() => setChip(null), (readAt + sweep + 2.4) * 1000),
    ]
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [scan, reduce, sweep])

  // The laser's read head crosses the barcode at constant speed.
  const headP = useMotionValue(0)
  const headX = useTransform(headP, (p) => `${p * 100}%`)
  useEffect(() => {
    if (stage !== 'reading' || reduce) return
    headP.jump(0)
    animate(headP, 1, { duration: SWEEP, ease: 'linear' })
  }, [stage, reduce, headP])

  // The sale sends a breeze across the grown field, left to right, at a steady speed.
  const breeze = useMotionValue(-1)
  useEffect(() => {
    if (stage !== 'done' || reduce) return
    breeze.jump(-0.3)
    animate(breeze, 1.3, { duration: 1.6, ease: 'linear' })
  }, [stage, reduce, breeze])

  // The field sways only while someone can see it (and never under reduced motion).
  const time = useMotionValue(0)
  useAnimationFrame((_, delta) => {
    if (reduce || !visible || document.visibilityState !== 'visible') return
    time.set(time.get() + Math.min(delta, 50) / 1000)
  })

  // Pointer wind, in motion values: nothing re-renders while it blows.
  const pointerX = useMotionValue(0.5)
  const presence = useMotionValue(0)
  const blow = (e: PointerEvent) => {
    const area = areaRef.current
    if (reduce || !area) return
    const box = area.getBoundingClientRect()
    pointerX.set((e.clientX - box.left) / box.width)
    presence.set(1)
  }
  const calm = () => presence.set(0)

  return (
    <section
      onFocusCapture={scanFirst}
      className="relative bg-[#fefae0] px-5 py-20 text-[#1b4332] md:py-28"
    >
      <div className="mx-auto max-w-5xl">
        <p className="inline-flex items-center gap-2 rounded-full bg-[#d4a373]/25 px-3 py-1 text-sm font-semibold text-[#7a5a3c]">
          <span className="size-1.5 rounded-full bg-[#ff3b30]" />
          Scan to Grow
        </p>
        <h2 className="mt-4 text-4xl leading-tight font-extrabold md:text-6xl">สแกนปุ๊บ ยอดงอกปั๊บ</h2>
        <p className="mt-3 max-w-2xl text-lg text-[#2d6a4f]">
          ทุกบาร์โค้ดที่ยิงผ่าน Tumphub POS ถูกตัดสต็อกและลงบัญชีให้ทันที ยิ่งขาย ร้านยิ่งงอกงาม
        </p>

        <div
          ref={sceneRef}
          onPointerMove={blow}
          onPointerDown={blow}
          onPointerLeave={calm}
          onPointerCancel={calm}
          onPointerUp={(e) => {
            if (e.pointerType !== 'mouse') calm()
          }}
          className="relative mt-10 touch-pan-y overflow-clip rounded-[28px] border border-[#1b4332]/10 bg-[linear-gradient(180deg,#fffcf2,#f6eed2)] shadow-[0_30px_80px_-40px_rgba(27,67,50,0.45)]"
        >
          {/* The POS display */}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-[#1b4332]/10 bg-[#fffcf2]/80 px-5 py-4 md:px-7">
            <div>
              <p className="text-sm text-[#2d6a4f]/80">ยอดขายวันนี้</p>
              <div className="relative inline-flex items-baseline gap-1 text-3xl font-bold md:text-4xl">
                <span>฿</span>
                <SlidingNumber number={total} thousandSeparator="," initiallyStable />
                <AnimatePresence>
                  {chip && (
                    <motion.span
                      key={chip.uid}
                      className="absolute top-1/2 left-full ml-3 -translate-y-1/2 rounded-full bg-[#40916c] px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-white"
                      initial={{ opacity: 0, transform: `scale(${reduce ? 1 : scale.tooltip})` }}
                      animate={{ opacity: 1, transform: 'scale(1)', transition: spring.pop }}
                      exit={{
                        opacity: 0,
                        transform: `scale(${reduce ? 1 : scale.tooltip})`,
                        transition: transition.popOut,
                      }}
                    >
                      +฿{chip.price.toLocaleString('en-US')}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>
            <div className="md:text-right">
              <p className="text-sm text-[#2d6a4f]/80">สแกนล่าสุด</p>
              {/* Every label in one grid cell, only the current one visible: nothing jumps when it changes. */}
              <div className="grid md:justify-items-end">
                {[...PRODUCTS, null].map((p) => (
                  <ProductLine key={p?.id ?? 'idle'} product={p} aria-hidden className="invisible col-start-1 row-start-1" />
                ))}
                <AnimatePresence initial={false}>
                  <motion.div
                    key={product?.id ?? 'idle'}
                    className="col-start-1 row-start-1"
                    initial={{ opacity: 0, filter: blur.surface, y: shift.handoff }}
                    animate={{ opacity: 1, filter: 'blur(0px)', y: 0, transition: transition.reveal }}
                    exit={{ opacity: 0, filter: blur.surface, y: -shift.handoff, transition: transition.reveal }}
                  >
                    <ProductLine product={product} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* The field */}
          <div className="relative h-[clamp(300px,46vw,500px)]">
            <div className="absolute inset-x-0 top-0 bottom-[20%] overflow-clip">
              <motion.div
                aria-hidden
                className="absolute top-[8%] right-[9%] size-32 rounded-full bg-[radial-gradient(circle,rgba(244,201,107,0.55),rgba(244,201,107,0)_68%)] md:size-48"
                initial={false}
                animate={{ opacity: greened ? 1 : 0.35 }}
                transition={transition.overlay}
              />
              <Hills greened={greened} />
              <div
                ref={areaRef}
                className="absolute inset-x-[6%] bottom-0 h-[84%] [container-type:size] md:inset-x-[14%]"
              >
                <AnimatePresence>
                  {scan && product && (
                    <Field
                      key={scan.uid}
                      productId={product.id}
                      code={product.code}
                      stage={stage}
                      sweep={sweep}
                      time={time}
                      pointerX={pointerX}
                      presence={presence}
                      breeze={breeze}
                    />
                  )}
                </AnimatePresence>
                <Laser stage={stage} headX={headX} />
              </div>
            </div>
            <Soil product={product} uid={scan?.uid ?? 0} />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button
            type="button"
            onClick={scanNext}
            className="inline-flex items-center gap-2 rounded-full bg-[#1b4332] px-6 py-3 font-semibold text-[#fefae0] transition-[background-color] duration-200 ease-[ease] hover:bg-[#2d6a4f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b08451]"
          >
            <ScanIcon />
            สแกนสินค้าถัดไป
          </Button>
          <p className="text-sm text-[#2d6a4f]/80">
            {reduce ? 'กดสแกนเพื่อปลูกบาร์โค้ดของสินค้าชิ้นถัดไป' : 'ลากเมาส์หรือนิ้วผ่านทุ่ง ลมจะพัดรวงข้าวตาม'}
          </p>
        </div>
        <p role="status" className="sr-only">
          {status}
        </p>
      </div>
    </section>
  )
}

function ProductLine({ product, ...props }: { product: Product | null } & ComponentProps<'div'>) {
  return (
    <div {...props}>
      <p className="text-base font-semibold md:text-lg">{product?.name ?? 'รอสแกน…'}</p>
      <p className="text-sm text-[#2d6a4f]/80 tabular-nums">
        {product ? `${product.unit} · ฿${product.price.toLocaleString('en-US')}` : 'Tumphub POS'}
      </p>
    </div>
  )
}

function Laser({ stage, headX }: { stage: Stage; headX: MotionValue<string> }) {
  const reduce = useShouldReduceMotion()
  const { transition } = useMotionTokens()
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* The scan line: red while it reads, green when the read succeeds. */}
      <div className="absolute -inset-x-[5%] h-0.5" style={{ bottom: `${BAR_RATIO * 50}%` }}>
        <motion.div
          className="absolute inset-0 rounded-full bg-[#ff3b30] shadow-[0_0_12px_2px_rgba(255,59,48,0.55)]"
          initial={false}
          animate={{ opacity: stage === 'reading' ? 1 : 0 }}
          transition={transition.fade}
        />
        <motion.div
          className="absolute inset-0 rounded-full bg-[#34d399] shadow-[0_0_14px_3px_rgba(52,211,153,0.6)]"
          initial={false}
          animate={{ opacity: stage === 'beep' ? 1 : 0 }}
          transition={transition.fade}
        />
      </div>
      {!reduce && (
        <motion.div
          className="absolute inset-x-0 bottom-0"
          style={{ height: `${BAR_RATIO * 100}%` }}
          initial={false}
          animate={{ opacity: stage === 'reading' ? 1 : 0 }}
          transition={transition.fade}
        >
          <motion.div className="absolute inset-0" style={{ x: headX }}>
            <div className="absolute -inset-y-[14%] left-0 w-[3px] -translate-x-1/2 rounded-full bg-[linear-gradient(to_bottom,transparent,#ff3b30_25%,#ff3b30_75%,transparent)] shadow-[0_0_18px_6px_rgba(255,59,48,0.4)]" />
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}

function Soil({ product, uid }: { product: Product | null; uid: number }) {
  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 h-[20%] bg-[linear-gradient(180deg,#6f5137,#45311f)]">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-[#8c6a48]" />
      <div className="absolute inset-0 [background-image:radial-gradient(rgba(255,236,200,0.16)_1px,transparent_1.6px)] [background-size:13px_13px] opacity-50" />
      {/* The barcode's digits, printed in the soil, flip in like a board for each product. */}
      <div className="absolute inset-x-[6%] top-[14%] [container-type:inline-size] md:inset-x-[14%]">
        {product?.code.split('').map((digit, i) => (
          <span
            key={`${uid}-${i}`}
            className="absolute -translate-x-1/2 font-mono font-medium text-[#fefae0]/90"
            style={{ left: `${(DIGIT_CENTERS[i] / MODULES) * 100}%`, fontSize: 'clamp(11px, 3.1cqw, 24px)' }}
          >
            <RollingText text={digit} delay={150 + i * 45} />
          </span>
        ))}
      </div>
    </div>
  )
}

const FAR_HILLS = 'M0 30V15C10 9 21 12 33 14S55 6 68 8 89 15 100 11V30Z'
const NEAR_HILLS = 'M0 30V21C14 17 27 23 43 20S71 22 85 19 96 19 100 20V30Z'

/** The land behind the field: dry until the first sale, green from then on. */
function Hills({ greened }: { greened: boolean }) {
  const { transition } = useMotionTokens()
  return (
    <svg aria-hidden viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
      <path d={FAR_HILLS} fill="#efe2bd" />
      <path d={NEAR_HILLS} fill="#e6d3a3" />
      <motion.g initial={false} animate={{ opacity: greened ? 1 : 0 }} transition={transition.overlay}>
        <path d={FAR_HILLS} fill="#cfe8d4" />
        <path d={NEAR_HILLS} fill="#a8d5b5" />
      </motion.g>
    </svg>
  )
}

function ScanIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M8 7v10" />
      <path d="M12 7v10" />
      <path d="M17 7v10" />
    </svg>
  )
}
