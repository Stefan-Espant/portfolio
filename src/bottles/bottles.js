// Skills als capsules in 3D-glazen flessen (three.js + cannon-es). Wordt gebundeld naar
// public/vendor/bottles.js (npm run build:bottles) en pas geladen als de skills-sectie in beeld komt
// (public/motion/bottles.js). Progressive enhancement: de skill-kaarten in de HTML blijven de bron en
// blijven voor schermlezers en zoekmachines staan; het canvas is aria-hidden.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as CANNON from 'cannon-es'

// maten (wereldeenheden)
const R = 0.58, BODY_H = 1.55, SHOULDER = 0.36, NECK_R = 0.16, NECK_H = 0.32
const PILL_R = 0.125
const TOP = BODY_H + SHOULDER + NECK_H

/**
 * @param {HTMLElement} root  element met [data-bottles]; bevat per categorie een h3 en li's
 * @param {{ shake: string, motionOn: string, motionOff: string }} text  knopteksten in de paginataal
 * @returns {() => void} opruimen
 */
export function bottles(root, text) {
  performance.mark('bottles:start')
  const groups = [...root.querySelectorAll('[data-bottle]')].map(el => ({
    name: el.querySelector('h3')?.textContent.trim() ?? '',
    skills: [...el.querySelectorAll('li')].map(li => li.textContent.trim()).filter(Boolean),
  })).filter(g => g.skills.length)
  if (!groups.length) return () => {}

  // ── DOM: podium, namen, label, knoppen ─────────────────────────────────────────────────────
  const stage = document.createElement('div')
  stage.className = 'bottles'
  stage.setAttribute('aria-hidden', 'true')
  const names = document.createElement('div')
  names.className = 'bottles__names'
  names.innerHTML = groups.map(() => '<span></span>').join('')
  groups.forEach((g, i) => { names.children[i].textContent = g.name })
  const tip = document.createElement('span')
  tip.className = 'tag bottles__tip'
  // HTML-in-Canvas: bronlabels als echte elementen (zie htmlLabel). Onzichtbaar; alleen de snapshot telt.
  const labelHost = document.createElement('div')
  labelHost.className = 'bottles__labels'
  stage.append(names, tip, labelHost)

  const controls = document.createElement('div')
  controls.className = 'bottles__controls'
  const shakeBtn = document.createElement('button')
  shakeBtn.type = 'button'; shakeBtn.className = 'bottles__btn'; shakeBtn.textContent = text.shake
  controls.append(shakeBtn)
  // schudden met het toestel: opt-in, en weer uit te zetten (WCAG 2.5.4)
  const canMotion = 'DeviceMotionEvent' in window && matchMedia('(pointer: coarse)').matches
  const motionBtn = document.createElement('button')
  motionBtn.type = 'button'; motionBtn.className = 'bottles__btn'
  motionBtn.setAttribute('aria-pressed', 'false'); motionBtn.textContent = text.motionOn
  if (canMotion) controls.append(motionBtn)

  root.prepend(stage)
  root.prepend(controls)

  // ── renderer ────────────────────────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  // 1,5× is op retina niet van 2× te onderscheiden bij glas en chrome, en scheelt ~44% pixels
  let pixelRatio = Math.min(devicePixelRatio, 1.5)
  renderer.setPixelRatio(pixelRatio)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  stage.prepend(renderer.domElement)
  // Opaak in de paginakleur: alleen dan breekt het glas (transmissie) helder. De randen vervagen met
  // een CSS-mask. Kleur volgt het thema.
  const syncBg = () => renderer.setClearColor(new THREE.Color(getComputedStyle(document.body).backgroundColor))
  syncBg()
  const themeObserver = new MutationObserver(() => { syncBg(); wake() })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envMap
  scene.environmentIntensity = 0.55
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  const key = new THREE.DirectionalLight(0xdfe2ff, 2.2)
  key.position.set(3, 6, 4); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4 })
  key.shadow.radius = 6; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02
  scene.add(key, new THREE.HemisphereLight(0x8f95ff, 0x101020, 0.6))
  const rim = new THREE.PointLight(0x7d84f0, 6, 10); rim.position.set(-3, 2.5, -2.5); scene.add(rim)
  // schaduwvloer per rij (op smalle schermen staan de flessen in twee rijen onder elkaar)
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.4 })
  const floorGeo = new THREE.PlaneGeometry(30, 3.2)
  const floors = [0, 1].map(() => {
    const f = new THREE.Mesh(floorGeo, floorMat)
    f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f)
    return f
  })

  // ── materialen en geometrie ─────────────────────────────────────────────────────────────────
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0, transmission: 1, thickness: 0.08, ior: 1.45,
    attenuationColor: new THREE.Color(0xc4c8ff), attenuationDistance: 6, clearcoat: 1, clearcoatRoughness: 0.03,
    specularIntensity: 1, side: THREE.DoubleSide, transparent: true,
  })
  const chrome = extra => new THREE.MeshPhysicalMaterial({
    color: 0x8c97e6, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 3.2, ...extra,
  })
  const corkMat = chrome({ color: 0x3a4290, roughness: 0.2, envMapIntensity: 2.4 })
  const outerGeo = new THREE.LatheGeometry(profile(), 48)
  const lipGeo = new THREE.TorusGeometry(NECK_R + 0.012, 0.028, 16, 48)
  const corkGeo = new THREE.CylinderGeometry(NECK_R - 0.012, NECK_R - 0.03, 0.2, 32)
  const fontFamily = getComputedStyle(document.body).fontFamily
  const disposables = [floorGeo, floorMat, outerGeo, lipGeo, corkGeo, glassMat, corkMat, envMap, pmrem]

  // ── flessen ─────────────────────────────────────────────────────────────────────────────────
  const bottles = groups.map(group => {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) })
    world.defaultContactMaterial.restitution = 0.25
    world.defaultContactMaterial.friction = 0.25
    world.allowSleep = true   // stilliggende capsules rekenen niet mee
    // binnenkant: bodem, plafond onder de schouder, ring van wanden
    const wall = new CANNON.Body({ type: CANNON.Body.STATIC })
    const inner = R - 0.035, N = 20, wt = 0.2
    wall.addShape(new CANNON.Box(new CANNON.Vec3(R, 0.1, R)), new CANNON.Vec3(0, 0.04 - 0.1, 0))
    wall.addShape(new CANNON.Box(new CANNON.Vec3(R, 0.1, R)), new CANNON.Vec3(0, BODY_H + SHOULDER * 0.45 + 0.1, 0))
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, d = inner + wt / 2
      const q = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 1, 0), -a)
      wall.addShape(new CANNON.Box(new CANNON.Vec3(wt / 2, BODY_H, Math.tan(Math.PI / N) * d + 0.02)), new CANNON.Vec3(Math.cos(a) * d, BODY_H / 2, Math.sin(a) * d), q)
    }
    world.addBody(wall)

    const holder = new THREE.Group()          // positie in de opstelling
    const tilt = new THREE.Group()            // wiebelen, op de rand van de bodem
    holder.add(tilt); scene.add(holder)
    const outer = new THREE.Mesh(outerGeo, glassMat); outer.renderOrder = 2
    const lip = new THREE.Mesh(lipGeo, glassMat); lip.rotation.x = Math.PI / 2; lip.position.y = TOP
    const cork = new THREE.Mesh(corkGeo, corkMat); cork.position.y = TOP + 0.04; cork.castShadow = true
    tilt.add(outer, lip, cork)

    const pills = group.skills.map((label, j) => {
      const len = Math.min(0.62, 0.2 + label.length * 0.04)
      // één mesh per capsule (kopjes + middenstuk samengevoegd): 1 draw call i.p.v. 3
      const textures = pillTextures(label, len, fontFamily)
      const geo = pillGeometry(len, textures.capV)
      const mat = chrome({ color: 0xffffff, metalness: 0.8, roughness: 0.15, map: textures.map, emissiveMap: textures.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.55 })
      disposables.push(textures.map, textures.emissiveMap, mat, geo)
      if (HTML_IN_CANVAS) htmlLabel(labelHost, label, textures, wake)
      const mesh = new THREE.Mesh(geo, mat)
      mesh.userData = { label }
      mesh.castShadow = true; mesh.receiveShadow = true
      tilt.add(mesh)
      const body = new CANNON.Body({ mass: 0.05, linearDamping: 0.08, angularDamping: 0.12, sleepSpeedLimit: 0.08, sleepTimeLimit: 0.6 })
      body.addShape(new CANNON.Cylinder(PILL_R, PILL_R, len, 10))
      body.addShape(new CANNON.Sphere(PILL_R), new CANNON.Vec3(0, len / 2, 0))
      body.addShape(new CANNON.Sphere(PILL_R), new CANNON.Vec3(0, -len / 2, 0))
      body.position.set(j % 2 ? 0.16 : -0.16, 0.2 + j * 0.15, (Math.random() - 0.5) * 0.3)
      body.quaternion.setFromEuler(Math.PI / 2 + (Math.random() - 0.5), Math.random() * 3, 0)
      world.addBody(body)
      return { mesh, body }
    })
    return { world, holder, tilt, pills, wobble: { x: 0, z: 0, vx: 0, vz: 0 } }
  })

  // ── opstelling: 5 op een rij, op smalle schermen 3 + 2 ───────────────────────────────────
  const nameEls = [...names.children]
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const cols = w < 640 ? Math.min(3, bottles.length) : bottles.length
    const rows = Math.ceil(bottles.length / cols)
    const gapX = 1.42, rowH = TOP + 1.1
    bottles.forEach((b, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, bottles.length - row * cols)
      b.holder.position.set((i % cols - (inRow - 1) / 2) * gapX, -row * rowH, 0)
    })
    floors.forEach((f, row) => { f.visible = row < rows; f.position.set(0, -row * rowH - 0.01, -0.4) })
    // camera zo ver weg dat breedte én hoogte passen
    const width = (cols - 1) * gapX + 2 * R + 0.5
    const height = rows * rowH
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = Math.max(width / 2 / (tanV * camera.aspect), height / 2 / tanV, 5.2)
    const midY = TOP / 2 - (rows - 1) * rowH / 2
    camera.position.set(0, midY + 0.9, dist)
    camera.lookAt(0, midY, 0)
    camera.updateProjectionMatrix()
    wake()
  }
  const resizeObserver = new ResizeObserver(layout)
  resizeObserver.observe(stage)

  // ── interactie ──────────────────────────────────────────────────────────────────────────────
  function jolt(b, ix, iy, iz = 0) {
    for (const { body } of b.pills) {
      body.wakeUp()
      body.velocity.x += ix * (0.6 + Math.random() * 0.8)
      body.velocity.y += iy * (0.6 + Math.random() * 0.8)
      body.velocity.z += iz + (Math.random() - 0.5) * Math.abs(iy) * 0.6
      body.angularVelocity.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)
    }
    b.wobble.vz += -ix * 0.06; b.wobble.vx += iy * 0.02
    wake()
  }
  const shakeAll = (p = 3.2) => bottles.forEach(b => jolt(b, (Math.random() - 0.5) * p, p * (0.7 + Math.random() * 0.6)))
  shakeBtn.addEventListener('click', () => shakeAll())

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const mids = bottles.flatMap(b => b.pills.map(p => p.mesh))
  const toNdc = e => {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
  }
  let drag = null, hovered = null, tapTimer = 0
  const canvas = renderer.domElement
  canvas.addEventListener('pointerdown', e => {
    toNdc(e)
    const hit = ray.intersectObjects(bottles.map(b => b.holder), true)[0]
    let b = hit && bottles.find(bb => hit.object.parent === bb.tilt || hit.object.parent?.parent === bb.tilt)
    if (!b) {   // naast een fles: de dichtstbijzijnde op het scherm
      const v = new THREE.Vector3()
      b = bottles.reduce((best, c) => {
        const d = Math.abs(v.copy(c.holder.position).project(camera).x - ndc.x)
        return d < best.d ? { d, c } : best
      }, { d: Infinity, c: bottles[0] }).c
    }
    drag = { b, x: e.clientX, y: e.clientY, moved: 0 }
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy)
      // touch: alleen horizontaal schudden, zodat verticaal scrollen blijft werken
      if (e.pointerType === 'mouse') jolt(drag.b, dx * 0.09, -dy * 0.12)
      else jolt(drag.b, dx * 0.09, Math.abs(dx) * 0.06)
    } else if (e.pointerType === 'mouse') pick(e)
  })
  const end = e => {
    if (drag && e.pointerType !== 'mouse' && drag.moved < 8) {   // tik: label 1,5 s tonen
      pick(e); clearTimeout(tapTimer); tapTimer = setTimeout(hideTip, 1500)
    }
    drag = null
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', () => { drag = null })
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip() })

  function pick(e) {
    toNdc(e)
    const m = ray.intersectObjects(mids, false)[0]?.object ?? null
    if (m !== hovered) {
      if (hovered) hovered.material.emissiveIntensity = 0.55
      hovered = m
      if (m) { m.material.emissiveIntensity = 1; tip.textContent = m.userData.label }
      tip.classList.toggle('is-shown', !!m)
      canvas.style.cursor = m ? 'var(--cursor-pointer, pointer)' : ''
      wake()
    }
    if (m) {
      const r = stage.getBoundingClientRect()
      tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`
    }
  }
  function hideTip() {
    if (hovered) hovered.material.emissiveIntensity = 0.55
    hovered = null; tip.classList.remove('is-shown'); canvas.style.cursor = ''; wake()
  }

  // toestel schudden en kantelen (alleen na de knop)
  let gravX = 0
  const onMotion = e => {
    const a = e.acceleration
    if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 10) bottles.forEach(b => jolt(b, -(a.x || 0) * 0.25, Math.abs(a.y || 0) * 0.3 + 1.5, (a.z || 0) * 0.15))
  }
  const onTilt = e => {
    if (e.gamma == null) return
    const g = Math.max(-1, Math.min(1, e.gamma / 40))
    if (Math.abs(g - gravX) > 0.05) bottles.forEach(b => b.pills.forEach(p => p.body.wakeUp()))
    gravX = g; wake()
  }
  let motionOn = false
  function setMotion(on) {
    motionOn = on
    const fn = on ? addEventListener : removeEventListener
    fn('devicemotion', onMotion); fn('deviceorientation', onTilt)
    if (!on) gravX = 0
    motionBtn.setAttribute('aria-pressed', String(on))
    motionBtn.textContent = on ? text.motionOff : text.motionOn
  }
  motionBtn.addEventListener('click', async () => {
    if (motionOn) return setMotion(false)
    try {
      if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') return
      await DeviceOrientationEvent?.requestPermission?.()
    } catch { return }
    setMotion(true); shakeAll()
  })

  // ── lus: alleen in beeld, en slapen als alles stilligt ──────────────────────────────────────
  let visible = false, running = false, still = 0
  const clock = new THREE.Clock()
  const v3 = new THREE.Vector3()
  function wake() { still = 0; if (visible && !running) { running = true; clock.getDelta(); renderer.setAnimationLoop(frame) } }
  // Houdt het toestel het niet bij (mediaan > 24 ms over 40 frames), dan schaduwen uit en resolutie omlaag.
  const samples = []
  let degraded = 0
  function adapt(dt) {
    samples.push(dt)
    if (samples.length < 40) return
    const median = samples.sort((a, b) => a - b)[20]
    samples.length = 0
    if (median <= 0.024 || degraded >= 2) return
    degraded++
    if (degraded === 1) { renderer.shadowMap.enabled = false; key.castShadow = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true }) }
    else { pixelRatio = 1; renderer.setPixelRatio(1); layout() }
  }
  function frame() {
    const raw = clock.getDelta()
    adapt(raw)
    const dt = Math.min(raw, 1 / 30)
    let energy = 0
    for (const b of bottles) {
      const t = b.wobble
      t.vx += (-t.x * 60 - t.vx * 6) * dt; t.vz += (-t.z * 60 - t.vz * 6) * dt
      t.x = Math.max(-0.25, Math.min(0.25, t.x + t.vx * dt)); t.z = Math.max(-0.25, Math.min(0.25, t.z + t.vz * dt))
      // kantelen op de rand van de bodem: draaien, dan optillen en verschuiven zodat de rand op de vloer blijft
      b.tilt.rotation.set(t.x, 0, t.z)
      b.tilt.position.set(-Math.sign(t.z) * R * (1 - Math.cos(t.z)), R * (Math.abs(Math.sin(t.z)) + Math.abs(Math.sin(t.x))) + 0.002, Math.sign(t.x) * R * (1 - Math.cos(t.x)))
      b.world.gravity.set(gravX * 9.82 * 0.8, -9.82, 0)
      b.world.step(1 / 60, dt, 3)
      energy += Math.abs(t.vx) + Math.abs(t.vz) + Math.abs(t.x) + Math.abs(t.z)
      for (const { mesh, body } of b.pills) {
        if (Math.hypot(body.position.x, body.position.z) > R - PILL_R || body.position.y < 0 || body.position.y > BODY_H + 0.4) {
          body.position.set(0, 0.6, 0); body.velocity.set(0, 0, 0)   // vangnet: door een wand geglipt
        }
        mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion)
        energy += body.velocity.lengthSquared() + body.angularVelocity.lengthSquared() * 0.01
      }
    }
    renderer.render(scene, camera)
    bottles.forEach((b, i) => {   // namen onder hun fles
      v3.copy(b.holder.position).project(camera)
      const s = nameEls[i].style
      s.left = `${(v3.x + 1) / 2 * 100}%`; s.top = `${(1 - v3.y) / 2 * 100}%`
    })
    still = energy < 0.002 && !motionOn ? still + 1 : 0
    if (still > 45 || !visible) { running = false; renderer.setAnimationLoop(null) }
  }
  // glans op de HTML-labels alleen als de flessen in beeld zijn: elke beweging is een nieuwe textuur-upload
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; labelHost.classList.toggle('is-live', visible); if (visible) wake() })
  io.observe(stage)
  root.classList.add('has-bottles')
  layout()
  renderer.compileAsync?.(scene, camera).then(wake)   // shaders vooraf: geen hapering bij het eerste frame
  performance.measure('bottles:init', 'bottles:start')
  setTimeout(() => shakeAll(2), 500)

  return function destroy() {
    renderer.setAnimationLoop(null)
    io.disconnect(); resizeObserver.disconnect(); themeObserver.disconnect()
    if (motionOn) setMotion(false)
    disposables.forEach(d => d.dispose())
    renderer.dispose()
    stage.remove(); controls.remove()
    root.classList.remove('has-bottles')
  }
}

// flesprofiel voor LatheGeometry: ronde bodem, romp, zachte schouder, hals
function profile() {
  const p = [new THREE.Vector2(0, 0)], b = 0.06
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); p.push(new THREE.Vector2(R - b + Math.cos(a) * b, b + Math.sin(a) * b)) }
  p.push(new THREE.Vector2(R, BODY_H))
  for (let i = 1; i <= 12; i++) { const t = i / 12, e = t * t * (3 - 2 * t); p.push(new THREE.Vector2(R + (NECK_R - R) * e, BODY_H + SHOULDER * t)) }
  p.push(new THREE.Vector2(NECK_R, TOP))
  return p
}

// label op het middenstuk: cilinder-UV (u rond de omtrek, v over de lengte), naam drie keer rondom.
// map = blauw chrome met witte tekst, emissiveMap = alleen de tekst, zodat die ook in de schaduw leesbaar is.
function pillTextures(label, len, fontFamily) {
  // 512 breed (was 1024): 4× minder videogeheugen, op deze schermgrootte even scherp.
  // Onderaan een strook in kopjes-kleur; de UV's van de kopjes wijzen daarheen (zie pillGeometry).
  const W = 512, H = Math.round(W * len / (2 * Math.PI * PILL_R)), STRIP = 8
  const make = withBg => {
    const c = document.createElement('canvas'); c.width = W; c.height = H + STRIP
    const g = c.getContext('2d')
    g.fillStyle = withBg ? '#6670c4' : '#000'; g.fillRect(0, 0, W, H)
    g.fillStyle = withBg ? '#8c97e6' : '#000'; g.fillRect(0, H, W, STRIP)
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
    let size = 75; g.font = `600 ${size}px ${fontFamily}`
    const fit = Math.min(H * 0.86 / g.measureText(label).width, (W / 3) * 0.6 / size)
    if (fit < 1) { size *= fit; g.font = `600 ${size}px ${fontFamily}` }
    for (const u of [1 / 6, 1 / 2, 5 / 6]) { g.save(); g.translate(W * u, H / 2); g.rotate(Math.PI / 2); g.fillText(label, 0, 0); g.restore() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
    return t
  }
  const map = make(true), emissiveMap = make(false)
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = `600 75px ${fontFamily}`
  const size = Math.min(75, 75 * Math.min(H * 0.86 / probe.measureText(label).width, (W / 3) * 0.6 / 75))
  return { map, emissiveMap, capV: STRIP / 2 / (H + STRIP), W, H, STRIP, size }
}

// HTML-in-Canvas (Chrome 157+): het label als echt <span> met de typografie van de site, via
// drawElementImage op dezelfde plekken getekend als de fillText-versie. De fillText-labels staan er
// eerst; zonder ondersteuning, of als het tekenen mislukt, blijven die gewoon staan.
const HTML_IN_CANVAS = typeof CanvasRenderingContext2D !== 'undefined' && 'drawElementImage' in CanvasRenderingContext2D.prototype && 'requestPaint' in HTMLCanvasElement.prototype
function htmlLabel(host, label, t, onReady) {
  const { W, H, STRIP, size } = t
  const c = document.createElement('canvas')
  c.width = W; c.height = H + STRIP
  c.setAttribute('content', 'drawable')
  const el = document.createElement('span')
  el.className = 'bottles__label'
  el.setAttribute('drawable', '')
  el.textContent = label
  el.style.setProperty('--sheen-delay', `${(Math.random() * 6).toFixed(2)}s`)   // niet allemaal tegelijk
  c.append(el); host.append(c)
  // passend maken in het eigen lettertype (smaller dan de body-font): zo groot mogelijk binnen het vlak
  const font = getComputedStyle(el).fontFamily
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = `700 100px ${font}`
  const fit = Math.min(100 * H * 0.86 / probe.measureText(label).width, (W / 3) * 0.66)
  el.style.cssText = `width:${H}px;height:${W / 3}px;font-size:${Math.max(size, fit)}px`
  const g = c.getContext('2d')
  const paint = (bg, fg, target) => {
    g.reset()
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
    g.fillStyle = fg; g.fillRect(0, H, W, STRIP)
    for (const u of [1 / 6, 1 / 2, 5 / 6]) { g.save(); g.translate(W * u, H / 2); g.rotate(Math.PI / 2); g.drawElementImage(el, -H / 2, -W / 6); g.restore() }
    const tg = target.image.getContext('2d'); tg.clearRect(0, 0, W, H + STRIP); tg.drawImage(c, 0, 0)
    target.needsUpdate = true
  }
  c.onpaint = () => {
    try { paint('#000', '#000', t.emissiveMap); paint('#6670c4', '#8c97e6', t.map); onReady() }
    catch { c.onpaint = null }   // bijv. nog geen snapshot: fillText-label blijft staan
  }
  c.requestPaint()
}

// capsule als één geometrie: open cilinder (UV over het label) + twee halve bollen (UV in de kopjes-strook)
function pillGeometry(len, capV) {
  const mid = new THREE.CylinderGeometry(PILL_R, PILL_R, len, 24, 1, true)
  const uv = mid.attributes.uv
  const s = capV * 2   // label-deel van de texture begint boven de strook
  for (let i = 0; i < uv.count; i++) uv.setY(i, s + uv.getY(i) * (1 - s))
  const caps = [1, -1].map(sign => {
    const cap = new THREE.SphereGeometry(PILL_R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)
    if (sign < 0) cap.rotateX(Math.PI)
    cap.translate(0, sign * len / 2, 0)
    const cuv = cap.attributes.uv
    for (let i = 0; i < cuv.count; i++) cuv.setXY(i, 0.5, capV)
    return cap
  })
  const geo = mergeGeometries([mid, ...caps])
  ;[mid, ...caps].forEach(g => g.dispose())
  return geo
}
