// Phones only: specks that cross the screen sideways, between the glass and the text.
// Every so often a visitor made of the same dots crosses too. The temperature picks who.
import { currentHeat } from './field.js'

const FRAME_MS = 33
const PIXEL = 3 // spacing of the dots that make up a visitor
const phone = matchMedia('(max-width: 720px)')

const drawing = (...lines) => ({
  dots: lines.flatMap((line, y) => [...line].flatMap((cell, x) => (cell === 'O' ? [[x, y]] : []))),
  width: lines[0].length * PIXEL,
})

const spaceship = drawing('.OOOO', 'O...O', '....O', 'O..O.')
const duck = drawing(
  '......OOO...',
  '.....OO.OO..',
  '.....OOOOOOO',
  'O.....OOO...',
  'OO...OOOOO..',
  'OOOOOOOOOO..',
  '.OOOOOOOOO..',
  '..OOOOOOO...',
)
const possumInATinyHat = drawing(
  '.............OOO.....',
  '.............OOO.....',
  '............OOOOO....',
  '.....................',
  '............OO.OO....',
  'O....OOOOO..OOOOOO...',
  'O..OOOOOOOOOOOO.OOOO.',
  'OO.OOOOOOOOOOOOOOOOOO',
  '.OOOOOOOOOOOOOOOO....',
  '...OOOOOOOOOO........',
  '...OO.....OO.........',
)
const visitorFor = (heat) => (heat > 0.7 ? possumInATinyHat : heat > 0.25 ? duck : spaceship)

const between = (low, high) => low + Math.random() * (high - low)

let canvas
let context
let styles
let width = 0
let height = 0
let specks = []
let visitor = null
let nextVisit = 0
let lastFrame = 0

const newSpeck = () => {
  const depth = Math.random() // near ones are bigger, brighter and faster
  return {
    x: between(0, width),
    y: between(0, height),
    speed: 7 + depth * 20,
    radius: 0.8 + depth * 1.3,
    opacity: 0.22 + depth * 0.38,
    phase: between(0, 6.28),
  }
}

const layOut = () => {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  width = canvas.clientWidth
  height = canvas.clientHeight
  canvas.width = width * ratio
  canvas.height = height * ratio
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  specks = Array.from({ length: Math.round((width * height) / 11000) }, newSpeck)
}

const dot = (x, y, radius) => {
  context.beginPath()
  context.arc(x, y, radius, 0, 6.2832)
  context.fill()
}

const drawVisitor = (seconds, elapsed, heat) => {
  if (!visitor && seconds > nextVisit) {
    const shape = visitorFor(heat)
    visitor = { shape, x: -shape.width, y: between(height * 0.12, height * 0.8) }
  }
  if (!visitor) return
  const { shape, y } = visitor
  visitor.x += elapsed * (26 + heat * 26)
  const hop = Math.abs(Math.sin(seconds * 3)) * -5
  context.globalAlpha = 0.5
  for (const [column, row] of shape.dots) dot(visitor.x + column * PIXEL, y + row * PIXEL + hop, 1.15)
  if (visitor.x > width) {
    visitor = null
    nextVisit = seconds + between(9, 16)
  }
}

const tick = (time) => {
  requestAnimationFrame(tick)
  if (!phone.matches || time - lastFrame < FRAME_MS - 4) return
  const elapsed = Math.min(time - lastFrame, 100) / 1000
  const seconds = time / 1000
  lastFrame = time
  const heat = currentHeat()

  context.clearRect(0, 0, width, height)
  context.fillStyle = styles.getPropertyValue(heat > 0.35 ? '--accent' : '--muted')
  for (const speck of specks) {
    speck.x += speck.speed * (1 + heat * 2.2) * elapsed
    if (speck.x > width + 4) {
      speck.x = -4
      speck.y = between(0, height)
    }
    context.globalAlpha = speck.opacity
    dot(speck.x, speck.y + Math.sin(seconds * 0.8 + speck.phase) * (4 + heat * 16), speck.radius)
  }
  drawVisitor(seconds, elapsed, heat)
}

export const startDrift = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  canvas = document.createElement('canvas')
  canvas.className = 'drift'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  context = canvas.getContext('2d')
  styles = getComputedStyle(document.documentElement)
  layOut()
  addEventListener('resize', () => {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) layOut()
  })
  nextVisit = performance.now() / 1000 + 2.5
  requestAnimationFrame(tick)
}
