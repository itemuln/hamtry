// Зураг авах аргыг дүрсээр үзүүлэх богино бичлэг. Цаг бүрийн төлөв timeline()-аас гардаг тул бичлэг шиг зогсоож, гүйлгэж болно.
const SHOTS = 12
const SIDE_END = 9
const TURN_END = 23.5
export const DURATION = 28
// Зураг дарагдах мөчүүд: эхний гурав нь удаан, дараагийнх нь хурдан.
const TAKES = Array.from({ length: SHOTS }, (_, i) => SIDE_END + 2.2 + Math.min(i, 3) * 2 + Math.max(0, i - 3) * 0.7)

// «Дараагийн алхам» товч эдгээр мөч рүү үсэрнэ.
const STEPS = [3.2, 6, SIDE_END, TAKES[1], TURN_END, DURATION]
const SPEEDS = [1, 1.5, 0.5]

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
  const start = time < SIDE_END ? 0 : time < TURN_END ? SIDE_END : TURN_END
  const end = [SIDE_END, TURN_END].find((value) => value > time)
  return {
    // Үзэгдэл солигдохдоо зөөлөн бүдгэрнэ.
    fade: Math.min(start ? between(time, start, start + 0.4) : 1, end ? 1 - between(time, end - 0.3, end) : 1),
    hold: taken < SHOTS ? clamp((time - arrive) / (TAKES[target] - arrive)) : 0,
    scene: time < SIDE_END ? 'side' : time < TURN_END ? 'turn' : 'result',
    raise: between(time, 0.8, 2.2),
    reach: between(time, 3.4, 4.3) * (1 - between(time, 6, 6.9)),
    taken,
    target,
    angle: taken ? (target - 1 + move) * 30 : (move - 1) * 14,
    flash: taken ? 1 - clamp((time - TAKES[taken - 1]) / 0.25) : 0,
    aligned: move > 0.97,
    merge: between(time, TURN_END + 0.4, TURN_END + 1.8),
    look: 60 * (1 - Math.cos(Math.max(0, time - TURN_END - 2) * 1.8)),
    hand: between(time, TURN_END + 1.6, TURN_END + 2),
    caption:
      time < 3.2 ? 'Өрөөний голд зогсоод утсаа нүдний түвшинд босоо барина.'
      : time < 6 ? 'Гараа ингэж сунгаж болохгүй: ойрын тавилга давхардаж гарна.'
      : time < SIDE_END ? 'Тохойгоо нугалж, утсаа биедээ ойр барина.'
      : time < TAKES[1] ? 'Цэгийг дугуйн дотор оруулаад хөдөлгөөнгүй барина. Зураг өөрөө дарагдана.'
      : time < TURN_END ? 'Утсаа нэг цэг дээр байлгаад, биеэрээ түүнийг тойрон баруун тийш эргэнэ. Нийт 12 зураг.'
      : 'Зургууд нийлж, чирээд эргүүлж үздэг 360° зураг болно.',
  }
}

// Өрөөний хананы дэлгээс: утасны дэлгэц болон үр дүнд хэрэглэнэ. 1° = 2 нэгж.
const WALL = 720
const windowArt = (x) => `<g transform="translate(${x} 0)"><rect x="-32" y="38" width="64" height="72" rx="3" fill="#fff"/><rect x="-27" y="43" width="54" height="62" fill="url(#guide-sky)"/>
  <circle cx="13" cy="58" r="7" fill="#fff3c4"/><path d="M-27 92q14-14 27-5t27-7v25h-54z" fill="#9fc5a4"/><path d="M0 43v62M-27 74h54" stroke="#fff" stroke-width="3"/>
  <path d="M-44 32h18q2 45-8 88h-12zM44 32H26q-2 45 8 88h12z" fill="#8e9ce6" opacity=".9"/><path d="M-48 32h96" stroke="#4a5280" stroke-width="3" stroke-linecap="round"/></g>`
const plantArt = `<ellipse cy="37" rx="15" ry="3" fill="#0002"/><path d="M-9 15H9L6 37H-6z" fill="#e79a72"/><path d="M-10 13h20v6h-20z" fill="#f0ae89"/>
  <g fill="#4f9a6b"><path d="M0 14C-22 6-24-14-19-24-5-19 1-4 0 14z"/><path d="M0 14C22 8 26-8 22-18 8-15 0-2 0 14z" fill="#66b382"/><path d="M0 14C-10-8-6-28 2-36 11-24 10-4 0 14z" fill="#3f845a"/></g>`
const wall = `<rect width="${WALL}" height="200" fill="url(#guide-paint)"/><rect width="${WALL}" height="16" fill="#fff" opacity=".7"/>
  <rect y="150" width="${WALL}" height="50" fill="url(#guide-floor)"/><path d="M0 165h${WALL}M0 183h${WALL}" stroke="#0001" stroke-width="1.5"/><rect y="145" width="${WALL}" height="6" fill="#fff"/>
  <path d="M90 16v129M270 16v129M450 16v129M630 16v129" stroke="#b9c1e6" stroke-width="1.5"/>
  ${windowArt(0)}${windowArt(WALL)}
  <ellipse cx="185" cy="169" rx="66" ry="5" fill="#0002"/><rect x="124" y="92" width="10" height="75" rx="4" fill="#a9744f"/><rect x="128" y="126" width="118" height="36" rx="7" fill="#fff"/>
  <path d="M166 120h74a8 8 0 0 1 8 8v32h-90v-30a10 10 0 0 1 8-10z" fill="#6c7fe0"/><path d="M158 132h90" stroke="#8c9cf0" stroke-width="5"/><rect x="134" y="110" width="38" height="20" rx="9" fill="#f7f8ff"/>
  <rect x="326" y="36" width="60" height="116" rx="3" fill="#fff"/><rect x="331" y="41" width="50" height="111" fill="#c98f66"/><path d="M338 49h36v38h-36zM338 96h36v46h-36z" fill="#d9a37b"/><circle cx="375" cy="98" r="3" fill="#fff0c2"/>
  <rect x="496" y="48" width="68" height="50" rx="3" fill="#fff"/><rect x="501" y="53" width="58" height="40" fill="#ffd9c2"/><circle cx="545" cy="66" r="7" fill="#f08a5d"/><path d="M501 93l18-23 15 14 9-8 16 17z" fill="#6c7fe0"/>
  <g transform="translate(596 124)">${plantArt}</g>`
const dots = Array.from({ length: SHOTS }, (_, i) => {
  const angle = (i * Math.PI) / 6
  return `<circle data-spot cx="${92 + 76 * Math.sin(angle)}" cy="${135 - 76 * Math.cos(angle)}" r="6"/>`
}).join('')

const CIRCLE = 2 * Math.PI * 76
const badge = (name, color, text, mark) => `<g data-${name}><rect x="-46" y="-15" width="92" height="30" rx="15" fill="${color}"/>
  <path d="${mark}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><text x="9" y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${text}</text></g>`

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`
const PLAY = icon('<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/>')
const PAUSE = icon('<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>')
const REPLAY = icon('<path d="M12 5V1L6 6l6 5V7a5.5 5.5 0 1 1-5.5 5.5h-2A7.5 7.5 0 1 0 12 5z"/>')
const NEXT = icon('<path d="M5 4.5v15l11-7.5zM17 4h3v16h-3z"/>')
const GEAR = icon('<path fill-rule="evenodd" d="M10 2h4l.6 2.7 1.7.7 2.3-1.5 2.8 2.8-1.5 2.3.7 1.7 2.7.6v4l-2.7.6-.7 1.7 1.5 2.3-2.8 2.8-2.3-1.5-1.7.7L14 24h-4l-.6-2.7-1.7-.7-2.3 1.5-2.8-2.8 1.5-2.3-.7-1.7L.7 14v-4l2.7-.6.7-1.7-1.5-2.3 2.8-2.8 2.3 1.5 1.7-.7zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>')
const FULL = icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.5"/>')

const markup = `<div class="guide-player"><div class="guide-stage"><svg class="guide-scene" viewBox="0 0 360 270" role="img" aria-label="Өрөөний 360 зураг авах хөдөлгөөнт заавар">
  <defs>
    <linearGradient id="guide-paint" x2="0" y2="1"><stop stop-color="#f1f3ff"/><stop offset="1" stop-color="#d9dff7"/></linearGradient>
    <linearGradient id="guide-floor" x2="0" y2="1"><stop stop-color="#e3bd95"/><stop offset="1" stop-color="#c6986c"/></linearGradient>
    <linearGradient id="guide-sky" x2="0" y2="1"><stop stop-color="#8fc8f4"/><stop offset="1" stop-color="#e6f5ff"/></linearGradient>
    <linearGradient id="guide-hoodie" x2="1" y2="1"><stop stop-color="#8393f2"/><stop offset="1" stop-color="#4d5fc6"/></linearGradient>
    <linearGradient id="guide-body" x2="1" y2="1"><stop stop-color="#48507a"/><stop offset="1" stop-color="#11152b"/></linearGradient>
    <linearGradient id="guide-light" x1="190" x2="350" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#ffc94d" stop-opacity=".75"/><stop offset="1" stop-color="#ffc94d" stop-opacity="0"/></linearGradient>
    <radialGradient id="guide-beam" cx="92" cy="135" r="82" gradientUnits="userSpaceOnUse"><stop stop-color="#ffc94d" stop-opacity=".95"/><stop offset="1" stop-color="#ffc94d" stop-opacity=".1"/></radialGradient>
    <pattern id="guide-planks" width="60" height="24" patternUnits="userSpaceOnUse"><rect width="60" height="24" fill="#e2bd96"/><path d="M0 0h60M0 12h60M14 0v12M44 12v12" stroke="#cfa57b"/></pattern>
    <g id="guide-wall">${wall}</g>
    <clipPath id="guide-screen"><rect x="221" y="31" width="114" height="208" rx="14"/></clipPath>
    <clipPath id="guide-frame"><rect x="20" y="42" width="320" height="186" rx="16"/></clipPath>
  </defs>
  <g data-scene="side">
    <rect width="360" height="228" fill="url(#guide-paint)"/><rect y="228" width="360" height="42" fill="url(#guide-floor)"/><rect y="221" width="360" height="7" fill="#fff"/>
    <g transform="translate(62 14) scale(1.05)">${windowArt(0)}</g><path d="M36 128h56l66 122H74z" fill="#fff" opacity=".28"/>
    <rect x="238" y="96" width="62" height="46" rx="3" fill="#fff"/><rect x="243" y="101" width="52" height="36" fill="#ffd9c2"/><circle cx="283" cy="112" r="6" fill="#f08a5d"/><path d="M243 137l16-20 14 12 8-7 14 15z" fill="#6c7fe0"/>
    <ellipse cx="156" cy="250" rx="82" ry="10" fill="#aab5ee"/><ellipse cx="156" cy="250" rx="70" ry="7.5" fill="none" stroke="#e7ebff" stroke-width="2"/>
    <g transform="translate(322 206) scale(1.15)">${plantArt}<g data-ghost transform="translate(-13 -3)">${plantArt}</g></g>
    <path data-cone fill="url(#guide-light)"/>
    <ellipse cx="156" cy="248" rx="30" ry="4" fill="#0003"/>
    <path d="M150 160q8 34 9 78h13q2-44-3-80z" fill="#222a52"/><path d="M138 160q-1 40 0 78h13q3-40 12-76z" fill="#313b6e"/>
    <path d="M157 236h15q9 2 10 10h-25zM136 236h15q9 2 10 10h-25z" fill="#fff"/><path d="M157 246h25M136 246h25" stroke="#f08a5d" stroke-width="3" stroke-linecap="round"/>
    <g data-body>
      <path d="M149 86h13v18h-13z" fill="#dc9f78"/>
      <path d="M136 116c0-13 9-19 20-19s17 8 17 20l-2 48q-17 6-34 0z" fill="url(#guide-hoodie)"/><path d="M144 100q11 9 22 0l1 6q-12 9-24 0z" fill="#a4b0fa"/><path d="M137 160q17 6 34 0v6q-17 6-34 0z" fill="#3f4fae"/>
      <path d="M143 74c0-13 8-20 17-20 10 0 15 8 15 18l4 7-4 2c0 9-5 13-12 13-11 0-20-7-20-20z" fill="#f3bf99"/>
      <path d="M140 80c-6-18 4-34 21-33 11-1 17 7 14 14-7-2-13 0-15 6-1 4-4 5-6 3-5-1-6 5-3 10-2 7-8 7-11 0z" fill="#3b2a3d"/>
      <circle cx="153" cy="78" r="3.5" fill="#e5a881"/><path d="M168 86q3 2 6 0" fill="none" stroke="#9c5a43" stroke-width="1.6" stroke-linecap="round"/><path d="M167 66q3-2 6 0" stroke="#3b2a3d" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse data-eye cx="170" cy="73" rx="1.7" ry="2.3" fill="#2a1f33"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path data-arm stroke="#f3bf99" stroke-width="9"/><path data-sleeve stroke="#5c6ed6" stroke-width="14"/></g>
      <g data-phone><rect x="-4.5" y="-19" width="9" height="38" rx="3" fill="url(#guide-body)"/><rect x="-4.5" y="-16" width="2" height="32" rx="1" fill="#bfe3ff"/><circle cx="4.5" cy="-12" r="2" fill="#0b0e1f"/></g>
      <circle data-hand r="6" fill="#f3bf99"/>
    </g>
    ${badge('wrong', '#d13f35', 'Буруу', 'M-32-5l10 10M-22-5l-10 10')}${badge('right', '#1f8a4c', 'Зөв', 'M-33 0l5 5 9-10')}
  </g>
  <g data-scene="turn">
    <rect x="2" y="46" width="180" height="180" rx="12" fill="#0005"/><rect x="2" y="42" width="180" height="180" rx="12" fill="#f4f5ff"/><rect x="9" y="49" width="166" height="166" rx="5" fill="url(#guide-planks)"/>
    <rect x="64" y="41" width="56" height="8" rx="3" fill="#8fc8f4"/><path d="M66 50h52l14 46H52z" fill="#fff" opacity=".3"/><rect x="70" y="215" width="38" height="8" rx="2" fill="#c98f66"/>
    <circle cx="92" cy="135" r="46" fill="#aab5ee"/><circle cx="92" cy="135" r="40" fill="none" stroke="#e7ebff" stroke-width="2"/>
    <rect x="136" y="128" width="38" height="66" rx="6" fill="#fff"/><path d="M136 148h38v40a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6z" fill="#6c7fe0"/><rect x="142" y="132" width="26" height="12" rx="5" fill="#d9dff7"/>
    <g transform="translate(26 66)"><circle r="8" fill="#e79a72"/><path d="M0 0C-16-3-15-14-8-17-1-13 1-7 0 0zM0 0C3-16 14-15 17-8 13-1 7 1 0 0zM0 0C16 3 15 14 8 17 1 13-1 7 0 0zM0 0C-3 16-14 15-17 8-13 1-7-1 0 0z" fill="#4f9a6b"/></g>
    <rect x="9" y="122" width="4" height="30" fill="#f08a5d"/>
    <circle cx="92" cy="135" r="76" fill="none" stroke="#fff" stroke-width="4" opacity=".65"/><circle data-progress cx="92" cy="135" r="76" fill="none" stroke="#2fae66" stroke-width="4" stroke-linecap="round" transform="rotate(-90 92 135)"/>
    <g fill="#fff" stroke="#1f8a4c" stroke-width="2">${dots}</g>
    <g data-turn>
      <path d="M92 133L58 66a75 75 0 0 1 68 0z" fill="url(#guide-beam)"/><ellipse cx="94" cy="171" rx="25" ry="12" fill="#0003"/>
      <path d="M73 163Q70 148 85 138M111 163Q114 148 99 138" fill="none" stroke="#5c6ed6" stroke-width="9" stroke-linecap="round"/><circle cx="85" cy="138" r="4.5" fill="#f3bf99"/><circle cx="99" cy="138" r="4.5" fill="#f3bf99"/>
      <ellipse cx="92" cy="167" rx="24" ry="11" fill="url(#guide-hoodie)"/><circle cx="92" cy="164" r="11.5" fill="#3b2a3d"/><path d="M85 160q7-6 14 0" fill="none" stroke="#6b4d6b" stroke-width="2.5" stroke-linecap="round"/>
      <rect x="82" y="130" width="20" height="7" rx="2.5" fill="url(#guide-body)"/><circle cx="97" cy="130" r="1.8" fill="#8fc8f4"/>
    </g>
    <rect x="215" y="25" width="126" height="220" rx="20" fill="url(#guide-body)" stroke="#8b93ad"/>
    <g clip-path="url(#guide-screen)">
      <g data-view><g transform="scale(1 1.050)"><use href="#guide-wall" x="${-WALL}"/><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g></g>
      <circle data-dot cy="135" r="11" fill="#fff" stroke="#0005"/>
      <circle cx="278" cy="135" r="20" fill="none" stroke="#0004" stroke-width="6"/><circle cx="278" cy="135" r="20" fill="none" stroke="#fff" stroke-width="3.5"/>
      <circle data-ring cx="278" cy="135" r="20" fill="none" stroke="#37d67a" stroke-width="5" stroke-linecap="round" transform="rotate(-90 278 135)"/>
      <path data-arrow d="M0-8l8 8-8 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="221" y="205" width="114" height="34" fill="#0b0e1fb0"/><circle cx="278" cy="222" r="10" fill="#fff"/><circle cx="278" cy="222" r="13" fill="none" stroke="#fff" stroke-width="1.5"/>
      <rect data-flash x="221" y="31" width="114" height="208" fill="#fff"/>
    </g>
    <rect x="253" y="38" width="50" height="19" rx="9.5" fill="#0b0e1fd0"/><text data-count x="278" y="51.5" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff"></text>
  </g>
  <g data-scene="result">
    <g clip-path="url(#guide-frame)"><g data-strip><use href="#guide-wall" x="${-WALL}"/><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g><path data-gaps stroke="#2b2b2b"/></g>
    <rect x="20" y="42" width="320" height="186" rx="16" fill="none" stroke="#fff" stroke-width="3"/>
    <g data-done><g transform="translate(180 42)"><rect x="-40" y="-16" width="80" height="32" rx="16" fill="#6c7fe0" stroke="#fff" stroke-width="3"/><text y="6" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">360°</text></g></g>
    <g data-drag><circle r="19" fill="#fff" opacity=".45"/><circle r="11" fill="#fff" stroke="#4d5fc6" stroke-width="3"/><path d="M-27-6l-6 6 6 6M27-6l6 6-6 6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>
  </g>
</svg>
  <button type="button" class="guide-big" data-toggle></button></div>
  <p class="guide-caption" aria-live="polite"></p>
  <input type="range" min="0" max="${DURATION}" step="0.1" value="0" aria-label="Бичлэгийн байрлал" />
  <div class="guide-controls">
    <button type="button" data-toggle></button>
    <button type="button" data-next aria-label="Дараагийн алхам">${NEXT}</button>
    <span class="guide-time" aria-hidden="true"></span>
    <button type="button" data-speed>${GEAR}<span></span></button>
    <button type="button" data-full aria-label="Бүтэн дэлгэц">${FULL}</button>
  </div></div>`

/** Dialog-д бичлэгийг угсарч, нээх функцийг буцаана. */
export function setupGuide(dialog) {
  dialog.innerHTML = markup
  const $ = (selector) => dialog.querySelector(selector)
  const set = (selector, values) => {
    for (const [name, value] of Object.entries(values)) $(selector).setAttribute(name, value)
  }
  const [player, caption, seek, speed, full] = ['.guide-player', '.guide-caption', 'input', '[data-speed]', '[data-full]'].map($)
  const toggles = dialog.querySelectorAll('[data-toggle]')
  const spots = dialog.querySelectorAll('[data-spot]')
  let [time, last, frame, rate] = [0, 0, 0, SPEEDS[0]]

  function draw() {
    const now = timeline(time)
    for (const group of dialog.querySelectorAll('[data-scene]')) {
      group.style.display = group.dataset.scene === now.scene ? '' : 'none'
      group.style.opacity = now.fade
    }
    if (caption.textContent !== now.caption) caption.textContent = now.caption
    seek.value = time
    seek.style.setProperty('--played', `${(time / DURATION) * 100}%`)
    $('.guide-time').textContent = [time, DURATION].map((value) => `0:${String(Math.floor(value)).padStart(2, '0')}`).join(' / ')
    seek.setAttribute('aria-valuetext', `${Math.round(time)} / ${DURATION} секунд`)
    if (now.scene === 'side') {
      // Гар: доош унжсан → нугалсан → буруу сунгасан байрлалын хооронд шилжинэ.
      const mix = (down, near, far) => down + (near - down) * now.raise + (far - near) * now.reach
      const [ex, ey, hx, hy] = [mix(151, 172, 188), mix(142, 138, 114), mix(160, 193, 234), mix(166, 104, 92)]
      set('[data-body]', { transform: `translate(0 ${Math.sin(time * 2.4) * 0.8})` })
      set('[data-eye]', { ry: time % 3.1 > 2.95 ? 0.3 : 2.3 })
      set('[data-sleeve]', { d: `M155 114L${ex} ${ey}L${ex + (hx - ex) * 0.45} ${ey + (hy - ey) * 0.45}` })
      set('[data-arm]', { d: `M${ex} ${ey}L${hx} ${hy}` })
      set('[data-hand]', { cx: hx, cy: hy })
      set('[data-phone]', { transform: `translate(${hx + 4} ${hy - 13 * now.raise}) rotate(${70 * (1 - now.raise)})` })
      const eye = hy - 25
      set('[data-cone]', { d: `M${hx + 9} ${eye}L360 ${eye - 70}V${eye + 100}Z`, opacity: now.raise })
      set('[data-ghost]', { opacity: now.reach * 0.55 })
      const pop = (name, size) => set(name, { transform: `translate(270 40) scale(${size})`, opacity: size })
      pop('[data-wrong]', clamp((now.reach - 0.8) * 5))
      pop('[data-right]', now.reach ? 0 : clamp((now.raise - 0.8) * 5))
    } else if (now.scene === 'turn') {
      set('[data-turn]', { transform: `rotate(${now.angle} 92 135)` })
      spots.forEach((spot, i) => {
        spot.setAttribute('fill', i < now.taken ? '#2fae66' : '#fff')
        spot.setAttribute('r', i === now.taken - 1 ? 6 + now.flash * 5 : 6)
      })
      set('[data-progress]', { 'stroke-dasharray': `${(Math.max(0, now.angle) / 360) * CIRCLE} ${CIRCLE}`, opacity: now.taken ? 1 : 0 })
      set('[data-view]', { transform: `translate(${278 - now.angle * 2} 31)` })
      const dot = Math.min(318, 278 + (now.target * 30 - now.angle) * 2)
      set('[data-dot]', { cx: dot, fill: now.aligned ? '#37d67a' : '#fff' })
      set('[data-arrow]', { transform: `translate(${304 + Math.sin(time * 7) * 3} 170)`, opacity: now.aligned ? 0 : 1 })
      set('[data-ring]', { 'stroke-dasharray': `${now.hold * 125.7} 126`, opacity: now.hold ? 1 : 0 })
      set('[data-flash]', { opacity: now.flash * 0.85 })
      $('[data-count]').textContent = `${now.taken} / ${SHOTS}`
    } else {
      set('[data-strip]', { transform: `translate(${20 - now.look} 36)` })
      const gaps = Array.from({ length: 6 }, (_, i) => `M${20 + i * 60 + 20} 40v190`).join('')
      set('[data-gaps]', { d: gaps, 'stroke-width': 14 * (1 - now.merge) })
      set('[data-done]', { opacity: now.merge })
      set('[data-drag]', { transform: `translate(${240 - now.look} 180)`, opacity: now.hand })
    }
  }
  function label() {
    const [name, shape] =
      frame ? ['Зогсоох', PAUSE]
      : time >= DURATION ? ['Дахин үзэх', REPLAY]
      : ['Тоглуулах', PLAY]
    player.toggleAttribute('data-playing', Boolean(frame))
    for (const button of toggles) {
      button.innerHTML = shape
      button.setAttribute('aria-label', name)
    }
  }
  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
    label()
  }
  function step(now) {
    time = Math.min(DURATION, time + ((now - last) / 1000) * rate)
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
  function jump(value) {
    time = value
    draw()
    if (time >= DURATION) pause()
    else label()
  }
  function showSpeed() {
    speed.lastElementChild.textContent = `${rate}×`
    speed.setAttribute('aria-label', `Хурд: ${rate}×`)
  }
  for (const target of [...toggles, $('.guide-scene')])
    target.addEventListener('click', () => (frame ? pause() : start()))
  seek.addEventListener('input', () => {
    pause()
    jump(Number(seek.value))
  })
  $('[data-next]').addEventListener('click', () => jump(STEPS.find((value) => value > time + 0.01) ?? DURATION))
  speed.addEventListener('click', () => {
    rate = SPEEDS[(SPEEDS.indexOf(rate) + 1) % SPEEDS.length]
    showSpeed()
  })
  showSpeed()
  // iPhone-ийн Safari видео биш элементийг бүтэн дэлгэц болгодоггүй.
  full.hidden = !document.fullscreenEnabled
  full.addEventListener('click', () => {
    void (document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen()).catch(() => {})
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
