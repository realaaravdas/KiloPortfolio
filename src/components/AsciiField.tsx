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
const INFLUENCE_RADIUS = 190
const SPRING_RATE = 9 // higher = snappier response to the cursor
const EVENT_HORIZON_RADIUS = 24

// Characters that stand in for a glyph mid-transition, so edges read as a
// signal breaking up rather than a clean, geometric line.
const CORRUPT_CHARS = '01#%@*+=-:.'

// How far beyond the sphere's own edge (in sphere-radius units) the filler
// field's brightened, less-grey halo extends before settling into the dim,
// grey resting state used everywhere else.
const HALO_RANGE = 0.5
const FILLER_ALPHA_MIN = 0.2
const FILLER_ALPHA_HALO_BONUS = 0.3
const FILLER_GREY_MIN = 0.3
const FILLER_GREY_RANGE = 0.5

// The filler field dims out in a uniform band around the real, measured
// bounding box of each text/button block — a small gap (MARGIN) where it
// stays dim, then a feather where it eases back to normal, the same
// distance on every side instead of a lopsided guessed rectangle. The
// feather needs enough room for the glitch band (below) to actually have
// cells to work with, while the margin stays tight so it still hugs the
// text instead of swallowing the empty space around it.
const TEXT_ZONE_MARGIN = 12
const TEXT_ZONE_FEATHER = 42
const TEXT_ZONE_DIM_FLOOR = 0.1

// The whole field fades out toward the bottom of the hero, handing off to
// the solid black of the rest of the page.
const BOTTOM_FADE_START = 0.6 // fraction of hero height where the fade begins
const BOTTOM_FADE_END = 1.02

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

// Applies a transition's alpha, but mid-fade (t away from both 0 and 1) it
// randomly swaps in a different alpha and character instead of the smooth
// value, so the edge reads as the signal breaking up rather than a clean
// line or a tidy rounded curve.
function glitch(t: number, smoothMul: number): { mul: number; char: string | null } {
  const chance = 4 * t * (1 - t) * 0.65
  if (Math.random() < chance) {
    return {
      mul: Math.min(1, smoothMul * (0.25 + Math.random() * 1.5)),
      char: CORRUPT_CHARS[Math.floor(Math.random() * CORRUPT_CHARS.length)],
    }
  }
  return { mul: smoothMul, char: null }
}

function buildGrid(width: number, height: number, textZones: TextZone[]): Grid {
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
        // the sphere's edge, settling into a dim, grey resting state farther
        // out — corrupting through the transition instead of a clean line.
        const haloT = Math.max(0, Math.min(1, 1 - (Math.sqrt(r2) - 1) / HALO_RANGE))
        const haloGlitch = glitch(haloT, FILLER_ALPHA_MIN + haloT * FILLER_ALPHA_HALO_BONUS)
        baseAlpha = haloGlitch.mul
        if (haloGlitch.char) baseChar = haloGlitch.char
        const greyAmount = FILLER_GREY_MIN + (1 - haloT) * FILLER_GREY_RANGE
        baseColor = mixColor(TRACE_COLOR, GREY_COLOR, greyAmount)
      }

      // Dim further around each text/button block, the same margin on every
      // side — the nearest zone wins, so the stats row (which is wider)
      // doesn't drag the headline's own zone out with it. Applies to the
      // sphere's own glyphs too, in case it overlaps a text block on a
      // narrow viewport.
      let textZoneT = 1
      for (const zone of textZones) {
        const zoneLeft = zone.left - TEXT_ZONE_MARGIN
        const zoneRight = zone.right + TEXT_ZONE_MARGIN
        const zoneTop = zone.top - TEXT_ZONE_MARGIN
        const zoneBottom = zone.bottom + TEXT_ZONE_MARGIN
        const dx = x < zoneLeft ? zoneLeft - x : x > zoneRight ? x - zoneRight : 0
        const dy = y < zoneTop ? zoneTop - y : y > zoneBottom ? y - zoneBottom : 0
        textZoneT = Math.min(textZoneT, Math.max(0, Math.min(1, Math.hypot(dx, dy) / TEXT_ZONE_FEATHER)))
      }
      // Fade the whole field out toward the bottom of the hero too, handing
      // off to the page's own black.
      const bottomStart = height * BOTTOM_FADE_START
      const bottomEnd = height * BOTTOM_FADE_END
      const bottomT = 1 - Math.max(0, Math.min(1, (y - bottomStart) / (bottomEnd - bottomStart)))

      // Combine both fades into one glitch roll, using whichever wants the
      // cell more suppressed — a cell deep inside a text zone (t=0) always
      // stays clean and fully dim, even if the bottom fade's own transition
      // would otherwise be mid-glitch there, so the two effects can't add
      // back the brightness the other one is trying to remove.
      const combinedT = Math.min(textZoneT, bottomT)
      const smoothMul = (TEXT_ZONE_DIM_FLOOR + (1 - TEXT_ZONE_DIM_FLOOR) * textZoneT) * bottomT
      const fadeGlitch = glitch(combinedT, smoothMul)
      baseAlpha *= fadeGlitch.mul
      if (fadeGlitch.char) baseChar = fadeGlitch.char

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
    let grid = buildGrid(1, 1, [])
    let mouse: { x: number; y: number } | null = null
    const active = new Map<string, ActiveCell>()

    function measureTextZones(rect: DOMRect): TextZone[] {
      const zones: TextZone[] = []
      for (const id of ['#hero-text', '#hero-ctas', '#hero-stats']) {
        // AsciiField's own wrapper only contains the canvas — the text and
        // button blocks are siblings elsewhere in Hero, so search the document.
        const el = document.querySelector(id)
        if (!el) continue
        const r = el.getBoundingClientRect()
        zones.push({
          left: r.left - rect.left,
          top: r.top - rect.top,
          right: r.right - rect.left,
          bottom: r.bottom - rect.top,
        })
      }
      return zones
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

      grid = buildGrid(width, height, measureTextZones(rect))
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

            entry.targetGlow = Math.pow(1 - dist / INFLUENCE_RADIUS, 1.3)
          }
        }
      }

      // Reset to a clean slate before compositing the base layer — without
      // this, blitting the same translucent base over itself every frame
      // (instead of replacing it) compounds toward full opacity over time.
      ctx!.clearRect(0, 0, width, height)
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
