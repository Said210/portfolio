// The panels blur what is behind them in CSS. This adds the part CSS can't do:
// a bevel that mirrors the automata just outside each edge, squeezed like thick glass.
const BEVEL = 16
const SQUEEZE = 3 // screen pixels mirrored into each pixel of bevel

let panes = []

export const startGlass = () => {
  const sizes = new ResizeObserver((entries) => {
    for (const { target: canvas } of entries) {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
    }
  })
  panes = [...document.querySelectorAll('.glass')].map((pane) => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.className = 'bevel'
    pane.prepend(canvas)
    sizes.observe(canvas)
    return { canvas, context: canvas.getContext('2d') }
  })
}

export const reflect = (source, ratio) => {
  for (const { canvas, context } of panes) {
    const { left, top, right, bottom, width, height } = canvas.getBoundingClientRect()
    if (bottom < 0 || top > innerHeight) continue
    context.clearRect(0, 0, width, height)

    const mirror = (x, y, w, h, toX, toY, toW, toH) =>
      context.drawImage(source, x * ratio, y * ratio, w * ratio, h * ratio, toX, toY, toW, toH)

    for (let depth = 0; depth < BEVEL; depth++) {
      const near = depth * SQUEEZE
      const far = near + SQUEEZE
      context.globalAlpha = (1 - depth / BEVEL) ** 1.4
      mirror(left, top - far, width, SQUEEZE, 0, depth, width, 1)
      mirror(left, bottom + near, width, SQUEEZE, 0, height - depth - 1, width, 1)
      mirror(left - far, top, SQUEEZE, height, depth, 0, 1, height)
      mirror(right + near, top, SQUEEZE, height, width - depth - 1, 0, 1, height)
    }
  }
}
