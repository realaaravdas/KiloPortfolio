import { useEffect, useRef } from 'react'

// A field of full regular octagons (a truncated-square tiling) covers the
// entire hero section, mostly dormant. Each octagon is rigid — it never
// distorts — it just drifts a little toward the cursor as a whole shape
// when the cursor passes nearby, easing back once it moves away.
const CELL_SIZE = 108 // square cell the octagon is cut from
const POSITION_JITTER = 0.05 // fraction of CELL_SIZE a cell may drift
const INFLUENCE_RADIUS = 220
const MAX_SHIFT = 14 // how far an octagon may drift toward the cursor — kept small ("slightly")
const SPRING_RATE = 8 // higher = snappier response to the cursor

const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet

type Vec = { x: number; y: number }

type Octagon = {
  center: Vec
  verts: Vec[] // 8 ideal corners, relative to center never changing (always a true octagon)
  disp: Vec // current eased whole-shape displacement
  glow: number
}

// A regular octagon is a square with each corner cut at c = side/(2+sqrt2).
function buildOctagon(x0: number, y0: number, side: number): Octagon {
  const c = side / (2 + Math.SQRT2)
  const x1 = x0 + side
  const y1 = y0 + side
  const verts: Vec[] = [
    { x: x0 + c, y: y0 },
    { x: x1 - c, y: y0 },
    { x: x1, y: y0 + c },
    { x: x1, y: y1 - c },
    { x: x1 - c, y: y1 },
    { x: x0 + c, y: y1 },
    { x: x0, y: y1 - c },
    { x: x0, y: y0 + c },
  ]
  return { center: { x: x0 + side / 2, y: y0 + side / 2 }, verts, disp: { x: 0, y: 0 }, glow: 0 }
}

function buildOctagons(width: number, height: number): Octagon[] {
  const octagons: Octagon[] = []
  const cols = Math.ceil(width / CELL_SIZE) + 1
  const rows = Math.ceil(height / CELL_SIZE) + 1
  const jitter = CELL_SIZE * POSITION_JITTER

  for (let col = -1; col <= cols; col++) {
    for (let row = -1; row <= rows; row++) {
      const x0 = col * CELL_SIZE + (Math.random() * 2 - 1) * jitter
      const y0 = row * CELL_SIZE + (Math.random() * 2 - 1) * jitter
      octagons.push(buildOctagon(x0, y0, CELL_SIZE))
    }
  }

  return octagons
}

export default function CircuitField() {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const octagonsRef = useRef<Octagon[]>([])
  const mouseRef = useRef<Vec | null>(null)
  const rafRef = useRef(0)
  const lastTimeRef = useRef(0)
  const reducedMotionRef = useRef(false)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return

    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    function resize() {
      const rect = section!.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.max(1, Math.round(rect.width * dpr))
      canvas!.height = Math.max(1, Math.round(rect.height * dpr))
      canvas!.style.width = `${rect.width}px`
      canvas!.style.height = `${rect.height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      octagonsRef.current = buildOctagons(rect.width, rect.height)
    }

    resize()
    window.addEventListener('resize', resize)

    // The overlay itself is pointer-events:none (so it never blocks clicks
    // on the real content above it), which also means it never receives
    // pointer events directly — track on window and clip to the section's
    // own bounds instead.
    function onPointerMove(e: PointerEvent) {
      const rect = section!.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      mouseRef.current = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height ? { x, y } : null
    }
    function onPointerLeaveWindow() {
      mouseRef.current = null
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerout', onPointerLeaveWindow)

    function tick(now: number) {
      const dt = lastTimeRef.current ? Math.min(0.05, (now - lastTimeRef.current) / 1000) : 0
      lastTimeRef.current = now

      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas!.width / dpr
      const h = canvas!.height / dpr
      ctx!.clearRect(0, 0, w, h)
      ctx!.lineJoin = 'round'

      const mouse = reducedMotionRef.current ? null : mouseRef.current
      const springT = 1 - Math.exp(-SPRING_RATE * dt)

      for (const oct of octagonsRef.current) {
        let targetX = 0
        let targetY = 0
        let targetGlow = 0
        if (mouse) {
          const dx = mouse.x - oct.center.x
          const dy = mouse.y - oct.center.y
          const dist = Math.hypot(dx, dy)
          if (dist < INFLUENCE_RADIUS) {
            const falloff = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
            if (dist > 0) {
              targetX = (dx / dist) * MAX_SHIFT * falloff
              targetY = (dy / dist) * MAX_SHIFT * falloff
            }
            targetGlow = falloff
          }
        }
        oct.disp.x += (targetX - oct.disp.x) * springT
        oct.disp.y += (targetY - oct.disp.y) * springT
        oct.glow += (targetGlow - oct.glow) * springT

        const dx = oct.disp.x
        const dy = oct.disp.y

        ctx!.beginPath()
        oct.verts.forEach((v, i) => {
          const x = v.x + dx
          const y = v.y + dy
          if (i === 0) ctx!.moveTo(x, y)
          else ctx!.lineTo(x, y)
        })
        ctx!.closePath()

        // Dormant outline, always faintly present.
        ctx!.strokeStyle = `rgb(${TRACE_COLOR} / 7%)`
        ctx!.lineWidth = 1
        ctx!.shadowBlur = 0
        ctx!.stroke()

        // Glowing overlay only while the octagon is drifting toward the cursor.
        if (oct.glow > 0.04) {
          ctx!.shadowColor = `rgb(${TRACE_COLOR} / 70%)`
          ctx!.shadowBlur = 6 * oct.glow
          ctx!.strokeStyle = `rgb(${TRACE_COLOR} / ${Math.round(Math.min(1, oct.glow) * 80)}%)`
          ctx!.lineWidth = 1 + oct.glow
          ctx!.stroke()
          ctx!.shadowBlur = 0
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerout', onPointerLeaveWindow)
      cancelAnimationFrame(rafRef.current)
    }
  }, [])

  return (
    <div ref={sectionRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
