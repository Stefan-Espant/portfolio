// Laadt de 3D-skillflessen (/vendor/bottles.js, ~three.js + cannon-es) pas als de skills-sectie bijna in
// beeld is, en alleen als het toestel WebGL heeft en niet heel zwak is. Anders blijven de skill-kaarten.
export function skillBottles() {
  const root = document.querySelector('[data-bottles]')
  if (!root || !hasWebGL()) return
  const weak = (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4)
  if (weak) return
  const io = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return
    io.disconnect()
    try {
      const { bottles } = await import('/vendor/bottles.js')
      bottles(root, {
        shake: root.dataset.textShake,
        motionOn: root.dataset.textMotionOn,
        motionOff: root.dataset.textMotionOff,
      })
    } catch (error) {
      // mislukt laden of WebGL-fout: de kaarten staan er nog gewoon
      root.classList.remove('has-bottles')
      root.querySelectorAll('.bottles, .bottles__controls').forEach(node => node.remove())
      console.error(error)
    }
  }, { rootMargin: '400px 0px' })
  io.observe(root)
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
