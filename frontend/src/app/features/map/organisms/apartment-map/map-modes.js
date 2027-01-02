import { CITY_ZOOM } from './map-style.js'

export const mapModes = `<div class="map-modes" role="group" aria-label="Газрын зургийн харагдац"><button type="button" data-mode="street" aria-pressed="true">2D</button><button type="button" data-mode="city" aria-pressed="false">3D</button></div>`

export function changeMapMode(scene, buildings, mode, move = true) {
  const city = mode === 'city'
  const { map } = scene
  buildings.setMode(city)
  map.resize()
  map.stop()
  if (move) map.easeTo({
    zoom: city ? Math.max(CITY_ZOOM, map.getZoom()) : map.getZoom(),
    pitch: city ? 50 : 0,
    bearing: city ? -20 : 0,
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550,
  })
}
