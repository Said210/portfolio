// A few faint particles that only show up while the page is scrolling.
import { currentHeat } from './field.js'

const COUNT = 34
const MAX_OPACITY = 0.38

const startDrift = () => {
  const canvas = document.createElement('canvas')
  canvas.className = 'drift'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  const context = canvas.getContext('2d')

  let width = 0
  let height = 0
  let lastScroll = scrollY
  let presence = 0 // fades in with scrolling, out at rest
  let push = 0
  let frame = null

  const layOut = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2)
    width = canvas.clientWidth
    height = canvas.clientHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  const specks = Array.from({ length: COUNT }, (_, index) => ({
    x: Math.random(),
    y: Math.random(),
    depth: 0.25 + Math.random() * 0.75,
    phase: Math.random() * 6.28,
    accent: index % 4 === 0,
  }))

  const draw = (time) => {
    const styles = getComputedStyle(document.documentElement)
    const accent = styles.getPropertyValue('--accent')
    const muted = styles.getPropertyValue('--muted')
    const sway = 5 + currentHeat() * 26
    context.clearRect(0, 0, width, height)
    for (const speck of specks) {
      speck.y = (speck.y - (push * speck.depth * 0.35) / height + 2) % 1
      const x = speck.x * width + Math.sin(time * 0.0009 + speck.phase) * sway
      context.globalAlpha = presence * speck.depth * MAX_OPACITY
      context.fillStyle = speck.accent ? accent : muted
      context.beginPath()
      context.arc(x, speck.y * (height + 20) - 10, 0.8 + speck.depth * 1.4, 0, 6.2832)
      context.fill()
    }
  }

  const tick = (time) => {
    const delta = Math.max(-80, Math.min(80, scrollY - lastScroll))
    lastScroll = scrollY
    push += (delta - push) * 0.25
    const wanted = Math.min(1, Math.abs(push) / 8)
    presence += (wanted - presence) * (wanted > presence ? 0.12 : 0.03)
    draw(time)
    frame = presence > 0.01 || Math.abs(push) > 0.1 ? requestAnimationFrame(tick) : null
    if (!frame) context.clearRect(0, 0, width, height)
  }

  layOut()
  addEventListener('resize', () => canvas.clientWidth !== width && layOut())
  addEventListener('scroll', () => (frame ??= requestAnimationFrame(tick)), { passive: true })
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) startDrift()
