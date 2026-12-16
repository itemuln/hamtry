# Нүүр хуудас ба Three.js scene хэрхэн ажилладаг вэ?

`/` дээрх Hamtry нь манай JavaScript framework, native Web Components,
shared design system ашигласан интерактив хичээлийн хувилбар. `/components.html`
дээр компонент бүрийг шалгана. Бүрэн React editor `/editor.html` дээр тусдаа.

## Хэрэглэгчийн зам

| Үйлдэл | Үр дүн |
| --- | --- |
| Хаалгыг тогшоод орох | Хаалга нээгдэж, харанхуй дараагийн дэлгэц гарна |
| Өрөөгөө олох / Хүнээ олох | Өрөө эсвэл хамтрагчийн жагсаалт |
| Гэрэл асаах / унтраах | Дараагийн дэлгэцийн гэрэлтүүлэг солигдоно |
| Хот дундуур аялах | Тусдаа 3D хот нээгдэнэ |
| Төсөв, нөхцөл сонгох | Шууд өөрчлөгдөх үр дүн, хоосон үед цэвэрлэх |
| Карт → Дэлгэрэнгүй → Хураах | Карт grid дотроо дэлгэгдэж, зураг ба мэдээллээ харуулаад өмнөх хэмжээндээ буцна |
| Картын зүрх / detail-ийн хадгалах товч | Хадгалсан сонголт; reload хийсэн ч энэ хөтөчид үлдэнэ |
| Миний орон зай → өрөө санал болгох | Миний зарууд цэс, local demo dashboard |
| Өрөө нэмэх → мэдээлэл → preview → засах / хадгалах | Байршил ба өөрийн зургуудтай энэ хөтөчийн зар |

Эдгээр нь бодит бүртгэл, эрхийн шалгалт, зар нийтлэх API биш. [Газрын зураг, зураг нэмэх гарын авлага](photo-tours.md)-ыг уншаарай. Холбоо барих,
чат, захиалга, төлбөр холбогдоогүй. Жишээ заруудыг бодит хүн/байр эсвэл
баталгаажуулалт гэж тооцохгүй. Өөрийн туршилтын зар 20 хүртэл байна.

## Файлуудын үүрэг

- `src/app/pages/home.js`: light DOM page, navigation, form, card composition.
- `src/app/home.css`: responsive page layout, токеноос гаргасан palette.
- `src/app/state/store.js`: filter, route, save, demo role, local зарын signal.
- `src/app/state/model.js`: хайлтын цэвэр функц, hash route, local data validation.
- `src/app/data/listings.js`: хичээлийн тодорхой тэмдэглэсэн жишээ өгөгдөл.
- `src/app/components/hero-scene.js`: Shadow DOM scene class, HTML controls, lifecycle.
- `src/app/components/apartment-scene.js`: raw Three.js renderer, geometry, picking.

`HamtryHome` light DOM хэрэглэдэг тул page layout ердийн CSS-ээр ажиллана.
Товч, input, card, chip, dialog нь сангаас импортлосон Shadow DOM компонентууд.
Hero мөн Shadow DOM-той, гэхдээ Hamtry app-д зориулсан тул сан руу ороогүй.

Нүүр хуудас `hamtry-entrance`, сангийн `hamtry-door` компонентоос бүрдэнэ.
Хаалгыг Enter / Space-аар нээж болно. Хөдөлгөөн багасгах тохиргоотой үед
хаалганы эргэлтийг алгасана. Дараах hero scene нь нүүр дээр ачаалагдахгүй,
тусдаа ашиглаж болох өмнөх компонентын жишээ юм.

## Class, signal, effect-ийн бодит жишээ

```js
// Hero component дотор instance бүр өөрийн signal-тай.
rotation = signal(.18)
get rotationSpeed() { return this.rotation.get() }
set rotationSpeed(value) {
  if (Number.isFinite(value)) this.rotation.set(Math.max(0, Math.min(1, value)))
}
```

Page эсвэл browser console дээр:

```js
const hero = document.querySelector('hamtry-hero-scene')
hero.rotationSpeed = .3
hero.paused = true
hero.selectedSpace = 'bedroom' // bedroom | living | kitchen
```

`useEffect()` signal уншилтыг дагаад HTML button-ийн `aria-pressed`, тайлбар,
scene-ийн хөдөлгөөнийг шинэчилнэ. Canvas чимэглэлийн дүрслэл; бүх сонголт native
HTML button-оор keyboard-д хүрнэ. Mouse-аар чирч camera-г эргүүлнэ, өрөөний
шалан дээр дарахад Raycaster тухайн хэсгийг сонгоно. Энэ загвар нь бодит зарын
3D хэмжилт биш, хамтын амьдралыг тайлбарласан жишээ зохиомж.

Form-ын утгыг effect дотор буцааж sync хийхдээ:

```js
const filter = state.filters.get() // Үүнийг dependency болгоно.
untrack(() => { queryField.value = filter.query })
```

Control-ийн setter дотроо signal уншдаг. `untrack()` байхгүй бол setter-ийн
дотоод уншилт page effect-д dependency болж, хэрэглэгч бичих үед өмнөх filter
утгыг буцааж тавьж болно. Хайлтын page энэ асуудлаас хамгаалсан.

## Scene lifecycle

1. `setup()` cleanup/cancellation-ийг эхэлж бүртгэнэ.
2. Hero viewport-д ойр ирэхэд Three module dynamic import-оор ачаална.
3. Renderer нэг canvas/context эзэмшиж, ResizeObserver хэмжээг шинэчилнэ.
4. Animation нь offscreen, document hidden, pause, speed=0, reduced motion үед зогсоно.
5. WebGL2 боломжгүй эсвэл context алдагдвал SVG fallback ба HTML controls үлдэнэ.
6. Remove хийхэд RAF, observers, listeners, renderer, geometry, material, shadow resources цэвэрлэгдэнэ.
7. Reconnect үед шинэ canvas/context үүсгэнэ; instance-ийн сонголт, speed хадгалагдана.

Render pixel ratio 1.5-аар хязгаарлагдана; жижиг хөдөлгөөн нэг RAF loop-той.
Reduced motion үед өөрөө хөвөхгүй, хэрэглэгчийн сонголт/drag хэвээр ажиллана.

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
