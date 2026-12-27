// Үйлчилгээний тэмдэглэгээ: эмнэлэг, клиник, эмийн сан, банк, шатахуун станц.
// Protomaps-ийн үндсэн `pois` давхарга эдгээр төрлийг шүүж орхидог, sprite-д дүрс нь байхгүй тул өөрийн symbol давхарга болон
// canvas дүрсээр нэмнэ. Төрөл бүр өөр өнгө/дүрстэй; чухал нь (эмнэлэг, шатахуун) эрт, олон нь (клиник, эмийн сан, банк) ойртуулахад гарна.
const MAJOR = 'hamtry-poi-major', MINOR = 'hamtry-poi-minor'
const KINDS = { hospital: ['hospital'], clinic: ['clinic', 'doctors', 'dentist'], pharmacy: ['pharmacy'], bank: ['bank'], fuel: ['fuel'] }
const COLORS = { health: '#e5484d', pharmacy: '#1f9d6b', bank: '#3b5bdb', fuel: '#f08a24' }
const TEXT = { // [цайвар, харанхуй]
  health: ['#c4262c', '#ff9a9a'], pharmacy: ['#13734d', '#7ae6b9'], bank: ['#2a45b5', '#9db4ff'], fuel: ['#b45f0a', '#ffc27a'],
}

// 2x нягтралтай 48px дүрс: цагаан хүрээтэй өнгөт дугуй дотор цагаан тэмдэг (24px харагдана).
const glyphs = {
  health(ctx) { ctx.beginPath(); ctx.roundRect(21, 14, 6, 18, 1.5); ctx.roundRect(15, 20, 18, 6, 1.5); ctx.fill() },
  pharmacy(ctx) { glyphs.health(ctx) },
  bank(ctx) { // дээвэр, гурван багана, суурь
    ctx.beginPath(); ctx.moveTo(24, 13); ctx.lineTo(35, 19); ctx.lineTo(13, 19); ctx.closePath(); ctx.fill()
    for (const x of [15.5, 22, 28.5]) ctx.fillRect(x, 21, 4, 9)
    ctx.fillRect(13, 32, 22, 3)
  },
  fuel(ctx, color) { // шахуургын бие, цонх, хоолой
    ctx.beginPath(); ctx.roundRect(16, 14, 11, 20, 2); ctx.fill()
    ctx.fillStyle = color; ctx.fillRect(18.5, 16.5, 6, 6); ctx.fillStyle = '#ffffff'
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff'
    ctx.beginPath(); ctx.moveTo(27, 19); ctx.lineTo(31, 19); ctx.lineTo(31, 28); ctx.stroke()
  },
}
function badge(name) {
  const size = 48, canvas = document.createElement('canvas'), color = COLORS[name]
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.shadowColor = 'rgba(10,15,30,.35)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(24, 23, 19, 0, Math.PI * 2); ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(24, 23, 15.5, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ffffff'
  glyphs[name](ctx, color)
  return ctx.getImageData(0, 0, size, size)
}
const imageId = name => `hamtry-poi-${name}`

export function createServicePois(map, { source = 'protomaps' } = {}) {
  const addImages = () => { for (const name of Object.keys(COLORS)) if (!map.hasImage(imageId(name))) map.addImage(imageId(name), badge(name), { pixelRatio: 2 }) }
  // setSprite / style солигдоход дүрс алдагдвал дахин зурна.
  const missing = event => { if (event.id.startsWith('hamtry-poi-')) addImages() }
  map.on('styleimagemissing', missing)
  addImages()
  const kind = ['get', 'kind'], inKinds = names => ['in', kind, ['literal', names]]
  const group = ['match', kind, [...KINDS.hospital, ...KINDS.clinic], 'health', KINDS.pharmacy, 'pharmacy', KINDS.bank, 'bank', 'fuel']
  const name = ['coalesce', ['get', 'name:mn'], ['get', 'name']]
  const common = (textFrom) => ({
    'icon-image': ['concat', 'hamtry-poi-', group],
    'icon-size': ['match', kind, KINDS.hospital, .95, KINDS.clinic, .62, KINDS.pharmacy, .68, KINDS.bank, .7, .8],
    'icon-pitch-alignment': 'viewport', 'text-pitch-alignment': 'viewport',
    'text-field': ['step', ['zoom'], '', textFrom, name],
    'text-font': ['Noto Sans Medium'],
    'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10.5, 18, 13],
    'text-anchor': 'top', 'text-offset': [0, .9], 'text-max-width': 8, 'text-optional': true,
  })
  // Чухал: эмнэлэг, шатахуун станц. Өгөгдлийн `min_zoom` (чухал нь бага утга) дагаж зөвхөн томоохон нь эрт гарна;
  // давхцвал нэг нь үлдэж бөөгнөрөхгүй.
  map.addLayer({ id: MAJOR, type: 'symbol', source, 'source-layer': 'pois', minzoom: 13,
    filter: ['any',
      ['all', inKinds(KINDS.hospital), ['>=', ['zoom'], ['max', 13, ['get', 'min_zoom']]]],
      ['all', inKinds(KINDS.fuel), ['>=', ['zoom'], ['max', 15.5, ['get', 'min_zoom']]]]],
    layout: { ...common(15), 'icon-allow-overlap': false, 'icon-padding': 8, 'symbol-sort-key': ['match', kind, KINDS.hospital, 0, 1] },
    paint: { 'text-halo-width': 1.6, 'text-halo-blur': .3 } })
  // Олон: клиник, эмийн сан, банк (16+) — жижиг дүрс, бөөгнөрсөн үед давхцахгүй, чухал нь эхэлж үлдэнэ.
  map.addLayer({ id: MINOR, type: 'symbol', source, 'source-layer': 'pois', minzoom: 16,
    filter: ['all', inKinds([...KINDS.clinic, ...KINDS.pharmacy, ...KINDS.bank]), ['>=', ['zoom'], 16]],
    layout: { ...common(16.5), 'icon-allow-overlap': false, 'icon-padding': 6, 'symbol-sort-key': ['match', kind, KINDS.clinic, 0, KINDS.pharmacy, 1, 2] },
    paint: { 'text-halo-width': 1.6, 'text-halo-blur': .3 } })
  const theme = () => {
    const i = document.documentElement.dataset.appearance === 'dark' ? 1 : 0
    const color = ['match', group, 'health', TEXT.health[i], 'pharmacy', TEXT.pharmacy[i], 'bank', TEXT.bank[i], TEXT.fuel[i]]
    for (const id of [MAJOR, MINOR]) {
      map.setPaintProperty(id, 'text-color', color)
      map.setPaintProperty(id, 'text-halo-color', i ? 'rgba(10,15,31,.92)' : 'rgba(255,255,255,.95)')
    }
  }
  theme()
  window.addEventListener('hamtry-theme-change', theme)
  return {
    dispose() {
      window.removeEventListener('hamtry-theme-change', theme)
      map.off('styleimagemissing', missing)
      for (const id of [MAJOR, MINOR]) if (map.getLayer(id)) map.removeLayer(id)
      for (const name of Object.keys(COLORS)) if (map.hasImage(imageId(name))) map.removeImage(imageId(name))
    },
  }
}
