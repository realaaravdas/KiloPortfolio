import { useEffect, useRef } from 'react'

// A dense hexagonal mesh covers the entire hero section, mostly dormant.
// It's one connected field of edges (not isolated hexagon outlines), so a
// shared corner can nudge toward the cursor without any single cell
// popping out into a spiky star — the whole mesh flexes gently instead.
// Corners are nudged off their ideal grid position so it reads as a loose
// field rather than a rigid honeycomb. Wherever the cursor passes near a
// strand, it glows and leans toward it, then eases back once the cursor
// moves away.
const HEX_SIZE = 46 // center-to-corner radius — small, so the field reads as dense
const CORNER_JITTER = 0.1 // fraction of HEX_SIZE a corner may drift
const EDGE_KEEP_PROBABILITY = 0.82
const SAMPLES_PER_EDGE = 10
const INFLUENCE_RADIUS = 200
const MAX_BULGE = 16 // kept small so a hex visibly flexes without breaking into a star
const SPRING_RATE = 9 // higher = snappier response to the cursor

const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet

type Vec = { x: number; y: number }

type TracePoint = {
  base: Vec
  disp: Vec // current eased displacement
  glow: number
}

type Trace = { points: TracePoint[] }

function lerp(a: Vec, b: Vec, t: number): Vec {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

// Subdivides the straight segment a->b into evenly-spaced points (inclusive
// of a, exclusive of b, so consecutive edges share exactly one point).
function subdivide(a: Vec, b: Vec, samples: number): Vec[] {
  const pts: Vec[] = []
  for (let i = 0; i < samples; i++) pts.push(lerp(a, b, i / samples))
  return pts
}

// Flat-top hex grid: columns step 1.5*size horizontally, sqrt(3)*size
// vertically, with odd columns dropped half a row to interlock.
const HEX_DX = HEX_SIZE * 1.5
const HEX_DY = HEX_SIZE * Math.sqrt(3)

function hexCenter(col: number, row: number): Vec {
  return { x: col * HEX_DX, y: row * HEX_DY + (col % 2 !== 0 ? HEX_DY / 2 : 0) }
}

function hexCorner(center: Vec, i: number): Vec {
  const angle = (Math.PI / 3) * i + Math.PI / 6
  return { x: center.x + Math.cos(angle) * HEX_SIZE, y: center.y + Math.sin(angle) * HEX_SIZE }
}

function buildTraces(width: number, height: number): Trace[] {
  const traces: Trace[] = []

  // Shared corners are jittered once and reused by every hex touching
  // them, so neighboring cells still line up after the nudge — this is
  // what keeps it one connected mesh instead of separate broken cells.
  const corners = new Map<string, Vec>()
  function jitteredCorner(center: Vec, i: number): Vec {
    const ideal = hexCorner(center, i)
    const key = `${Math.round(ideal.x * 2)}:${Math.round(ideal.y * 2)}`
    const existing = corners.get(key)
    if (existing) return existing
    const jitter = HEX_SIZE * CORNER_JITTER
    const jittered = { x: ideal.x + (Math.random() * 2 - 1) * jitter, y: ideal.y + (Math.random() * 2 - 1) * jitter }
    corners.set(key, jittered)
    return jittered
  }

  const cols = Math.ceil(width / HEX_DX) + 2
  const rows = Math.ceil(height / HEX_DY) + 2
  const seenEdges = new Set<string>()

  for (let col = -1; col <= cols; col++) {
    for (let row = -1; row <= rows; row++) {
      const center = hexCenter(col, row)
      const verts = Array.from({ length: 6 }, (_, i) => jitteredCorner(center, i))

      for (let i = 0; i < 6; i++) {
        const a = verts[i]
        const b = verts[(i + 1) % 6]
        const key = a.x < b.x || (a.x === b.x && a.y < b.y) ? `${a.x},${a.y}|${b.x},${b.y}` : `${b.x},${b.y}|${a.x},${a.y}`
        if (seenEdges.has(key)) continue
        seenEdges.add(key)
        if (Math.random() > EDGE_KEEP_PROBABILITY) continue

        const pts = subdivide(a, b, SAMPLES_PER_EDGE)
        pts.push(b)
        traces.push({ points: pts.map((base) => ({ base, disp: { x: 0, y: 0 }, glow: 0 })) })
      }
    }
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
          let targetX = 0
          let targetY = 0
          let targetGlow = 0
          if (mouse) {
            const dx = mouse.x - p.base.x
            const dy = mouse.y - p.base.y
            const dist = Math.hypot(dx, dy)
            if (dist < INFLUENCE_RADIUS) {
              const falloff = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
              const pull = Math.min(1, dist > 0 ? (MAX_BULGE * falloff) / dist : 0)
              targetX = dx * pull
              targetY = dy * pull
              targetGlow = falloff
            }
          }
          p.disp.x += (targetX - p.disp.x) * springT
          p.disp.y += (targetY - p.disp.y) * springT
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

        // Glowing overlay only where the trace is currently bulging.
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
