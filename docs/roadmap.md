# Next implementation plan

Implemented homepage/search/map/linked-photo-tour/save/local-provider/Three slice is documented
in [homepage contract](homepage.md) and [photo tour contract](photo-tours.md). Fourteen controls, JS-only native runtime,
three production HTML entries and a development component playground exist. Do not rebuild that foundation.

1. Validate the current UX with people on mobile; fix demonstrated confusion in
   search labels, details, saved choices and publish preview. Check Safari/Firefox
   and physical low-end-device performance; current checks use Chromium.
2. Inspect real Spring session/role/listing/save endpoints and data contracts before
   integrating. Define loading/error/retry and privacy for real requests. Local role
   and storage are examples, never authorization or backend persistence.
3. Connect the implemented local coordinate + room-photo upload/preview/confirm flow
   to real provider APIs, then complete owner edit/delete as a single flow;
   then roommate profile/contact consent. Keep server authority and untrusted-text
   handling explicit. Do not fabricate verified users, counts or tour availability.
4. Validate guided capture and a reconstruction service before real 3D tours. Load
   checked models in Three; ordinary photo tours remain available. Refine visuals
   using actual floorplans/3D assets only when available. Measure the
   current lazy ~565 kB Three chunk/GPU cost on target hardware before expanding.
   Preserve offscreen/reduced-motion behavior, SVG fallback and reconnect cleanup.
5. Package the library only when a second app needs distribution; establish exports,
   stylesheet/font handling and version contract then. Do not introduce empty
   packages, router layers or speculative hooks without concrete consumers.

Native code remains JavaScript and raw Three.js. Use `@hamtry/library` from pages;
general controls under library/components, product compositions under app. Keep
saved theme overrides and explicit editor Save behavior. Update human and agent
contracts after actual behavior changes and distinguish local from production checks.

---

## Монгол тайлбар: Дараагийн ажил: ажиллах prototype-оос бодит үйлчилгээ рүү

Бидний зорилго бол Монгол хэрэглэгч өрөө, хамтрагчаа сонгоход туслах Hamtry.
UI/UX, манай JavaScript framework, native компонент, shared design system ба
Three.js нь үндсэн чиглэл хэвээр байна.

## Хийсэн зүйл

- 14 native library компонент, public import, class/state/Shadow DOM гарын авлага.
- `/` дээр responsive Монгол нүүр, тусдаа `/components.html`.
- Байршил/төсөв/түлхүүр үг/амьтны filter → detail → save → reload зам.
- Native dialog, empty/reset feedback, mobile navigation, local role/dashboard.
- Байршлын цэг + өрөө бүрийн утасны зураг → preview → засах → хөтөчид хадгалах зар.
- Газрын зурагтай шүүсэн үр дүн, өрөө/зураг шилжих photo tour, IndexedDB зураг.
- Raw Three.js furnished apartment, орон зай сонгох, drag, pause, SVG fallback.
- Lazy module, offscreen/reduced-motion pause, resource disposal/reconnect.

[Газрын зураг ба photo tour](photo-tours.md), [нүүр ба scene-ийн заавар](homepage.md) бодит файл, API, хязгаарлалтыг тайлбарлана.
Жишээ зар, role, хадгалалт нь хичээлийн local prototype; бодит backend биш.

## 1. Хэрэглэгчээр UX-ээ шалгах

3–5 суралцагчид mobile дээр “төсөвтөө таарах өрөө ол”, “дараа үзэхээр хадгал”,
“өрөөгөө бэлдээд preview хар” гэсэн даалгавар өг. Аль label, алхам дээр
төөрснийг тэмдэглээд мэдээллийн дараалал, filter, detail copy-г сайжруул.
Safari/Firefox болон бодит удаан утсан дээр scene-ийн ажиллагааг хэмж.

## 2. Backend contract-аа бодитоор тогтоох

Spring backend-ийн одоогийн session, role, listing, save endpoint-ийг эхлээд
шалгана. Нэвтрэх, authorization, profile-ийн нийтэд харагдах мэдээлэл,
provider-ийн эрх ба алдааны contract-ийг тодорхойлсны дараа холбоно.
Local demo role-ийг серверийн эрх гэж тооцохгүй. Loading/error/retry нь зөвхөн
бодит asynchronous request гарсан үед нэмэгдэнэ.

## 3. Жинхэнэ зарын замыг гүйцээх

Хөтөчийн зураг нэмэх урсгалыг бодит серверийн upload/save-тэй холбоно. Нүүх хугацаа, хэмжээ, хэрэглээний зардал, тавилга,
амьдралын нөхцөлийн талбар; preview, засах/устгах, server save.
Хамтрагчийн profile, холбоо барих хүсэлт, зөвшөөрөл ба хувийн мэдээллийн
харагдах хүрээг нэг бүтэн UX замаар хийнэ.

## 4. Дүрслэлээ сайжруулах

Энгийн зургуудын linked tour эхний хувилбар болсон. Жинхэнэ 3D-д олон өнцгөөс
давхцалтай зураг авах заавар, reconstruction үйлчилгээ, чанар шалгах шат хэрэгтэй.
Three.js нь бэлэн model дүрслэх үүрэгтэй. Одоогийн furnished model нь illustrative. Бодит зарын floorplan/3D asset байгаа
тохиолдолд model loading, ownership, texture disposal, progress/failure UX-ийг
тодорхойлж нэмнэ. Эхлээд scene-ийн lazy bundle/GPU budget-ийг бодит төхөөрөмж
дээр хэмжээд shadow/resolution/geometry-гаа тохируул. UI үйлдлийг чимэглэлээс
үргэлж хүртээмжтэй HTML controls-оор хүргэнэ.

## 5. Санг түгээх шаардлагатай бол

Хоёр дахь app үнэхээр санг ашиглах үед npm package-ийн exports, CSS/fonts,
versioning ба build contract-ийг гаргана. Одоогийн `@hamtry/library` нь checkout
доторх alias. Зөвхөн folder харагдуулахын тулд олон package шинээр үүсгэхгүй.
