import { layers, namedFlavor } from '@protomaps/basemaps'

// Улаанбаатарын Protomaps (OpenStreetMap) vector tile архив. Файл /tiles/ulaanbaatar.pmtiles дээр байрлана;
// dev орчинд файл байхгүй бол vite proxy Protomaps-ийн нийтийн build-ээс range request-ээр уншина.
export const TILE_ARCHIVE = '/tiles/ulaanbaatar.pmtiles'
const ASSETS = 'https://protomaps.github.io/basemaps-assets'

export const flavorFor = appearance => appearance === 'dark' ? 'dark' : 'light'
export const spriteFor = appearance => `${ASSETS}/sprites/v4/${flavorFor(appearance)}`

// Газрын зураг намдуу өнгөтэй байж, үнэ болон сонгосон зар тод ялгарна.
const PALETTE = {
  light: {
    background: '#f5f3ee', earth: '#f5f3ee', water: '#b8dae8', pier: '#ece7da',
    park_a: '#d5e5ca', park_b: '#ccdfbf', wood_a: '#c6dcb8', wood_b: '#bcd5af', scrub_a: '#dce8cf', scrub_b: '#d5e5ca',
    sand: '#eee6ce', beach: '#f5eedb', pedestrian: '#efebe0', zoo: '#c6dcb8',
    hospital: '#f0e2e0', school: '#eee8d7', industrial: '#e9e6e2', aerodrome: '#e8e6e3', runway: '#fbfaf8', military: '#e9e6e2',
    other: '#ffffff', minor_service: '#ffffff', minor_a: '#ffffff', minor_b: '#ffffff', link: '#d4cbbf', major: '#c6bcae', highway: '#baad9e',
    minor_service_casing: '#e6e1d8', minor_casing: '#e6e1d8', link_casing: '#ccc1b3', major_casing_early: '#bdb1a2', major_casing_late: '#bdb1a2',
    highway_casing_early: '#b4a697', highway_casing_late: '#b4a697',
    bridges_minor: '#ffffff', bridges_link: '#d4cbbf', bridges_major: '#c6bcae', bridges_highway: '#baad9e',
    railway: '#beb9b0', boundaries: '#c9c3bb', buildings: '#e4dfd5',
    roads_label_minor: '#756e65', roads_label_major: '#645e56', roads_label_minor_halo: '#fffdf9', roads_label_major_halo: '#fffdf9',
    ocean_label: '#486e7f', subplace_label: '#70695f', subplace_label_halo: '#f5f3ee', city_label: '#4b473f', city_label_halo: '#fffdf9',
    address_label: '#79736a', address_label_halo: '#fffdf9',
    landcover: { grassland: '#dce8cf', barren: '#eee6ce', urban_area: '#edece5', farmland: '#e0e9d3', glacier: '#ffffff', scrub: '#d5e5ca', forest: '#c6dcb8' },
  },
  dark: {
    background: '#141c26', earth: '#141c26', water: '#23465a', pier: '#243342',
    park_a: '#243d39', park_b: '#28443f', wood_a: '#213a35', wood_b: '#26413b', scrub_a: '#253b38', scrub_b: '#273e39',
    sand: '#343332', beach: '#393735', pedestrian: '#24303f', zoo: '#243d39',
    hospital: '#3c303a', school: '#35363a', industrial: '#252e3a', aerodrome: '#252e3a', runway: '#344256', military: '#252e3a',
    other: '#334254', minor_service: '#334254', minor_a: '#39495b', minor_b: '#39495b', link: '#526071', major: '#5e6a7b', highway: '#757c85',
    minor_service_casing: '#1c2734', minor_casing: '#1c2734', link_casing: '#25303c', major_casing_early: '#25303c', major_casing_late: '#25303c',
    highway_casing_early: '#313e4e', highway_casing_late: '#313e4e',
    bridges_minor: '#39495b', bridges_link: '#526071', bridges_major: '#5e6a7b', bridges_highway: '#757c85',
    railway: '#495465', boundaries: '#525d6b', buildings: '#303d4d',
    roads_label_minor: '#b6c1cc', roads_label_major: '#e2e8ee', roads_label_minor_halo: '#141c26', roads_label_major_halo: '#141c26',
    ocean_label: '#97c9dc', subplace_label: '#bbc6d1', subplace_label_halo: '#141c26', city_label: '#f4f6f8', city_label_halo: '#141c26',
    address_label: '#acb9c5', address_label_halo: '#141c26',
    landcover: { grassland: '#253b38', barren: '#343332', urban_area: '#1b2531', farmland: '#273e39', glacier: '#42536a', scrub: '#253b38', forest: '#213a35' },
  },
}

// Үйлчилгээг тусдаа давхаргаар сонгодог тул суурь зургийн POI болон замын нэмэлт тэмдэглэгээг хасна.
const hiddenLayers = new Set(['pois', 'roads_shields', 'roads_oneway'])
export function baseLayers(appearance) {
  const name = flavorFor(appearance)
  const flavor = { ...namedFlavor(name), ...PALETTE[name] }
  const base = layers('protomaps', flavor, { lang: 'mn' }).filter(layer => !hiddenLayers.has(layer.id))
  for (const layer of base) {
    if (layer.id === 'buildings') {
      layer.paint['fill-opacity'] = ['interpolate', ['linear'], ['zoom'], 12.5, 0, 14, .45, 16, .9]
    }
    if (layer.id.startsWith('roads_labels_')) {
      layer.layout['symbol-spacing'] = 380
      layer.layout['text-field'] = ['coalesce', ['get', 'name:mn'], ['get', 'name'], ['get', 'name:en'], '']
    }
  }
  return base
}

export function protomapsStyle(appearance) {
  return {
    version: 8,
    glyphs: `${ASSETS}/fonts/{fontstack}/{range}.pbf`,
    sprite: spriteFor(appearance),
    sources: { protomaps: { type: 'vector', url: `pmtiles://${location.origin}${TILE_ARCHIVE}`, attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>' } },
    layers: baseLayers(appearance),
  }
}
