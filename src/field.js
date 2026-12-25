// Temperature as particles: a perfect grid when cold, loose dots when hot.
export const EDGE = 8

const SPACING = 13
const MARGIN = 14 // room outside the strip for dots that wander
const RADIUS = { rest: 1.7, lit: 2.5, handle: 4.6 }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const darkMode = matchMedia('(prefers-color-scheme: dark)')

let canvas
let context
let dots = []
let width = 0
let height = 0
let colors = {}
let target = 0 // where the finger is, 0 to 1
let heat = 0 // eases towards target
let jolt = 0 // short kick on load and on resample
let visible = true
let frame = null

// Shared with the automata behind the page, so both warm up together.
export const currentHeat = () => heat

const readColors = () => {
  const styles = getComputedStyle(document.documentElement)
  colors = {
    rest: styles.getPropertyValue('--muted'),
    lit: styles.getPropertyValue('--accent'),
    handle: styles.getPropertyValue('--text'),
  }
}

const layOut = () => {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  width = canvas.clientWidth - MARGIN * 2
  height = canvas.clientHeight - MARGIN * 2
  canvas.width = canvas.clientWidth * ratio
  canvas.height = canvas.clientHeight * ratio
  context.setTransform(ratio, 0, 0, ratio, MARGIN * ratio, MARGIN * ratio)

  const columns = Math.round((width - EDGE * 2) / SPACING)
  const rows = Math.floor((height - EDGE * 2) / SPACING)
  const step = (width - EDGE * 2) / columns
  const top = (height - rows * SPACING) / 2
  dots = []
  for (let column = 0; column <= columns; column++) {
    for (let row = 0; row <= rows; row++) {
      dots.push({
        x: EDGE + column * step,
        y: top + row * SPACING,
        phase: Math.random() * 6.28,
        pace: 0.7 + Math.random() * 1.1,
      })
    }
  }
}

const draw = (time) => {
  const seconds = time / 1000
  const handle = EDGE + heat * (width - EDGE * 2)
  const looseness = heat ** 1.4 * SPACING * 1.25 + jolt * 7
  context.clearRect(-MARGIN, -MARGIN, width + MARGIN * 2, height + MARGIN * 2)

  // The column nearest the finger is the handle: biggest and brightest.
  const kindOf = ({ x }) => {
    if (Math.abs(x - handle) <= SPACING / 2) return 'handle'
    return x < handle ? 'lit' : 'rest'
  }
  for (const kind of ['rest', 'lit', 'handle']) {
    const radius = RADIUS[kind]
    context.fillStyle = colors[kind]
    context.beginPath()
    for (const dot of dots) {
      if (kindOf(dot) !== kind) continue
      const angle = seconds * dot.pace * (1.2 + heat * 2.4) + dot.phase
      const spread = kind === 'handle' ? looseness * 0.35 : looseness
      const x = dot.x + Math.cos(angle) * spread
      const y = dot.y + Math.sin(angle * 1.31 + dot.phase) * spread
      context.moveTo(x + radius, y)
      context.arc(x, y, radius, 0, 6.2832)
    }
    context.fill()
  }
}

const tick = (time) => {
  heat += (target - heat) * 0.18
  if (Math.abs(target - heat) < 0.001) heat = target
  jolt = jolt > 0.01 ? jolt * 0.95 : 0
  draw(time)
  const moving = heat > 0 || heat !== target || jolt > 0
  frame = visible && moving ? requestAnimationFrame(tick) : null
}

const wake = () => {
  if (!canvas) return
  if (reducedMotion.matches) {
    heat = target
    jolt = 0
    return draw(0)
  }
  if (visible) frame ??= requestAnimationFrame(tick)
}

export const setHeat = (value) => {
  target = value
  wake()
}

export const shake = () => {
  jolt = 1
  wake()
}

export const startField = (element) => {
  canvas = element
  context = canvas.getContext('2d')
  readColors()
  layOut()
  draw(0)
  shake()

  darkMode.addEventListener('change', () => {
    readColors()
    draw(performance.now())
  })
  new ResizeObserver(() => {
    if (canvas.clientWidth - MARGIN * 2 === width) return
    layOut()
    draw(performance.now())
  }).observe(canvas)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  }).observe(canvas)
}
