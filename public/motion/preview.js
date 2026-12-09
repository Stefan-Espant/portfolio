// Zwevende preview op de projectindex (/werk): de cover van het project onder de cursor zweeft mee,
// kantelt licht met de bewegingssnelheid en wisselt met een korte clip-overgang van project.
// Alleen met muis en motion (index.js); anders staat er een thumbnail in elke rij (WorkPage.wald).
export function preview(gsap) {
  const list = document.querySelector('[data-preview-list]')
  if (!list) return
  // Smal venster: daar staan de thumbnails in de rij (zelfde breekpunt als WorkPage.wald).
  const wide = window.matchMedia('(min-width: 48rem)')

  const box = document.createElement('div')
  box.className = 'work-preview'
  box.setAttribute('aria-hidden', 'true')
  document.body.append(box)
  list.classList.add('has-preview')

  const size = () => ({ w: box.offsetWidth, h: box.offsetHeight })
  const x = gsap.quickTo(box, 'x', { duration: 0.55, ease: 'power3' })
  const y = gsap.quickTo(box, 'y', { duration: 0.55, ease: 'power3' })
  const rotate = gsap.quickTo(box, 'rotation', { duration: 0.6, ease: 'power3' })
  gsap.set(box, { scale: 0.6, autoAlpha: 0, xPercent: -50, yPercent: -50 })

  let current = ''
  let lastX = 0
  let shown = false
  let settle

  const show = src => {
    if (src === current) return
    current = src
    const img = new Image()
    img.src = src
    img.alt = ''
    img.decoding = 'async'
    box.append(img)
    // De nieuwe cover schuift van onder over de vorige; daarna ruimen we de oude op.
    gsap.fromTo(img, { clipPath: 'inset(100% 0 0 0)', scale: 1.15 }, {
      clipPath: 'inset(0% 0 0 0)', scale: 1, duration: 0.5, ease: 'power3.out',
      onComplete: () => { while (box.children.length > 1) box.firstElementChild.remove() }
    })
    if (!shown) {
      shown = true
      gsap.to(box, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'power3.out', overwrite: 'auto' })
    }
  }

  const hide = () => {
    if (!shown) return
    shown = false
    current = ''
    gsap.to(box, { scale: 0.6, autoAlpha: 0, duration: 0.3, ease: 'power2.in', overwrite: 'auto' })
  }

  list.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !wide.matches) return hide()
    const link = event.target.closest('[data-preview]')
    if (!link || !link.dataset.preview) return hide()
    const { h } = size()
    // Iets rechts-onder de cursor, zodat de titel leesbaar blijft.
    x(event.clientX + 40)
    y(event.clientY + h * 0.1)
    rotate(gsap.utils.clamp(-8, 8, (event.clientX - lastX) * 0.6))
    lastX = event.clientX
    clearTimeout(settle)
    settle = setTimeout(() => rotate(0), 90)
    show(link.dataset.preview)
  })
  list.addEventListener('pointerleave', hide)
  // Bij scrollen verschuift de rij onder de stilstaande cursor: preview weg tot de volgende beweging.
  window.addEventListener('scroll', hide, { passive: true })

  // Covers vooraf laden, zodat de eerste hover direct een beeld heeft.
  list.querySelectorAll('[data-preview]').forEach(link => {
    if (link.dataset.preview) new Image().src = link.dataset.preview
  })
}
