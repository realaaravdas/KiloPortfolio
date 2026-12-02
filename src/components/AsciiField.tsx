import { useEffect, useRef } from 'react'

// A static field of monospace characters fills the hero section — a faint
// "+" halftone everywhere, with a shaded sphere rendered into it purely by
// picking a denser or sparser character per cell from a brightness ramp,
// the same technique classic ASCII-art renders use. It's intentionally not
// animated or cursor-reactive: the reference effect this is modeled on
// holds still regardless of the cursor.
const CELL_W = 11
const CELL_H = 18
const FILLER_CHAR = '+'
const RAMP = ' .:-=+*%@#' // dimmest to densest
const TRACE_COLOR = '56 240 216' // matches --color-accent, as an r g b triplet

function render(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.clearRect(0, 0, width, height)
  ctx.font = `${CELL_H - 4}px "JetBrains Mono", ui-monospace, monospace`
  ctx.textBaseline = 'middle'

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

  for (let row = 0; row < rows; row++) {
    const y = row * CELL_H + CELL_H / 2
    for (let col = 0; col < cols; col++) {
      const x = col * CELL_W + CELL_W / 2

      const nx = (x - centerX) / radius
      const ny = (y - centerY) / radius
      const r2 = nx * nx + ny * ny

      if (r2 <= 1) {
        const nz = Math.sqrt(1 - r2)
        const brightness = Math.max(0, nx * light.x + ny * light.y + nz * light.z)
        const rampIndex = Math.min(RAMP.length - 1, Math.floor(brightness * RAMP.length))
        const char = RAMP[rampIndex]
        if (char !== ' ') {
          const alpha = 0.12 + brightness * 0.78
          ctx.fillStyle = `rgb(${TRACE_COLOR} / ${Math.round(alpha * 100)}%)`
          ctx.fillText(char, x, y)
          continue
        }
      }

      ctx.fillStyle = `rgb(${TRACE_COLOR} / 7%)`
      ctx.fillText(FILLER_CHAR, x, y)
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

    function draw() {
      const rect = section!.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas!.width = Math.max(1, Math.round(rect.width * dpr))
      canvas!.height = Math.max(1, Math.round(rect.height * dpr))
      canvas!.style.width = `${rect.width}px`
      canvas!.style.height = `${rect.height}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      render(ctx!, rect.width, rect.height)
    }

    draw()
    document.fonts?.ready.then(draw)
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [])

  return (
    <div ref={sectionRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  )
}
