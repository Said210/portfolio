// Conway's Game of Life behind the page, on the same dot grid as the strip.
// The temperature sets how fast it runs and how often new life appears.
import { currentHeat } from './field.js'

const CELL = 13
const FRAME_MS = 33
const GLIDERS = [
  [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[1, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 2]],
]
const R_PENTOMINO = [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]] // tiny, but erupts for ages

const darkMode = matchMedia('(prefers-color-scheme: dark)')
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const mix = (cold, hot, heat) => cold + (hot - cold) * heat

let canvas
let context
let columns = 0
let rows = 0
let cells
let next
let glow // eases towards alive or dead, so nothing blinks
let colors = {}
let lastStep = 0
let lastFrame = 0

const stamp = (pattern, column, row) => {
  for (const [x, y] of pattern) {
    cells[((row + y + rows) % rows) * columns + ((column + x + columns) % columns)] = 1
  }
}

const stampAnywhere = (pattern) =>
  stamp(pattern, Math.floor(Math.random() * columns), Math.floor(Math.random() * rows))

const readColors = () => {
  const styles = getComputedStyle(document.documentElement)
  colors = { cold: styles.getPropertyValue('--muted'), hot: styles.getPropertyValue('--accent') }
}

const layOut = () => {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = canvas.clientWidth * ratio
  canvas.height = canvas.clientHeight * ratio
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  columns = Math.ceil(canvas.clientWidth / CELL)
  rows = Math.ceil(canvas.clientHeight / CELL)
  cells = new Uint8Array(columns * rows)
  next = new Uint8Array(columns * rows)
  glow = new Float32Array(columns * rows)
  const gliders = Math.max(4, Math.round((columns * rows) / 500))
  for (let i = 0; i < gliders; i++) stampAnywhere(pick(GLIDERS))
}

const step = (heat) => {
  let population = 0
  for (let row = 0; row < rows; row++) {
    const above = ((row || rows) - 1) * columns
    const here = row * columns
    const below = ((row + 1) % rows) * columns
    for (let column = 0; column < columns; column++) {
      const left = (column || columns) - 1
      const right = (column + 1) % columns
      const neighbours =
        cells[above + left] + cells[above + column] + cells[above + right] +
        cells[here + left] + cells[here + right] +
        cells[below + left] + cells[below + column] + cells[below + right]
      const alive = neighbours === 3 || (neighbours === 2 && cells[here + column]) ? 1 : 0
      next[here + column] = alive
      population += alive
    }
  }
  ;[cells, next] = [next, cells]

  const wanted = mix(0.008, 0.075, heat) * cells.length
  if (population < wanted && Math.random() < mix(0.08, 0.9, heat)) {
    stampAnywhere(Math.random() < heat ? R_PENTOMINO : pick(GLIDERS))
  }
}

const draw = (heat) => {
  const easing = mix(0.1, 0.35, heat)
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
  context.fillStyle = heat > 0.35 ? colors.hot : colors.cold
  const opacity = mix(0.2, 0.34, heat)
  for (let index = 0; index < cells.length; index++) {
    glow[index] += (cells[index] - glow[index]) * easing
    if (glow[index] < 0.03) continue
    context.globalAlpha = glow[index] * opacity
    context.beginPath()
    context.arc((index % columns) * CELL + CELL / 2, Math.floor(index / columns) * CELL + CELL / 2, 2.4, 0, 6.2832)
    context.fill()
  }
}

const tick = (time) => {
  requestAnimationFrame(tick)
  if (time - lastFrame < FRAME_MS - 4) return
  lastFrame = time
  const heat = currentHeat()
  if (time - lastStep > mix(420, 75, heat)) {
    lastStep = time
    step(heat)
  }
  draw(heat)
}

// Lets a glider loose at a point on the screen.
export const release = (x, y) => {
  if (canvas) stamp(pick(GLIDERS), Math.floor(x / CELL), Math.floor(y / CELL))
}

export const startAutomata = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  canvas = document.createElement('canvas')
  canvas.className = 'automata'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  context = canvas.getContext('2d')
  readColors()
  layOut()
  darkMode.addEventListener('change', readColors)
  addEventListener('resize', () => {
    if (Math.ceil(canvas.clientWidth / CELL) !== columns) layOut()
  })
  requestAnimationFrame(tick)
}
