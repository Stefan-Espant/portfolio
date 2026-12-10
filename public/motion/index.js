// Beweging voor de hele site (spec 2026-11-15, Motion: niveau 2). GSAP, ScrollTrigger en SplitText staan
// als defer-scripts in <head>; dit module-script draait daarna. Bij prefers-reduced-motion of als GSAP
// ontbreekt gebeurt er niets en blijft alles statisch zichtbaar. De pagina-overgang is puur CSS
// (View Transitions) en staat daarom niet hier.
import { intro } from './intro.js'
import { drift } from './drift.js'
import { assemble, headings, portrait, rise, unveil } from './reveal.js'
import { hover } from './hover.js'
import { nav } from './nav.js'
import { particles } from './particles.js'
import { preview } from './preview.js'
import { skillBottles } from './bottles.js'
import { marquee } from './marquee.js'
import { counts } from './count.js'
import { hscroll, timeline } from './scroll.js'

const root = document.documentElement
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const { gsap, ScrollTrigger, SplitText } = window

function stop() {
  root.classList.remove('motion')
}

if (reduced || !gsap || !ScrollTrigger || !SplitText) {
  stop()
} else {
  gsap.registerPlugin(ScrollTrigger, SplitText)
  ScrollTrigger.config({ ignoreMobileResize: true })
  const finePointer = window.matchMedia('(pointer: fine)').matches

  document.fonts.ready.then(() => {
    try {
      intro()
      drift(gsap)
      nav(gsap)
      headings(gsap, SplitText)
      rise(gsap, ScrollTrigger)
      unveil(gsap, SplitText)
      assemble(gsap)
      portrait(gsap)
      particles()
      if (finePointer) hover(gsap)
      if (finePointer) preview(gsap)
      marquee(gsap, ScrollTrigger)
      counts(gsap)
      hscroll(gsap)
      timeline(gsap)
      skillBottles()
      ScrollTrigger.refresh()
    } catch (error) {
      // Een fout in een effect mag de inhoud nooit verborgen laten. Halverwege een effect kan inhoud op
      // opacity 0 staan: alles wat een effect verbergt terugzetten.
      gsap.set('[data-motion="intro"] > *, [data-motion="tiles"] > *, [data-motion="rise"] > *, [data-motion="assemble"] > *, [data-motion="portrait"], .project-card, .project-card__cover, .project-card__meta, .project-card__summary', { clearProps: 'all' })
      document.querySelectorAll('canvas.particles, .work-preview').forEach(node => node.remove())
      document.querySelector('.has-preview')?.classList.remove('has-preview')
      stop()
      console.error(error)
    } finally {
      window.__motionReady = true
    }
  }).catch(stop)
}
