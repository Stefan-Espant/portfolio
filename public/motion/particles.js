// Particles in de hero: kleine stipjes in het merkblauw die langzaam omhoog zweven en wegduwen van de cursor.
// Eén canvas achter de inhoud; pauzeert buiten beeld en in een verborgen tab. Alleen met motion (index.js).
const COLORS = ['#3f4bd8', '#6f7bff', '#9aa6ff', '#c3cbff']

export function particles() {
  const hero = document.querySelector('[data-particles]')
  if (!hero) return
  const canvas = document.createElement('canvas')
  canvas.className = 'particles'
  canvas.setAttribute('aria-hidden', 'true')
  hero.prepend(canvas)
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const pointer = { x: -9999, y: -9999 }
  let width = 0
  let height = 0
  let dots = []
  let running = false
  let frame = 0

  function resize() {
    const rect = hero.getBoundingClientRect()
    width = rect.width
    height = rect.height
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.round(Math.min(90, (width * height) / 12000))
    dots = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 2.2,
      vy: -(0.08 + Math.random() * 0.25),
      vx: (Math.random() - 0.5) * 0.12,
      dx: 0,
      dy: 0,
      a: 0.25 + Math.random() * 0.55,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]
    }))
  }

  function tick() {
    ctx.clearRect(0, 0, width, height)
    for (const dot of dots) {
      dot.x += dot.vx
      dot.y += dot.vy
      // Wegduwen van de cursor (straal 120px), daarna terugveren.
      const ex = dot.x + dot.dx - pointer.x
      const ey = dot.y + dot.dy - pointer.y
      const dist = Math.hypot(ex, ey)
      if (dist < 120 && dist > 0) {
        const push = (1 - dist / 120) * 3
        dot.dx += (ex / dist) * push
        dot.dy += (ey / dist) * push
      }
      dot.dx *= 0.92
      dot.dy *= 0.92
      if (dot.y < -10) { dot.y = height + 10; dot.x = Math.random() * width }
      if (dot.x < -10) dot.x = width + 10
      if (dot.x > width + 10) dot.x = -10
      ctx.globalAlpha = dot.a
      ctx.fillStyle = dot.color
      ctx.beginPath()
      ctx.arc(dot.x + dot.dx, dot.y + dot.dy, dot.r, 0, Math.PI * 2)
      ctx.fill()
    }
    frame = requestAnimationFrame(tick)
  }

  function start() { if (!running) { running = true; frame = requestAnimationFrame(tick) } }
  function stop() { running = false; cancelAnimationFrame(frame) }

  resize()
  new ResizeObserver(resize).observe(hero)
  new IntersectionObserver(([entry]) => (entry.isIntersecting && !document.hidden ? start() : stop())).observe(hero)
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()))
  hero.addEventListener('pointermove', event => {
    const rect = hero.getBoundingClientRect()
    pointer.x = event.clientX - rect.left
    pointer.y = event.clientY - rect.top
  })
  hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999 })
}
