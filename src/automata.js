// The Game of Life behind the page, on the same dot grid as the strip.
// The temperature sets how fast it runs, which clusters show up and, once it is
// warm, which of Life's close relatives is in charge.
import { currentHeat } from './field.js'
import { HEIGHT as POSSUM_HEIGHT, advancePossum, createPossum, poseOf } from './possum.js'

const CELL = 13
const FRAME_MS = 33
const RESTLESS = 160 // cells that sit still this many steps die, so debris never piles up

const cluster = (...lines) => {
  const live = []
  lines.forEach((line, y) => [...line].forEach((cell, x) => cell === 'O' && live.push([x, y])))
  return { live, width: lines[0].length, height: lines.length }
}

// The same cluster several times, each copy shifted from the last: they travel in formation.
const convoy = ({ live, width, height }, copies, shiftX, shiftY) => ({
  live: Array.from({ length: copies }, (_, i) => live.map(([x, y]) => [x + i * shiftX, y + i * shiftY])).flat(),
  width: width + (copies - 1) * shiftX,
  height: height + (copies - 1) * shiftY,
})

const glider = cluster('.O.', '..O', 'OOO')
const spaceship = cluster('.O..O', 'O....', 'O...O', 'OOOO.')
const bigSpaceship = cluster('...OO..', '.O....O', 'O......', 'O.....O', 'OOOOOO.')
const gliders = convoy(glider, 4, 7, 0)
const spaceships = convoy(spaceship, 3, 3, 8)
const pulsar = cluster(
  '..OOO...OOO..', '.............', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '..OOO...OOO..', '.............',
  '..OOO...OOO..', 'O....O.O....O', 'O....O.O....O', 'O....O.O....O', '.............', '..OOO...OOO..',
)
const accordion = cluster('OOOOOOOOOO') // unfolds into a pentadecathlon
const acorn = cluster('.O.....', '...O...', 'OO..OOO') // seven cells that erupt for ages
const gun = cluster( // fires a glider every 30 steps
  '........................O...........',
  '......................O.O...........',
  '............OO......OO............OO',
  '...........O...O....OO............OO',
  'OO........O.....O...OO..............',
  'OO........O...O.OO....O.O...........',
  '..........O.....O.......O...........',
  '...........O...O....................',
  '............OO......................',
)
const replicator = cluster('..OOO', '.O..O', 'O...O', 'O..O.', 'OOO..') // copies itself, in HighLife only

// Neighbour counts that give birth and that keep a cell alive, plus the clusters that
// turn up whenever fewer than `busy` of the cells are alive.
const RULES = {
  life: { birth: [3], survive: [2, 3], busy: 0.022, clusters: [gliders, spaceship, spaceships, pulsar, accordion] },
  busyLife: { birth: [3], survive: [2, 3], busy: 0.04, clusters: [gun, gliders, spaceships, bigSpaceship, pulsar, acorn] },
  highLife: { birth: [3, 6], survive: [2, 3], busy: 0.05, clusters: [replicator, replicator, gliders, spaceships] },
  dryLife: { birth: [3, 7], survive: [2, 3], busy: 0.08, clusters: [acorn, gliders, spaceships, bigSpaceship], possum: true },
}
let rule = RULES.life

const darkMode = matchMedia('(prefers-color-scheme: dark)')
const random = (limit) => Math.floor(Math.random() * limit)
const pick = (list) => list[random(list.length)]
const mix = (cold, hot, heat) => cold + (hot - cold) * heat

let canvas
let context
let width = 0
let height = 0
let columns = 0
let rows = 0
let cells
let next
let ages // steps each cell has been alive without a break
let glow // eases towards alive or dead, so nothing blinks
let fur // the same easing, for the possum's cells
let possum = null
let stepsToPossum = 0
let colors = {}
let lastStep = 0
let lastFrame = 0

const indexAt = (column, row) => ((row + rows) % rows) * columns + ((column + columns) % columns)

const turnRandomly = ({ live, width, height }) => {
  const [flipX, flipY, swap] = [0, 0, 0].map(() => Math.random() < 0.5)
  const turned = live.map(([x, y]) => {
    const point = [flipX ? width - 1 - x : x, flipY ? height - 1 - y : y]
    return swap ? point.reverse() : point
  })
  return swap ? { live: turned, width: height, height: width } : { live: turned, width, height }
}

const stamp = ({ live }, column, row) => {
  for (const [x, y] of live) cells[indexAt(column + x, row + y)] = 1
}

const hasRoom = ({ width, height }, column, row) => {
  for (let y = -2; y < height + 2; y++) {
    for (let x = -2; x < width + 2; x++) if (cells[indexAt(column + x + columns, row + y + rows)]) return false
  }
  return true
}

// Clusters only keep their shape if they start with empty space around them.
const addCluster = () => {
  const shape = turnRandomly(pick(rule.clusters))
  if (shape.width + 4 > columns || shape.height + 4 > rows) return
  for (let attempt = 0; attempt < 12; attempt++) {
    const [column, row] = [random(columns), random(rows)]
    if (hasRoom(shape, column, row)) return stamp(shape, column, row)
  }
}

const readColors = () => {
  const styles = getComputedStyle(document.documentElement)
  colors = { cold: styles.getPropertyValue('--muted'), hot: styles.getPropertyValue('--accent'), possum: styles.getPropertyValue('--text') }
}

// The possum walks where there is no text in the way: above the headline or below the strip.
const possumRow = () => {
  const edge = (selector, side) => document.querySelector(selector).getBoundingClientRect()[side]
  const gaps = [[edge('header', 'bottom'), edge('h1', 'top')], [edge('.sampler', 'bottom'), edge('h2', 'top')]]
  const lanes = gaps
    .map(([top, bottom]) => Math.round((top + bottom) / 2 / CELL - POSSUM_HEIGHT / 2))
    .filter((row) => row >= 0 && row + POSSUM_HEIGHT <= innerHeight / CELL)
  return lanes.length ? pick(lanes) : 2 + random(Math.max(1, rows - POSSUM_HEIGHT - 4))
}

const stepPossum = () => {
  if (possum) {
    const stays = advancePossum(possum, { cells, columns, rows }, (column, row) => stamp(glider, column, row))
    if (!stays) possum = null
  } else if (rule.possum && --stepsToPossum < 0) {
    possum = createPossum(possumRow())
    stepsToPossum = 60 + random(80)
  }
}

const step = () => {
  let population = 0
  for (let row = 0; row < rows; row++) {
    const above = ((row || rows) - 1) * columns
    const here = row * columns
    const below = ((row + 1) % rows) * columns
    for (let column = 0; column < columns; column++) {
      const left = (column || columns) - 1
      const right = (column + 1) % columns
      const index = here + column
      const neighbours =
        cells[above + left] + cells[above + column] + cells[above + right] +
        cells[here + left] + cells[here + right] +
        cells[below + left] + cells[below + column] + cells[below + right]
      const lives = (cells[index] ? rule.survive : rule.birth).includes(neighbours) && ages[index] < RESTLESS
      next[index] = lives ? 1 : 0
      ages[index] = lives ? ages[index] + 1 : 0
      population += next[index]
    }
  }
  ;[cells, next] = [next, cells]
  stepPossum()
  if (population < rule.busy * cells.length && Math.random() < 0.3) addCluster()
}

const layOut = () => {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  width = canvas.clientWidth
  height = canvas.clientHeight
  canvas.width = width * ratio
  canvas.height = height * ratio
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  columns = Math.ceil(width / CELL)
  rows = Math.ceil(height / CELL)
  cells = new Uint8Array(columns * rows)
  next = new Uint8Array(columns * rows)
  ages = new Uint8Array(columns * rows)
  glow = new Float32Array(columns * rows)
  fur = new Float32Array(columns * rows)
  possum = null
  const clusters = Math.max(3, Math.round(cells.length / 1100))
  for (let i = 0; i < clusters; i++) addCluster()
}

const drawCell = (index, radius) => {
  context.beginPath()
  context.arc((index % columns) * CELL + CELL / 2, Math.floor(index / columns) * CELL + CELL / 2, radius, 0, 6.2832)
  context.fill()
}

const drawPossum = (easing) => {
  const covered = new Set()
  if (possum) {
    for (const [x, y] of poseOf(possum)) {
      const column = possum.column + x
      if (column >= 0 && column < columns) covered.add((possum.row + y) * columns + column)
    }
  }
  context.fillStyle = colors.possum
  const [radius, opacity] = width > 720 ? [4.2, 0.8] : [3.4, 0.6] // the glass blurs more on wide screens
  for (let index = 0; index < fur.length; index++) {
    fur[index] += (covered.has(index) - fur[index]) * easing
    if (fur[index] < 0.03) continue
    context.globalAlpha = fur[index] * opacity
    drawCell(index, radius)
  }
}

const draw = (heat) => {
  const easing = mix(0.16, 0.35, heat)
  context.clearRect(0, 0, width, height)
  context.fillStyle = heat > 0.35 ? colors.hot : colors.cold
  const opacity = mix(0.42, 0.48, heat)
  for (let index = 0; index < cells.length; index++) {
    glow[index] += (cells[index] - glow[index]) * easing
    if (glow[index] < 0.03) continue
    context.globalAlpha = glow[index] * opacity
    drawCell(index, 2.6)
  }
  drawPossum(easing)
}

const tick = (time) => {
  requestAnimationFrame(tick)
  if (time - lastFrame < FRAME_MS - 4) return
  lastFrame = time
  const heat = currentHeat()
  if (time - lastStep > mix(190, 75, heat)) {
    lastStep = time
    step()
  }
  draw(heat)
}

export const setRule = (name) => {
  rule = RULES[name]
}

// Lets a glider loose at a point on the screen.
export const release = (x, y) => {
  if (canvas) stamp(turnRandomly(glider), Math.floor(x / CELL), Math.floor(y / CELL))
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
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) layOut()
  })
  requestAnimationFrame(tick)
}
