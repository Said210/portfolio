import { release, setRule, startAutomata } from './automata.js'
import { startDrift } from './drift.js'
import { EDGE, setHeat, shake, startField } from './field.js'

// Each headline slot is a tiny next-phrase distribution: [phrase, weight].
// The first option is the plain answer; higher temperatures flatten the odds.
const SLOTS = [
  [
    ['products', 4],
    ['tools for niche problems', 2.2],
    ['a fix for my trashcan lid', 2],
    ['browser extensions', 2],
    ['drone controllers', 2],
    ['agents monitoring agents', 1.8],
    ['self-reviewing loops', 1.4],
  ],
  [
    ['data pipelines', 4],
    ['plan-to-deploy agents', 2.2],
    ['evals for the evals', 1.8],
    ['cheat-proof tests', 1.6],
    ['self-shipping specs', 1.2],
  ],
  [
    ['the occasional party game', 4],
    ['a possum in the loop', 2.2],
    ['CI that fixes itself', 1.8],
    ['a pager for the agents', 1.6],
    ['whatever is funny at 1 AM', 1.2],
  ],
]

// Past this temperature the model has lost it: loops, bad ideas, then the possum.
const FERAL_FROM = 2.4
const FERAL_SLOTS = [
  [
    ['loops reviewing loops', 1],
    ['a 40-agent standup', 1],
    ['a rubber duck hotline', 1],
    ['agents that unionized', 1],
    ['self-reviewing reviews', 1],
  ],
  [
    ['AGI in a trench coat', 1],
    ['dashboards for cats', 1],
    ['evals grading evals', 1],
    ['a swarm on espresso', 1],
    ['a toaster with opinions', 1],
  ],
  [
    ['a possum on call', 1],
    ['a possum with merge rights', 1],
    ['a possum in a tiny hat', 1],
    ['a possum reviewing itself', 1],
    ['one possum, 10x', 1],
  ],
]

const samplePhrase = (options, temperature) => {
  const weights = options.map(([, weight]) => Math.exp(weight / temperature))
  let remaining = Math.random() * weights.reduce((sum, weight) => sum + weight, 0)
  const index = weights.findIndex((weight) => (remaining -= weight) < 0)
  return Math.max(index, 0)
}

// [up to this temperature, mood, rules for the life behind the page]
const MOODS = [
  [0.7, 'sensible', 'life'],
  [1.4, 'curious', 'busyLife'],
  [FERAL_FROM, 'loose', 'highLife'],
  [Infinity, 'feral', 'dryLife'],
]

const form = document.querySelector('.sampler')
const slider = document.getElementById('temperature')
const reading = document.getElementById('reading')
const mood = document.getElementById('mood')
const slotElements = [...document.querySelectorAll('[data-slot]')]
const field = document.querySelector('.field')

const MIN = Number(slider.min)
const MAX = Number(slider.max)
const progress = () => (slider.value - MIN) / (MAX - MIN)

const resample = () => {
  const temperature = Number(slider.value)
  const isFeral = temperature >= FERAL_FROM
  const slots = isFeral ? FERAL_SLOTS : SLOTS
  slots.forEach((options, slot) => {
    const picked = samplePhrase(options, temperature)
    slotElements[slot].textContent = options[picked][0]
    slotElements[slot].classList.toggle('odd', isFeral || picked !== 0)
  })
  reading.textContent = temperature.toFixed(1)
  const [, moodName, ruleName] = MOODS.find(([limit]) => temperature < limit)
  mood.textContent = moodName
  setRule(ruleName)
  setHeat(progress())

  const { left, top, width, height } = field.getBoundingClientRect()
  release(left + EDGE + progress() * (width - EDGE * 2), top + Math.random() * height)
}

const setTemperature = (value) => {
  const previous = slider.value
  slider.value = value // the input rounds and clamps it
  if (slider.value !== previous) resample()
}

// iOS only lets you drag a range input by its thumb, so the strip handles pointers itself.
const followPointer = (event) => {
  const { left, width } = field.getBoundingClientRect()
  setTemperature(MIN + ((event.clientX - left - EDGE) / (width - EDGE * 2)) * (MAX - MIN))
}

// A finger may be starting a scroll, so touch waits for a sideways move or a tap.
let start = null
let dragging = false

field.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  field.setPointerCapture(event.pointerId)
  start = { x: event.clientX, y: event.clientY }
  dragging = event.pointerType !== 'touch'
  if (dragging) followPointer(event)
})
field.addEventListener('pointermove', (event) => {
  if (!start) return
  const across = Math.abs(event.clientX - start.x)
  dragging ||= across > 4 && across > Math.abs(event.clientY - start.y)
  if (dragging) followPointer(event)
})
field.addEventListener('pointerup', (event) => {
  if (start) followPointer(event)
  start = null
})
field.addEventListener('pointercancel', () => (start = null))

slider.addEventListener('input', resample)
form.addEventListener('submit', (event) => {
  event.preventDefault()
  resample()
  shake()
})

slider.value = MIN // browsers restore the old position on reload

// Safari can run this before the stylesheet arrives. The canvases take their size and colours
// from it, and starting without them left every dot black.
const whenStyled = (start) => {
  if (getComputedStyle(document.documentElement).getPropertyValue('--text')) start()
  else setTimeout(whenStyled, 30, start)
}
whenStyled(() => {
  startField(field.querySelector('canvas'))
  startAutomata()
  startDrift()
})
