import { baseLayers, spriteFor } from './map-style.js'

// Газрын зургийн өнгөний горим: <html data-appearance>-ийг дагаж Protomaps flavor-ийг (light/dark) солино.
const LIGHTING = {
  light: { color: '#ffffff', intensity: .28, position: [1.5, 210, 40] },
  dark: { color: '#9db4ff', intensity: .42, position: [1.5, 210, 40] },
}

// Дагуулын зураг дээр шошго, тэмдэгт тод унших ёстой: бүх текст цагаан + харанхуй halo, зам бага зэрэг тунгалаг.
const satelliteOverrides = layer => layer.type === 'symbol'
  ? { 'text-color': '#ffffff', 'text-halo-color': 'rgba(6,10,22,.9)', 'text-halo-width': 1.6, 'text-halo-blur': .4 }
  : layer.type === 'line' && /^(roads|bridges|tunnels)_/.test(layer.id) && !/casing/.test(layer.id) ? { 'line-opacity': .7 } : {}

export function createMapTheme(map) {
  let disposed = false, satellite = false
  const saved = new Map()
  // Дагуул горимд override хийхээс өмнөх утгыг хадгалж, буцахад сэргээнэ.
  const paintSatellite = () => {
    for (const layer of map.getStyle().layers) {
      if (layer.id.startsWith('hamtry-')) continue
      for (const [property, value] of Object.entries(satelliteOverrides(layer))) {
        const key = `${layer.id}|${property}`
        if (!saved.has(key)) saved.set(key, map.getPaintProperty(layer.id, property))
        map.setPaintProperty(layer.id, property, value)
      }
    }
  }
  const appearance = () => document.documentElement.dataset.appearance === 'dark' ? 'dark' : 'light'
  const apply = () => {
    if (disposed) return
    const mode = appearance()
    // Flavor бүр ижил давхаргын id-тай тул зөвхөн paint утгыг шинэчилнэ; hamtry-ийн өөрийн давхарга хөндөгдөхгүй.
    for (const layer of baseLayers(mode)) {
      if (!map.getLayer(layer.id)) continue
      for (const [property, value] of Object.entries(layer.paint ?? {})) map.setPaintProperty(layer.id, property, value)
    }
    if (satellite) paintSatellite()
    map.setSprite(spriteFor(mode))
    // CSS нь MapLibre-ийн хяналтын дүрсийг харанхуй горимд урвуулахад ашиглана.
    map.getContainer().dataset.appearance = mode
    map.setLight({ anchor: 'map', ...LIGHTING[mode] })
    // listing-buildings болон бусад хэсэг өөрсдийн өнгийг шинэчилнэ.
    window.dispatchEvent(new Event('hamtry-theme-change'))
  }
  apply()
  const observer = new MutationObserver(apply)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-appearance'] })
  return {
    setSatellite(on) {
      if (disposed || satellite === on) return
      satellite = on
      if (on) paintSatellite()
      else { for (const [key, value] of saved) { const [id, property] = key.split('|'); if (map.getLayer(id)) map.setPaintProperty(id, property, value) } saved.clear(); apply() }
    },
    dispose() { disposed = true; observer.disconnect() } }
}
