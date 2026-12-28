import '../../../styles/base.css'
import './panorama.css'
import { applyDefaultTheme, registerComponents, required } from '@hamtry/library'
import { cameraPose, SHOTS, stitch, wrap } from './stitch.js'
import { createViewer } from './viewer.js'
import { setupGuide } from './guide.js'

applyDefaultTheme()
registerComponents()

const DEG = 180 / Math.PI
const STEP = (Math.PI * 2) / SHOTS
const root = required('.panorama', document)
const [camera, video, dot, count, status, view, quality, strip, download] = [
  '.panorama-camera', 'video', '.panorama-dot', '.panorama-count', '.panorama-status',
  '.panorama-view', '.panorama-quality', '.panorama-shots', '[data-download]',
].map((selector) => required(selector, root))
const startButton = required('[data-start]', root)

let shots = Array(SHOTS).fill(null)
let base = null // Эхний зургийн чиглэл. Бусад цэг үүнээс 30°-аар зайтай.
let pose = null
let anchor = null
let stream = null
let viewer
let run = 0

const say = (text) => {
  if (status.textContent !== text) status.textContent = text
}
function show(stage, message = '') {
  root.dataset.stage = stage
  say(message)
}
function stopCamera() {
  run++
  stream?.getTracks().forEach((track) => track.stop())
  stream = video.srcObject = null
}
function fail(message) {
  stopCamera()
  startButton.textContent = shots.some(Boolean) ? 'Үргэлжлүүлэх' : 'Дахин оролдох'
  show('error', message)
}

// Дахин авахад эхний чиглэлээ алдахгүйн тулд мэдрэгчийг хуудас хаагдтал сонсоно.
addEventListener('deviceorientation', ({ alpha, beta, gamma }) => {
  if (alpha !== null && beta !== null && gamma !== null) pose = cameraPose(alpha, beta, gamma)
})

async function start() {
  stopCamera()
  const id = run
  show('work', 'Камер, хөдөлгөөн мэдрэгчийн зөвшөөрөл хүлээж байна…')
  try {
    // iPhone зөвшөөрлийг зөвхөн товч дарсан үйлдэл дотор асуудаг тул камераас түрүүлж дуудна.
    const permission = globalThis.DeviceOrientationEvent?.requestPermission
    if (permission && (await permission.call(DeviceOrientationEvent)) !== 'granted')
      return fail('Хөдөлгөөн мэдрэгчийн зөвшөөрөл хэрэгтэй. Хөтчөө хаагаад дахин нээж зөвшөөрнө үү.')
    if (!navigator.mediaDevices?.getUserMedia) return fail('Камер зөвхөн HTTPS холболтоор ажиллана.')
    const incoming = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
    })
    if (id !== run) return incoming.getTracks().forEach((track) => track.stop())
    stream = incoming
    video.srcObject = stream
    await video.play()
    for (let wait = 0; !pose && wait < 20; wait++) await new Promise((resolve) => setTimeout(resolve, 100))
    if (id !== run) return
    if (!pose) return fail('Хөдөлгөөн мэдрэгч олдсонгүй. Энэ хуудсыг гар утсаар нээнэ үү.')
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (id === run) fail('Камер тасарлаа. Авсан зургууд хэвээр байгаа.')
    })
    anchor = null
    show('capture')
    requestAnimationFrame(() => guide(id))
  } catch (error) {
    if (id !== run) return
    fail(
      error.name === 'NotAllowedError' ?
        'Камерын зөвшөөрөл хаалттай байна. Хөтчийн тохиргооноос зөвшөөрөөд дахин оролдоорой.'
      : 'Камер ашиглах боломжгүй байна. Өөр апп ашиглаж байгаа эсэхийг шалгаад дахин оролдоорой.',
    )
  }
}

function guide(id) {
  if (id !== run) return
  const index = shots.indexOf(null)
  if (index < 0) return void finish()
  requestAnimationFrame(() => guide(id))
  const right = base === null ? 0 : wrap(base + index * STEP - pose.yaw)
  const now = performance.now()
  if (!anchor || Math.abs(wrap(pose.yaw - anchor.yaw)) + Math.abs(pose.pitch - anchor.pitch) > 0.02)
    anchor = { ...pose, time: now }

  const place = (angle, reach) => 50 + Math.max(-44, Math.min(44, (angle / reach) * 50))
  dot.style.left = place(right, 27 / DEG) + '%'
  dot.style.top = place(pose.pitch, 34 / DEG) + '%'
  count.textContent = `${shots.filter(Boolean).length} / ${SHOTS}`

  const aligned = Math.abs(right) < 3 / DEG && Math.abs(pose.pitch) < 5 / DEG
  camera.toggleAttribute('data-aligned', aligned)
  if (video.videoWidth > video.videoHeight) return say('Утсаа босоо барина уу')
  if (Math.abs(pose.roll) > 6 / DEG) return say('Утсаа хажуу тийш хазайлгахгүй барина уу')
  if (Math.abs(right) >= 3 / DEG) return say(right > 0 ? 'Баруун тийш удаан эргэнэ үү →' : '← Зүүн тийш буцна уу')
  if (!aligned) return say(pose.pitch > 0 ? 'Утсаа арай доош харуулна уу' : 'Утсаа арай дээш харуулна уу')
  say('Хөдөлгөөнгүй барина уу…')
  if (now - anchor.time > 450) take(index)
}

function take(index) {
  const height = Math.min(1280, video.videoHeight)
  const canvas = document.createElement('canvas')
  canvas.height = height
  canvas.width = Math.round((video.videoWidth / video.videoHeight) * height)
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(video, 0, 0, canvas.width, canvas.height)
  base ??= pose.yaw
  shots[index] = { canvas, ...pose }
  anchor = null
  navigator.vibrate?.(40)
}

async function finish() {
  stopCamera()
  show('work', 'Зургуудыг нийлүүлж байна…')
  // Хүнд тооцооноос өмнө бичвэрээ зуруулна.
  await new Promise((resolve) => setTimeout(resolve, 50))
  try {
    const frames = shots.map(({ canvas, yaw, pitch, roll }) => ({
      yaw,
      pitch,
      roll,
      data: canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data,
      width: canvas.width,
      height: canvas.height,
    }))
    const result = await stitch(frames, {
      onProgress: (part) => say(`Зургуудыг нийлүүлж байна… ${Math.round(part * 100)}%`),
    })
    await present(result)
  } catch (error) {
    console.error(error)
    base = null
    shots = Array(SHOTS).fill(null)
    fail('Зургуудыг нийлүүлж чадсангүй. Утсаа тэгш барьж, шинээр авна уу.')
  }
}

async function present({ data, width, height, top, bottom, weak, fov }) {
  const flat = document.createElement('canvas')
  flat.width = width
  flat.height = height
  flat.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
  const blob = await new Promise((resolve) => flat.toBlob(resolve, 'image/jpeg', 0.9))
  if (download.href) URL.revokeObjectURL(download.href)
  download.href = URL.createObjectURL(blob)
  show('result')
  viewer ??= createViewer(view)
  if (viewer) viewer.show(flat, top, bottom)
  else say('Энэ хөтөч 360 үзүүлэгчийг дэмжихгүй байна. Зургаа татаж үзнэ үү.')
  quality.textContent =
    `Залгаас: ${SHOTS - weak.length}/${SHOTS} таарсан · Камерын өнцөг: ${Math.round(fov * DEG)}° · ` +
    `Босоо харагдац: ${Math.round((top - bottom) * DEG)}°` +
    (weak.length ? '. Улаан хүрээтэй зургуудын хооронд залгаас зөрсөн байж магадгүй.' : '')
  strip.replaceChildren(
    ...shots.map(({ canvas }, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', `${index + 1}-р зургийг дахин авах`)
      const small = document.createElement('canvas')
      small.width = 120
      small.height = Math.round((canvas.height / canvas.width) * 120)
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height)
      button.append(small)
      button.toggleAttribute('data-weak', weak.includes(index) || weak.includes((index + SHOTS - 1) % SHOTS))
      button.addEventListener('click', () => {
        shots[index] = null
        void start()
      })
      return button
    }),
  )
}

required('[data-guide]', root).addEventListener('click', setupGuide(required('.panorama-guide', document)))
startButton.addEventListener('click', () => void start())
required('[data-restart]', root).addEventListener('click', () => {
  shots = Array(SHOTS).fill(null)
  base = null
  void start()
})
