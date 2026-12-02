import { useEffect, useRef } from 'react'

// A field of monospace characters fills the hero section — a faint "+"
// halftone everywhere, with a shaded sphere rendered into it purely by
// picking a denser or sparser character per cell from a brightness ramp,
// the same technique classic ASCII-art renders use. The cursor acts like
// a wormhole: nearby characters stream straight toward it in radial
// streaks, brightening as they go, with a small solid void at the very
// center swallowing whatever gets pulled too close — then everything
// eases back once the cursor moves away.
const CELL_W = 11
const CELL_H = 18
const FILLER_CHAR = '+'
const RAMP = ' .:-=+*%@#' // dimmest to densest
const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet
const GLOW_COLOR = '255 255 255'
const INFLUENCE_RADIUS = 220
const PULL_STRENGTH = 0.85 // fraction of a point's distance to the cursor it gets pulled in by, at most
const SPRING_RATE = 9 // higher = snappier response to the cursor
const EVENT_HORIZON_RADIUS = 24
const SPHERE_RADIUS_MULTIPLIER = 1.6 // relative to the profile photo's own radius
const TRAIL_STEPS = [0.35, 0.65] // fractions along the pull path drawn as a fading streak

type Cell = {
  col: number
  row: number
  x: number
  y: number
  baseChar: string
  baseAlpha: number
}

type ActiveCell = Cell & {
  dx: number
  dy: number
  glow: number
  targetDX: number
  targetDY: number
  targetGlow: number
}

type Grid = { cells: Cell[][]; cols: number; rows: number }

type Focus = { x: number; y: number; radius: number }

function buildGrid(width: number, height: number, focus: Focus): Grid {
  const cols = Math.ceil(width / CELL_W)
  const rows = Math.ceil(height / CELL_H)

  // Sphere centered on the profile photo, lit dead-on so its brightest
  // point lands exactly there too.
  const centerX = focus.x
  const centerY = focus.y
  const radius = focus.radius * SPHERE_RADIUS_MULTIPLIER

  const light = { x: 0, y: 0, z: 1 }

  const cells: Cell[][] = []
  for (let row = 0; row < rows; row++) {
    const y = row * CELL_H + CELL_H / 2
    const rowCells: Cell[] = []
    for (let col = 0; col < cols; col++) {
      const x = col * CELL_W + CELL_W / 2

      const nx = (x - centerX) / radius
      const ny = (y - centerY) / radius
      const r2 = nx * nx + ny * ny

      let baseChar = FILLER_CHAR
      let baseAlpha = 0.07

      if (r2 <= 1) {
        const nz = Math.sqrt(1 - r2)
        const brightness = Math.max(0, nx * light.x + ny * light.y + nz * light.z)
        const rampIndex = Math.min(RAMP.length - 1, Math.floor(brightness * RAMP.length))
        const char = RAMP[rampIndex]
        if (char !== ' ') {
          baseChar = char
          baseAlpha = 0.12 + brightness * 0.78
        }
      }

      rowCells.push({ col, row, x, y, baseChar, baseAlpha })
    }
    cells.push(rowCells)
  }

  return { cells, cols, rows }
}

function setFont(ctx: CanvasRenderingContext2D) {
  ctx.font = `${CELL_H - 4}px "JetBrains Mono", ui-monospace, monospace`
  ctx.textBaseline = 'middle'
}

function drawBase(ctx: CanvasRenderingContext2D, width: number, height: number, grid: Grid) {
  ctx.clearRect(0, 0, width, height)
  setFont(ctx)
  for (const row of grid.cells) {
    for (const cell of row) {
      ctx.fillStyle = `rgb(${TRACE_COLOR} / ${Math.round(cell.baseAlpha * 100)}%)`
      ctx.fillText(cell.baseChar, cell.x, cell.y)
    }
  }
}

function mixColor(from: string, to: string, t: number): string {
  const a = from.split(' ').map(Number)
  const b = to.split(' ').map(Number)
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')
}

export default function AsciiField() {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const baseCanvas = document.createElement('canvas')
    const baseCtx = baseCanvas.getContext('2d')
    if (!baseCtx) return

    let width = 0
    let height = 0
    let grid = buildGrid(1, 1, { x: 0, y: 0, radius: 1 })
    let mouse: { x: number; y: number } | null = null
    const active = new Map<string, ActiveCell>()

    function measureFocus(rect: DOMRect): Focus {
      const photo = section!.querySelector('#hero-photo')
      if (photo) {
        const photoRect = photo.getBoundingClientRect()
        return {
          x: photoRect.left + photoRect.width / 2 - rect.left,
          y: photoRect.top + photoRect.height / 2 - rect.top,
          radius: photoRect.width / 2,
        }
      }
      return { x: rect.width * 0.83, y: rect.height * 0.34, radius: Math.min(rect.width, rect.height) * 0.14 }
    }

    function resize() {
      const rect = section!.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height

      canvas!.width = Math.max(1, Math.round(width * dpr))
      canvas!.height = Math.max(1, Math.round(height * dpr))
      canvas!.style.width = `${width}px`
      canvas!.style.height = `${height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)

      baseCanvas.width = canvas!.width
      baseCanvas.height = canvas!.height
      baseCtx!.setTransform(dpr, 0, 0, dpr, 0, 0)

      grid = buildGrid(width, height, measureFocus(rect))
      active.clear()
      drawBase(baseCtx!, width, height, grid)
      ctx!.drawImage(baseCanvas, 0, 0, width, height)
    }

    resize()
    document.fonts?.ready.then(resize)
    window.addEventListener('resize', resize)
    // The profile photo animates in (translate + fade); re-measure once it settles.
    const settleTimer = window.setTimeout(resize, 1100)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => {
        window.removeEventListener('resize', resize)
        window.clearTimeout(settleTimer)
      }
    }

    function handleMove(e: PointerEvent) {
      const rect = section!.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      mouse = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height ? { x, y } : null
    }
    function handleLeave() {
      mouse = null
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerout', handleLeave)

    let raf = 0
    let lastTime = performance.now()

    function frame(now: number) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      if (mouse) {
        const colMin = Math.max(0, Math.floor((mouse.x - INFLUENCE_RADIUS) / CELL_W))
        const colMax = Math.min(grid.cols - 1, Math.ceil((mouse.x + INFLUENCE_RADIUS) / CELL_W))
        const rowMin = Math.max(0, Math.floor((mouse.y - INFLUENCE_RADIUS) / CELL_H))
        const rowMax = Math.min(grid.rows - 1, Math.ceil((mouse.y + INFLUENCE_RADIUS) / CELL_H))

        for (let r = rowMin; r <= rowMax; r++) {
          for (let c = colMin; c <= colMax; c++) {
            const cell = grid.cells[r][c]
            const rx = cell.x - mouse.x
            const ry = cell.y - mouse.y
            const dist = Math.hypot(rx, ry)
            if (dist > INFLUENCE_RADIUS || dist < 0.01) continue

            const key = `${r}:${c}`
            let entry = active.get(key)
            if (!entry) {
              entry = { ...cell, dx: 0, dy: 0, glow: 0, targetDX: 0, targetDY: 0, targetGlow: 0 }
              active.set(key, entry)
            }

            // Wormhole pull: shrink the cell's offset from the cursor straight
            // toward it — a radial streak inward, no rotation.
            const falloff = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
            const shrink = 1 - PULL_STRENGTH * falloff
            const warpedX = mouse.x + rx * shrink
            const warpedY = mouse.y + ry * shrink

            entry.targetDX = warpedX - cell.x
            entry.targetDY = warpedY - cell.y
            entry.targetGlow = falloff
          }
        }
      }

      ctx!.drawImage(baseCanvas, 0, 0, width, height)
      setFont(ctx!)

      const springT = 1 - Math.exp(-SPRING_RATE * dt)
      for (const [key, cell] of active) {
        cell.dx += (cell.targetDX - cell.dx) * springT
        cell.dy += (cell.targetDY - cell.dy) * springT
        cell.glow += (cell.targetGlow - cell.glow) * springT
        cell.targetDX = 0
        cell.targetDY = 0
        cell.targetGlow = 0

        if (cell.glow < 0.01 && Math.hypot(cell.dx, cell.dy) < 0.3) {
          active.delete(key)
          continue
        }

        // Erase this cell's dormant glyph before drawing it warped elsewhere.
        ctx!.clearRect(cell.x - CELL_W / 2, cell.y - CELL_H / 2, CELL_W, CELL_H)

        const glow = Math.min(1, cell.glow)
        const color = mixColor(TRACE_COLOR, GLOW_COLOR, glow * 0.7)
        const alpha = Math.min(1, cell.baseAlpha + glow * 0.6)
        ctx!.fillStyle = `rgb(${color} / ${Math.round(alpha * 100)}%)`
        ctx!.fillText(cell.baseChar, cell.x + cell.dx, cell.y + cell.dy)

        // A fading streak back along the pull path sells the "sucked in" motion.
        if (glow > 0.08) {
          for (const t of TRAIL_STEPS) {
            const trailAlpha = alpha * (1 - t) * 0.5
            ctx!.fillStyle = `rgb(${color} / ${Math.round(trailAlpha * 100)}%)`
            ctx!.fillText(cell.baseChar, cell.x + cell.dx * t, cell.y + cell.dy * t)
          }
        }
      }

      if (mouse) {
        ctx!.fillStyle = '#000000'
        ctx!.beginPath()
        ctx!.arc(mouse.x, mouse.y, EVENT_HORIZON_RADIUS, 0, Math.PI * 2)
        ctx!.fill()
      }
    }

    raf = requestAnimationFrame(frame)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerout', handleLeave)
      window.clearTimeout(settleTimer)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      ref={sectionRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        maskImage: 'linear-gradient(to bottom, black 0%, black 55%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 55%, transparent 100%)',
      }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
