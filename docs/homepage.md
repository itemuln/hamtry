# Homepage contract

See [backend](backend.md) for marketplace data, authentication and privacy.
Read [architecture](architecture.md) and [API contract](api-contract.md) first.

## Catalog performance

The grid requests 24 records per page and appends cards on pagination. The map
retains its separate 100-record limit. The first card gets priority and later
images load lazily. Search cancels stale requests. Reduced-motion preferences
disable entry and movement effects. Dashboard charts and policy content load
on demand. The production build excludes the component demo.

## Entry and ownership

- `/`: `src/pages/index.html` → `src/app/main.js` → `hamtry-home` (light DOM).
- Development only, `/components.html`: `src/app/features/demo/entry.js`, component test page, both original counters/forms/cards and chip/dialog consumers.
- `home.js` owns a Scope per connection; stable page DOM, disposed listeners/effects/timer on disconnect. Cards are keyed by ID and reused. Save does not rebuild an unchanged grid, preserving keyboard focus.
- `state/store.js` owns signals for route/filter/kind/saved/role/published. `features/search/model.js`, `routing/routes.js` and `state/persistence.js` own pure filter, route and restore rules respectively. Never put fixture/account/routing behavior in library controls.
- Field property writes inside an app effect are wrapped in `untrack`: field setters read internal signals and otherwise accidentally subscribe the page effect, overwriting live typing.

## Navigation and data

The first viewport is `hamtry-entrance`, a native HamtryElement with a signal-owned
`door` / `inside` state. It matches the user's cream, blue and red door reference.
`hamtry-door` is a registered library component: a keyboard button, left-hinged
panel, `hamtry-door-opening` and `hamtry-door-open` events, and `reset()`.
One activation opens the panel, then fades through black over 900ms. Reduced
motion uses a 100ms state change without the hinge movement. Timers and listeners
are disposed on disconnect; the entrance makes inactive sections hidden and inert.
The inside screen starts dark, offers room and roommate links, the existing 3D
city link, and a publish button. Its light toggle changes only this screen.
Return resets the door and restores keyboard focus. The homepage no longer mounts
an additional WebGL scene, repeated intro/provider sections, avatar creation, or
a separate mock matching dataset. Browse routes still use the existing store,
shared cards, forms, dialogs, saved choices and listing fixtures.

Browse routes update synchronously without full-page View Transition snapshots.
Anime.js WAAPI provides owned, finite surface/icon transitions, search panel
entrances, and visible card reflow/reveals. Shared dialogs animate entry and exit
while preserving native focus and Escape. There is no scroll hijacking. The skip
link focuses the results region or provider dashboard.

Hash routes: `#home`, `#map`, `#rooms`, `#roommates`, `#saved`, `#dashboard`,
`#listing/<id>`. Unknown routes fall back to home. Missing detail IDs go to rooms
with feedback in the detail page. The Буцах link returns to the originating browse or discovery route;
direct detail entry defaults to the appropriate browse list. Browser Back follows hash
history. Filters are in-memory and survive same-page detail navigation, not reload.
Saved page currently applies the shared filters to both listing kinds.

The marketplace card and detail view show the bundled hamster photograph and
the label «Зураг оруулаагүй» when a roommate listing has an empty image URL.
This presentation fallback uses the existing media dimensions and leaves the
listing data, room photos, and the shared card library API untouched.

Fixtures and their map coordinates are explicitly classroom examples. Browser-local
phone-photo tours, extended validated metadata and IndexedDB media are documented
in [photo tours](photo-tours.md). Role controls navigation only. Real authentication,
contact, shared publication and backend persistence are absent. Save uses explicit
UI actions; publish failure rolls back the new listing and media, retaining its draft.

## Visual direction

Original Hamtry content inspired by https://3destate.pl/en/ spatial presentation
and https://montempz.mn/ typography/navigation/section pacing. Token-derived warm
paper, brand dark/lime/pink, homepage-scoped Literata headings and Source Sans 3 body/controls. Fonts are self-hosted,
with only used weights and Latin/Cyrillic/Cyrillic-extended subsets. Controls use a
1rem floor; supporting metadata uses .9375rem. Overrides inherit into our Shadow
DOM components without changing saved shared theme values. Navigation collapses
at 60rem to accommodate readable labels. Page mixes surface/base with
white; it does not rewrite saved overrides. Do not replace authoritative theme
values merely to make a screenshot match defaults.

## Verified 2026-10-11

Node model/framework/theme tests, ESLint and three-entry production build.
Chromium: filter combination, live query and focus retention, empty/reset, modal
Escape, saved/reload, local role/post/preview/edit/validation/reload, untrusted text,
responsive widths 320/360/390/768/1440, scene pause/reduced motion/offscreen/reconnect, simulated hidden document/context loss,
simulated unavailable WebGL2.
Safari/Firefox, low-end physical-device performance, backend and production acceptance
remain unverified. Three's lazy bundle is approximately 565 kB minified / 141 kB gzip;
Vite emits the standard >500 kB chunk warning. No deploy/push or theme Save performed.
Additional map/upload/media verification and bundle sizes: [photo tour contract](photo-tours.md).

The accepted homepage hero places the interactive Three.js room first on desktop, with the headline beside it and centered room/roommate actions below. On phones the copy and actions precede the room; scene height and heading scale remain bounded. No image download or extra renderer is required.

Rooms and the map now share one navigation entry, “Өрөөнүүд.” Room results offer “Жагсаалт” and “Газрын зураг нээх”; both reuse the same filters and listings. The Rooms navigation stays current in either view.

Room browsing opens the room list first, with a map-icon tab to switch to a full-width map. Search filters are budget and a native “Нөхцөл” checkbox dropdown, shared with roommate browsing. Keyword and district search inputs are removed. Selected conditions use AND matching against known listing traits; pets use the existing pets flag. Map markers open inline details in the map results panel.

The search controls use a flat white band with thin horizontal rules. The native condition dropdown retains labeled checkboxes, outside-click dismissal, and Escape returning focus to its summary.

The selected view controls pair an “Өрөөнүүд” list tab with a compact map-icon tab labeled “Газрын зураг” for assistive technology and tooltips. Filters persist across both views. The map view does not render apartment cards alongside the map.

The redundant room/roommate category selector inside results is removed. The header and homepage choices navigate to those categories; the rooms list/map tabs remain.


## Search action and roommate steps

The expanded search action displays the live match count (`4 өрөө харах` or
`3 хамтрагч харах`); the compact scrolled state retains its icon and accessible
count label. Room search follows type → district → optional conditions → budget.
Roommate search offers conditions and a monthly budget cap. Districts are
specific to room search.


## Animation ownership

`createMotion` owns native animations through the component scope. The sticky
search changes its layout once at the scroll threshold, then transforms separate
background surfaces and icons for 480ms with a gentle ease-in/out curve. Search
steps enter in 620ms with a fade and 12px rise. Switching first exits the current
panel over 220ms, then reveals the requested panel. Panels use manual popovers
so native light-dismiss cannot bypass the exit; outside pointer presses and Escape
close through the same transition, and Escape restores trigger focus. The entry starts synchronously
after positioning, before the next paint; rapid requests cancel stale transitions.
Expanded values fade
in over 240ms after a 90ms delay.
Result-count updates take 220ms. Visible
result cards enter/reflow in 240–260ms with at most 100ms total stagger. Unchanged
saved-card grids do not replay. Only the first eight cards are inspected for
motion, and offscreen cards do not animate. No map canvas animation or continuous
RAF loop was added. Reduced motion and background tabs settle immediately;
reconnect/disconnect releases active animations and preference listeners.

At widths up to 40rem, the same primary navigation becomes a fixed bottom bar
(home, map, saved), with icon/label targets, active icon emphasis and
a saved-count badge. The existing dashboard is accessible through the profile flow. Content and the
full-height map reserve its height including the device safe-area inset; toasts
sit above it. Desktop navigation remains in the header.

Room/person selection commits its route, filters and responsive search layout as
one update after the outgoing type panel exits. A cancelled selection never
commits. The next panel is measured against the updated layout before entering.
Desktop result grids use four columns above 65rem, two at intermediate widths,
and one below 34rem. The three example people occupy three of the four slots.

The header “Зар нэмэх” button replaces “Өрөө санал болгох”. It uses the primary
navy color and opens a compact anchored popover beneath it, including on mobile.
Room posting continues into the existing browser-local form; the personal
introduction option remains disabled as “Тун удахгүй”. Native outside-click and
Escape dismissal remain available. No additional bottom-tab destination or
account flow is introduced. Conditions use distinct smoke-free, pet, furniture,
Wi-Fi, cleanliness and work-from-home SVG icons with unchanged filter values.

The conditions popup contains only the six icon-based preferences; its keyword
input is removed, and form submissions explicitly use an empty query. Primary
tabs share one decorative underline/highlight that moves in 300ms; tab content
does not animate. The indicator follows responsive geometry and reduced motion.

Listing details open on a dedicated #listing/<id> route, with the result grid hidden. Clicking card media/body or its title link opens it; save controls stay separate. The Буцах link returns to the originating list or discovery route. Room photo tours, person portraits,
price, area/profession, move-in date, icon-based traits and sample owner identity
are shown together. Example owners are fixtures, not authenticated accounts.
Conditions omit the optional-step hint, visible fieldset legend and skip button;
the fieldset retains its accessible label and six selectable preferences.

The dedicated detail view does not expand listing cards. Single-room photo labels
are suppressed in details, while multiple-room navigation remains available.
Monthly rent/budget sits below the owner row in the main text body. “Мессеж бичих”
is a non-interactive concept label. Located listings expose “Газрын зураг дээр харах”,
which switches to #map and calls the embedded map's focusListing(id); this selects
the listing and flies to its coordinates in 3D, including after a cold map load.
People without coordinates do not show a location action.

Card titles now occupy the reusable card's `heading` slot and are native detail
links; the separate “Дэлгэрэнгүй үзэх” row is removed. Title links retain keyboard
access, expanded state and focus return. Card images have a 240ms hover zoom and
a subtle pressed fade, disabled by reduced motion. The location popup no longer
contains the redundant add-room action.
A burger button between add-listing and profile opens a small header popover.
Notifications, safe living and help are disabled upcoming concepts. The working
“Харанхуй горим” switch stores light/dark in `hamtry:appearance`; startup restores
it before mounting the app. The shared dark palette applies at the app document root, including
shadow-component tokens; it does not overwrite the theme editor's saved CSS.

Expanded placement is calculated from each result's original index and current
grid column count. Its CSS order puts it at the beginning of its original row;
other cards retain their baseline order. Switching repeatedly within that row
therefore does not create additional partial rows above the expanded card.
Resize and filtering recompute placement. Collapse restores the baseline order.
Detail content keeps identity, price, location, facts and traits visible; long
descriptions show their first sentence and retain all remaining text in a native
“Дэлгэрэнгүй тайлбар” disclosure. The owner/demo copy and save label are shorter,
and the demo note follows the main actions. No source description is discarded.

Detail controls now use an icon-only primary close action, a non-interactive
message icon, money icon plus price and /сар, and a Map action. Full descriptions
are visible without a disclosure; the requested opening sentence, owner role
subtitle and demo/photo explanatory notes have been removed. Original-row
placement and opacity transitions remain unchanged.
The date fact is a `hamtry-move-in-picker` button. It opens an anchored calendar
with the listing's availability as its minimum date; earlier dates and previous
months are disabled. Month navigation, keyboard day navigation and local selection
work. Selection does not create a booking or account. Hover feedback is restricted
to enabled actions and respects reduced motion.

App styling consumes shared UI tokens rather than repeating spacing, radii,
shadows or palette values. The prior page-level dark block is removed; the
appearance switch now sets its data attribute and CSS owns color-scheme. The
dashboard message surface follows surface-elevated instead of fixed white.
Overridden duplicate declarations, retired detail selectors and the unused map
menu CSS keyframe are removed without changing animation ownership.

### Map property preview

Selecting a map marker opens an inline overlay with the listing photo, title, location, monthly price, size, available date, traits, full description and owner when supplied. The redundant listing-details link is removed. The token-styled panel scrolls within the map, enters in 380 ms and exits in 200 ms through the shared motion lifecycle; reduced motion is handled by createMotion. Closing returns focus to the marker.

Room cards use the native `compact-preview` attribute: title, location and price remain visible; hover/focus reveals supporting metadata below through a 300 ms grid-row transition. Collapsed cards align to the grid row start. Expanded detail content remains visible and interactive; no pointer-events suppression is applied.

Inline selection cancels the previous card fade before switching, fades only detail content, and clamps scroll anchoring below the sticky search dock so a selected room cannot open above the visible area.

Marketplace and dashboard render backend records or empty states only. No sample people, messages, meetings, view metrics, listings, fake owners, or fixture-photo fallback are shipped. Backend failure does not publish browser-only listings. Search districts and authored map destinations remain configuration.
Dashboard navigation uses the same compact workspace rail language as profile/chat. Its rail links to `#dashboard`, `#dashboard/documents`, `#chat`, `#calendar`, `#notifications`, and `#profile`; `updateDashboard` owns the active dashboard/document link. The profile/chat/calendar rail also links to `#dashboard/documents` with the label “Гэрээ, баримт бичиг”. The existing listing, request, meeting, analytics and document actions remain in the content area.
The dashboard header uses the homepage wordmark and returns to `#rooms`. The dashboard booking calendar and development Selfie panel are absent. Upcoming accepted meetings still render; the link goes to the standalone calendar. Profile and notifications remain in the rail, not the header.

### Contract document deletion

Analytics renders daily views, saves and inquiries with a Recharts line chart and retains the daily table. The chart is unmounted when data is cleared or the dashboard is destroyed.

The documents section uploads DOCX files to the existing private R2 bucket under `contracts/`, with owner-scoped metadata in the D1 `contract_documents` table and opens editing with the key panel in a dialog. Each file row has a delete icon with dialog confirmation. Deletion waits for an in-flight autosave and closes the editor when deleting the current document.

Chat reuses its conversation list and up to twelve recent message pages in memory within the current tab, refreshing from the API after display. The current or most recent conversation can warm its cache while chat is closed. A pending message appears immediately and is reconciled with the POST response. Account changes and authorization errors clear private chat state. A full reload starts with an empty cache.

The chat composer's **Гэрээ** action opens a dialog listing the signed-in user's saved DOCX files. Selecting a saved file or a DOCX from the device fills the template for the selected conversation. It maps `{owner.name}`, `{tenant.name}`, `{listing.title}`, and the legacy `{name}` (tenant) using the chat's existing name visibility rule. It previews the filled contract, downloads an image-based PDF directly in the browser, and reports unresolved keys. The stored DOCX is unchanged.

The key panel lists `name`, `living_conditions`, and detected or previously saved keys. Selecting a key inserts its placeholder at the editor cursor. PDF export keeps placeholders intact; existing saved values are not applied.
The editor groups save, signature and PDF actions under the “Үйлдэл” dropdown.
The editor can turn a pointer-drawn signature into a transparent PNG and insert it at the current DOCX selection with the editor's image command. Autosave persists the signed DOCX; PDF export includes the image. This is a visible signature image, not a cryptographic PDF signature or a remote signing workflow.


## Mobile category browsing and search

At widths up to 40rem, the sticky browse header exposes `#rooms` and
`#roommates` as category links and opens a native search dialog. The dialog
keeps edits in its form until submission. Rooms have district, max monthly
price, and condition steps. Each step uses a tile grid with searchable
districts and illustrated category and district icons. Roommates use the budget and
condition steps. Panel and accordion motion respect reduced-motion settings. Both flows use
the same filter state and option definitions as desktop. Submitting shows the
selected category's listing results. Closing discards the current draft.

### Districts and monthly budget

Room search offers all nine districts, with shared illustrations on desktop and
one option per row on mobile. Both room and roommate searches use the monthly
budget slider. The rightmost stop clears the price cap.

Room detail and creation: the detail view places the photo tour above the listing
information on desktop and mobile. The creation form groups basic information,
location, photos and living conditions. Area and size use the existing API fields;
bills, deposit, property type, furnishing, preferred gender and stay length are
stored as separate optional listing fields. Description remains limited to 1,500
characters. Legacy descriptions with labeled bills, deposit or stay-length lines
remain readable as fact rows when the corresponding structured field is empty.
The details table also displays the available date and any supplied size in a
separate property-facts group; the move-in date picker remains available below.

## Room detail visual refresh

`hamtry-photo-tour` template changed: `.navigation` (prev/next only), `.caption` and `.dots` now live inside `.viewport` as overlays; touch swipe calls `step()`. Detail panel styling is the last block in `home.css` (white surface, price row, card-style terms grid, sticky actions). No API change.

`hamtry-photo-tour` now renders `.mosaic` (max 5 tiles), `.photo-tour` room cards (only when 2+ rooms have photos) and a native `<dialog class="lightbox">` holding the previous carousel. `renderDetail` puts `.detail-head` (h3 + `.detail-share`/`.detail-save`) above `.detail-layout`; the save button moved there and carries `data-saved`. Under 48rem `.detail-head` is `display:contents` so the h3 becomes the rounded sheet below the full-bleed gallery.

## Chat draft from saved listing

Clicking a saved listing without a chat (or the detail message button) calls `openDraft` in `features/chat/controller.js`: header, empty thread and the composer show immediately and the input is focused. `POST /api/v1/chats` (idempotent per listing/seeker) runs on the first submit, then the message is sent. `draftListing` blocks `sync()` from selecting another chat. If the listing is not in catalog/remoteSaved, the old create-first path is used.

The listing detail contact box follows scrolling below the gallery. The header heart saves the listing; the box messaging button uses the existing chat action and
is disabled for demo, own, and non-remote listings. Preview has no action box.

Opening a listing places its expanded card before all search results; closing it
restores its original result order, including when opened from a later row.

### Room listing form

The publish dialog uses `pages/room-wizard.js` and `room-wizard.css`. Keep the existing form and Web Components mounted between steps. Validate the current panel before advancing, then all applicable panels before preview. The overview lets users revisit steps. Existing listings open in the overview and retain their photos. Only the preview buttons save or publish. The separate seeker form has its own submit handler.

Өрөөний дэлгэрэнгүйд зураг, нөхцөл, үнийг бүлэглэнэ. Газрын зургийг эхний ачааллын дараа сул үед бэлдэнэ. Аюулгүй байдлын явц баталгаажсан алхам бүрд 20%-аар нэмэгдэнэ.

On account load, prompt once per session if GET /api/v1/me/search-preferences returns null.
A saved preference record counts as completion. Do not create one from an ordinary search before onboarding.
The seeker and room forms share room-wizard.js. The seeker form reviews five answers before publication.
Both workspace rails use workspace-rail.js to dismiss hover expansion on navigation.

## Room negotiation

Chat owns the price prompt, terms and contract cards in `frontend/src/app/features/chat/organisms/agreements/`. Reuse `chat/atoms/decision-button/decision.js` for accept and decline. Profile and dashboard link to `#escrow`. Account screens live in `pages/account/`, advertiser tools in `pages/dashboard/` and map components in `components/organisms/map/`.

Apply D1 migration 0018 before using the negotiation routes. In `backend/api/src/features/chat/agreements.js`, only the other participant can accept a proposal. Accepted terms are the source of the contract. Both members need three active checks out of five (60%) to access the draft or fill it. Each fills their own name after identity sharing. Completion creates one demo entry for a positive deposit. No funds move and no signature is issued.

Keep the existing #dashboard/documents URL mapped to the documents panel in the profile workspace. Initialize the document editor once in the chat shell. Security rows use the existing account settings and camera flow. A completed check replaces its action with a labeled checkmark. Passkey management stays available independently.

The viewer matches panel displays its empty state after a successful response with zero matches.

The dashboard matches and owned listings use the same centered card carousel. It supports touch scrolling, previous and next controls, and reduced motion. The owned listings section uses the existing filters and listing actions.

Owned listings reuse the public property and roommate card renderer. Their detail route can load a non-public listing from the signed-in account's owned listings. The dashboard chat total counts conversations, and new requests count pending seeker-initiated conversations for the listing owner. Changing the analytics listing reloads its report immediately.

Dashboard analytics and viewer matches share two equal columns from 56rem, and stack below that width. Viewer cards are square. The owned listing carousel has a narrower maximum width and a capped media height.

## Хайлт ба хуудасны байрлал

Footer links use /policy.html#privacy and /policy.html#terms. Keep legacy #policy and #policy-terms redirects. Clear resets filters while preserving listing kind. Reserve space before listing requests finish, keep responsive placeholders aligned to the grid and exclude chat and map from the list minimum height.

The security meter uses /api/v1/me verification.liveness, verification.dan and verification.passkey plus phoneVerified and emailVerified. Refresh checks in the background and clear the snapshot on account changes. Agreement eligibility remains server-side.

Баталгаажсан шалгууруудыг явцын зурвас болон жагсаалтын эхэнд харуулна. Бүлэг тус бүрд анхны дарааллыг хадгална.

### Discovery
The Сонголт link beside desktop and mobile search opens #discover; the deck switches kinds via two icon-only buttons. Roommate discovery requires an owned, non-demo published room. If absent, show the room publication prompt and open the existing wizard (or sign-in for guests). The discovery controller returns DISCOVERY_ROOM_REQUIRED if the sender lacks a published room when contacting a roommate listing. The #discover tab mounts hamtry-discovery. The two listing kinds share catalog filters and pagination. Exclude self-owned and demo listings. Right swipe and the heart both call POST /api/v1/chats/discovery with { listingId }. The authenticated controller applies existing chat verification and rate limits. The service reuses the listing conversation and the unique per-sender message key to deliver one Hi across retries. The response includes chatId and created. Only skips can be undone. Private bookmarks and identity sharing remain separate. No new D1 table is required.

The home shell lives in features/home; catalog and listing UI live in features/listings, and search UI lives in features/search. Chat markup, conversations, requests, messages and contracts live in features/chat. Read session properties at event time so account and thread changes take effect.

The macOS launcher Start-Hamtry.command runs the usual local API, D1 migrations and Vite with HAMTRY_SKIP_LIVENESS=1. This skips starting the Python model only. Both launch paths wait for the local Worker to identify itself as hamtry-api and return ready on 127.0.0.1:8787. Progress is logged every ten seconds until readiness, interruption or process exit. Local guest data initializes on the first listings GET, outside the health check.

---

## Монгол тайлбар: Нүүр хуудас хэрхэн ажилладаг вэ?

`/` дээрх Hamtry нь манай JavaScript framework, native Web Components,
shared design system ашигласан интерактив хичээлийн хувилбар. `/components.html`
дээр компонент бүрийг шалгана. Хуучин тусдаа theme editor-ийг устгасан.

## Хэрэглэгчийн зам

| Үйлдэл | Үр дүн |
| --- | --- |
| Хаалгыг тогшоод орох | Хаалга нээгдэж, харанхуй дараагийн дэлгэц гарна |
| Өрөөгөө олох / Хүнээ олох | Өрөө эсвэл хамтрагчийн жагсаалт |
| Гэрэл асаах / унтраах | Дараагийн дэлгэцийн гэрэлтүүлэг солигдоно |
| Хот дундуур аялах | Тусдаа 3D хот нээгдэнэ |
| Төсөв, нөхцөл сонгох | Шууд өөрчлөгдөх үр дүн, хоосон үед цэвэрлэх |
| Карт → Дэлгэрэнгүй → Буцах | Тусдаа дэлгэрэнгүй хуудас нээгдэж, өмнөх жагсаалт эсвэл Сонголт руу буцна |
| Картын зүрх / detail-ийн хадгалах товч | Хадгалсан сонголт; reload хийсэн ч энэ хөтөчид үлдэнэ |
| Миний орон зай → өрөө санал болгох | Миний зарууд цэс, local demo dashboard |
| Өрөө нэмэх → мэдээлэл → preview → засах / хадгалах | Байршил ба өөрийн зургуудтай энэ хөтөчийн зар |

Эдгээр нь бодит бүртгэл, эрхийн шалгалт, зар нийтлэх API биш. [Газрын зураг, зураг нэмэх гарын авлага](photo-tours.md)-ыг уншаарай. Холбоо барих,
чат, захиалга, төлбөр холбогдоогүй. Жишээ заруудыг бодит хүн/байр эсвэл
баталгаажуулалт гэж тооцохгүй. Өөрийн туршилтын зар 20 хүртэл байна.

## Файлуудын үүрэг

- `src/app/features/home/controller.js`: light DOM page, navigation, form, card composition.
- `src/app/features/home/home.css`: responsive page layout, токеноос гаргасан palette.
- `src/app/state/store.js`: filter, route, save, demo role, local зарын signal.
- `src/app/features/search/model.js`: хайлтын цэвэр функц.
- `src/app/routing/routes.js`: hash route.
- `src/app/state/persistence.js`: local data validation.
- `src/app/features/search/options.js`: хайлтын сонголтууд.

`HamtryHome` light DOM хэрэглэдэг тул page layout ердийн CSS-ээр ажиллана.
Товч, input, card, chip, dialog нь сангаас импортлосон Shadow DOM компонентууд.
Hero мөн Shadow DOM-той, гэхдээ Hamtry app-д зориулсан тул сан руу ороогүй.

Нүүр хуудас `hamtry-entrance`, сангийн `hamtry-door` компонентоос бүрдэнэ.
Хаалгыг Enter / Space-аар нээж болно. Хөдөлгөөн багасгах тохиргоотой үед
хаалганы эргэлтийг алгасана. Дараах hero scene нь нүүр дээр ачаалагдахгүй,
тусдаа ашиглаж болох өмнөх компонентын жишээ юм.

## Design system ба reference

Өнгө нь `brand/primary`, `brand/accent-lime`, `brand/accent-pink`, `surface/base`
зэрэг shared token-оос гарна. Page-ийн цайвар гадаргуу `surface/base` ба цагааны
холимог; editor-ийн хадгалсан theme file-д өөрчлөлт бичихгүй. Display typography
нь `--font-display` Manrope, бусад UI нь Inter. Manrope-ийн Cyrillic font ачаална.

[3D Estate](https://3destate.pl/en/)-ийн орон зайгаар танилцуулах санаа,
[Montempz](https://montempz.mn/)-ийн том Монгол typography, compact navigation,
цайвар/бараан section-ийн хэмнэлийг Hamtry-ийн өөрийн агуулгад ашигласан.
Зураг, текст, кодыг хуулбарлаагүй; apartment нь процедур geometry.

[Three.js renderer](https://threejs.org/docs/pages/WebGLRenderer.html),
[Raycaster](https://threejs.org/docs/pages/Raycaster.html),
[resource disposal](https://threejs.org/manual/pages/how-to-dispose-of-objects.html),
[reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
нь implementation-ийн үндсэн лавлагаа.

## Нүүр хуудасны уншигдах хэмжээ

Нүүр хуудсанд Literata гарчиг, Source Sans 3 тайлбар ба удирдлага хэрэглэнэ.
Фонтыг дотоодоос ачаалж, монгол үсгийг Cyrillic-extended багцаар харуулна.
Товч, талбарын текст 1rem, нэмэлт мэдээлэл .9375rem-ээс багагүй.
Хадгалсан дизайн системийн theme-д өөрчлөлт орохгүй.

Нүүр хуудасны 3D өрөөнөөс хөвөх тайлбар, гурван хэсгийн сонголт, доод
зааврыг хассан. Өрөөг чирж эргүүлэх болон хөдөлгөөн түр зогсоох боломж хэвээр.

«Газрын зургаас харах» товч газрын зургийн дүрстэй бөгөөд өрөөнүүдийн
газрын зурагт шууд шилжинэ.

Нүүр хуудасны том өрөөний дүрсийг дарахад шүүлтүүргүй өрөөнүүдийг шууд
үзнэ. Хүний дүрсийг дарахад байршил, сарын төсөв сонгох талбарууд гарч,
тэдгээрээр хамтрагч хайх боломжтой.

Өрөө болон хамтрагчийн хоёр сонголт дэлгэцийн голд байрлана.

## Хот, хаалга, тавилгын санаа

Нүүр хуудасны давхардсан зарын хэсгийг Hamtry-ийн ертөнцийн танилцуулгаар
сольсон. Танилцуулгын хаалга 3D өрөөнд, «Хотыг тойрох» товч 3D хотод орно.
Чийдэн зөвхөн танилцуулгын хэсгийн гэрлийг солино. Өрөө, газрын зураг,
хамтрагчийн хайлтын хуудас болон хадгалсан сонголтууд хэвээр ажиллана.

The accepted homepage hero places the interactive Three.js room first on desktop, with the headline beside it and centered room/roommate actions below. On phones the copy and actions precede the room; scene height and heading scale remain bounded. No image download or extra renderer is required.

Rooms and the map now share one navigation entry, “Өрөөнүүд.” Room results offer “Жагсаалт” and “Газрын зураг нээх”; both reuse the same filters and listings. The Rooms navigation stays current in either view.

Room browsing opens the room list first, with a map-icon tab to switch to a full-width map. Search filters are budget and a native “Нөхцөл” checkbox dropdown, shared with roommate browsing. Keyword and district search inputs are removed. Selected conditions use AND matching against known listing traits; pets use the existing pets flag. Map markers still open detail dialogs.

The search controls use a flat white band with thin horizontal rules. The native condition dropdown retains labeled checkboxes, outside-click dismissal, and Escape returning focus to its summary.

The selected view controls pair an “Өрөөнүүд” list tab with a compact map-icon tab labeled “Газрын зураг” for assistive technology and tooltips. Filters persist across both views. The map view does not render apartment cards alongside the map.

The redundant room/roommate category selector inside results is removed. The header and homepage choices navigate to those categories; the rooms list/map tabs remain.

Дэлгэрэнгүй нь modal биш: сонгосон карт grid-ийн өргөнд дэлгэгдэнэ. Зураг,
үнэ/төсөв, талбай/мэргэжил, нүүх хугацаа, нөхцөл болон жишээ эзний мэдээлэл
харагдана. Эзний нэр нь хичээлийн fixture; бодит бүртгэлтэй холбогдоогүй.
Нөхцөлийн popup нь зургаан icon-той сонголт, цэвэрлэх ба үргэлжлүүлэх товчтой.

Картын дэлгэрэнгүй нь хэмжээгээ сунгаж хөдөлгөхгүй, fade-ээр солигдоно. Үнэ нь
эзний мэдээллийн доор байна. “Мессеж бичих” нь дарагдахгүй concept текст.
“Газрын зураг дээр харах” нь байршилтай зарыг 3D tab дээр сонгож, тухайн цэгт очно.

Картын гарчиг нь дэлгэрэнгүйг нээх keyboard-д ашиглах link болсон; тусдаа
“Дэлгэрэнгүй үзэх” мөргүй. Header-ийн цэс нь өнгөний light/dark сонголтыг энэ
хөтөчид хадгална. Бусад цэсийн сонголтууд “Тун удахгүй” concept байна.

Дэлгэсэн карт анхны мөрийн эхэнд байрлана. Нэг мөрийн өөр картыг дарахад
дэлгэрэнгүй нь дараагийн мөр рүү шилжиж хуримтлагдахгүй. Үнэ, байршил, эзэн,
талбай, нүүх хугацаа, нөхцөл шууд харагдана; урт тайлбарын үлдсэн хэсэг
“Дэлгэрэнгүй тайлбар”-аар нээгдэнэ. Бүтэн мэдээлэл хадгалагдана.

Дэлгэрэнгүй тайлбар дахин бүтнээрээ шууд харагдана. Хаах, мессеж, үнэ, Map
удирдлага icon-той болсон. Нүүх өдөр нь calendar товч: зарын өдрөөс өмнөх
сонголтууд хаалттай; сар солих, өдрөө сонгох, keyboard arrow-оор шилжих боломжтой.
Энэ нь хуудасны доторх өдөр сонголт бөгөөд захиалга үүсгэхгүй.

## Утаснаас хайх

«Өрөө» эсвэл «Өрөөний хамтрагч»-ийг дарахад тухайн төрлийн жагсаалт
шууд гарна. «Хайлт эхлүүлэх»-ээр дэлгэц дүүрэн хайлт нээгдэнэ.
Өрөө хайхдаа дүүрэг, сарын төсөв, нөхцөлөө нүднүүдээс сонгоно. Хамтрагч хайхдаа
сарын төсөв, нөхцөл сонгоно. «Хайх» товчоор сонголтоо хэрэгжүүлнэ.

Хамтрагч зураг оруулаагүй бол карт болон дэлгэрэнгүй хэсэгт хамстерын зураг
«Зураг оруулаагүй» тэмдэглэгээтэй харагдана.
Нөөц зургийг Hathorhamstery-ийн гэрэл зургаас тайрч, хэмжээг багасган WebP болгосон.
[Эх зураг](https://commons.wikimedia.org/wiki/File:Golden_hamster.jpg) ·
[CC BY-SA 4.0 лиценз](https://creativecommons.org/licenses/by-sa/4.0/)

### Дүүрэг, сарын төсөв

Өрөө хайхдаа есөн дүүргээс сонгоно. Утсанд дүүрэг бүр тусдаа мөрөөр харагдана.
Өрөө болон өрөөний хамтрагч хайхдаа сарын дээд төсвөө гулсуулж тохируулна.
Баруун захын «Хязгааргүй» сонголт төсвийн шүүлтүүрийг арилгана.

### Өрөөний зар нэмэх

«Зар нэмэх» цэснээс өрөө санал болгох сонголтыг нээнэ. Байрны төрөл, дүүрэг, байршил, тавилга, түрээс, хугацаа, хамтрагчийн сонголт, зураг, гарчиг, тайлбарыг дарааллаар нь оруулна. «Алгасах» товч харагдвал тухайн алхам заавал биш. «Алхмууд» товчоор өмнөх хэсэг рүү шууд шилжиж болно.

«Урьдчилан харах» хэсгээс засах, ноорог хадгалах эсвэл нийтлэх боломжтой. Цонхыг хаахад дуусаагүй зар автоматаар хадгалагдахгүй. Өмнө оруулсан зарыг засахад зураг хэвээр үлдэнэ.

Өрөөний дэлгэрэнгүйд зураг, нөхцөл, үнийг бүлэглэнэ. Газрын зургийг эхний ачааллын дараа сул үед бэлдэнэ. Аюулгүй байдлын явц баталгаажсан алхам бүрд 20%-аар нэмэгдэнэ.

Анх нэвтрэхэд «Та юу хайж байна вэ?» гэж асууна. «Дараа сонгох» дарвал
дараагийн удаа дахин асууна. Хадгалсан сонголтоо Мэдэгдэл → Хайлтын тохиргоо хэсгээс өөрчилнө.
«Зар нэмэх → Өөрийгөө танилцуулах» хэсэгт гарчиг, дүүрэг, төсөв, нүүх өдөр,
танилцуулгаа оруулна. Нийтлэхээс өмнө хариулт бүрээ дарж засах боломжтой.

## Түрээсийн нөхцөл тохирох

Өрөөний зар дээр «Мессеж бичих» товчийг дараад сарын түрээсийн саналаа илгээнэ. Үнэ санал болгохгүй бол «Шууд чатлах» сонголтыг ашиглана. Чатаас барьцаа, нүүх өдөр, хугацаа болон нэмэлт нөхцөлөө илгээж болно.

Нөгөө тал нөхцөлийг зөвшөөрсний дараа «Гэрээ үүсгэж илгээх» товч идэвхжинэ. Гэрээний төслийг нээж татах, бөглөхөд хоёр тал тус бүр 60%-ийн баталгаажуулалттай байна. Нэрээ бөглөхийн өмнө хувийн мэдээллээ хуваалцахыг зөвшөөрнө. Word дээр зассан хувилбар чатад автоматаар шинэчлэгдэхгүй.

Хоёр тал нэрээ бөглөж дуусахад барьцаатай гэрээний тохирсон дүн профайлын «Эскроу» хэсэгт бүртгэгдэнэ. Мөр дээр дарахад дэлгэрэнгүй мэдээлэл, эскроуны тайлбартай dialog нээгдэнэ. Энэ үйлдлээр гарын үсэг зурахгүй, мөнгө шилжихгүй.

## Аюулгүй байдал

«Баталгаажуулах» товч тухайн мөрөнд харагдана. И-мэйл хаягтай бол холбоос илгээнэ. Хаяггүй бол хаягаа оруулж, зургаан оронтой кодоор баталгаажуулна. Нүүрний шалгалтад камер ашиглана. Амжилттай баталгаажсан мөр ногоон чагттай болно. Passkey хэсгээс нэмэлт түлхүүр бүртгэж, хуучин түлхүүрээ устгаж болно.

«Гэрээ, баримт бичиг» хуудсыг нээхэд профайлын хажуугийн цэс хэвээр үлдэнэ.


Дашбоардын **Тохирох сонирхогчид** хэсэгт таны нийтэлсэн өрөөний зарыг үзсэн, хадгалсан хайлтын нөхцөл нь таарсан эхний таван хүн гарна. Картуудыг хажуу тийш гүйлгэж үзнэ. Хувь нь тухайн хүний тохируулсан дүүрэг, төсөв, түлхүүр үг, амьдрах нөхцөлийн хэдэн хувь нь зарт таарсныг харуулна. **Чат руу орох** товч тухайн зарын яриаг нээнэ.

Тохирох сонирхогч байхгүй үед тус хэсэгт тайлбар гарна.

Демо зарын жишээ үйлдэл орсон хугацааг «Зарын үзүүлэлт» хэсэгт тэмдэглэнэ. Демо сонирхогчтой холбоотой карт дээр зарын нэр «Демо» гэж харагдана.

«Тохирох сонирхогчид» болон «Миний зарууд» хэсэгт нэг карт төвд, хөрш картуудын зах хажууд нь харагдана. Сум дарах эсвэл хажуу тийш шударч картыг солино.

«Миний зарууд»-ын карт дээр дарж дэлгэрэнгүйг нээнэ. «Зарын үзүүлэлт» хэсэгт зар сонгоход график шинэчлэгдэнэ. «Чат» нь нийт яриаг, «Шинэ хүсэлт» нь хариу хүлээж буй ирсэн хүсэлтийг тоолно.

Өргөн дэлгэц дээр «Зарын үзүүлэлт», «Тохирох сонирхогчид» зэрэгцэнэ. Сонирхогчийн карт 1:1 харьцаатай.

## Хайлт ба хуудасны байрлал

«Хайх» товчны хажуу дахь «Цэвэрлэх» товчоор дүүрэг, нөхцөл, төсвийн шүүлтүүрийг арилгана. Өрөө эсвэл хамтрагч гэсэн сонголт хэвээр үлдэнэ. Хуудасны доод хэсгээс нууцлалын бодлого болон үйлчилгээний нөхцөлийг шууд нээж, гарчгаар нь хэсэг рүү шилжиж болно.

«Аюулгүй байдал» хэсэгт баталгаажуулалтын таван шалгуурын явцыг профайлын мэдээллээс шууд харуулна. Дахин нээхэд шинэ мэдээлэл иртэл өмнөх хувийг хадгална.

Баталгаажсан шалгууруудыг явцын зурвас болон жагсаалтын эхэнд харуулна. Бүлэг тус бүрд анхны дарааллыг хадгална.

### Сонголт
Хайлтын хажуу дахь Сонголт холбоосоор орно. Өрөө болон хамтрагчийн төрлийг дүрсээр сонгоно. Хамтрагч хайхын өмнө өөрийн өрөөний зар нийтэлсэн байх шаардлагатай. Заргүй бол өрөөний зар нэмэх хэсгийг санал болгоно.
Өрөө болон хамтрагчийн аль ч картыг баруун тийш шудрах эсвэл зүрхэн дээр дарахад зарын эзэнд “Hi” мессеж шууд очно. Хариу лайк хүлээхгүй. “Чат нээх” товчоор яриагаа үргэлжлүүлнэ. Нэг зарыг дахин сонирхоход мэндчилгээ давхардахгүй. Зүүн тийш шударч алгассан картыг л буцааж болно. Илгээсэн мессежийг буцаахгүй. Нүүр хуудасны зүрхээр зарыг хувийн жагсаалтад хадгална.

Mac дээр `Start-Hamtry.command` файлыг хоёр дарж Сонголт хэсгийг нээнэ. Энэ горим селфи үйлчилгээг эхлүүлэхгүй. Worker асах хүртэл 10 секунд тутамд төлөв хэвлэгдэнэ. API бэлэн болоход Vite автоматаар асна. Терминалыг нээлттэй байлгаж, Control-C дарж зогсооно.

## Discovery / Сонголт

The standalone #discover route retains the main navbar and hides the search dock. Room and roommate modes use icon tabs; opening a swipe card uses the same full listing detail route. A right swipe sends an idempotent Hi message; roommate discovery requires a published room.

## Chat and management navigation

Account refresh only updates changed signals and chat waits for session restoration before prompting for sign-in. Listing title/details appear in the chat header. Settings includes blocked accounts and theme selection (light, dark or system). The dashboard and workspace rail link to signed leases; mutually accepted early-termination dates appear in Calendar. These screens coexist with the standalone discovery and listing detail routes.

## Browse filters and listing transitions

A restored account session loads saved notification/search preferences without applying them to the current browse filters or overriding the URL. A first-time user can explicitly set preferences during onboarding; searches and filters selected during the current browsing session remain active. Opening a full listing or Сонголт animates only when entering the screen or changing the listing. Reduced-motion preferences are respected. The save action is positioned next to the listing owner's identity on both room and roommate details.

For published, non-demo room listings with public map coordinates, the Орчныг 360° үзэх action opens Google Maps Street View in a new tab. Imagery availability depends on the location; this is not an embedded Street View SDK and does not change listing location visibility.
