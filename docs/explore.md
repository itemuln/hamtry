# Explore entry and immersive map

`/explore.html` opens the shared `hamtry-home` shell at `#map`. The ordinary
homepage (`/`, `#rooms`) remains the room listing view; `#roommates`, `#saved`,
and `#dashboard` retain their existing behavior. The Map navigation link selects
`#map` inside the same shell, keeping the main navigation. The home search bar stays on the list page.

`hamtry-immersive-map` embeds `HamtryImmersiveExplore` beneath that header,
without its standalone sidebar/header. `listings` supplies validated filtered
coordinates; `selectedId` updates marker selection. It fills the remaining
viewport, exposes 3D/2D controls, and links previews to the
existing listing dialog. Initialization waits until the map becomes visible.
`#list` is an explicit room-list route. The retired procedural city has been removed. No React/Swift runtime is added.

Reference: https://github.com/artembobkin/ImmersiveMap (MIT, Swift 6 + Metal,
Apple platforms only). This is a web adaptation of its globe/city/marker journey,
not the ImmersiveMap engine or a Swift port. No upstream source/assets are bundled.

The shared MapLibre renderer loads a local Ulaanbaatar vector archive. Explore starts in
2D with muted roads, green parks, and Mongolian street names. Building footprints
fade in between zoom 12.5 and 16. The camera stays within the Ulaanbaatar archive bounds.
3D keeps the current center, tilts to 50° and zooms to at least 15.5 when activated.
Buildings rise gradually between zoom 13 and 16. The street map also labels local
landmarks such as Гандантэгчэнлин хийд and Улсын их дэлгүүр where supplied by the tiles.
Map offers 2D and 3D. Room filters use a separate signal for district,
monthly rent cap and conditions. They share the catalog API with list search.
The map filter resets independently of the home search.

## Map lifecycle and selection

The embedded map exposes focusListing(id) during its connected lifecycle. It
queues a requested listing until map loading finishes, then selects its marker,
opens its preview and flies to the stored coordinates in the current mode. Reduced motion uses
a zero-duration camera move. The method is released on disconnect.

The home controller passes saved status with each located listing. Price buttons show
monthly rent and a heart for saved listings. Overlapping buttons group by screen
position. Below zoom 15.5, activating a group zooms in. At closer zoom a list
lets users select individual rooms even at identical coordinates. A selected listing
takes priority within its group. The compact preview links to the full listing.

`listing-buildings.js` matches listing coordinates against individual polygons,
excluding holes. Unmatched listings retain their price buttons. Map resources,
observers and interaction listeners are disposed when the component disconnects.

## Protomaps basemap (immersive map)

The immersive map (`style: 'protomaps'` in `createApartmentMap`) reads a Protomaps
(OpenStreetMap) PMTiles archive, not OpenFreeMap. `organisms/apartment-map/map-style.js` builds
the style from `@protomaps/basemaps` (`lang: 'mn'`: `name:mn` first, local name next)
and `pmtiles://` source `/tiles/ulaanbaatar.pmtiles`; `map-renderer.js` registers the
`pmtiles` protocol once. The apartment-map component still uses OpenFreeMap Positron.
Building footprints come from the `buildings` source layer (`height`, `min_height`);
`listing-buildings.js` falls back from `render_height` to `height`.

Tile file: `public/tiles/ulaanbaatar.pmtiles` is committed to the working tree (12 MB, extracted from build 20261216, bbox below, z0-15; first load measured 8.6 s with software GL vs about 25 s via proxy). Dev serves it if present, otherwise
`config/vite.config.js` proxies range requests to the public Protomaps planet build
(`/20261216.pmtiles`, slow: about 25 s to first load). Re-extract to refresh it:
`pmtiles extract https://build.protomaps.com/<YYYYMMDD>.pmtiles public/tiles/ulaanbaatar.pmtiles --bbox=106.70,47.75,107.15,48.05 --maxzoom=15`
(go-pmtiles CLI). Check its size: Workers static assets allow 25 MiB per file, so a
larger file belongs on R2 or a host with HTTP range requests. The planet build sends no CORS headers,
so the browser cannot read it directly. Attribution: © OpenStreetMap · Protomaps.

`organisms/apartment-map/map-theme.js` (`createMapTheme(map)`) follows `data-appearance` on
`<html>` with a MutationObserver and swaps the Protomaps flavor (light/dark): it
re-applies each base layer's paint by id, calls `map.setLight`,
then dispatches `hamtry-theme-change` so `listing-buildings.js` repaints.
MapLibre cannot extrude text; a duplicated offset label layer was tried and rejected
because the copy stays visible when collision hides the original label.

Click/tap opens the existing listing preview for listed buildings; unlisted
buildings do not invent a listing or open an empty preview. Markers retain keyboard access.
2D hides building extrusions. Source/move listeners, theme listeners and pending
frames are released before the owned MapLibre instance is removed.

Hospitals and clinics, pharmacies, supermarkets and bus stops stay enabled at their supported zoom levels. Other layers are opt-in. The menu filters the local pois source by category and
zooms to the minimum level for that category when needed. Place names appear automatically when space allows.
Nearby categories are saved in the browser. Both panels stay open during map gestures and close from the toolbar or with Escape. Click the hamster for tips.

Listed 3D buildings lift on hover/selection: `fill-extrusion-height`/`-base` add a LIFT expression driven by the `emphasis` feature-state (4–8.8m by height). Transition is 380ms ease-out via the existing RAF tween; reduced motion applies it instantly.

Markers follow the lifted building: `createListingBuildings(..., { onLift })` reports the lift in metres per listing id; `createApartmentMap().setLift(id, m)` converts it to pixels (`m / (78271.5·cos(lat)/2^zoom) · sin(pitch)`) and calls `Marker.setOffset`, re-applied on zoom/pitch. It is an approximation of the perspective projection.

The city layer draws buildings directly from vector tiles. The listing overlay
queries 2D footprints only at visible listing positions after camera movement or
tile loading settles. Unlisted single polygons use native hover highlighting.
The map initializes when visible, fits known listings before the first frame
and uses local amenity icons without a remote sprite sheet.

Layer order: `hamtry-listing-buildings` is inserted before the first symbol layer so labels and POI icons are never painted under extruded buildings.

## Газрын зураг ашиглах

- **2D** горимд гудамж, сарын түрээсийн үнэ харагдана. Зүрхтэй тэмдэглэгээ нь хадгалсан зар эсвэл тийм зар агуулсан бүлэг.
- **3D** горимд ойртуулахад барилгууд өндрөөрөө ялгарна. Зартай барилга дээр дарж мэдээлэл үзнэ.
- **Өрөө шүүх** хэсгээс зурагтай жагсаалтаас дүүргээ сонгож, гулсуураар сарын дээд үнээ тохируулна. **Нөхцөлүүд** хэсгийн **+** товчийг дарж нөхцөл сонгоно.
- **Ойр орчим** хэсэгт эмнэлэг, эмийн сан, супермаркет, автобусны буудал байнга идэвхтэй. Зургийг ойртуулахад харагдана. Нэмэлт найман төрлийг тус тусад нь сонгоно.
- Давхардсан заруудыг дарж ойртуулна. Нэг байршилд хэд хэдэн зар байвал жагсаалтаас сонгоно. **Зарыг үзэх** холбоосоор дэлгэрэнгүй мэдээлэл рүү орно.

## Map loading and recovery

Transient MapLibre resource failures no longer cover a usable vector map with an error banner. Initial failures and unusable basemap data show a retry action while the listing panel remains available. Recovered vector tiles dismiss the warning. Retry disposes the old map and invalidates in-flight initialization before making a fresh instance.
