// Зураг авах аргыг дүрсээр үзүүлэх богино бичлэг. Цаг бүрийн төлөв timeline()-аас гардаг тул бичлэг шиг зогсоож, гүйлгэж болно.
const SHOTS = 12
const SIDE_END = 9
const TURN_END = 23.5
export const DURATION = 28
// Зураг дарагдах мөчүүд: эхний гурав нь удаан, дараагийнх нь хурдан.
const TAKES = Array.from({ length: SHOTS }, (_, i) => SIDE_END + 2.2 + Math.min(i, 3) * 2 + Math.max(0, i - 3) * 0.7)

const clamp = (value) => Math.max(0, Math.min(1, value))
const ease = (value) => {
  const part = clamp(value)
  return part * part * (3 - 2 * part)
}
const between = (time, from, to) => ease((time - from) / (to - from))

/** Тухайн секундэд дүрс юу хийж байгааг буцаана. angle градусаар, баруун тийш эерэг. */
export function timeline(time) {
  const taken = TAKES.filter((take) => time >= take).length
  const target = Math.min(taken, SHOTS - 1)
  const from = taken ? TAKES[taken - 1] + 0.2 : SIDE_END
  const arrive = TAKES[target] - (target < 4 ? 0.7 : 0.15)
  const move = taken < SHOTS ? between(time, from, arrive) : 1
  return {
    scene: time < SIDE_END ? 'side' : time < TURN_END ? 'turn' : 'result',
    raise: between(time, 0.8, 2.2),
    reach: between(time, 3.4, 4.3) * (1 - between(time, 6, 6.9)),
    taken,
    target,
    angle: taken ? (target - 1 + move) * 30 : (move - 1) * 14,
    flash: taken ? 1 - clamp((time - TAKES[taken - 1]) / 0.25) : 0,
    aligned: move > 0.97,
    merge: between(time, TURN_END + 0.4, TURN_END + 1.8),
    look: Math.max(0, time - TURN_END - 1.8) * 30,
    caption:
      time < 3.2 ? 'Өрөөний голд зогсоод утсаа нүдний түвшинд босоо барина.'
      : time < 6 ? 'Гараа ингэж сунгаж болохгүй: ойрын тавилга давхардаж гарна.'
      : time < SIDE_END ? 'Тохойгоо нугалж, утсаа биедээ ойр барина.'
      : time < TAKES[1] ? 'Цэгийг дугуйн дотор оруулаад хөдөлгөөнгүй барина. Зураг өөрөө дарагдана.'
      : time < TURN_END ? 'Утсаа нэг цэг дээр байлгаад, биеэрээ түүнийг тойрон баруун тийш эргэнэ. Нийт 12 зураг.'
      : 'Зургууд нийлж, чирээд эргүүлж үздэг 360° зураг болно.',
  }
}

// Дээрээс харсан өрөөний хананы дэлгээс. 1° = 2 нэгж.
const WALL = 720
const wall = `<rect width="${WALL}" height="200" fill="#e9e2d6"/><rect y="150" width="${WALL}" height="50" fill="#b98c61"/>
  <path d="M90 0v150M270 0v150M450 0v150M630 0v150" stroke="#cfc5b4" stroke-width="2"/>
  <rect x="-28" y="45" width="56" height="60" fill="#a9d3ea" stroke="#fff" stroke-width="4"/><path d="M0 45v60" stroke="#fff" stroke-width="3"/>
  <rect x="${WALL - 28}" y="45" width="56" height="60" fill="#a9d3ea" stroke="#fff" stroke-width="4"/>
  <rect x="130" y="110" width="110" height="52" rx="8" fill="#6d86b8"/><rect x="138" y="98" width="36" height="20" rx="6" fill="#fff"/>
  <rect x="330" y="38" width="52" height="118" fill="#8a5f3c"/><circle cx="374" cy="100" r="3" fill="#f3d27a"/>
  <rect x="500" y="52" width="60" height="42" fill="#d9775f" stroke="#fff" stroke-width="4"/>
  <path d="M590 160v-40" stroke="#4c7a4f" stroke-width="5"/><circle cx="590" cy="108" r="20" fill="#5f9a63"/>`
const dots = Array.from({ length: SHOTS }, (_, i) => {
  const angle = (i * Math.PI) / 6
  return `<circle data-spot cx="${92 + 76 * Math.sin(angle)}" cy="${135 - 76 * Math.cos(angle)}" r="6"/>`
}).join('')

const markup = `<svg viewBox="0 0 360 270" role="img" aria-label="Өрөөний 360 зураг авах хөдөлгөөнт заавар">
  <defs><g id="guide-wall">${wall}</g>
    <clipPath id="guide-screen"><rect x="222" y="37" width="112" height="196" rx="10"/></clipPath>
    <clipPath id="guide-frame"><rect x="20" y="45" width="320" height="180" rx="12"/></clipPath></defs>
  <g data-scene="side">
    <rect width="360" height="225" fill="#e9e2d6"/><rect y="225" width="360" height="45" fill="#b98c61"/>
    <rect x="22" y="50" width="62" height="70" fill="#a9d3ea" stroke="#fff" stroke-width="5"/>
    <path d="M318 225v-46" stroke="#4c7a4f" stroke-width="6"/><circle cx="318" cy="160" r="24" fill="#5f9a63"/>
    <path data-cone fill="#ffd866"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M150 166l-9 40-5 36M154 166l8 40 0 36" stroke="#2b3558" stroke-width="13"/>
      <path d="M136 244h9M162 244h10" stroke="#1a203a" stroke-width="9"/>
      <path d="M152 116v46" stroke="#4d6fc4" stroke-width="28"/>
      <path d="M153 92v12" stroke="#e8b48e" stroke-width="10"/>
    </g>
    <circle cx="156" cy="76" r="18" fill="#e8b48e"/><path d="M138 78a18 18 0 0 1 31-14q-14 2-17 14l-8 8z" fill="#3a2a22"/>
    <rect data-phone x="-4" y="-17" width="8" height="34" rx="2.5" fill="#141a30"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path data-sleeve stroke="#3f5eae" stroke-width="12"/><path data-arm stroke="#e8b48e" stroke-width="9"/></g>
    <g data-wrong><circle cx="252" cy="46" r="20" fill="#c8382b"/><path d="M244 38l16 16M260 38l-16 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
    <g data-right><circle cx="252" cy="46" r="20" fill="#23864a"/><path d="M242 47l7 7 13-15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
  </g>
  <g data-scene="turn">
    <rect x="2" y="45" width="180" height="180" rx="6" fill="#d8b48b" stroke="#8d7a63" stroke-width="5"/>
    <path d="M64 45h56" stroke="#a9d3ea" stroke-width="7"/><path d="M64 225h42" stroke="#8a5f3c" stroke-width="7"/>
    <g fill="#fff" stroke="#23864a" stroke-width="2">${dots}</g>
    <g data-turn>
      <path d="M92 135L62 72a70 70 0 0 1 60 0z" fill="#ffd866" opacity=".65"/>
      <path d="M76 160L86 139M108 160L98 139" stroke="#e8b48e" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="92" cy="167" rx="22" ry="10" fill="#4d6fc4"/><circle cx="92" cy="164" r="10" fill="#3a2a22"/>
      <rect x="83" y="132" width="18" height="6" rx="2" fill="#141a30"/>
    </g>
    <rect x="214" y="25" width="128" height="220" rx="18" fill="#141a30"/>
    <g clip-path="url(#guide-screen)">
      <g data-view><use href="#guide-wall" x="${-WALL}"/><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g>
      <circle data-dot cy="135" r="11" fill="#fff" stroke="#0007"/>
      <circle data-ring cx="278" cy="135" r="19" fill="none" stroke-width="4"/>
      <rect data-flash x="222" y="37" width="112" height="196" fill="#fff"/>
    </g>
    <rect x="230" y="45" width="50" height="20" rx="10" fill="#000a"/><text data-count x="255" y="59.5" text-anchor="middle" font-size="12" font-weight="600" fill="#fff"></text>
  </g>
  <g data-scene="result">
    <g clip-path="url(#guide-frame)"><g data-strip><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g><path data-gaps stroke="var(--surface-elevated)"/></g>
    <rect x="20" y="45" width="320" height="180" rx="12" fill="none" stroke="#8d7a63" stroke-width="3"/>
  </g>
</svg>
<p class="guide-caption" aria-live="polite"></p>
<div class="guide-controls"><hamtry-button size="sm" data-play></hamtry-button>
  <input type="range" min="0" max="${DURATION}" step="0.1" value="0" aria-label="Бичлэгийн байрлал" /></div>`

/** Dialog-д бичлэгийг угсарч, нээх функцийг буцаана. */
export function setupGuide(dialog) {
  dialog.innerHTML = markup
  const $ = (selector) => dialog.querySelector(selector)
  const set = (selector, values) => {
    for (const [name, value] of Object.entries(values)) $(selector).setAttribute(name, value)
  }
  const [caption, play, seek] = ['.guide-caption', '[data-play]', 'input'].map($)
  const spots = dialog.querySelectorAll('[data-spot]')
  let [time, last, frame] = [0, 0, 0]

  function draw() {
    const now = timeline(time)
    for (const group of dialog.querySelectorAll('[data-scene]'))
      group.style.display = group.dataset.scene === now.scene ? '' : 'none'
    if (caption.textContent !== now.caption) caption.textContent = now.caption
    seek.value = time
    seek.setAttribute('aria-valuetext', `${Math.round(time)} / ${DURATION} секунд`)
    if (now.scene === 'side') {
      // Гар: доош унжсан → нугалсан → буруу сунгасан байрлалын хооронд шилжинэ.
      const mix = (down, near, far) => down + (near - down) * now.raise + (far - near) * now.reach
      const [ex, ey, hx, hy] = [mix(152, 170, 188), mix(142, 134, 112), mix(158, 192, 232), mix(168, 100, 88)]
      set('[data-sleeve]', { d: `M153 112L${ex} ${ey}` })
      set('[data-arm]', { d: `M${ex} ${ey}L${hx} ${hy}` })
      set('[data-phone]', { transform: `translate(${hx + 4} ${hy - 12 * now.raise}) rotate(${70 * (1 - now.raise)})` })
      const eye = hy - 12
      set('[data-cone]', { d: `M${hx + 8} ${eye}L360 ${eye - 75}V${eye + 75}Z`, opacity: now.raise * 0.55 })
      $('[data-wrong]').style.opacity = now.reach > 0.9 ? 1 : 0
      $('[data-right]').style.opacity = now.raise === 1 && now.reach === 0 ? 1 : 0
    } else if (now.scene === 'turn') {
      set('[data-turn]', { transform: `rotate(${now.angle} 92 135)` })
      spots.forEach((spot, i) => spot.setAttribute('fill', i < now.taken ? '#23864a' : '#fff'))
      set('[data-view]', { transform: `translate(${278 - now.angle * 2} 37)` })
      set('[data-dot]', { cx: Math.min(322, 278 + (now.target * 30 - now.angle) * 2), fill: now.aligned ? '#6ee787' : '#fff' })
      set('[data-ring]', { stroke: now.aligned ? '#6ee787' : '#fff' })
      set('[data-flash]', { opacity: now.flash * 0.85 })
      $('[data-count]').textContent = `${now.taken} / ${SHOTS}`
    } else {
      set('[data-strip]', { transform: `translate(${20 - now.look * 2} 40)` })
      const gaps = Array.from({ length: 6 }, (_, i) => `M${20 + i * 60} 45v180`).join('')
      set('[data-gaps]', { d: gaps, 'stroke-width': 14 * (1 - now.merge) })
    }
  }
  function label() {
    play.textContent = frame ? 'Зогсоох' : time >= DURATION ? 'Дахин үзэх' : 'Тоглуулах'
  }
  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
    label()
  }
  function step(now) {
    time = Math.min(DURATION, time + (now - last) / 1000)
    last = now
    draw()
    if (time >= DURATION) return pause()
    frame = requestAnimationFrame(step)
  }
  function start() {
    if (time >= DURATION) time = 0
    last = performance.now()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(step)
    label()
  }
  play.addEventListener('click', () => (frame ? pause() : start()))
  seek.addEventListener('input', () => {
    pause()
    time = Number(seek.value)
    draw()
    label()
  })
  dialog.addEventListener('hamtry-dialog-close', pause)
  return () => {
    dialog.showModal()
    time = 0
    draw()
    // Хөдөлгөөн багасгах тохиргоотой хүнд өөрөө тоглуулахыг нь хүлээнэ.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause()
    else start()
  }
}
