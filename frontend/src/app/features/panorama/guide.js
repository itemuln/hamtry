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
// Шувууны хэмжээ, хажуугаас харсан үзэгдэлд.
const BIRD = 0.66

const clamp = (value) => Math.max(0, Math.min(1, value))
const ease = (value) => {
  const part = clamp(value)
  return part * part * (3 - 2 * part)
}
// Зорилтоосоо бага зэрэг давж буцдаг, амьд хөдөлгөөн.
const spring = (value) => {
  const part = clamp(value) - 1
  return 1 + 2.7 * part ** 3 + 1.7 * part ** 2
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
    hop: Math.sin(Math.PI * move),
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

// Хавтгай, тод өнгөт өрөө. Хананы дэлгээсийг утасны дэлгэц болон үр дүнд хэрэглэнэ. 1° = 2 нэгж.
const WALL = 720
const windowArt = (x) => `<g transform="translate(${x} 0)"><rect x="-33" y="36" width="66" height="76" rx="12" fill="#fff3d9"/><rect x="-27" y="42" width="54" height="64" rx="8" fill="#ffc3a6"/>
  <path d="M-27 42h54v30h-54z" fill="#ffe0ad"/><circle cx="10" cy="66" r="17" fill="#fff" opacity=".25"/><circle cx="10" cy="66" r="10" fill="#fff4c9"/><path d="M-27 92q12-16 26-6t28-8v20a8 8 0 0 1-8 8h-38a8 8 0 0 1-8-8z" fill="#f79bb0"/><path d="M-27 98q18-10 54 0a8 8 0 0 1-8 8h-38a8 8 0 0 1-8-8z" fill="#d9739b"/>
  <path d="M0 42v64M-27 74h54" stroke="#fff3d9" stroke-width="4"/><path d="M-46 30h22q0 52-12 88h-10zM46 30H24q0 52 12 88h10z" fill="#ff8fa3"/><path d="M-46 30h9v88h-9zM46 30h-9v88h9z" fill="#f5708d"/><path d="M-50 30H50" stroke="#ffd34e" stroke-width="5" stroke-linecap="round"/></g>`
const plantArt = `<ellipse cy="38" rx="17" ry="3.5" fill="#0003"/><g><path d="M0 14C-24 8-27-12-20-23-5-19 2-4 0 14z" fill="#2ed3a2"/><path d="M0 14C24 10 28-8 22-19 7-15-1-2 0 14z" fill="#1fb58f"/><path d="M0 14C-12-8-8-30 1-39 12-26 11-5 0 14z" fill="#7cf0b8"/><path d="M1-39C12-26 11-5 0 14z" fill="#2ed3a2"/></g>
  <path d="M-12 13h24l-4 22q-1 3-4 3h-8q-3 0-4-3z" fill="#ffd34e"/><path d="M3 13h9l-4 22q-1 3-4 3H1z" fill="#f2a53a"/>`
const lampArt = `<circle r="46" cy="6" fill="#ffcf3f" opacity=".2"/><circle r="30" cy="6" fill="#ffcf3f" opacity=".25"/><path d="M0-60v44" stroke="#8a97bd" stroke-width="3"/><path d="M-19 4a19 19 0 0 1 38 0z" fill="#ffd34e"/><path d="M4-14A19 19 0 0 1 19 4H6z" fill="#f2a53a"/><circle cy="6" r="6" fill="#fff4c9"/>`
const pictureArt = `<rect x="-35" y="-26" width="70" height="52" rx="8" fill="#fff3d9"/><rect x="-29" y="-20" width="58" height="40" rx="5" fill="#c6b3ff"/><circle cx="13" cy="-7" r="7" fill="#ffd34e"/><path d="M-29 20v-8l17-20 17 18 8-8 16 14a5 5 0 0 1-5 4z" fill="#ff8fa3"/><path d="M-12-8l17 18-6 10h-18z" fill="#f5708d"/>`
const wall = `<rect width="${WALL}" height="200" fill="#c4ece6"/><rect width="${WALL}" height="100" fill="#d8f5f0" opacity=".55"/>
  <g fill="#fff" opacity=".45">${Array.from({ length: 30 }, (_, i) => `<circle cx="${i * 24 + 12}" cy="${i % 2 ? 40 : 90}" r="3.5"/>`).join('')}</g>
  <rect y="150" width="${WALL}" height="50" fill="#ffd0ad"/><rect y="176" width="${WALL}" height="24" fill="#fbbd97"/><rect y="143" width="${WALL}" height="8" fill="#fff"/>
  ${windowArt(0)}${windowArt(WALL)}<g transform="translate(92 62) scale(.8)">${lampArt}</g>
  <ellipse cx="188" cy="169" rx="70" ry="6" fill="#0002"/><rect x="120" y="84" width="14" height="84" rx="7" fill="#ffd34e"/><rect x="126" y="128" width="124" height="34" rx="12" fill="#fff3d9"/><path d="M164 114h72q16 0 16 16v32h-88z" fill="#ff8fa3"/><path d="M212 114h24q16 0 16 16v32h-28z" fill="#f5708d"/><rect x="132" y="106" width="42" height="24" rx="12" fill="#fff"/>
  <rect x="324" y="32" width="64" height="118" rx="12" fill="#fff3d9"/><rect x="330" y="38" width="52" height="112" rx="8" fill="#c6b3ff"/><path d="M358 38h16a8 8 0 0 1 8 8v104h-24z" fill="#a98ff0"/><circle cx="373" cy="98" r="4.5" fill="#ffd34e"/>
  <g transform="translate(445 64) scale(.8)">${lampArt}</g><g transform="translate(530 74)">${pictureArt}</g><g transform="translate(598 124)">${plantArt}</g>`

// Purple honeycreeper (Cyanerpes caeruleus): нил ягаан бие, хар маск, хүзүү, далавч, урт муруй хошуу, шар хөл. Тэг цэг нь хөлийн голд.
const birdArt = `<path d="M-30-62Q-62-52-72-26q18 2 30-8 12-8 20-20z" fill="#30215c"/><path d="M-34-48q-20 6-38 22 18 2 30-8z" fill="#4b3789"/>
  <g stroke="#ffc928" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M-9-24V-3M12-24V-3"/><path d="M-17-1h17M4-1h17" stroke-width="5"/></g>
  <path d="M4-168c30 0 42 22 40 48-2 20 8 34 4 58-4 26-22 42-46 42-26 0-44-18-44-46 0-22 8-34 8-56 0-26 12-46 38-46z" fill="#8f5cff"/>
  <path d="M4-168c-26 0-38 20-38 46 0 22-8 34-8 56 0 28 18 46 44 46q8 0 14-2c-28-6-38-26-36-52 1-22 8-36 8-56 0-18 6-32 16-38z" fill="#7541e3"/>
  <path d="M12-162c16 2 25 14 26 30-8-12-18-20-32-22z" fill="#b99aff"/>
  <path d="M41-120Q44-96 36-84 20-80 14-94q0-14 10-22z" fill="#30215c"/>
  <path d="M42-138Q68-137 80-112 62-124 40-122z" fill="#30215c"/><path d="M42-138Q68-137 80-112 64-130 42-131z" fill="#6a55a8"/>
  <path d="M2-134q14-14 40-6l2 16q-26 10-42-2z" fill="#30215c"/>
  <circle cx="22" cy="-133" r="13" fill="#fff"/><g data-eye><circle cx="26" cy="-132" r="7" fill="#30215c"/><circle cx="29" cy="-135" r="2.5" fill="#fff"/></g><g data-lid><circle cx="22" cy="-133" r="13.5" fill="#7541e3"/><path d="M11-131q11 7 22 0" fill="none" stroke="#30215c" stroke-width="3" stroke-linecap="round"/></g>
  <path d="M-4-166q-10-12-4-18 8 4 10 16zM4-167q-2-12 6-15 5 7 1 16z" fill="#7541e3"/>`
const dots = Array.from({ length: SHOTS }, (_, i) => {
  const angle = (i * Math.PI) / 6
  return `<circle data-spot cx="${92 + 76 * Math.sin(angle)}" cy="${135 - 76 * Math.cos(angle)}" r="6"/>`
}).join('')

const CIRCLE = 2 * Math.PI * 76
const badge = (name, color, text, mark) => `<g data-${name}><rect x="-46" y="-15" width="92" height="30" rx="15" fill="${color}"/><path d="M20-15h11a15 15 0 0 1 0 30H12z" fill="#0002"/>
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
    <linearGradient id="guide-light" x1="190" x2="360" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#ffcf3f" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf3f" stop-opacity=".15"/></linearGradient>
    <g id="guide-wall">${wall}</g><g id="guide-bird">${birdArt}</g>
    <clipPath id="guide-screen"><rect x="221" y="31" width="114" height="208" rx="14"/></clipPath>
    <clipPath id="guide-frame"><rect x="20" y="36" width="320" height="180" rx="18"/></clipPath>
    <clipPath id="guide-round"><rect width="360" height="270" rx="14"/></clipPath>
  </defs>
  <g clip-path="url(#guide-round)">
  <g data-scene="side">
    <rect width="360" height="270" fill="#c4ece6"/><g fill="#fff"><circle cx="118" cy="175" r="170" opacity=".22"/><circle cx="118" cy="175" r="125" opacity=".22"/><circle cx="118" cy="175" r="84" opacity=".22"/></g>
    <rect y="222" width="360" height="48" fill="#ffd0ad"/><rect y="250" width="360" height="20" fill="#fbbd97"/><rect y="213" width="360" height="9" fill="#fff"/>
    <g transform="translate(46 18) scale(.95)">${windowArt(0)}</g><g transform="translate(196 34) scale(.8)">${lampArt}</g><g transform="translate(286 150) scale(.85)">${pictureArt}</g>
    <ellipse cx="120" cy="246" rx="92" ry="13" fill="#a98ff0"/><ellipse cx="120" cy="244" rx="92" ry="12" fill="#c6b3ff"/><ellipse cx="120" cy="244" rx="70" ry="8" fill="none" stroke="#ffd34e" stroke-width="3" stroke-dasharray="10 8"/>
    <g transform="translate(326 206) scale(1.2)">${plantArt}<g data-ghost transform="translate(-14 -3)">${plantArt}</g></g>
    <path data-cone fill="url(#guide-light)"/><g data-dust fill="#fff4c9"></g>
    <ellipse cx="118" cy="244" rx="25" ry="3.5" fill="#0004"/>
    <g data-body><use href="#guide-bird"/></g>
    <g data-phone><rect x="-5.5" y="-22" width="11" height="44" rx="4" fill="#46558f"/><rect x="-5.5" y="-18" width="3" height="36" rx="1.5" fill="#7ce7ff"/><circle cx="5.5" cy="-14" r="2.5" fill="#ff8fa3"/></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path data-arm stroke="#30215c" stroke-width="10"/><path data-sleeve stroke="#4b3789" stroke-width="15"/></g>
    <g data-hand fill="#30215c"><rect x="-6" y="-11" width="17" height="7" rx="3.5"/><rect x="-6" y="-4" width="19" height="7" rx="3.5" fill="#4b3789"/><rect x="-6" y="3" width="16" height="7" rx="3.5"/></g>
    ${badge('wrong', '#e8384f', 'Буруу', 'M-32-5l10 10M-22-5l-10 10')}${badge('right', '#0f9d6b', 'Зөв', 'M-33 0l5 5 9-10')}
  </g>
  <g data-scene="turn">
    <rect width="360" height="270" fill="#c4ece6"/><g fill="#fff"><circle cx="92" cy="135" r="170" opacity=".22"/><circle cx="92" cy="135" r="125" opacity=".22"/></g>
    <rect x="4" y="48" width="180" height="180" rx="18" fill="#8fcfca"/><rect x="2" y="42" width="180" height="180" rx="18" fill="#fff3d9"/><rect x="10" y="50" width="164" height="164" rx="11" fill="#ffd0ad"/><path d="M10 91h164M10 132h164M10 173h164" stroke="#fbbd97" stroke-width="3"/>
    <rect x="64" y="42" width="56" height="8" rx="4" fill="#ff8fa3"/><path d="M66 50h52l16 48H50z" fill="#fff4c9" opacity=".35"/><rect x="70" y="214" width="38" height="8" rx="4" fill="#c6b3ff"/><rect x="2" y="120" width="8" height="32" rx="4" fill="#ffd34e"/>
    <circle cx="92" cy="138" r="47" fill="#a98ff0"/><circle cx="92" cy="135" r="47" fill="#c6b3ff"/><circle cx="92" cy="135" r="40" fill="none" stroke="#ffd34e" stroke-width="2.5" stroke-dasharray="8 6"/>
    <rect x="136" y="126" width="38" height="70" rx="10" fill="#fff3d9"/><path d="M136 150h38v36a10 10 0 0 1-10 10h-18a10 10 0 0 1-10-10z" fill="#ff8fa3"/><path d="M158 150h16v36a10 10 0 0 1-10 10h-6z" fill="#f5708d"/><rect x="142" y="131" width="26" height="14" rx="7" fill="#fff"/>
    <g transform="translate(28 68)"><circle r="9" fill="#ffd34e"/><path d="M0 0C-17-3-16-15-8-18-1-14 1-7 0 0zM0 0C17 3 16 15 8 18 1 14-1 7 0 0z" fill="#7cf0b8"/><path d="M0 0C3-17 15-16 18-8 14-1 7 1 0 0zM0 0C-3 17-15 16-18 8-14 1-7-1 0 0z" fill="#2ed3a2"/></g>
    <circle cx="92" cy="135" r="76" fill="none" stroke="#fff" stroke-width="5" opacity=".45"/><circle data-progress cx="92" cy="135" r="76" fill="none" stroke="#4fdca0" stroke-width="5" stroke-linecap="round" transform="rotate(-90 92 135)"/>
    <g fill="#fff" stroke="#2f9c86" stroke-width="2.5">${dots}</g>
    <g data-turn>
      <path d="M92 133L58 66a75 75 0 0 1 68 0z" fill="#ffcf3f" opacity=".6"/><path d="M92 133L73 62a75 75 0 0 1 38 0z" fill="#fff4c9" opacity=".6"/><ellipse cx="94" cy="166" rx="20" ry="14" fill="#0003"/>
      <g data-top><path d="M84 184l-6 20q14 6 28 0l-6-20z" fill="#30215c"/><path d="M92 184v22" stroke="#4b3789" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="92" cy="172" rx="23" ry="19" fill="#8f5cff"/><path d="M92 153a23 19 0 0 0 0 38q4 0 7-1-18-6-18-18t18-18q-3-1-7-1z" fill="#7541e3"/>
        <path d="M71 172Q60 150 83 139M113 172Q124 150 101 139" fill="none" stroke="#30215c" stroke-width="12" stroke-linecap="round"/><path d="M71 172Q63 157 72 147M113 172Q121 157 112 147" fill="none" stroke="#4b3789" stroke-width="6" stroke-linecap="round"/>
        <path d="M88 147h8l-4-9z" fill="#30215c" stroke="#30215c" stroke-width="2" stroke-linejoin="round"/><circle cx="92" cy="157" r="14" fill="#8f56ff"/><path d="M80 150q12-9 24 0-4 6-12 6t-12-6z" fill="#30215c"/><circle cx="82" cy="152" r="4" fill="#fff"/><circle cx="102" cy="152" r="4" fill="#fff"/><circle cx="82.5" cy="150.5" r="2" fill="#30215c"/><circle cx="101.5" cy="150.5" r="2" fill="#30215c"/></g>
      <rect x="83" y="129" width="18" height="7" rx="3" fill="#46558f"/><circle cx="97" cy="129" r="1.8" fill="#ff8fa3"/>
    </g>
    <rect x="218" y="31" width="126" height="220" rx="22" fill="#8fcfca"/><rect x="215" y="25" width="126" height="220" rx="22" fill="#46558f"/>
    <g clip-path="url(#guide-screen)">
      <g data-view><g transform="scale(1 1.05)"><use href="#guide-wall" x="${-WALL}"/><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g></g>
      <circle data-dot cy="135" r="11" fill="#fff" stroke="#46558f" stroke-width="2"/>
      <circle cx="278" cy="135" r="20" fill="none" stroke="#46558f" stroke-width="8"/><circle cx="278" cy="135" r="20" fill="none" stroke="#fff" stroke-width="4"/>
      <circle data-ring cx="278" cy="135" r="20" fill="none" stroke="#4fdca0" stroke-width="6" stroke-linecap="round" transform="rotate(-90 278 135)"/>
      <path data-arrow d="M0-9l9 9-9 9" fill="none" stroke="#8f5cff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="221" y="205" width="114" height="34" fill="#46558f"/><circle cx="278" cy="222" r="13" fill="#fff"/><circle cx="278" cy="222" r="9" fill="#ff8fa3"/>
      <rect data-flash x="221" y="31" width="114" height="208" fill="#fff"/>
    </g>
    <rect x="251" y="37" width="54" height="21" rx="10.5" fill="#46558f"/><text data-count x="278" y="52" text-anchor="middle" font-size="12" font-weight="700" fill="#ffd34e"></text>
  </g>
  <g data-scene="result">
    <rect width="360" height="270" fill="#c4ece6"/><g fill="#fff"><circle cx="180" cy="126" r="210" opacity=".22"/><circle cx="180" cy="126" r="160" opacity=".22"/></g><rect y="226" width="360" height="44" fill="#ffd0ad"/><rect y="250" width="360" height="20" fill="#fbbd97"/><rect y="218" width="360" height="8" fill="#fff"/>
    <rect x="16" y="36" width="328" height="190" rx="22" fill="#8fcfca"/><g clip-path="url(#guide-frame)"><g data-strip><use href="#guide-wall" x="${-WALL}"/><use href="#guide-wall"/><use href="#guide-wall" x="${WALL}"/></g><path data-gaps stroke="#8fcfca"/></g>
    <rect x="18" y="34" width="324" height="184" rx="20" fill="none" stroke="#fff3d9" stroke-width="5"/>
    <g data-confetti></g>
    <g data-done><rect x="-46" y="-18" width="92" height="38" rx="19" fill="#d99a1f"/><rect x="-46" y="-20" width="92" height="36" rx="18" fill="#ffd34e"/><text y="5" text-anchor="middle" font-size="19" font-weight="700" fill="#5b36b8">360°</text></g>
    <g data-drag><circle r="20" fill="#fff" opacity=".35"/><circle r="12" fill="#fff"/><circle r="6" fill="#ff8fa3"/><path d="M-28-7l-7 7 7 7M28-7l7 7-7 7" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <g data-cheer><use href="#guide-bird"/><path d="M-20-82Q-50-104-46-146M34-80Q70-100 72-142" fill="none" stroke="#4b3789" stroke-width="20" stroke-linecap="round"/><path d="M-47-140l-8-20M-46-142l2-22M-44-140l12-16M72-136l-10-18M73-138l1-22M74-136l12-16" stroke="#30215c" stroke-width="8" stroke-linecap="round"/></g>
  </g>
  </g>
</svg>
  <button type="button" class="guide-big" data-toggle></button></div>
  <p class="guide-caption" aria-live="polite"></p>
  <input type="range" min="0" max="${DURATION}" step="0.1" value="0" aria-label="Бичлэгийн байрлал" />
  <div class="guide-controls">
    <button type="button" data-toggle></button>
    <button type="button" data-next aria-label="Дараагийн алхам">${NEXT}</button>
    <span class="guide-time" aria-hidden="true"><span></span><span> / 0:${DURATION}</span></span>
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
  $('[data-dust]').innerHTML = Array.from({ length: 14 }, (_, i) => `<circle r="${1 + (i % 3) * 0.7}" opacity="${0.3 + (i % 4) * 0.15}"/>`).join('')
  $('[data-confetti]').innerHTML = Array.from({ length: 26 }, (_, i) => {
    const color = ['#ff8fa3', '#ffd34e', '#7cf0b8', '#b99aff', '#fff'][i % 5]
    return i % 3 ? `<rect x="-4" y="-2.5" width="8" height="5" rx="1.5" fill="${color}"/>` : `<circle r="3.5" fill="${color}"/>`
  }).join('')
  const dust = [...$('[data-dust]').children]
  const confetti = [...$('[data-confetti]').children]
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
    $('.guide-time span').textContent = `0:${String(Math.floor(time)).padStart(2, '0')}`
    seek.setAttribute('aria-valuetext', `${Math.round(time)} / ${DURATION} секунд`)
    if (now.scene === 'side') {
      // Далавч: доош унжсан → нугалсан → буруу сунгасан байрлалын хооронд шилжинэ.
      const lift = now.raise < 1 ? spring(now.raise) : 1
      const mix = (down, near, far) => down + (near - down) * lift + (far - near) * now.reach
      const [ex, ey, hx, hy] = [mix(122, 151, 170), mix(212, 204, 184), mix(135, 184, 220), mix(223, 177, 170)]
      const breath = Math.sin(time * 2.6) * 0.012
      set('[data-body]', { transform: `translate(116 245) rotate(${now.reach * 5}) scale(${(1 - breath) * BIRD} ${(1 + breath) * BIRD})` })
      set('[data-sleeve]', { d: `M123 196L${ex} ${ey}` })
      set('[data-arm]', { d: `M${ex} ${ey}L${hx} ${hy}` })
      set('[data-hand]', { transform: `translate(${hx - 3} ${hy}) scale(${BIRD})` })
      set('[data-phone]', { transform: `translate(${hx + 4} ${hy - 8 * now.raise}) rotate(${70 * (1 - lift)}) scale(.72)` })
      const eye = hy - 18
      set('[data-cone]', { d: `M${hx + 9} ${eye}L372 ${eye - 80}V${eye + 105}Z`, opacity: now.raise })
      set('[data-ghost]', { opacity: now.reach * 0.6 })
      const pop = (name, part) => set(name, { transform: `translate(300 34) scale(${Math.max(0.01, spring(part))})`, opacity: part ? 1 : 0 })
      pop('[data-wrong]', clamp((now.reach - 0.75) * 4))
      pop('[data-right]', now.reach ? 0 : clamp((now.raise - 0.75) * 4))
      dust.forEach((mote, i) => {
        mote.setAttribute('cy', 200 - ((time * (5 + (i % 4)) + i * 37) % 170))
        mote.setAttribute('cx', ((i * 53) % 350) + Math.sin(time + i) * 6)
      })
    } else if (now.scene === 'turn') {
      set('[data-turn]', { transform: `rotate(${now.angle} 92 135)` })
      const size = 0.76 * (1 + now.hop * 0.07)
      set('[data-top]', { transform: `translate(${92 * (1 - size)} ${137 * (1 - size)}) scale(${size})` })
      spots.forEach((spot, i) => {
        spot.setAttribute('fill', i < now.taken ? '#4fdca0' : '#fff')
        spot.setAttribute('r', i === now.taken - 1 ? 6 + now.flash * 5 : 6)
      })
      set('[data-progress]', { 'stroke-dasharray': `${(Math.max(0, now.angle) / 360) * CIRCLE} ${CIRCLE}`, opacity: now.taken ? 1 : 0 })
      set('[data-view]', { transform: `translate(${278 - now.angle * 2} 31)` })
      const dot = Math.min(318, 278 + (now.target * 30 - now.angle) * 2)
      set('[data-dot]', { cx: dot, fill: now.aligned ? '#4fdca0' : '#fff' })
      set('[data-arrow]', { transform: `translate(${304 + Math.sin(time * 7) * 3} 170)`, opacity: now.aligned ? 0 : 1 })
      set('[data-ring]', { 'stroke-dasharray': `${now.hold * 125.7} 126`, opacity: now.hold ? 1 : 0 })
      set('[data-flash]', { opacity: now.flash * 0.85 })
      $('[data-count]').textContent = `${now.taken} / ${SHOTS}`
    } else {
      set('[data-strip]', { transform: `translate(${20 - now.look} 26)` })
      const gaps = Array.from({ length: 6 }, (_, i) => `M${20 + i * 60 + 20} 30v190`).join('')
      set('[data-gaps]', { d: gaps, 'stroke-width': 14 * (1 - now.merge) })
      const party = time - TURN_END - 1.5
      const pop = spring(party / 0.5)
      set('[data-done]', { transform: `translate(180 34) scale(${Math.max(0.01, pop)})`, opacity: party > 0 ? 1 : 0 })
      set('[data-drag]', { transform: `translate(${250 - now.look} 180)`, opacity: now.hand })
      const jump = Math.abs(Math.sin(Math.max(0, party) * 4)) * 9
      set('[data-cheer]', { transform: `translate(50 ${380 - 114 * spring((party + 0.2) / 0.6) - jump}) scale(.4)` })
      confetti.forEach((piece, i) => {
        const angle = (i * 137.5 * Math.PI) / 180
        const far = 175 * (1 - Math.exp(-2.2 * Math.max(0, party))) * (0.5 + (i % 5) / 8)
        const [x, y] = [180 + Math.cos(angle) * far, 34 + Math.sin(angle) * far * 0.6 + Math.max(0, party) ** 2 * 22]
        piece.setAttribute('transform', `translate(${x} ${y}) rotate(${i * 40 + time * 160})`)
        piece.setAttribute('opacity', party > 0 ? clamp(3 - party) : 0)
      })
    }
    const blink = time % 3.1 > 2.95 ? 1 : 0
    set('[data-lid]', { opacity: blink })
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
