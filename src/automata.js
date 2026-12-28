// Cellular automata behind the page, on the same dot grid as the strip.
// Every rule works the same way: a resting cell fires when enough neighbours are
// firing, then fades through a trail before it can fire again. That trail is what
// makes things travel instead of blinking in place. The temperature picks the rule.
import { currentHeat } from './field.js'
import { reflect, startGlass } from './glass.js'

const CELL = 13
const FRAME_MS = 33
const LEVELS = 24 // steps of brightness, each a pre-drawn dot
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const darkMode = matchMedia('(prefers-color-scheme: dark)')
const random = (limit) => Math.floor(Math.random() * limit)
const mix = (cold, hot, heat) => cold + (hot - cold) * heat

let canvas
let context
let ratio = 1
let columns = 0
let rows = 0
let cells // 0 rests, 1 fires, anything above is trail
let next
let glow // eases towards the cell's brightness, so nothing blinks
let sprites = []
let generation = 0
let lastStep = 0
let lastFrame = 0

const put = (column, row, state) => {
  cells[((row + rows) % rows) * columns + ((column + columns) % columns)] = state
}

// A front of firing cells with its trail behind it, heading one way.
const stampFront = (column, row, width) => {
  const [dx, dy] = DIRECTIONS[random(4)]
  for (let state = 1; state < rule.states; state++) {
    for (let side = 0; side < width; side++) {
      const back = state - 1
      put(column - dx * back + Math.abs(dy) * side, row - dy * back + Math.abs(dx) * side, state)
    }
  }
}

const comet = (column, row) => stampFront(column, row, 2)
const spark = (column, row) => put(column, row, 1)
const brokenWave = (column, row) => stampFront(column, row, 14) // both loose ends curl into spirals
const burst = (column, row) => {
  for (let i = 0; i < 36; i++) if (Math.random() < 0.4) put(column + (i % 6), row + Math.floor(i / 6), 1)
}

// `busy` is the share of firing cells below which `seed` adds more, with odds `chance` per step.
// `round` skips the diagonals every other step, which turns square waves into octagons.
const RULES = {
  comets: { fires: (n) => n === 2, states: 11, seed: comet, busy: 0.003, chance: 0.6 },
  ripples: { fires: (n) => n > 0, states: 9, round: true, seed: spark, busy: 0.06, chance: 0.14 },
  spirals: { fires: (n) => n > 0, states: 9, round: true, seed: brokenWave, busy: 0.05, chance: 0.25 },
  swarm: { fires: (n) => n === 2, states: 3, seed: burst, busy: 0.05, chance: 0.9 },
}
let rule = RULES.comets

const seedAnywhere = () => rule.seed(random(columns), random(rows))

const step = () => {
  generation++
  const diagonals = rule.round && generation % 2 ? 0 : 1
  const isFiring = (index) => (cells[index] === 1 ? 1 : 0)
  let firing = 0
  for (let row = 0; row < rows; row++) {
    const above = ((row || rows) - 1) * columns
    const here = row * columns
    const below = ((row + 1) % rows) * columns
    for (let column = 0; column < columns; column++) {
      const state = cells[here + column]
      if (state) {
        next[here + column] = (state + 1) % rule.states
        continue
      }
      const left = (column || columns) - 1
      const right = (column + 1) % columns
      const straight =
        isFiring(above + column) + isFiring(below + column) + isFiring(here + left) + isFiring(here + right)
      const diagonal =
        isFiring(above + left) + isFiring(above + right) + isFiring(below + left) + isFiring(below + right)
      const fires = rule.fires(straight + diagonal * diagonals) ? 1 : 0
      next[here + column] = fires
      firing += fires
    }
  }
  ;[cells, next] = [next, cells]
  if (firing < rule.busy * cells.length && Math.random() < rule.chance) seedAnywhere()
}

// Heads are big and in the accent color, trails shrink towards the muted one.
const drawSprites = () => {
  const styles = getComputedStyle(document.documentElement)
  const accent = styles.getPropertyValue('--accent')
  const muted = styles.getPropertyValue('--muted')
  sprites = Array.from({ length: LEVELS + 1 }, (_, level) => {
    const brightness = level / LEVELS
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = CELL * ratio
    const pen = sprite.getContext('2d')
    pen.scale(ratio, ratio)
    pen.beginPath()
    pen.arc(CELL / 2, CELL / 2, 1 + brightness * 2.6, 0, 6.2832)
    pen.globalAlpha = 0.12 + brightness * 0.68
    pen.fillStyle = muted
    pen.fill()
    pen.globalAlpha = Math.min(1, brightness * 1.5)
    pen.fillStyle = accent
    pen.fill()
    return sprite
  })
}

const layOut = () => {
  ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = canvas.clientWidth * ratio
  canvas.height = canvas.clientHeight * ratio
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  columns = Math.ceil(canvas.clientWidth / CELL)
  rows = Math.ceil(canvas.clientHeight / CELL)
  cells = new Uint8Array(columns * rows)
  next = new Uint8Array(columns * rows)
  glow = new Float32Array(columns * rows)
  drawSprites()
  for (let i = 0; i < 60; i++) step() // so the page never opens on an empty grid
}

const draw = (heat) => {
  const easing = mix(0.22, 0.4, heat)
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
  for (let index = 0; index < cells.length; index++) {
    const state = cells[index]
    const brightness = state ? 1 - (state - 1) / (rule.states - 1) : 0
    glow[index] += (brightness - glow[index]) * easing
    if (glow[index] < 0.04) continue
    const sprite = sprites[Math.round(glow[index] * LEVELS)]
    context.drawImage(sprite, (index % columns) * CELL, Math.floor(index / columns) * CELL, CELL, CELL)
  }
}

const tick = (time) => {
  requestAnimationFrame(tick)
  if (time - lastFrame < FRAME_MS - 4) return
  lastFrame = time
  const heat = currentHeat()
  if (time - lastStep > mix(130, 80, heat)) {
    lastStep = time
    step()
  }
  draw(heat)
  reflect(canvas, ratio)
}

export const setRule = (name) => {
  if (rule === RULES[name]) return
  rule = RULES[name]
  if (!canvas) return
  // Whatever was moving stops firing and fades out, or old spirals would never leave.
  cells.forEach((state, index) => {
    if (state) cells[index] = Math.min(state + 1, rule.states - 1)
  })
  for (let i = 0; i < 3; i++) seedAnywhere()
}

// Lets something loose at a point on the screen.
export const release = (x, y) => {
  if (canvas) rule.seed(Math.floor(x / CELL), Math.floor(y / CELL))
}

export const startAutomata = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  canvas = document.createElement('canvas')
  canvas.className = 'automata'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  context = canvas.getContext('2d')
  layOut()
  startGlass()
  darkMode.addEventListener('change', drawSprites)
  addEventListener('resize', () => {
    if (Math.ceil(canvas.clientWidth / CELL) !== columns) layOut()
  })
  requestAnimationFrame(tick)
}
