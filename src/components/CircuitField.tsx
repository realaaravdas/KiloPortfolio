import { useEffect, useRef } from 'react'

// A dense field of small, full regular octagons (a truncated-square
// tiling) covers the entire hero section, mostly dormant. Every octagon
// stays pinned at its grid position — it never drifts — but the side
// facing the cursor stretches outward toward it when the cursor passes
// nearby, like it's reaching, then eases back once the cursor moves away.
const CELL_SIZE = 46 // square cell the octagon is cut from — small, for a dense field
const POSITION_JITTER = 0.05 // fraction of CELL_SIZE a cell may drift
const INFLUENCE_RADIUS = 200
const MAX_STRETCH = 26 // how far the near side may reach toward the cursor
const SPRING_RATE = 9 // higher = snappier response to the cursor

const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet

type Vec = { x: number; y: number }

type OctVertex = {
  base: Vec // fixed, ideal position — the octagon's shape never permanently changes
  disp: Vec // current eased stretch displacement
  glow: number
}

type Octagon = { center: Vec; radius: number; verts: OctVertex[] }

// A regular octagon is a square with each corner cut at c = side/(2+sqrt2).
function buildOctagon(x0: number, y0: number, side: number): Octagon {
  const c = side / (2 + Math.SQRT2)
  const x1 = x0 + side
  const y1 = y0 + side
  const bases: Vec[] = [
    { x: x0 + c, y: y0 },
    { x: x1 - c, y: y0 },
    { x: x1, y: y0 + c },
    { x: x1, y: y1 - c },
    { x: x1 - c, y: y1 },
    { x: x0 + c, y: y1 },
    { x: x0, y: y1 - c },
    { x: x0, y: y0 + c },
  ]
  const center: Vec = { x: x0 + side / 2, y: y0 + side / 2 }
  const radius = Math.hypot(bases[0].x - center.x, bases[0].y - center.y)
  return { center, radius, verts: bases.map((base) => ({ base, disp: { x: 0, y: 0 }, glow: 0 })) }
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
        let dirX = 0
        let dirY = 0
        let falloff = 0
        if (mouse) {
          const dx = mouse.x - oct.center.x
          const dy = mouse.y - oct.center.y
          const dist = Math.hypot(dx, dy)
          if (dist < INFLUENCE_RADIUS && dist > 0) {
            falloff = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
            dirX = dx / dist
            dirY = dy / dist
          }
        }

        for (const v of oct.verts) {
          const relX = v.base.x - oct.center.x
          const relY = v.base.y - oct.center.y
          // Only the side of the octagon facing the cursor reaches toward
          // it; the far side has a negative "along" value and stays put.
          const along = relX * dirX + relY * dirY
          const reach = Math.max(0, along) / oct.radius

          const targetX = dirX * MAX_STRETCH * falloff * reach
          const targetY = dirY * MAX_STRETCH * falloff * reach
          const targetGlow = falloff * (0.25 + 0.75 * reach)

          v.disp.x += (targetX - v.disp.x) * springT
          v.disp.y += (targetY - v.disp.y) * springT
          v.glow += (targetGlow - v.glow) * springT
        }

        const pts = oct.verts.map((v) => ({ x: v.base.x + v.disp.x, y: v.base.y + v.disp.y }))

        // Dormant outline, always faintly present.
        ctx!.beginPath()
        pts.forEach((p, i) => (i === 0 ? ctx!.moveTo(p.x, p.y) : ctx!.lineTo(p.x, p.y)))
        ctx!.closePath()
        ctx!.strokeStyle = `rgb(${TRACE_COLOR} / 7%)`
        ctx!.lineWidth = 1
        ctx!.shadowBlur = 0
        ctx!.stroke()

        // Glowing overlay, strongest on the edges nearest the cursor.
        ctx!.shadowColor = `rgb(${TRACE_COLOR} / 70%)`
        for (let i = 0; i < 8; i++) {
          const a = oct.verts[i]
          const b = oct.verts[(i + 1) % 8]
          const glow = (a.glow + b.glow) / 2
          if (glow < 0.04) continue
          ctx!.shadowBlur = 6 * glow
          ctx!.strokeStyle = `rgb(${TRACE_COLOR} / ${Math.round(Math.min(1, glow) * 85)}%)`
          ctx!.lineWidth = 1 + glow
          ctx!.beginPath()
          ctx!.moveTo(a.base.x + a.disp.x, a.base.y + a.disp.y)
          ctx!.lineTo(b.base.x + b.disp.x, b.base.y + b.disp.y)
          ctx!.stroke()
        }
        ctx!.shadowBlur = 0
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
