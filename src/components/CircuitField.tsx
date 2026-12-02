import { useEffect, useRef } from 'react'

// A giant grid of horizontal and vertical lines spans the entire hero
// section, mostly dormant. The cursor acts like a black hole: points
// within its pull get rotated around it and drawn slightly closer to it
// (gravitational lensing), with a glow that's strongest right at the
// "event horizon" edge — then everything eases back once the cursor
// moves away.
const GRID_SPACING = 130 // giant cells
const SAMPLE_STEP = 14 // distance between points along a line — finer = smoother warp
const INFLUENCE_RADIUS = 280
const PULL_STRENGTH = 0.5 // fraction of a point's distance to the cursor it gets pulled in by, at most
const SWIRL_MAX = Math.PI / 2.5 // max rotation around the cursor, at the center of the field
const SPRING_RATE = 8 // higher = snappier response to the cursor

const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet

type Vec = { x: number; y: number }

type TracePoint = {
  base: Vec
  disp: Vec // current eased displacement
  glow: number
}

type Trace = { points: TracePoint[] }

function buildTraces(width: number, height: number): Trace[] {
  const traces: Trace[] = []
  const margin = GRID_SPACING

  const toTrace = (points: Vec[]): Trace => ({
    points: points.map((base) => ({ base, disp: { x: 0, y: 0 }, glow: 0 })),
  })

  for (let x = -margin; x <= width + margin; x += GRID_SPACING) {
    const pts: Vec[] = []
    for (let y = -margin; y <= height + margin; y += SAMPLE_STEP) pts.push({ x, y })
    traces.push(toTrace(pts))
  }

  for (let y = -margin; y <= height + margin; y += GRID_SPACING) {
    const pts: Vec[] = []
    for (let x = -margin; x <= width + margin; x += SAMPLE_STEP) pts.push({ x, y })
    traces.push(toTrace(pts))
  }

  return traces
}

export default function CircuitField() {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const tracesRef = useRef<Trace[]>([])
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
      tracesRef.current = buildTraces(rect.width, rect.height)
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
      ctx!.lineCap = 'round'
      ctx!.lineJoin = 'round'

      const mouse = reducedMotionRef.current ? null : mouseRef.current
      const springT = 1 - Math.exp(-SPRING_RATE * dt)

      for (const trace of tracesRef.current) {
        const pts = trace.points

        for (const p of pts) {
          let targetX = p.base.x
          let targetY = p.base.y
          let targetGlow = 0

          if (mouse) {
            const rx = p.base.x - mouse.x
            const ry = p.base.y - mouse.y
            const dist = Math.hypot(rx, ry)
            if (dist < INFLUENCE_RADIUS && dist > 0.01) {
              const falloff = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
              const angle = SWIRL_MAX * falloff
              const sin = Math.sin(angle)
              const cos = Math.cos(angle)
              // Rotate the point's offset from the cursor (the swirl), then
              // shrink it toward the cursor (the pull) — gravitational lensing.
              const rotX = rx * cos - ry * sin
              const rotY = rx * sin + ry * cos
              const shrink = 1 - PULL_STRENGTH * falloff
              targetX = mouse.x + rotX * shrink
              targetY = mouse.y + rotY * shrink
              targetGlow = falloff
            }
          }

          p.disp.x += (targetX - p.base.x - p.disp.x) * springT
          p.disp.y += (targetY - p.base.y - p.disp.y) * springT
          p.glow += (targetGlow - p.glow) * springT
        }

        // Dormant base line, always faintly present.
        ctx!.strokeStyle = `rgb(${TRACE_COLOR} / 7%)`
        ctx!.lineWidth = 1
        ctx!.beginPath()
        pts.forEach((p, i) => {
          const x = p.base.x + p.disp.x
          const y = p.base.y + p.disp.y
          if (i === 0) ctx!.moveTo(x, y)
          else ctx!.lineTo(x, y)
        })
        ctx!.stroke()

        // Glowing overlay only where the grid is currently warped.
        ctx!.shadowColor = `rgb(${TRACE_COLOR} / 70%)`
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i]
          const b = pts[i + 1]
          const glow = (a.glow + b.glow) / 2
          if (glow < 0.04) continue
          ctx!.shadowBlur = 8 * glow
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
