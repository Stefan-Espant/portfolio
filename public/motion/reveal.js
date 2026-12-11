// Onthullen bij scrollen (spec 2026-11-15, Motion: reveal): sectiekoppen per regel uit een masker,
// en kaarten in grids die opbouwen zodra ze in beeld komen.

// GSAP laadt pas na het load-event. Wat dan al in beeld staat, heeft de bezoeker al gezien: niet opnieuw
// verbergen, anders verdwijnt het even en komt het nog eens binnen (flikkeren na een paginawissel).
const inView = el => el.getBoundingClientRect().top < window.innerHeight

export function headings(gsap, SplitText) {
  gsap.utils.toArray('[data-motion="reveal"]').forEach(title => {
    if (inView(title)) return
    const split = SplitText.create(title, { type: 'lines', mask: 'lines', linesClass: 'split-line' })
    gsap.from(split.lines, {
      yPercent: 110,
      duration: 1,
      stagger: 0.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: title, start: 'top 88%', once: true },
      onComplete: () => split.revert()
    })
  })
}

export function rise(gsap, ScrollTrigger) {
  gsap.utils.toArray('[data-motion="rise"]').forEach(group => {
    const items = [...group.children].filter(item => !inView(item))
    if (!items.length) return
    gsap.set(items, { autoAlpha: 0, y: 30 })
    ScrollTrigger.batch(items, {
      start: 'top 92%',
      once: true,
      onEnter: batch => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out', clearProps: 'all' })
    })
  })
}

// Masker-onthulling (scroll-demo, variant 1): de cover van een projectkaart wordt van onder naar boven
// onthuld; de titel komt letter voor letter uit een masker.
// Loopt mee met de scroll. Kaarten die bij het laden al in beeld staan (bento-intro) en kaarten in de
// horizontale strook doen niet mee.
export function unveil(gsap, SplitText) {
  gsap.utils.toArray('.project-card').forEach(card => {
    if (card.closest('[data-motion="hscroll"]')) return
    if (inView(card)) return
    const cover = card.querySelector('.project-card__cover')
    const title = card.querySelector('.project-card__title')
    const rest = card.querySelectorAll('.project-card__meta, .project-card__summary')
    if (!cover) return
    const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 40%', scrub: 0.8 } })
      .fromTo(cover, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power3.inOut', duration: 0.6 }, 0)
    if (title) {
      const split = SplitText.create(title, { type: 'chars', mask: 'chars' })
      tl.fromTo(split.chars, { yPercent: 115 }, { yPercent: 0, ease: 'power3.out', stagger: 0.025, duration: 0.35 }, 0.35)
    }
    if (rest.length) tl.fromTo(rest, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', duration: 0.3 }, 0.55)
  })
}

// Raster dat zich vormt (demo 3, nr. 11): de beelden van de galerij op een case vliegen vanuit het midden
// van de galerij naar hun plek, licht gedraaid en verkleind. Loopt mee met de scroll, zonder te pinnen:
// een galerij is vaak hoger dan het scherm.
export function assemble(gsap) {
  gsap.utils.toArray('[data-motion="assemble"]').forEach(grid => {
    const items = [...grid.children]
    if (!items.length) return
    const offset = (el, axis) => {
      const g = grid.getBoundingClientRect(), r = el.getBoundingClientRect()
      return axis === 'x' ? g.left + g.width / 2 - (r.left + r.width / 2) : Math.min(g.height, window.innerHeight) / 2 - (r.top - g.top + r.height / 2)
    }
    gsap.from(items, {
      x: (i, el) => offset(el, 'x') * 0.7,
      y: (i, el) => offset(el, 'y') * 0.7,
      scale: 0.5,
      rotate: i => [-8, 6, -4, 9, -6, 4][i % 6],
      autoAlpha: 0,
      ease: 'power2.out',
      stagger: 0.05,
      scrollTrigger: { trigger: grid, start: 'top 95%', end: 'top 25%', scrub: 0.8, invalidateOnRefresh: true }
    })
  })
}

// Portretkaart in de hero: parallax bij het scrollen. De kaart schuift sneller omhoog dan de pagina en vervaagt;
// de foto erin schuift licht omlaag.
export function portrait(gsap) {
  const card = document.querySelector('[data-motion="portrait"]')
  if (!card) return
  const img = card.querySelector('img')
  const scrollTrigger = { trigger: card.closest('header') || card, start: 'top top', end: 'bottom top', scrub: true }
  // fromTo met vaste beginstand: bij het starten loopt de CSS-intro (opacity 0 → 1) nog, en gsap.to zou die
  // tussenstand als begin vastleggen, waardoor de kaart (bijna) onzichtbaar bleef.
  gsap.fromTo(card, { y: 0, autoAlpha: 1 }, { y: () => card.offsetHeight * -0.35, autoAlpha: 0, ease: 'none', immediateRender: false, scrollTrigger: { ...scrollTrigger, invalidateOnRefresh: true } })
  if (img) gsap.fromTo(img, { yPercent: 0 }, { yPercent: 10, ease: 'none', immediateRender: false, scrollTrigger })
}
