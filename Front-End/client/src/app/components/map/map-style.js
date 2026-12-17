import { layers, namedFlavor } from '@protomaps/basemaps'

// Улаанбаатарын Protomaps (OpenStreetMap) vector tile архив. Файл /tiles/ulaanbaatar.pmtiles дээр байрлана;
// dev орчинд файл байхгүй бол vite proxy Protomaps-ийн нийтийн build-ээс range request-ээр уншина.
export const TILE_ARCHIVE = '/tiles/ulaanbaatar.pmtiles'
const ASSETS = 'https://protomaps.github.io/basemaps-assets'

export const flavorFor = appearance => appearance === 'dark' ? 'dark' : 'light'
export const spriteFor = appearance => `${ASSETS}/sprites/v4/${flavorFor(appearance)}`

// Цэвэр боловч амьд палитр: тод тэнгэр цэнхэр ус, шинэхэн ногоон парк/ой, дулаан шаргал хурдны зам.
// Барилга, зам, шошго саарал-цагаан хэвээр тул өнгө нь зөвхөн утга бүхий элементүүд дээр төвлөрнө.
const PALETTE = {
  light: {
    background: '#f6f3ec', earth: '#f6f3ec', water: '#a8d5f2', pier: '#ece7da',
    park_a: '#cfe9bd', park_b: '#bfe1a9', wood_a: '#c4e4ae', wood_b: '#b2d996', scrub_a: '#d6ebc4', scrub_b: '#c9e4b3',
    sand: '#f5e9c8', beach: '#f7ebc9', pedestrian: '#efebe0', zoo: '#c4e4ae',
    hospital: '#f9dcdc', school: '#f7edc4', industrial: '#e9e6ee', aerodrome: '#e8e6ec', runway: '#fbfaf8', military: '#e9e6ee',
    other: '#ffffff', minor_service: '#ffffff', minor_a: '#ffffff', minor_b: '#ffffff', link: '#fff0c4', major: '#ffffff', highway: '#ffd47a',
    minor_service_casing: '#e6dfd0', minor_casing: '#e6dfd0', link_casing: '#ecd9a0', major_casing_early: '#ddd4bf', major_casing_late: '#ddd4bf',
    highway_casing_early: '#f0b44c', highway_casing_late: '#f0b44c',
    bridges_minor: '#ffffff', bridges_link: '#fff0c4', bridges_major: '#ffffff', bridges_highway: '#ffd47a',
    railway: '#b9c0d0', boundaries: '#c9c3dd', buildings: '#e7e0d2',
    roads_label_minor: '#7d8397', roads_label_major: '#5d647c', roads_label_minor_halo: '#ffffff', roads_label_major_halo: '#ffffff',
    ocean_label: '#2f7fbf', subplace_label: '#7d8397', subplace_label_halo: '#f6f3ec', city_label: '#25305a', city_label_halo: '#ffffff',
    address_label: '#a0a5b6', address_label_halo: '#ffffff',
    landcover: { grassland: 'rgba(214,236,196,1)', barren: 'rgba(245,238,216,1)', urban_area: 'rgba(240,237,229,1)', farmland: 'rgba(222,239,200,1)', glacier: 'rgba(255,255,255,1)', scrub: 'rgba(214,234,194,1)', forest: 'rgba(190,222,166,1)' },
  },
  dark: {
    // Шөнийн гэрэлтэй хот: гүн цэнхэр суурь дээр зам "гэрэлтэж", ус, парк ханасан өнгөтэй, шошго тод цагаан.
    background: '#0a0f1f', earth: '#101831', water: '#0b4f94', pier: '#1b2750',
    park_a: '#145238', park_b: '#1a6745', wood_a: '#16583d', wood_b: '#1d7048', scrub_a: '#17503b', scrub_b: '#1c6045',
    sand: '#2c2b3c', beach: '#312f40', pedestrian: '#1a2447', zoo: '#145238',
    hospital: '#46234a', school: '#34304f', industrial: '#18203f', aerodrome: '#18203f', runway: '#34426e', military: '#18203f',
    other: '#2a3868', minor_service: '#2a3868', minor_a: '#34447f', minor_b: '#34447f', link: '#cf8d3a', major: '#5272c4', highway: '#f4ae42',
    minor_service_casing: '#080c1a', minor_casing: '#080c1a', link_casing: '#080c1a', major_casing_early: '#080c1a', major_casing_late: '#080c1a',
    highway_casing_early: '#080c1a', highway_casing_late: '#080c1a',
    bridges_minor: '#34447f', bridges_link: '#cf8d3a', bridges_major: '#5272c4', bridges_highway: '#f4ae42',
    railway: '#4a5a95', boundaries: '#5563a0', buildings: '#202c58',
    roads_label_minor: '#a3b3e6', roads_label_major: '#cdd8fa', roads_label_minor_halo: '#0a0f1f', roads_label_major_halo: '#0a0f1f',
    ocean_label: '#86c8ff', subplace_label: '#a3b3e6', subplace_label_halo: '#0a0f1f', city_label: '#ffffff', city_label_halo: '#0a0f1f',
    address_label: '#7a89b8', address_label_halo: '#0a0f1f',
  },
}
// POI тэмдэгт нь ангилал бүрдээ өөр, тод боловч нүд сохлохгүй өнгөтэй (ногоон = байгаль, улаан = эмнэлэг/яаралтай, шар = үйлчилгээ гэх мэт).
const SOFT_POIS = { blue: '#3b82c4', green: '#2f9e5f', lapis: '#4f6bd8', pink: '#e0569a', red: '#e5534b', slategray: '#6b7a99', tangerine: '#f08a24', turquoise: '#14a5b5' }
const flavor = appearance => { const name = flavorFor(appearance); const base = namedFlavor(name); return { ...base, pois: { ...base.pois, ...SOFT_POIS }, ...PALETTE[name] } }
// Шошго Монгол нэрийг (name:mn) түрүүлж, байхгүй бол орон нутгийн нэрийг харуулна.
export const baseLayers = appearance => layers('protomaps', flavor(appearance), { lang: 'mn' })

export function protomapsStyle(appearance) {
  return {
    version: 8,
    glyphs: `${ASSETS}/fonts/{fontstack}/{range}.pbf`,
    sprite: spriteFor(appearance),
    sources: { protomaps: { type: 'vector', url: `pmtiles://${location.origin}${TILE_ARCHIVE}`, attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>' } },
    layers: baseLayers(appearance),
  }
}
