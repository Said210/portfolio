// Each headline slot is a tiny next-phrase distribution: [phrase, weight].
// The first option is the plain answer; higher temperatures flatten the odds.
const SLOTS = [
  [
    ['Rails backends', 4],
    ['browser extensions', 2],
    ['drone controllers', 2],
    ['agents monitoring agents', 1.8],
    ['self-reviewing loops', 1.4],
  ],
  [
    ['data pipelines', 4],
    ['talking avatars', 2],
    ['evals for the evals', 1.8],
    ['prompts with manners', 1.4],
    ['a swarm of interns', 1.2],
  ],
  [
    ['the occasional party game', 4],
    ['a possum in the loop', 2.2],
    ['a dashboard nobody opens', 1.8],
    ['a pager for the agents', 1.6],
    ['whatever is funny at 1 AM', 1.2],
  ],
]

const samplePhrase = (options, temperature) => {
  const weights = options.map(([, weight]) => Math.exp(weight / temperature))
  let remaining = Math.random() * weights.reduce((sum, weight) => sum + weight, 0)
  const index = weights.findIndex((weight) => (remaining -= weight) < 0)
  return Math.max(index, 0)
}

const form = document.querySelector('.sampler')
const slider = document.getElementById('temperature')
const reading = document.getElementById('reading')
const slotElements = [...document.querySelectorAll('[data-slot]')]
const restPath = document.querySelector('.wave .rest')
const donePath = document.querySelector('.wave .done')
const dot = document.querySelector('.wave circle')

const START = 8
const END = 312
const MIDDLE = 24
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

let phase = 0
let speed = 0
let frame = null

const waveY = (x) => {
  const progress = (x - START) / (END - START)
  const wiggle = Math.sin(x * 0.16 + phase) * 0.6 + Math.sin(x * 0.37 - phase * 1.7) * 0.4
  return MIDDLE + progress ** 1.8 * 20 * wiggle
}

const wavePath = (from, to) => {
  const points = []
  for (let x = from; x < to; x += 2) points.push(x)
  points.push(to)
  return `M${points.map((x) => `${x.toFixed(1)} ${waveY(x).toFixed(1)}`).join('L')}`
}

const drawWave = () => {
  const progress = (slider.value - slider.min) / (slider.max - slider.min)
  const x = START + progress * (END - START)
  donePath.setAttribute('d', wavePath(START, x))
  restPath.setAttribute('d', wavePath(x, END))
  dot.setAttribute('cx', x)
  dot.setAttribute('cy', waveY(x))
}

const settle = () => {
  phase += speed
  speed *= 0.94
  drawWave()
  frame = speed > 0.003 ? requestAnimationFrame(settle) : null
}

const stirWave = () => {
  if (reducedMotion.matches) return drawWave()
  speed = 0.22
  frame ??= requestAnimationFrame(settle)
}

const resample = () => {
  const temperature = Number(slider.value)
  SLOTS.forEach((options, slot) => {
    const picked = samplePhrase(options, temperature)
    slotElements[slot].textContent = options[picked][0]
    slotElements[slot].classList.toggle('odd', picked !== 0)
  })
  reading.textContent = temperature.toFixed(1)
  stirWave()
}

slider.addEventListener('input', resample)
form.addEventListener('submit', (event) => {
  event.preventDefault()
  resample()
})

document.documentElement.classList.add('js')
slider.value = '0.2' // browsers restore the old position on reload
form.hidden = false
drawWave()
