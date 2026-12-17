# Explore entry and immersive map

`/explore.html` opens the shared `hamtry-home` shell at `#map`. The ordinary
homepage (`/`, `#rooms`) remains the room listing view; `#roommates`, `#saved`,
and `#dashboard` retain their existing behavior. The 3D navigation link selects
`#map` inside the same shell, preserving the header and guided search.

`hamtry-immersive-map` embeds `HamtryImmersiveExplore` beneath that header,
without its standalone sidebar/header. `listings` supplies validated filtered
coordinates; `selectedId` updates marker selection. It fills the remaining
viewport, exposes 3D/2D controls, and links previews to the
existing listing dialog. Initialization waits until the map becomes visible.
`#list` is an explicit room-list route. The classic procedural city is no longer
linked or selected by the Explore entry. No React/Swift runtime is added.

Reference: https://github.com/artembobkin/ImmersiveMap (MIT, Swift 6 + Metal,
Apple platforms only). This is a web adaptation of its globe/city/marker journey,
not the ImmersiveMap engine or a Swift port. No upstream source/assets are bundled.

The existing lazy `map-renderer.js` / MapLibre dependency provides OpenFreeMap
basemap, markers and attribution. A separate OpenFreeMap building vector source
is extruded using `render_height` / `render_min_height` at zoom 14+. Missing height
falls back to 6m for display; these heights are map metadata, not survey evidence.

Controls: 3D and 2D select the map mode. Room previews retain scoped Anime.js WAAPI entry (240ms) and exit (130ms), with reduced-motion handling.
Room buttons and markers share a preview with a link to the homepage detail route.
Fixtures and validated browser-local room publications are included; people without
coordinates are not placed on the map. Selecting a room preserves the current map mode.
Reduced motion skips camera flights. Map tile failures retain the keyboard-accessible
room list. A delayed-load message appears after 12 seconds. WebGL and remote tile
availability are required for map rendering; no API key or paid service was added.

Ownership: cleanup is installed before dynamic import; disconnected pages cannot
create maps. ResizeObserver, message timer, listeners, markers and MapLibre renderer
are removed on disconnect. MapLibre renders on demand; no independent RAF loop.
OpenStreetMap/OpenMapTiles/OpenFreeMap attribution remains visible in the map control.

Verified in Chromium: Ulaanbaatar building extrusion, globe switching, room selection
and preview link; lint/build pass. Mobile hardware, Safari/Firefox, terrain elevation,
custom landmark models and native ImmersiveMap features have not been accepted.

# Archived procedural-city implementation notes

- `/explore.html?view=classic` → `src/app/explore.js` → native `hamtry-explore`.
- Page: `src/app/pages/explore.js`, `explore.css`; renderer: `components/explore-scene.js`.
- Page uses HamtryElement, signals, owned listeners/effects, and existing button,
  switch, select, dialog, property-card and roommate-card components. No new runtime.
- Local warm palette is scoped to the Explore host; no saved theme file writes.
- Hashes `#city/{cafe,home,gallery}` and `#inside/{cafe,home,gallery}` support deep
  links and browser Back. Unknown hashes restore city/cafe.
- Choose a place → short car trip → arrival → entrance → interior. The trip can
  be skipped, cancelled with Escape, or replaced by choosing another destination.
  Reduced motion enters directly. Doors return to the city; lamps change lighting.
- Projected HTML labels and the control deck duplicate scene actions for keyboard
  and touch. Dialog uses the library's native focus trap/Escape/return focus.
- Café menu opens roommate fixtures; sofa/gallery art open room fixtures; bookshelf
  opens saved fixtures. Same `createAppState` store as `/`; explicit heart actions
  persist browser-local choices. Desk links to the existing provider dashboard,
  saving the local provider role only when the user follows that link.
- This is an illustrative neighbourhood, not real geography, cafés or addresses.
  There is no real user authentication, contact or shared listing backend here.

## GPU and lifecycle

Lazy renderer import begins on intersection. Cancellation is registered before
the import; disconnected instances cannot create a renderer. Reconnect replaces
the lost/disposed canvas and installs a new renderer with retained page signals.

Static and interactive geometry is batched by parent, material and action. There
are no model downloads, HDR environments, postprocessing or continuous idle
animations. Frame scheduling runs only during a trip; camera/UI updates draw on
demand. Trips suspend when the document or component is hidden. Shadow maps are
updated on scene changes, not camera-only changes.

Automatic mode caps pixel ratio at 1.5; canvases below 680 logical pixels or
Save-Data use 1 and disable shadows. Explicit low is 1/no shadows; high caps at 2.
Resize reapplies quality. One 1024² directional shadow map, low-segment geometry.
Disconnect cancels frames, disposes controls, marker/pointer listeners, textures,
geometries, materials, shadows and renderer, then loses the WebGL context.
Initialization errors release partial resources. Context loss retains HTML actions.

## Acceptance

Run the repository checks. Verify city/inside deep links, travel/skip/change
destination, Escape, Back, door/lamp, card save → shelf → homepage persistence,
settings, 320/390/768/1440 layout, low-quality mode, idle frame stability, removal
and reconnect, and fallback after context loss. Do not infer real-phone GPU
performance, Safari support or production acceptance from desktop browser checks.
# Impeccable Live development

The project-local Impeccable skill is in `.agents/skills/impeccable` at the
repository root. Run its launcher from `Front-End/client` with
`live --target explore.html`; use the Vite development page, not the built
preview. `DESIGN.md`, `.impeccable/design.json`, and `.impeccable/live/config.json`
in the client are the confirmed design record, component previews, and injection
configuration. The product record remains at the repository root.

Live requires an actively serviced `live-poll` in the same chat. Its picker
currently resolves Explore's Shadow DOM children to the `hamtry-explore` host;
use page Steer or direct scoped source edits for internal elements. Do not move
the native page out of Shadow DOM merely to satisfy this tool limitation.
Stop with `live-server stop`, which removes temporary HTML injections before a
production build. Runtime journals and helper state are gitignored. Never commit
the injected helper script or its token.

The embedded map exposes focusListing(id) during its connected lifecycle. It
queues a requested listing until map loading finishes, then selects its marker,
opens its preview and flies to the stored coordinates in the current mode. Reduced motion uses
a zero-duration camera move. The method is released on disconnect.

The flat mode is now “2D · Дагуул”: full-color Esri World Imagery raster tiles,
with Esri/imagery-provider attribution, no saturation filter and no building
extrusion. The raster layer is visible only in flat mode. Room selection and
embedded fit retain satellite mode. Imagery is fetched only when visible and
requires connectivity; room lists remain usable on tile failure.

3D city uses the light vector basemap with a theme `surface-base` background,
opaque, vertically shaded buildings and warm directional lighting. Unlisted
buildings use the stone-colored `--map-building-neutral` token, and listed buildings use `brand-primary`. These are extruded 
map footprints, not photogrammetry or satellite-textured building facades.

Map toolbar is limited to 3D and 2D.
Custom landmark facade work was reverted. Vector ground and shaded standard
extrusions remain; there is no globe or separate building toggle in this toolbar.

`components/listing-buildings.js` matches filtered listing coordinates against
loaded OpenFreeMap building Polygon/MultiPolygon footprints, excluding holes and
`hide_3d` features. All loaded footprints become separate GeoJSON features;
only containing footprints receive brand-primary colour;
unmatched coordinates retain markers without inventing a building association.
Duplicate tile geometries are collapsed; multiple listings share a footprint.
Merged MultiPolygon features are split into individual polygons before matching,
so unrelated buildings in the same vector feature keep their original colour.
Every building can be hovered independently, including buildings without listings.
Map hover uses the polygon feature id; marker hover/focus and selection use listing
ids. Both emphasize the relevant building with brand-accent-lime.
Feature-state colour interpolation lasts 180ms, retargets from the current value,
and settles immediately for reduced motion. No height distortion or idle RAF loop.
## Protomaps basemap (immersive map)

The immersive map (`style: 'protomaps'` in `createApartmentMap`) reads a Protomaps
(OpenStreetMap) PMTiles archive, not OpenFreeMap. `components/map-style.js` builds
the style from `@protomaps/basemaps` (`lang: 'mn'`: `name:mn` first, local name next)
and `pmtiles://` source `/tiles/ulaanbaatar.pmtiles`; `map-renderer.js` registers the
`pmtiles` protocol once. The apartment-map component still uses OpenFreeMap Positron.
Building footprints come from the `buildings` source layer (`height`, `min_height`);
`listing-buildings.js` falls back from `render_height` to `height`.

Tile file: `public/tiles/ulaanbaatar.pmtiles` is committed to the working tree (12 MB, extracted from build 20261216, bbox below, z0-15; first load measured 8.6 s with software GL vs about 25 s via proxy). Dev serves it if present, otherwise
`vite.config.js` proxies range requests to the public Protomaps planet build
(`/20261216.pmtiles`, slow: about 25 s to first load). Re-extract to refresh it:
`pmtiles extract https://build.protomaps.com/<YYYYMMDD>.pmtiles public/tiles/ulaanbaatar.pmtiles --bbox=106.70,47.75,107.15,48.05 --maxzoom=15`
(go-pmtiles CLI). Check its size: Workers static assets allow 25 MiB per file, so a
larger file belongs on R2 or a host with HTTP range requests. The planet build sends no CORS headers,
so the browser cannot read it directly. Attribution: © OpenStreetMap · Protomaps.

Building colours are a shared palette: unlisted buildings take pastel tones grouped
by height (cream, lilac, pale sky) and shift to deep blue as they approach a listing;
hover is `#0b2a6f`, selection baby blue. Dark mode uses an indigo ramp with `#b7ccff` hover.

`components/map-theme.js` (`createMapTheme(map)`) follows `data-appearance` on
`<html>` with a MutationObserver and swaps the Protomaps flavor (light/dark): it
re-applies each base layer's paint by id, calls `map.setSprite` and `map.setLight`,
then dispatches `hamtry-theme-change` so `listing-buildings.js` repaints.
MapLibre cannot extrude text; a duplicated offset label layer was tried and rejected
because the copy stays visible when collision hides the original label.

Click/tap opens the existing listing preview for listed buildings; unlisted
buildings do not invent a listing or open an empty preview. Markers retain keyboard access.
2D hides the building layer. Source/move listeners, theme listeners and pending
frames are released before the owned MapLibre instance is removed.

Visual language: one ink colour (`--brand-primary`) on neutral glass surfaces. Protomaps palette
(`map-style.js`) is near-monochrome with muted POIs; unlisted buildings are neutral grey by height,
listed buildings use a single blue accent (hover deeper, selected deepest). Toolbar is one pill
segment control; room preview, pins and MapLibre controls share the same border/shadow tokens.
`createMapTheme` sets `data-appearance` on the map container so CSS can invert MapLibre control icons in dark mode.

Mascot "Хам" (hamster, inline SVG, `.map-buddy`): bottom-right guide with a speech bubble (`aria-live=polite`).
It greets once after the map loads (if nothing is selected), reacts to a newly revealed room preview and to
3D/Дагуул switches, and cycles tips when clicked. Bubble timer is cleared in `onCleanup`; blink/hop/transition
respect reduced motion (hop goes through `createMotion`). Hidden on narrow screens while a preview is open.

Price pins carry a trait emoji (`listingEmoji` in `map-renderer.js`: pets 🐾, furnished 🛋️, Wi-Fi 📶, smoke-free 🚭, clean ✨, default 🏠), `aria-hidden`; the preview chips use the same mapping (duplicated in `immersive-explore.js` to keep MapLibre lazy). Hover/selected wiggle is on the inner span only, never on the marker element (MapLibre owns its transform), and is reduced-motion guarded.

Satellite (2D) mode: `createMapTheme().setSatellite(on)` overrides symbol layers to white text with a dark halo and softens road lines (opacity .7) so labels/POI stay legible over imagery; originals are saved and restored on leaving 2D.

3D buildings lift on hover/selection: `fill-extrusion-height`/`-base` add a LIFT expression driven by the `emphasis` feature-state (4–8.8m by height; unlisted buildings 40%). Transition is 380ms ease-out via the existing RAF tween; reduced motion applies it instantly.

Markers follow the lifted building: `createListingBuildings(..., { onLift })` reports the lift in metres per listing id; `createApartmentMap().setLift(id, m)` converts it to pixels (`m / (78271.5·cos(lat)/2^zoom) · sin(pitch)`) and calls `Marker.setOffset`, re-applied on zoom/pitch. It is an approximation of the perspective projection.

Zoomed-out performance: `listing-buildings.js` skips `refresh()` below `BUILDINGS_MIN_ZOOM` (14, same as the extrusion layer's `minzoom`; tile `buildings` start at z11 so unthrottled work was wasted), debounces `sourcedata`/`moveend` by 150ms, prefilters listings by ring bbox and uses `footprintsSignature` / `properties.key` (cheap ring fingerprint) instead of `JSON.stringify` of geometries. `createApartmentMap` accepts `minZoom`, `maxPitch`, `fadeDuration` (Explore passes 12 / 60 / 0) and, when a pitch is set, caps pitch to 25° below zoom 13 on `moveend`, restoring the last user/flyTo pitch when zooming back in.

Layer order: `hamtry-listing-buildings` is inserted before the first symbol layer so labels and POI icons are never painted under extruded buildings.

Service POIs (`components/map-services.js`): the Protomaps `pois` layer filters out hospital/clinic/pharmacy/bank/fuel and the sprite has no icons for them, so two symbol layers read `pois`: `hamtry-poi-major` (hospital from max(13, feature `min_zoom`), fuel from 15.5; collision-checked, `icon-padding` 8) and `hamtry-poi-minor` (clinic/doctors/dentist/pharmacy/bank z16+, small icons, priority clinic > pharmacy > bank). Each type has its own canvas badge (red cross, green cross, blue bank, orange pump) and label colour; images are re-added on `styleimagemissing`. Created/disposed with the map in `immersive-explore.js`.
