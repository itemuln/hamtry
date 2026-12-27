# Map and linked phone-photo tour contract

Implemented first version: ordinary phone photos grouped by named room. No generated
3D geometry, 360 panorama, reconstruction service or shared/public uploads. Hero is
illustrative only. Keep native JS, our signal engine, `@hamtry/library`, tokens,
separate React editor and Mongolian explanatory comments.

## App component contracts

All extend `HamtryElement` and own open Shadow DOM. Product components stay in
`src/app/features/listings/organisms`, not general-purpose library exports. `main.js` registers them.

- `hamtry-apartment-map`: `.listings` array `{id,title,price,location:[lng,lat]}`;
  `.selectedId` string; `.location` valid point or null. `pick-location` presence
  read on setup selects picker mode. Emits composed `hamtry-map-select {id}` and
  `hamtry-location-pick {location}`. `data-map-state`: idle/loading/ready/error.
  Uses lazy MapLibre with explicit Vite worker URL, OpenFreeMap Positron and native
  attribution. Price pins are native buttons; map labels/zoom help are Mongolian. IO starts loading; ResizeObserver
  resizes. Cleanup disposes markers/map/workers, timer and observers. Retry recreates
  renderer. Initial style-load/WebGL failure preserves cards and coordinate fields.
  First browse load fits available pins; filtered updates reuse markers and viewport.
- `hamtry-room-editor`: `.value` gives sanitized draft room metadata; `.records`
  gives prepared in-memory photo records `{id,blob,mapBlob,cover,caption}`; `.cover` first
  thumbnail; `.busy`; `.validate()` and `.reset()`. Maximum 6 rooms/12 total photos,
  each room named with >=1 photo. Native file inputs, JPG/PNG/WebP <=10 MB each.
  Serial preparation and pending state; late results ignored after disconnect.
- `hamtry-photo-tour`: `.rooms = [{id,name,photos:[{id,caption}]}]` resets selection
  to first room/photo. Set only when changing detail content, never on each save.
  Trusted internal fixture photos can use `src` and drafts can use `blob`; persisted photos cannot.
  Native room buttons and previous/next, arrow keys, pressed/disabled/alt/status.
  IndexedDB Blob lookup with cancellation; object URL revoked on effect cleanup.
  `data-tour-state`: idle/loading/ready/empty/missing. Missing photo has recovery text.

## Data and ownership

`#map` added to model routes; room search leads to map. Map/cards use identical
filters and only rooms are pins. Fixture locations are examples, not verified
addresses. Old/malformed metadata without valid coordinates cannot become pins.

`hamtry-demo-v1` localStorage schema stays version 1, but published metadata now
includes `location`, `cover` (bounded JPEG/WebP data URL only), `rooms`. `parseDemo`
whitelists fields, finite Mercator coordinates (lng +-180, lat +-85), caps room/
photo IDs/counts/text and discards persisted src/blob/external URLs. 20 local
listings max. `features/listings/media/media-store.js`: IndexedDB `hamtry-media-v1`, version 1,
`photos` keyPath id; entries `{id,blob,mapBlob}`; older records use the detail Blob for map previews. Photo preparation decodes once and generates each version directly from the bitmap: 1920px detail (.84), 960px map (.8), 720px cover (.78), without upscaling. Cover metadata remains capped at 400,000 characters, reducing to 540/360px if necessary. Native WebP is preferred; an on-demand WASM WebP encoder runs in the worker when native encoding is unavailable, followed by an explicit JPEG fallback. WebP preserves transparency; JPEG composites white. Originals
are untouched. No cross-origin or backend photo publication.

Publish validates native form + room editor, creates draft, previews using in-memory
full Blob. Confirm is guarded/disabled while pending: save all photos in one
IDB transaction -> update published/role -> explicit metadata persist. Metadata
failure restores state and deletes just-written photos; draft stays for retry.
Success resets form/editor/picker, clears filters, highlights the new pin and opens
map. Storage availability/quota failure must never claim a saved listing. Browser
storage is not guaranteed durable; closing during the two-store operation can leave
orphaned photos (backend lifecycle and garbage collection are later work).

Untrusted names/descriptions use textContent. Map worker and renderer load separately
from initial app and React; preserve attribution. User theme is unchanged. Avoid
adding Svelte/reactive frameworks or a fake photo-to-3D API.

## Validation and next work

Run `rtk npm test`, `rtk npm run lint`, `rtk npm run build` in client. Browser acceptance:
map ready/attribution, keyboard pin detail/Escape return, filters update pins/cards,
choose map point/manual fields, missing-room validation, multi-room file upload,
preview/edit/re-preview, confirm/reload/photo switching, local save, missing-media
and storage-quota failures, map failure/retry, mobile layout and cleanup/reconnect.
Use dedicated browser storage; never save themes against original theme JSON.

Next: inspect real Spring APIs and wire shared upload/listing/owner authorization,
image lifecycle/delete/retry and explicit precise-location publication choice. Real
3D requires guided overlapping captures and reconstruction/quality checks, then a
Three GLTF viewer. See [COLMAP](https://colmap.github.io/tutorial.html),
[Three GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html),
[MapLibre Map](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[OpenFreeMap setup](https://openfreemap.org/quick_start/).

## Verified 2026-10-11

- 18 Node framework/model/theme tests, ESLint, three-entry build and diff whitespace check.
- Chromium desktop/mobile widths 320/360/390/768/1440; live map/attribution, search
  synchronizes cards/pins, keyboard pin Enter/detail/Escape return.
- PNG/JPEG upload across 2 rooms/3 photos, missing-room validation, SVG rejection,
  preview/photo navigation/edit/re-preview/confirm/new pin/reload/decoded IDB photo.
- Save preserves room/photo state; desktop map cards use the exposed media part; keyboard focus remains usable at photo bounds.
- Simulated localStorage quota: listing/state rollback, just-written Blob removed,
  draft retry succeeds. Missing IDB photo has explicit feedback.
- Simulated map style network failure: error/card fallback and functional Retry;
  remove/reconnect cleans old canvas/controller and recreates the map. Simulated
  unavailable WebGL: list/detail and manual coordinates + photo preview still work.
- Production preview map/worker and keyboard pin verified; separate editor opens
  showcase/variable panel without Save; native component demo still renders.

Browser upload checks use existing sample assets, not actual apartment imagery. Map
style emits three upstream highway-shield filter warnings about null values; live
map renders. Forced network failure produces expected console request errors.
Build warns about lazy Three (~565 kB / 141 kB gzip) and MapLibre renderer
(~1134 kB / 296 kB gzip), plus separate ~508 kB worker. These are not initial app
bundles. Safari/Firefox, physical low-end devices, backend and deployed acceptance
are unverified. Theme file,
editor code and explicit Save authority were preserved; no push or deploy.

`hide-single-room-label` hides the room selector when fewer than two rooms are
present, and keeps only the photo counter in the caption. Multiple-room tours
still show their room names and navigation. Listing details opt into this mode.

The listing collage fills its media column. Above 40rem viewport width it shows
one full-width photo, two equal side-by-side photos, or one lead photo over two
smaller photos. On smaller viewports it shows the lead photo and photo count.
An empty listing shows only the empty-state message. The lightbox fits the
original photo within the viewport.

Details preserve the image proportions with a 70dvh/48rem maximum height; card and map thumbnails retain their landscape crops. See [workers-offline.md](workers-offline.md) for worker cancellation and service-worker boundaries.

---

## Монгол тайлбар: Газрын зураг ба өрөөний зурагтай аялал

Эхний хувилбарын зорилго: утсаар авсан энгийн зургуудыг өрөө бүрээр холбоод,
байрны байршлаас сонгож үздэг болгох. Энэ нь 360° panorama эсвэл бодит хэмжээс
бүхий 3D загвар биш. Нүүрний Three.js байшин нь зөвхөн жишээ зохиомж.

## Ашиглах дараалал

1. «Газрын зураг» цэсийг нээнэ. Үнэ бүхий цэг дээр дарахад дэлгэрэнгүй гарна.
2. Дүүрэг, төсөв, түлхүүр үгийн шүүлтүүр нь карт болон цэгүүдэд зэрэг үйлчилнэ.
3. «Өрөө нэмэх» → гарчиг, дүүрэг, сарын түрээсээ бөглөнө.
4. Газрын зураг дээр байрны цэгээ сонгох, чирэх эсвэл координат оруулах.
   Уртраг, өргөрөг хоёул хэрэгтэй; эхний цэгийг автоматаар батлахгүй.
5. Өрөөний нэр ба зураг нэмнэ. Өрөө бүрт дор хаяж нэг зураг хэрэгтэй.
   6 өрөө, нийт 12 зураг; JPG/PNG/WebP, файл бүр 10 MB хүртэл.
6. Тайлбар → урьдчилан харах → өрөө, зураг хооронд шилжиж шалгах → засах эсвэл хадгалах.
7. Хадгалсны дараа газрын зурагт шинэ цэг харагдана. Reload хийсэн ч зураг үлдэнэ.
   Зарын цэг/картыг нээгээд өрөөний товч, ←/→ эсвэл keyboard сум ашиглана.

Жишээ 4 байрны цэг нь бодит хаяг биш. Шинээр нэмсэн зар, зураг нь **энэ хөтөч,
энэ origin** дээр л хадгалагдана; бусдад нийтлэгдэхгүй. Browser data арилгах,
өөр порт/хөтөч ашиглахад хуучин зураг байхгүй болно. Газрын зураг интернеттэй
үед ажиллана; ачаалахгүй бол жагсаалт болон координат input-ууд үлдэнэ.

## Class-уудын үүрэг

| Class / файл (`frontend/src/app/`) | Үүрэг |
| --- | --- |
| `HamtryApartmentMap` / `components/apartment-map.js` | Shadow DOM, signal, lazy map module, event, resize/cleanup |
| `components/map-renderer.js` | MapLibre renderer, keyboard-д хүрэх native pin buttons, map click/drag |
| `HamtryRoomEditor` / `features/listings/organisms/room-editor/room-editor.js` | Өрөө нэмэх/хасах, нэрлэх, зураг сонгох, preview/validation |
| `HamtryPhotoTour` / `features/listings/organisms/photo-tour/photo-tour.js` | Өрөө ба зураг сонгох, Blob унших, алдааны тайлбар |
| `features/listings/media/media-store.js` | Зургийг JPEG болгох, IndexedDB transaction |
| `features/home/controller.js` | Компонентуудыг холбох, preview/confirm, route, metadata |

Эдгээр нь бүтээгдэхүүний composition тул `src/app/features/listings/organisms` дотор байна.
Ерөнхий input/button/dialog нь `@hamtry/library`-аас ирнэ. Бүгд native JavaScript,
манай signal engine; React editor тусдаа хэвээр. Өнгө, хэмжээ, focus төлөв нь
shared design system-ийн CSS variable-уудыг ашиглана. MapLibre-ийн base CSS нь
зөвхөн map-ийн Shadow DOM-д орно.

```js
const map = document.querySelector('hamtry-apartment-map')
map.listings = [{ id: 'example', title: 'Өрөө', price: 800000, location: [106.917, 47.918] }]
map.addEventListener('hamtry-map-select', event => {
  console.log(event.detail.id)
})
```

Map `location` үргэлж `[уртраг, өргөрөг]`. `pick-location` attribute нь owner-ийн
сонгох горим. `hamtry-location-pick` event-ийн `detail.location`-оос form бөглөнө.

## Хадгалалт ба lifecycle

Thumbnail (360 хүртэл), текст, өрөө/зургийн ID, координат нь localStorage-д.
1600 хүртэл хэмжээтэй JPEG Blob нь IndexedDB-ийн `hamtry-media-v1/photos` store-д.
Original файлыг өөрчлөхгүй; сервер рүү upload хийхгүй. Preview нь жижиг thumbnail.
Confirm эхлээд Blob-уудыг нэг transaction-аар бичиж, дараа нь metadata хадгална.
Metadata бичиж чадахгүй бол зарын state-ийг буцааж, саяын Blob-уудыг устгана.

Map салгахад observers, timer, markers, workers/WebGL renderer-ийг `map.remove()`
цэвэрлэнэ. Зураг солих болон tour салгахад Blob object URL-ийг revoke хийнэ;
хоцорсон async уншилт нь салсан component-д зураг тавихгүй.

## Дараагийн шат

Эхлээд Spring backend-ийн бодит listing/upload API, authentication, owner edit/delete,
зураг хадгалалт, хаяг нийтлэх зөвшөөрлийг нэг урсгал болгоно. Дараа нь хүсвэл guided
capture → reconstruction → шалгасан 3D model → Three.js viewer нэмнэ.
[COLMAP capture guidance](https://colmap.github.io/tutorial.html) нь олон өнцгийн
давхцалтай зураг шаардана. [Three GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
нь бэлэн model ачаалдаг. Three.js дангаараа дурын зургуудыг байрны загвар болгохгүй.
[MapLibre](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[OpenFreeMap](https://openfreemap.org/quick_start/) нь map-ийн лавлагаа.

Өрөөний дэлгэрэнгүйд зураг эхэнд харагдана. Зар үүсгэх маягтанд хороолол,
талбай, хэрэглээний зардал, барьцаа, байрны төрөл, тавилга, хамтрагчийн
сонголт болон байх хугацааг нэмж болно. Эдгээр нь тусдаа талбарт хадгалагдана;
тайлбар 1,500 тэмдэгтээс хэтрэхгүй байна.
Дэлгэрэнгүй хуудсанд зардал, барьцаа, хугацааг оруулсан бол тус тусад нь
мөрөөр харуулж, бусад тайлбарыг «Өрөөний тухай» хэсэгт харуулна.
Нүүх боломжтой өдөр болон оруулсан талбайг байрны мэдээллийн мөрөнд харуулна.

## Галерейн харагдац

Зураг том (3:2) харагдаж, дээр нь дугуй сум (hover/touch), баруун дээд буланд "1 / N" тоолуур, доор нь цэгүүд байна. Утсан дээр зүүн/баруун шудрахад зураг солигдоно.

## Зарын зургийн эвлүүлэг

Компьютер дээр эвлүүлэг зургийн баганыг бүтэн эзэлнэ. Нэг зураг дангаар, хоёр зураг зэрэгцэж, гурав болон түүнээс олон зурагтай бол нэг том зураг дээр, хоёр жижиг зураг доор харагдана. Зураг эсвэл «Бүх зургийг харах» товч дээр дарахад цомог нээгдэнэ. Зурагтай хоёр буюу түүнээс олон өрөө байвал «Зургийн аялал» хэсэгт өрөө бүрийн жижиг зураг гарна. Утсан дээр нүүр зураг болон «1 / N» тоолуур харагдана.

Дэлгэрэнгүй зарын зүрхээр зарыг хадгалж, зургийн доорх хайрцгаар боломжтой бол эзэн рүү
мессеж бичнэ. Демо болон өөрийн зар руу мессеж илгээх товч идэвхгүй байна.

Өрөөний карт хулганаар заахад доош сунахгүй. Нөхцөлийн дүрсүүд зураг дээр
харагдана; дүрсний утгыг дэлгэц уншигчид мөн уншина.
