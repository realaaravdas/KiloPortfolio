import { useEffect, useRef } from 'react'

// A field of monospace characters fills the hero section — a faint "+"
// halftone everywhere, with a shaded sphere rendered into it purely by
// picking a denser or sparser character per cell from a brightness ramp,
// the same technique classic ASCII-art renders use. The field itself is
// static, but characters near the cursor scramble through random glyphs
// and brighten toward white, settling back once the cursor moves away.
const CELL_W = 11
const CELL_H = 18
const FILLER_CHAR = '+'
const RAMP = ' .:-=+*%@#' // dimmest to densest
const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet
const SCRAMBLE_COLOR = '255 255 255'
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%&*+=-:.<>/\\|'
const INFLUENCE_RADIUS = 110
const ATTACK_RATE = 14 // per second — how fast a cell ramps up when the cursor arrives
const DECAY_RATE = 2.2 // per second — how slowly it settles back after the cursor leaves
const SCRAMBLE_INTERVAL_MIN = 45
const SCRAMBLE_INTERVAL_MAX = 110

type Cell = {
  col: number
  row: number
  x: number
  y: number
  baseChar: string
  baseAlpha: number
}

type ActiveCell = Cell & {
  intensity: number
  targetIntensity: number
  currentChar: string
  nextScrambleAt: number
}

type Grid = { cells: Cell[][]; cols: number; rows: number }

function buildGrid(width: number, height: number): Grid {
  const cols = Math.ceil(width / CELL_W)
  const rows = Math.ceil(height / CELL_H)

  // Sphere placed off to one side, echoing the reference's asymmetric layout.
  const centerX = width * 0.83
  const centerY = height * 0.34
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
    let grid = buildGrid(1, 1)
    let mouse: { x: number; y: number } | null = null
    const active = new Map<string, ActiveCell>()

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

      grid = buildGrid(width, height)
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
              entry = { ...cell, intensity: 0, targetIntensity: 0, currentChar: cell.baseChar, nextScrambleAt: 0 }
              active.set(key, entry)
            }
            entry.targetIntensity = Math.max(entry.targetIntensity, 1 - dist / INFLUENCE_RADIUS)
          }
        }
      }

      ctx!.drawImage(baseCanvas, 0, 0, width, height)
      setFont(ctx!)

      for (const [key, cell] of active) {
        const rate = cell.targetIntensity > cell.intensity ? ATTACK_RATE : DECAY_RATE
        cell.intensity += (cell.targetIntensity - cell.intensity) * (1 - Math.exp(-rate * dt))
        cell.targetIntensity = 0

        if (cell.intensity < 0.01) {
          active.delete(key)
          continue
        }

        if (cell.intensity < 0.1) {
          // Mostly faded — settle into the real character while the glow finishes fading.
          cell.currentChar = cell.baseChar
        } else if (now >= cell.nextScrambleAt) {
          cell.currentChar = SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]
          cell.nextScrambleAt =
            now + SCRAMBLE_INTERVAL_MIN + Math.random() * (SCRAMBLE_INTERVAL_MAX - SCRAMBLE_INTERVAL_MIN)
        }

        const color = mixColor(TRACE_COLOR, SCRAMBLE_COLOR, Math.min(1, cell.intensity) * 0.5)
        const alpha = Math.min(1, cell.baseAlpha + cell.intensity * 0.5)
        ctx!.fillStyle = `rgb(${color} / ${Math.round(alpha * 100)}%)`
        ctx!.fillText(cell.currentChar, cell.x, cell.y)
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
