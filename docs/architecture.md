# Architecture and ownership

Paths below are relative to `frontend`, unless explicitly noted.

| Subsystem | Entry / files | Responsibility |
| --- | --- | --- |
| Public browser library | `src/library/index.js` | Named exports of framework, components, styles, theme defaults |
| Theme bootstrap | `src/library/theme.js` | Idempotent default style insertion; no persistence or polling |
| Reactive engine | `src/library/core/reactivity.js` | Signals, effects, microtask scheduling, scopes, resource cleanup |
| DOM helpers | `src/library/core/dom.js` | Query, listener, text binding, composed events |
| Element base | `src/library/core/element.js` | Shadow root, one-time render, reconnect-safe scoped setup |
| Native components | `src/library/components/index.js` and sibling implementation files | Custom element registration and reusable controls/cards |
| Shared component CSS | `src/library/design-system/components.css`, `src/library/components/styles.js` | Token consumption and shared constructable stylesheet |
| Token authority | `src/library/design-system/tokens.json`, `theme.js` | Default token metadata, modes, CSS generation, override validation |
| Typography | `src/library/design-system/tokens.css` | Typography classes only; no competing token declarations |
| Saved theme | `config/hamtry-theme.json` | Validated persisted override data; preserve user edits |
| Theme routes | `server/routes/theme-store.js` | GET/PUT theme, generated CSS, serialized atomic file writes |
| Live stylesheet loader | `public/hamtry-theme.js` | Poll saved CSS, retain last successful theme, notify page |
| Native homepage | `src/app/main.js`, `src/app/features/home/controller.js`, `src/app/features/home/home.css`, `src/app/state/`, `src/app/routing/`, `src/pages/index.html` | Consumer composition, hash navigation, local UX/state/data |
| Map | `src/pages/explore.html`, `src/app/main.js`, `src/app/features/map/` | MapLibre map, 2D imagery, extruded buildings and listing selection |
| Apartment map and photo tour | `src/app/features/map/organisms/apartment-map/`, `src/app/features/listings/organisms/`, `src/app/features/listings/media/media-store.js` | Product map, grouped phone photos and browser-local Blob storage |
| Component demo | `src/app/features/demo/entry.js`, `src/app/features/demo/`, `src/pages/components.html` | Isolated component/engine playground |
| 360 capture experiment | `src/pages/panorama.html`, `src/app/features/panorama/` | Guided 12-shot phone capture, on-device stitching (`stitch.js`), viewer and animated how-to (`guide.js`); not connected to listings |
| React integrations | `src/app/features/documents/`, `src/app/features/dashboard/` | Contract editor and analytics |
| Chat UI | `src/app/features/chat/` | Feature-scoped atoms, chat bubble, thread, composer, template and service |
| Discovery UI | `src/app/features/discovery/` | Swipe card and deck, gesture and greeting service |
| Tooling | `config/vite.config.js`, `jsconfig.json`, `config/eslint.config.js` | Alias resolution, four production page builds and shared lint rules |

## Dependency direction

Framework has no design-system/component/app imports. Components consume the
framework and shared design-system CSS. The public library aggregates these
browser APIs and theme helpers; component internals use relative lower-level
imports, not the public barrel, to avoid circular dependencies. Pages use
`@hamtry/library`. The native library must not import feature-specific React integrations.

`@hamtry/library` is configured in both Vite `resolve.alias` and `jsconfig.json`
`compilerOptions.paths`. Keep both mappings synchronized. The barrel is
browser-only: evaluating component modules requires `HTMLElement` and
`CSSStyleSheet`. Node engine tests import `reactivity.js` directly.

## Styling and theme data flow

`tokens.json` → `theme.js` → generated CSS variables → host → shadow descendants.
`components.css` consumes variables; one shared `CSSStyleSheet` is adopted by
component roots. Custom properties inherit across shadow boundaries; normal
page selectors do not directly style internal controls.

Default style insertion precedes the saved style. Persisted dimensions stay in
readable rem form; CSS generation converts them to `calc(var(--u) * n)` and
constrains the layout container. Breakpoint modes are base, tablet ≤64em,
mobile ≤40em. Do not reintroduce fixed declarations in `tokens.css` that fight
the generated live theme.

Editor edits are local drafts. Only explicit Save performs `PUT /api/theme`.
Reset is also a draft. Saved CSS is polled every two seconds by the independent
loader. Theme JSON's generated token summary is not an independent runtime
source; `theme.js` combines source defaults and parsed saved overrides.

The authoring routes are local and do not constitute a production authenticated
editing API. Theme saving does not sync Figma. Static-only hosting cannot write
the shared file. `HAMTRY_THEME_FILE` selects a persistent or isolated test file.

## Product boundary

Hamtry aims to be a Mongolian roommate/room marketplace. Product context says
room providers get an additional dashboard menu; seekers retain shared
navigation/profile features. These journeys use the Hono API and D1 for published listings and account data; see [homepage contract](homepage.md).
Build product behavior above the library rather than embedding account,
fetch, authorization, or routing logic in reusable controls.

---

## Монгол тайлбар: Архитектур: сан ба хуудасны ялгаа

**Хуудас сангаа импортолж хэрэглэнэ. Сан нь дизайн системийн токеноор
дүрслэлээ шийдэж, өөрийн framework-ээр төлөв ба lifecycle-аа удирдана.**

```mermaid
flowchart TD
  Tokens["Design system: tokens.json + theme.js"] --> Theme["Shared CSS variables"]
  Theme --> Components["14 native Web Components"]
  Framework["Signal + Effect + Scope + DOM helpers"] --> Components
  Components --> Library["@hamtry/library"]
  Library --> Pages["App pages: өгөгдөл, үйлдэл, navigation"]
  Editor["Тусдаа React editor"] -->|"Save changes"| Store["config/hamtry-theme.json"]
  Store -->|"/hamtry-theme.css"| Theme
```

## Дөрвөн үндсэн давхарга

| Давхарга | Хариуцах зүйл | Кодын байрлал |
| --- | --- | --- |
| Framework | Төлөв, өөрчлөлт дагах, DOM helper, нөөц цэвэрлэх | `frontend/src/library/core/` |
| Design system | Өнгө, typography, spacing, radius, responsive утга | `frontend/src/library/design-system/` |
| Components | Товч, талбар, tab, card-ийн DOM ба зан төлөв | `frontend/src/library/components/` |
| Public library | Дээрх боломжуудыг нэг import-оор гаргах | `frontend/src/library/index.js` |

Нүүрийн эхлэл `src/app/main.js`, page нь `src/app/features/home/controller.js` дотор байна.
[Нүүр ба scene-ийн заавар](homepage.md) бодит урсгалыг тайлбарлана. Энэ хуудас сангаас
импортлоод ямар текст, зураг, жишээ өгөгдөл үзүүлэхээ шийддэг.

## Сан өөрөө юу хийхгүй вэ?

Компонентын сан нь зарын API, хэрэглэгчийн session, navigation, төлбөрийн
логик мэдэхгүй. Жишээ нь card зүрхээ өөрчилж `hamtry-save` event гаргана.
Хуудас тэр event-ийг сонсоод backend-д хадгалах хүсэлт хийх эсэхээ шийднэ.
Нүүр дээрх save нь хөтөчийн localStorage-д хадгалагдана; backend хадгалалт биш.

`@hamtry/library` нь энэ checkout-ийн Vite alias ба jsconfig editor mapping.
Өөр repository-д `npm install @hamtry/library` гэж одоохондоо суулгах боломж
үүсгээгүй; package distribution тусдаа дараагийн ажил байна.

## Нэг өөрчлөлтийн зам

1. Хэрэглэгч товч дарна.
2. Listener `setCount(previous => previous + 1)` дуудна.
3. Signal шинэ утгаа шууд хадгална.
4. Түүнийг уншсан effect дараагийн microtask-д нэгтгэгдэн ажиллана.
5. `bindText()` зөвхөн шаардлагатай DOM node-ийн текстийг өөрчилнө.

Virtual DOM эсвэл компонент бүхэлдээ дахин render хийх систем байхгүй.
Browser native DOM дээр шаардлагатай өөрчлөлтийг хийнэ.

## Shadow DOM хаана байна вэ?

Сангийн 14 компонент `HamtryElement`-ээс удамшиж тус бүр shadow root үүсгэнэ.
Туршилтын хуудасны контейнер, React editor-ийн page DOM нь энгийн light DOM.
Ингэснээр page layout ердийн CSS-ээр, компонентын доторх layout өөрийн CSS-ээр
удирдагдана. Shadow DOM нь style тусгаарлалт болохоос нууцлалын хамгаалалт биш.

## Theme ба editor

Хуудас анхны токенуудаа `applyDefaultTheme()`-ээр авна.
`/hamtry-theme.js` module хадгалсан CSS-ийг хоёр секунд тутам шалгаж шинэчилнэ.
Editor дээрх draft бусад хуудаст хүрэхгүй; зөвхөн **Save changes** дарахад
server дээр хадгална. Design system ба компонентын сан хоёр editor-оос React
код импортлох шаардлагагүй.

## Atomic design

The UI is organized into atoms, molecules, organisms, templates and pages, with the existing core and design tokens kept separate. See [folder structure](folder-structure.md) for dependency rules.

### Account read cache

Screen-level read requests for search preferences, notification preferences/feed,
meetings, lease status, blocked users and demo escrow share an in-memory,
account-scoped 60-second cache in `shared/http/account-cache.js`. Concurrent
readers share a request; changing routes aborts the reader, not the shared fetch.
Logout clears the cache. Chat change events and successful writes invalidate
affected entries; saved preferences update their cached response. No account
data is persisted in browser storage by this cache.

Public listing searches use a separate bounded, 60-second snapshot cache
keyed by the canonical server query (including listing type, filters and page
size). Browse results only consume the snapshot for the active query; saved and
owned listings remain independent. Local listing mutations invalidate snapshots.

### Roommate matching

The optional roommate object on GET/PUT /api/v1/me/search-preferences stores
ageBand (self-reported group or null), ageBands (acceptable groups) and interests
(up to five preferred profile interests). Omitted roommate settings survive
ordinary search updates. Only the signed-in account can read its own groups.
When matching a room's viewers, an active age criterion, preferred interests
and the existing room-search fit each count once. Interest points equal the
fraction of requested interests present. Missing age or interests earn no
points and are labelled unknown. No active owner preferences retains prior
search ranking. The dashboard returns the top five distinct eligible viewers,
with match reasons instead of raw viewer age groups.
