# Hono backend contract

Authoritative source: `backend/api/src`, plain SQL migrations under
`backend/api/migrations`. Runtime: the private Cloudflare `hamtry-core` Worker, reached through the public
`hamtry` gateway Service Binding, with DB=D1 and PHOTOS=R2.
See [Cloudflare topology and activity](cloudflare-activity.md).
No ORM or TypeScript. See `backend/api/README.md` for routes, migrations and checks.

## Passkey authentication

Apply migration `0017_passkeys.sql` before deploying. The Better Auth passkey
plugin uses D1 for credentials and one-time challenges. Passkeys are enabled
through `authFeatures.passkey` on the configured `APP_ORIGIN` over HTTPS (or
HTTP on localhost). The RP ID is that origin's hostname. Registration and
sign-in require authenticator user verification. Registration also requires
a fresh account session and a discoverable credential. List and delete
require the account's session cookie. Sign-in issues the regular account session.

The browser uses native WebAuthn JSON APIs. It offers enrollment after the
initial search preferences dialog closes if the account has no keys, and
records the offer per account in browser storage. The security screen uses
the account's passkey list for its progress indicator.

The Worker keeps existing theme write/editor/actuator protections. `/api/v1`,
`/api/auth` and authenticated liveness route to Hono; assets stay same-origin.
Remote AUTH_SECRET is a Worker secret. Cloudflare connector provisioning does
not authenticate the local Wrangler CLI. CI installs both package lockfiles and
runs checks before deploying. SQL migrations must be applied separately first.

Frontend `src/app/shared/http/client.js` is the transport boundary; components/framework have no
API/auth dependency. `state.backend`, `user`, `catalog`, `remoteSaved`, `detail`
and pagination signals integrate with the existing native page. Deep links load
the individual listing. Catalog failures show a retry action. Existing
localStorage drafts are preserved and login does not import them.

Authenticated saving/publication uses the API. Logout clears
account-specific in-memory state. Private endpoints are never service-worker cached.

The provider dashboard lists owned room listings with an Edit action. It fills the
existing publish form from `GET /api/v1/me/listings`; submitting a preview updates
the same listing through owner-checked `PUT /api/v1/listings/:id`. Existing gallery
media stays attached. Saving as a draft removes a published listing from the public
catalog; publishing again restores it. This form does not edit gallery media.
Both the browse header and provider dashboard open the shared menu. Its Logout
action is visible only with a signed-in account and uses the profile Logout handler.

Browser tests use local, disposable synthetic accounts only. No local fixtures,
credentials or developer secret should be copied into production auth. Production
classroom seeds have explicit demo flags and cannot sign in. R2 remains private;
photo access is mediated by publication status or owner sessions.

Origin validation is shared by Hono and Better Auth. `TRUSTED_ORIGINS` is an explicit comma-separated local allowlist (both localhost and 127.0.0.1 on ports 5173/8787); production uses `https://hamtry.site` as `APP_ORIGIN` and explicitly trusts the Workers address, without local origins.

Public catalog and map have no frontend fixture fallback. Migration 0002 archives only `demo=1` classroom records; real users/listings/uploads remain untouched. Demo seed and public demo images were removed; upload fixtures live under tests/fixtures.

Listing detail fields `bills`, `deposit`, `propertyType`, `furnishing`,
`preferredGender`, and `stayLength` are optional strings (maximum 100 characters),
stored separately by migration 0005. Existing records default to empty values.
Apply migrations before starting a Worker with the updated repository code.

`deposit` remains a free-text detail. Structured costs use nullable `depositAmount`
(integer, 0–100000000, stored as `deposit_amount`) and `utilities`
(`included`, `excluded`, `partial`, `negotiable`). Migration 0010 adds those
separate columns; it must not add another `deposit` column. Create/update bind
both representations independently. The native detail view uses its existing
terms rows, falling back to structured costs when the text fields are empty.

## Login and search preferences

The local API entry explicitly enables a development phone adapter at
POST /api/dev/verify. It accepts a nonempty local phone input and any six-digit development code. It uses Better Auth cookie sessions with a synthetic internal
email to fit the existing identity schema. The production API never registers
this route. Verify.mn /sessions ашиглан хэрэглэгч 144773 руу кодоо өөрөө илгээнэ (150 ₮/SMS).
Сервер төлөвийг дахин шалгаж, таван минутын дотор нэг удаа нэвтрүүлнэ.
И-мэйлээр бүртгүүлэхэд баталгаажуулах холбоос автоматаар илгээнэ.

GET/PUT /api/v1/me/search-preferences persist the current account's search intent,
districts, minimum and maximum monthly rent and matching notification opt-in.
The background Worker generates matching-listing alerts for opted-in searches.

Phone is the default login tab. The six-digit code field supports paste,
autofill, automatic submission and returning to change numbers. The second tab
supports email and password with floating labels and a visibility toggle.
Email sign-in and signup, phone login, and passkey sign-in show a spinner
while the request is in progress. Reduced motion keeps the indicator static.

Live resend sends a new code after a one-minute cooldown; without credentials,
only the explicitly labeled local adapter accepts development codes. Native dialog focus
trapping, Escape and backdrop dismissal are preserved. The modal uses shared
design tokens and Hamtry branding. The main navigation opens the profile screen for seekers and the
existing dashboard for advertisers. Chat remains at #chat and is linked from
the profile. Additional profile data can be requested when a feature needs it.

Signed-in seekers use the hash route #profile for a dedicated account screen.
The shared workspace rail lists Profile first and Chat second. Account controls
are moved into the profile screen so session, verification and preference actions
use the existing handlers. Anonymous profile access opens the login dialog.

Profile information uses the existing PATCH /api/v1/me contract for name,
occupation and biography. Each pencil opens an inline editor with save and cancel.
Authentication email remains read-only. The profile header displays the user's
name and initial avatar. The shared workspace navigation consumes theme tokens.

## Workspace UI

Apply 0015_chat_privacy.sql and 0016_chat_attachments.sql before deploying the API.
The calendar uses GET /api/v1/chats/meetings. Analytics, chat and calendar use
server data. The navbar and workspace share the notification feed.

Only the listing owner may PUT /api/v1/chats/:id/identity. The initial state is
pending. Sharing removes the prompt. Declined requests are private and can be
reopened in Requests. The owner sees the room seeker's identity. The server
masks the owner's name and blocks avatar access until consent is shared.
Real owners' names are omitted from public listings. Messaging remains optional
and independent of sharing.

Chat participants can POST /api/v1/chats/:id/attachments and GET
/api/v1/chats/:id/attachments/:messageId. Images (JPEG, PNG, WebP), PDF and plain
text are limited to 8 MB per file and stored in private R2. The message identifier
and content hash distinguish retries from conflicting uploads.

The meeting picker has Exact/Flexible tabs, two browsable months on desktop and
stacked months on mobile. Exact proposals use the existing meeting endpoint;
date tolerance is included in the note. Flexible proposals are text messages
describing selected months/day preferences and optional location. They do not
create a scheduled/calendar event until a precise appointment is agreed.

## Personal-information layout

`profile-screen.js` uses a large avatar column beside introduction, icon-led
highlights and interest chips. Desktop highlights use two columns; narrow layouts
stack. Existing name, bio and occupation editors retain PATCH /api/v1/me and
inline save/cancel controls. `profile-details.js` defines optional extra fields
and 16 interests (up to five selected). PUT /api/v1/me/details stores the
account's highlights and interests in D1. GET /api/v1/me returns them. The
avatar endpoint /api/v1/me/avatar accepts GET, PUT and DELETE for a 240px
square WebP in R2. GET /api/v1/chats/:id/avatar checks membership and sharing
on every read. Existing browser-only fields are never automatically uploaded.
Search preferences live in Notifications. Security uses account verification
and session controls backed by the API.

## Notification center

`#notifications` is a workspace screen; the navbar bell opens a native popover
using the same feed and unread count. Search preferences moved here from profile.
Category editors progressively reveal opt-in in-app, browser and email channels.
Existing message/inquiry/publication preferences use the activity API. Email is
available only with a real verified address and configured mailer; browser push
requires its configured key. No notification permission is requested on load.
One-hour accepted-meeting reminders and matching-listing alerts now originate on
server cron/Queue, even when the page is closed. All five category preferences,
read state and feed items persist in D1. Matching also requires search opt-in;
districts, price, query words, conditions and pets are checked. Existing listing
owners do not receive their own matches. First saved preferences do not backfill
older publications. Reminder IDs deduplicate by meeting and participant.
Cancelled/expired meetings and withdrawn/opted-out listings are suppressed before delivery.

`VERIFY_MN_API_KEY` enables `/api/auth/phone-number/send-otp` and `/verify`.
Canonical eight-digit numbers are unique; Better Auth creates real sessions and
phone-only accounts with internal temporary emails. Codes last five minutes,
allow five attempts, and are HMAC protected and atomically consumed in D1.
The existing library's transient verification row is not trusted for redemption.
The SMS API accepts queued delivery; this does not prove handset receipt.

Migrations 0012/0013 add phone columns/challenges and extend notification kinds.
0013 backs up and restores notifications, preferences, outbox and delivery keys
before replacing their CHECK constraints; never drop the outbox alone because
its child delivery tables cascade. Migration tests exercise populated tables with
foreign keys enabled. Apply migrations before private Workers and frontend.

For local background scheduling, run `npm run notifications:dev` in the client.
It uses local D1/Queue on port 8788 and ticks cron every minute; Ctrl-C stops it.
`ACTIVITY_MAILER` remains supported. Alternatively configure `ACTIVITY_EMAIL`
(Cloudflare send_email binding) and `ACTIVITY_EMAIL_FROM` on background, with
`APP_ORIGIN`, then enable `ACTIVITY_MAILER_ENABLED=true` on core only after
recipient access is available. Email is generic and only sent to verified account
addresses. Direct Cloudflare sending is at-least-once: a crash after send and
before its delivery marker can duplicate mail. A deduplicating private mailer
can provide stronger retry semantics. Cloudflare's native transport is verified-only on this account.

## Resend

Resend verified hamtry.site in Tokyo with tracking off. Preserve the root Cloudflare
Email Routing MX records and the support@hamtry.site forwarding rule. Resend
uses resend._domainkey, rsend and send. Root DMARC is monitoring only.
Both production Worker configs specify RESEND_FROM. Both Workers have the
domain-scoped Hamtry App sending secret RESEND_API_KEY. Deploying these
configs and the matching application code is a separate release step.
Never store credentials in Wrangler vars, Vite, client JS or documentation.
Keep Gmail SMTP credentials separate from the Workers' key.

The Resend SDK uses published templates hamtry-verify and hamtry-reset
(ACTION_URL), hamtry-code (CODE) and hamtry-notification (HEADLINE and ACTION_URL).
Keep their IDs in src/integrations/resend.js synchronized if replacing templates.
Authentication retries share one request key within a 24-second deadline.
Queue retries reuse the event key. Only provider message IDs are logged.

The two /api/auth/email-otp endpoints request-email-change and change-email
are available only with Resend and a verified phone session using a placeholder
email. A hashed, five-minute code binds the first address to the account.
Existing email users retain verification and password-reset links. Activity
messages use the event ID as the provider retry key and exclude private chat text.

Provider transports use `redirect: manual` and reject non-success statuses.
The pinned Worker compatibility date does not enable `fetch_redirect_error`;
using `redirect: error` there throws before any network request. The frontend
Worker-runtime regression test loads the real Verify transport and checks both
request construction and redirect rejection without making external requests.
Phone provider failures map to VERIFICATION_UNAVAILABLE (503); cooldowns remain
AUTH_RATE_LIMIT (429). Logs include only HTTP status and an allowlisted provider
error code, never the SMS body, recipient, key or provider error message.

`GET /api/v1/me/viewer-matches` ranks signed-in viewers of the caller's published room listings against their saved room searches. It returns at most five distinct viewers, using each viewer's highest-scoring listing and breaking ties by latest view. The score is the percentage of configured criteria met. District and price range count once each, requested conditions count individually, and all query words count as one criterion. Unset criteria are omitted; a viewer whose saved search sets no criteria fits every room at 100%. A viewer's name comes from their own published roommates listing title when they have one, otherwise it is returned only when a chat already exists for the matched listing; that listing's description fills an empty bio. Each match carries a `profile` summary (bio, occupation, highlight values, interests, phone and email verification); its `photo` points to `GET /api/v1/me/viewer-matches/:viewerId/avatar`, which serves the avatar only to an owner whose room listing that user viewed.

`POST /api/v1/chats` accepts an optional `viewerId` for a verified listing owner opening a conversation with a recorded viewer. Migration `0019_chat_initiator.sql` records the initiator so an owner-started chat does not count as an incoming inquiry.

The account verification status includes `faceCheckPassed` for a successful camera check recorded for the signed-in account. The security screen uses this for its face step and percentage. Publication and chat authorizations still use the hosted provider's active verification record.

Owner dashboards can display archived demo listings with seeded analytics and existing participant chats. Analytics marks date ranges that include demo activity. Viewer rankings keep real published listings ahead of archived demo matches.

---

## Монгол тайлбар: Hamtry backend

Backend нь Cloudflare Workers дээрх Hono, D1 өгөгдлийн сан, R2 зургийн хадгалалтаас бүрдэнэ. Өгөгдөлд SQL хүсэлтээр хандана; ORM ашиглахгүй.

Профайлын товчоор бүртгүүлж, нэвтэрнэ. Нэвтэрсэн хэрэглэгчийн хадгалсан сонголт бүртгэлтэй нь холбогдоно. Өрөөний мэдээлэл, нүүх боломжтой өдөр, байршил, зургаа оруулаад урьдчилан харна. “Зар нийтлэх” товчийг дарсны дараа бусад хэрэглэгчид харагдана. Зураг бэлтгэх ажил worker дээр хийгдэнэ. Шалгалт дутуу бол нийтлэхгүй.

Backend холбогдоогүй үед жишээ зар харуулахгүй; холболтын алдааг мэдээлнэ. Өмнө нь зөвхөн тухайн хөтөчид хадгалсан зарыг нэвтрэх үед автоматаар нийтлэхгүй. Нэвтрэх эрх, зарын эзэмшил, нийтлэх зөвшөөрлийг сервер шалгана.

“Миний зарууд” хэсгийн “Засах” товчоор гарчиг, дүүрэг, түрээс, нүүх өдөр,
байршил, тайлбарыг өөрчилнө. Урьдчилан хараад дахин нийтлэхэд өмнөх зургууд
хэвээр үлдэнэ. Нийтэлсэн зарыг нооргоор хадгалбал нийтэд харагдахаа болино;
зургийг энэ засварлах формоор солих боломж одоогоор байхгүй.
Барьцааны тайлбар `deposit` талбарт текстээр хадгалагдана. Тоон дүнгийн
`depositAmount` болон хэрэглээний зардлын `utilities` нь тусдаа талбарууд;
зар засахад өмнөх утгууд нь хадгалагдана. Дэлгэрэнгүй хэсэгт тайлбар хоосон
бол тоон дүн, зардлын сонголтыг харуулна.
Нэвтэрсэн үед гурван зураастай цэснээс “Гарах” үйлдлийг сонгож болно. Энэ цэс
дашбоард дээр ч нээгдэнэ.

Хөгжүүлэлтийн орчинд камерын туршилт ажиллана. Нийтийн орчинд тохируулсан үйлчилгээний үр дүнг сервер хэрэглэгчийн бүртгэлтэй тулгаж баталгаажуулна.

## Бүртгэл, мэдэгдэл ба зарын статистик

Нэг бүртгэлээр хамтрагч хайх зар нийтэлж, мөн өрөө санал болгох хэсгийг идэвхжүүлнэ. Өрөөний зарыг нооргоор хадгалж болно. Өрөө нийтлэх, шинэ чат эхлүүлэхэд серверийн нүүрний баталгаажуулалт шаардлагатай. ДАН идэвхжүүлсэн орчинд өрөө нийтлэхэд ДАН-аар мөн баталгаажуулна. Туршилтын камер энэ эрхийг олгохгүй.

Мэдэгдлийн цэснээс шинэ мессеж, зарын лавлагаа, нийтлэлийн төлөвийг харна. Төрөл бүрээр аппын доторх мэдэгдэл, и-мэйл, хөтчийн мэдэгдлээ сонгоно. Хөтчөөс зөвшөөрлийг хэрэглэгч өөрөө идэвхжүүлнэ. И-мэйл болон хөтчийн хүргэлт серверийн тохиргоотой үед ажиллана.

Дашбоард дээр зар, огноогоор үзүүлэлтээ шүүнэ. Нэвтэрсэн хэрэглэгчийн үзэлтийг зар бүрд өдөрт нэг удаа тоолох бөгөөд өөрийн зарын үйлдлийг хасна. Нийт үзэлт, хадгалалт, лавлагаа болон хугацааны давтагдаагүй зочдыг харуулна.

## Нэвтрэх ба хувийн мэдээлэл

Утасны дугаараар эсвэл и-мэйл, нууц үгээр нэвтэрнэ. Утсаар нэвтрэхэд
зургаан оронтой кодыг бүтнээр нь оруулмагц шалгана. Бүртгүүлсний дараа
өрөө эсвэл хамтрагч хайх зорилгоо сонгоно. Дүүрэг, сарын төсөв, мэдэгдлийн
сонголтоо «Мэдэгдэл» цэснээс өөрчилж болно.

Утас, и-мэйл эсвэл passkey-ээр нэвтрэх, бүртгүүлэх хүсэлтийг шалгаж байх
хооронд ачааллын тэмдэг харагдана.

Анхны хайлтын тохиргооны цонхыг хаахад passkey үүсгэх санал гарна. «Дараа»
гэж алгасаж болно. «Аюулгүй байдал» → «Passkey» хэсгээс бүртгэлтэй түлхүүрээ
харах, шинээр нэмэх, устгах боломжтой. Дараа нэвтрэхдээ «Passkey-ээр нэвтрэх»
товчийг дараад төхөөрөмж дээрээ баталгаажуулна.

Анхны хайлтын тохиргооны цонхыг хаахад passkey үүсгэх санал гарна. «Дараа»
гэж алгасаж болно. «Аюулгүй байдал» → «Passkey» хэсгээс бүртгэлтэй түлхүүрээ
харах, шинээр нэмэх, устгах боломжтой. Дараа нэвтрэхдээ «Passkey-ээр нэвтрэх»
товчийг дараад төхөөрөмж дээрээ баталгаажуулна.

«Хувийн мэдээлэл» хэсэгт зураг, танилцуулга, ажил мэргэжил болон бусад
мэдээллээ засаж, тав хүртэлх сонирхол сонгоно. Мэдээллийг D1-д, зургийг
R2-д хадгална. Өмнө нь зөвхөн хөтөч дээр хадгалсан мэдээллийг автоматаар
серверт илгээхгүй. «Аюулгүй байдал» хэсгээс баталгаажуулалтын төлөв болон
нэвтэрсэн төхөөрөмжүүдээ харна.

## Чат ба хуанли

Зар нийтэлсэн хүн өрөө хайгчийн нэр, зургийг харна. Харин зар нийтэлсэн
хүний нэр, зургийг зөвшөөрөл өгсний дараа л өрөө хайгчид харуулна.
Сервер зөвшөөрлийг шалгана. Татгалзсан яриаг «Хүсэлтүүд» хэсгээс дахин
нээж болно. Чатын оролцогчид 8 МБ хүртэлх зураг, PDF эсвэл энгийн текст
файл солилцоно.

Уулзалтын огноо, цагийг сонгож, хүсвэл байршил нэмнэ. Зөвшөөрсөн уулзалт
хуанлид орно. «Уян хатан» сонголтоор боломжтой сар, өдрөө чатад санал
болгоно. Цаг товлоогүй санал хуанлид орохгүй.

## Мэдэгдэл

«Мэдэгдэл» хажуугийн цэс тусдаа дэлгэц нээнэ. Дээд цэсний хонх ижил
мэдэгдлүүдийн товч хувилбарыг харуулна. «Хайлтын тохиргоо» энд шилжсэн.
«Засах» товчоор апп доторх, веб болон и-мэйл сувгаа сонгоно. Веб мэдэгдлийн
зөвшөөрлийг зөвхөн хэрэглэгч сонгосны дараа асууна. И-мэйлд баталгаажсан
хаяг, тохируулсан илгээх үйлчилгээ шаардлагатай.
Уулзалтаас нэг цагийн өмнөх болон тохирох шинэ зарын сануулгыг тусдаа background
Worker серверт үүсгэж, Queue-ээр боловсруулна. Хуудас хаалттай үед ч ажиллана.
Тохиргоо, уншсан төлөв D1-д хадгалагдана. Өөрийн зар, тохироогүй зар, цуцлагдсан
уулзалтыг хүргэлтээс хасна. Веб мэдэгдэлд хэрэглэгчийн зөвшөөрөл шаардлагатай.

Verify.mn /sessions ашиглан хэрэглэгч 144773 руу кодоо өөрөө илгээнэ (150 ₮/SMS).
Сервер төлөвийг дахин шалгаж, таван минутын дотор нэг удаа нэвтрүүлнэ.
И-мэйлээр бүртгүүлэхэд баталгаажуулах холбоос автоматаар илгээнэ.
`npm run notifications:dev` нь 8788 портод local мэдэгдлийн үйлчилгээг эхлүүлнэ.

Resend дээр hamtry.site домэйныг баталгаажуулсан. Хоёр Worker-т илгээх түлхүүрийг
тохируулсан бөгөөд шинэ кодыг байршуулсны дараа илгээлт идэвхжинэ.
И-мэйлийн дөрвөн загварын агуулгыг Resend дээр засаж болно.
Утсаар бүртгүүлсэн хэрэглэгч «Аюулгүй байдал» хэсэгт и-мэйл хаягаа оруулж,
хүлээн авсан зургаан оронтой кодоор баталгаажуулна. Код таван минут хүчинтэй.
И-мэйлээр мэдэгдэл авах эсэхээ «Мэдэгдэл» хэсэгт төрөл тус бүрээр сонгоно.
support@hamtry.site хаягт ирэх захидлыг Cloudflare Gmail рүү дамжуулна.

Гадаад үйлчилгээний хүсэлтэд redirect-ийг автоматаар дагахгүй. Verify үйлчилгээ
боломжгүй бол 503, дахин код авах хязгаарт хүрвэл 429 төлөв буцаана. Worker-ийн
бодит runtime-д хүсэлтийн тохиргоог шалгах regression тест нэмсэн.

Гэрээний DOCX файл зургийн R2 bucket-ийн `contracts/` хэсэгт хадгалагдана. Нэр, хэмжээ, шинэчилсэн огноо болон эзэмшигчийн ID-г D1-д хадгална. Гэрээг эзэмшигчийн нэвтэрсэн бүртгэлээр нээнэ. Өмнө хөтөч дээр хадгалсан гэрээнүүд IndexedDB-д хэвээр байна.

«Миний баримт бичгүүд» хэсэгт «Өрөө түрээслэх жишээ гэрээ» байнга харагдана. Загвар шууд нээгдэж, анх засахад хадгалагдана. Дараа нээхэд бүртгэл бүрийн өмнөх агуулга гарна. Чатын «Гэрээ» үйлдлээр загварт байгаа `{owner.name}`, `{tenant.name}`, `{listing.title}` талбарыг бөглөж болно.

Production D1-д гэрээний хүснэгт үүсэх хүртэл хадгалалт тухайн бүртгэлээр тусгаарласан хөтчийн IndexedDB дээр түр ажиллана. Туршилтын гэрээнүүд сервер рүү автоматаар шилжихгүй.

Камерын шалгалт амжилттай бол Аюулгүй байдал хэсгийн нүүрний мөр болон явцын шатанд чагт гарч, хувь шинэчлэгдэнэ.

## Discovery, blocked accounts and signed leases

- `POST /api/v1/chats/discovery` sends one idempotent Hi. It honors participant-wide blocking, so blocked accounts cannot create or reuse a conversation via swiping.
- Migration 0021 adds participant-wide chat blocks. The chat block endpoint and settings list allow blocking and unblocking; both participants are prevented from exchanging messages while either block remains.
- Migration 0022 adds mutual early lease termination with the agreed end date and refund. Signed leases appear in the management UI, and accepted termination dates appear in the calendar.
- Chat message history retains original rent/terms proposal cards using deal_proposal; only the latest actionable card permits a decision. Thread refresh preserves existing messages when the data, consent and read receipts have not changed.
