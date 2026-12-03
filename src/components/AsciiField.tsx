import { useEffect, useRef } from 'react'

// A static field of monospace characters fills the hero section — a faint
// "+" halftone everywhere, with a shaded sphere rendered into it purely by
// picking a denser or sparser character per cell from a brightness ramp,
// the same technique classic ASCII-art renders use. The field itself holds
// still, but characters near the cursor fade toward black into a comet-like
// void that trails off after the cursor moves on.
const CELL_W = 11
const CELL_H = 18
const FILLER_CHAR = '+'
const RAMP = ' .:-=+*%@#' // dimmest to densest
const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet
const GREY_COLOR = '140 140 140'
const INFLUENCE_RADIUS = 120
const SPRING_RATE = 9 // higher = snappier response to the cursor
const EVENT_HORIZON_RADIUS = 16

// How far beyond the sphere's own edge (in sphere-radius units) the filler
// field's brightened, less-grey halo extends before settling into the dim,
// grey resting state used everywhere else.
const HALO_RANGE = 0.5
const FILLER_ALPHA_MIN = 0.012
const FILLER_ALPHA_HALO_BONUS = 0.1
const FILLER_GREY_MIN = 0.35
const FILLER_GREY_RANGE = 0.6

// The filler field dims out in a uniform band around the real, measured
// bounding box of the headline/bio text and the CTA buttons — a small gap
// (MARGIN) where it stays dim, then a feather where it eases back to normal,
// the same distance on every side instead of a lopsided guessed rectangle.
const TEXT_ZONE_MARGIN = 18
const TEXT_ZONE_FEATHER = 55
const TEXT_ZONE_DIM_FLOOR = 0.12

type Cell = {
  col: number
  row: number
  x: number
  y: number
  baseChar: string
  baseAlpha: number
  baseColor: string
}

type ActiveCell = Cell & {
  glow: number
  targetGlow: number
}

type Grid = { cells: Cell[][]; cols: number; rows: number }

type TextZone = { left: number; top: number; right: number; bottom: number }

function mixColor(from: string, to: string, t: number): string {
  const a = from.split(' ').map(Number)
  const b = to.split(' ').map(Number)
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')
}

function buildGrid(width: number, height: number, textZone: TextZone): Grid {
  const cols = Math.ceil(width / CELL_W)
  const rows = Math.ceil(height / CELL_H)

  // Sphere placed off to one side, echoing the reference's asymmetric layout.
  // Shifted down so the bright spot (offset up-left by the light direction)
  // lands on the profile photo instead of near the top of the hero.
  const centerX = width * 0.83
  const centerY = height * 0.58
  const radius = Math.min(width, height) * 0.36

  const light = { x: -0.5, y: -0.6, z: 0.7 }
  const lightLen = Math.hypot(light.x, light.y, light.z)
  light.x /= lightLen
  light.y /= lightLen
  light.z /= lightLen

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
      let baseColor = TRACE_COLOR

      if (r2 <= 1) {
        const nz = Math.sqrt(1 - r2)
        const brightness = Math.max(0, nx * light.x + ny * light.y + nz * light.z)
        const rampIndex = Math.min(RAMP.length - 1, Math.floor(brightness * RAMP.length))
        const char = RAMP[rampIndex]
        if (char !== ' ') {
          baseChar = char
          baseAlpha = 0.12 + brightness * 0.78
        }
      } else {
        // Filler field outside the sphere: a bright, less-grey halo right at
        // the sphere's edge, settling into a dim, grey resting state farther out.
        const haloT = Math.max(0, Math.min(1, 1 - (Math.sqrt(r2) - 1) / HALO_RANGE))
        baseAlpha = FILLER_ALPHA_MIN + haloT * FILLER_ALPHA_HALO_BONUS
        const greyAmount = FILLER_GREY_MIN + (1 - haloT) * FILLER_GREY_RANGE
        baseColor = mixColor(TRACE_COLOR, GREY_COLOR, greyAmount)
      }

      // Dim further around the text/buttons, the same margin on every side —
      // applies to the sphere's own glyphs too, in case it overlaps the text
      // column on a narrow viewport.
      const zoneLeft = textZone.left - TEXT_ZONE_MARGIN
      const zoneRight = textZone.right + TEXT_ZONE_MARGIN
      const zoneTop = textZone.top - TEXT_ZONE_MARGIN
      const zoneBottom = textZone.bottom + TEXT_ZONE_MARGIN
      const dx = x < zoneLeft ? zoneLeft - x : x > zoneRight ? x - zoneRight : 0
      const dy = y < zoneTop ? zoneTop - y : y > zoneBottom ? y - zoneBottom : 0
      const textZoneT = Math.max(0, Math.min(1, Math.hypot(dx, dy) / TEXT_ZONE_FEATHER))
      baseAlpha *= TEXT_ZONE_DIM_FLOOR + (1 - TEXT_ZONE_DIM_FLOOR) * textZoneT

      rowCells.push({ col, row, x, y, baseChar, baseAlpha, baseColor })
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
      ctx.fillStyle = `rgb(${cell.baseColor} / ${Math.round(cell.baseAlpha * 100)}%)`
      ctx.fillText(cell.baseChar, cell.x, cell.y)
    }
  }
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
    let grid = buildGrid(1, 1, { left: 0, top: 0, right: 0, bottom: 0 })
    let mouse: { x: number; y: number } | null = null
    const active = new Map<string, ActiveCell>()

    function measureTextZone(rect: DOMRect): TextZone {
      let left = Infinity
      let top = Infinity
      let right = -Infinity
      let bottom = -Infinity
      for (const id of ['#hero-text', '#hero-ctas']) {
        // AsciiField's own wrapper only contains the canvas — the text and
        // CTA blocks are siblings elsewhere in Hero, so search the document.
        const el = document.querySelector(id)
        if (!el) continue
        const r = el.getBoundingClientRect()
        left = Math.min(left, r.left - rect.left)
        top = Math.min(top, r.top - rect.top)
        right = Math.max(right, r.right - rect.left)
        bottom = Math.max(bottom, r.bottom - rect.top)
      }
      return left === Infinity ? { left: 0, top: 0, right: 0, bottom: 0 } : { left, top, right, bottom }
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

      grid = buildGrid(width, height, measureTextZone(rect))
      active.clear()
      drawBase(baseCtx!, width, height, grid)
      ctx!.drawImage(baseCanvas, 0, 0, width, height)
    }

    resize()
    document.fonts?.ready.then(resize)
    window.addEventListener('resize', resize)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => window.removeEventListener('resize', resize)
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
            const dist = Math.hypot(cell.x - mouse.x, cell.y - mouse.y)
            if (dist > INFLUENCE_RADIUS) continue

            const key = `${r}:${c}`
            let entry = active.get(key)
            if (!entry) {
              entry = { ...cell, glow: 0, targetGlow: 0 }
              active.set(key, entry)
            }

            entry.targetGlow = Math.pow(1 - dist / INFLUENCE_RADIUS, 2)
          }
        }
      }

      ctx!.drawImage(baseCanvas, 0, 0, width, height)
      setFont(ctx!)

      const springT = 1 - Math.exp(-SPRING_RATE * dt)
      for (const [key, cell] of active) {
        cell.glow += (cell.targetGlow - cell.glow) * springT
        cell.targetGlow = 0

        if (cell.glow < 0.01) {
          active.delete(key)
          continue
        }

        // Erase the dormant glyph before redrawing it darker.
        ctx!.clearRect(cell.x - CELL_W / 2, cell.y - CELL_H / 2, CELL_W, CELL_H)

        const glow = Math.min(1, cell.glow)
        const alpha = cell.baseAlpha * (1 - glow)
        if (alpha > 0.002) {
          ctx!.fillStyle = `rgb(${cell.baseColor} / ${Math.round(alpha * 100)}%)`
          ctx!.fillText(cell.baseChar, cell.x, cell.y)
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
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div ref={sectionRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
