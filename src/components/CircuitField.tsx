import { useEffect, useRef } from 'react'

// A field of hexagonal "tesseract" motifs — an outer hexagon and a
// smaller, rotated inner hexagon joined corner-to-corner, the same way a
// hypercube is drawn as two cubes connected by their vertices — scattered
// across the whole hero section, mostly dormant. Each motif is jittered
// and rotated independently and some connectors are left out, so it reads
// as loose and abstract rather than a rigid grid. Wherever the cursor
// passes near a strand, it bulges and glows toward the cursor — the
// strand doesn't move to the cursor, it leans toward it — then eases back
// to its resting shape once the cursor moves away.
const MOTIF_SPACING = 230
const OUTER_RADIUS = 80
const INNER_RADIUS = 34
const INNER_ROTATION = Math.PI / 6 // 30°, the classic nested-cube offset
const CENTER_JITTER = 0.3 // fraction of spacing a motif may drift off-grid
const MOTIF_SKIP_PROBABILITY = 0.22
const CONNECTOR_KEEP_PROBABILITY = 0.7
const SAMPLES_PER_EDGE = 12
const INFLUENCE_RADIUS = 260
const MAX_BULGE = 70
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

// Flat-top hex grid, used only to space out motif centers (not drawn
// itself): columns step 1.5*spacing, rows step sqrt(3)*spacing, with odd
// columns dropped half a row to interlock.
const GRID_DX = MOTIF_SPACING * 1.5
const GRID_DY = MOTIF_SPACING * Math.sqrt(3)

function hexVertex(center: Vec, radius: number, rotation: number, i: number): Vec {
  const angle = rotation + (Math.PI / 3) * i
  return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius }
}

function addEdge(traces: Trace[], a: Vec, b: Vec) {
  const pts = subdivide(a, b, SAMPLES_PER_EDGE)
  pts.push(b)
  traces.push({ points: pts.map((base) => ({ base, disp: { x: 0, y: 0 }, glow: 0 })) })
}

function buildTraces(width: number, height: number): Trace[] {
  const traces: Trace[] = []

  const cols = Math.ceil(width / GRID_DX) + 2
  const rows = Math.ceil(height / GRID_DY) + 2

  for (let col = -1; col <= cols; col++) {
    for (let row = -1; row <= rows; row++) {
      if (Math.random() < MOTIF_SKIP_PROBABILITY) continue

      const gridX = col * GRID_DX
      const gridY = row * GRID_DY + (col % 2 !== 0 ? GRID_DY / 2 : 0)
      const jitter = MOTIF_SPACING * CENTER_JITTER
      const center: Vec = {
        x: gridX + (Math.random() * 2 - 1) * jitter,
        y: gridY + (Math.random() * 2 - 1) * jitter,
      }
      const rotation = Math.random() * Math.PI * 2

      const outer = Array.from({ length: 6 }, (_, i) => hexVertex(center, OUTER_RADIUS, rotation, i))
      const inner = Array.from({ length: 6 }, (_, i) => hexVertex(center, INNER_RADIUS, rotation + INNER_ROTATION, i))

      for (let i = 0; i < 6; i++) {
        addEdge(traces, outer[i], outer[(i + 1) % 6])
        addEdge(traces, inner[i], inner[(i + 1) % 6])
        if (Math.random() < CONNECTOR_KEEP_PROBABILITY) addEdge(traces, outer[i], inner[i])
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
