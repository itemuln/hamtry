import { baseLayers } from './map-style.js'

// Газрын зургийн өнгөний горим: <html data-appearance>-ийг дагаж Protomaps flavor-ийг (light/dark) солино.
const LIGHTING = {
  light: { color: '#ffffff', intensity: .28, position: [1.5, 210, 40] },
  dark: { color: '#9db4ff', intensity: .42, position: [1.5, 210, 40] },
}

export function createMapTheme(map) {
  let disposed = false
  const appearance = () => document.documentElement.dataset.appearance === 'dark' ? 'dark' : 'light'
  const apply = (repaint = true) => {
    if (disposed) return
    const mode = appearance()
    // Flavor бүр ижил давхаргын id-тай тул зөвхөн paint утгыг шинэчилнэ; hamtry-ийн өөрийн давхарга хөндөгдөхгүй.
    if (repaint) for (const layer of baseLayers(mode)) {
      if (!map.getLayer(layer.id)) continue
      for (const [property, value] of Object.entries(layer.paint ?? {})) map.setPaintProperty(layer.id, property, value)
    }
    // CSS нь MapLibre-ийн хяналтын дүрсийг харанхуй горимд урвуулахад ашиглана.
    map.getContainer().dataset.appearance = mode
    map.setLight({ anchor: 'map', ...LIGHTING[mode] })
    // listing-buildings болон бусад хэсэг өөрсдийн өнгийг шинэчилнэ.
    window.dispatchEvent(new Event('hamtry-theme-change'))
  }
  apply(false)
  const observer = new MutationObserver(apply)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-appearance'] })
  return {
    dispose() { disposed = true; observer.disconnect() } }
}
