# Deployment contract

Pushes to `main` run `.github/workflows/deploy-cloudflare.yml`: Node 24 installs
locked dependencies, then runs frontend lint, tests, build and Wrangler.
The public frontend is https://hamtry.23b1num3285.workers.dev.
`infrastructure/cloudflare/wrangler.jsonc` owns the Worker and static-assets configuration.
The encrypted repository secret `CLOUDFLARE_API_TOKEN` grants deployment access
to the configured account; never put its value in source or logs.

`server/workers/worker.js` serves built Vite pages and read-only `/api/theme` and
`/hamtry-theme.css` using committed `config/hamtry-theme.json`. Save themes locally,
then deploy through Git. Public theme PUT returns 403; editor aliases and Spring
actuator routes return 404. `/healthz` checks only the web Worker, not ML inference.
Unknown API routes return 404 rather than HTML.

The Python DeepFace/ONNX selfie service runs on the VPS. The core Worker
enables `/api/liveness/*` through the HTTPS `LIVENESS_ORIGIN` in
`wrangler.core.jsonc`. Session creation and verification require a Hamtry
session. The core Worker binds each upstream check to its Hamtry account and
forwards camera requests without browser credentials. The deploy workflow checks
public service readiness and verifies that anonymous session creation returns 401.
Do not shut down the VPS while this
dependency remains. Migrating inference requires a compatible runtime and cost
review. The separate Spring/PostgreSQL scaffold also remains on the VPS and has
no product APIs. Browser-local marketplace data remains a prototype.

The former Java/VPS deployment workflow is archived in `infrastructure/legacy/` and is no longer active. Existing VPS services, data and hostname were not changed.
See [VPS setup](../infrastructure/legacy/production/README.md) for those assets.
Cloudflare has no custom domain configured; the Hostinger hostname has not been
repointed.

Local checks from `frontend`: `npm test`, `npm run lint`, `npm run build`,
`npx wrangler deploy --dry-run --config ../infrastructure/cloudflare/wrangler.jsonc`. `npm run preview:cloudflare` runs the Worker
locally. Live acceptance needs public route checks and a selfie session request;
real camera/identity verification requires human QA.

`infrastructure/vps/install-ml-service.sh backend/liveness` is the
administrator-run standalone ML installer. It creates `hamtry-liveness.service`
on loopback port 8001, independently of the old Node frontend, and routes the
VPS NGINX ML path directly to it after readiness succeeds. See the production
README for model storage, resource limits and validation. The restricted
`hamtry-deploy` account cannot install this service or change NGINX.

Verified on 2026-10-22 after administrator installation: `hamtry-liveness` is
active, all startup models loaded, and health/session requests work through the
VPS and Cloudflare origins. Invalid request schema and malformed images return
422; reused sessions return 409; oversized requests return 413. A synthetic blank
JPEG reached the real detector and returned `face_missing`. No successful real
camera capture or anti-spoofing acceptance is claimed. The previous VPS release
outage (SSH timeout in run `39712636294`) is resolved for ML by this independent
service; the old full-VPS release automation has not been repaired or rerun.

---

## Монгол тайлбар: Hamtry-г Cloudflare дээр ажиллуулах

`main` салбар руу push хийхэд **Deploy Hamtry to Cloudflare** workflow frontend-ийн
lint, test, build-ийг шалгаад Worker болон static файлуудыг байршуулна.
GitHub repository-ийн `CLOUDFLARE_API_TOKEN` secret нь deployment эрхийг хадгална.
Түлхүүрийг код болон log-д бичиж болохгүй.

Хаяг: **https://hamtry.23b1num3285.workers.dev**.

Theme editor-ийг local дээр ашиглан Save хийгээд `config/hamtry-theme.json`-ийг
Git-ээр шинэчилнэ. Нийтийн сайтад theme бичих үйлдэл болон editor хаалттай.

Selfie шалгах Python/DeepFace service нь **VPS дээр хэвээр**. Cloudflare-ийн
`/api/liveness/*` зам тийш хүсэлтийг дамжуулна. Тиймээс VPS-ийг одоохондоо
унтрааж болохгүй. ML service-ийг бүхэлд нь шилжүүлэхэд тусдаа runtime болон
зардлыг шийдэх шаардлагатай. Spring/PostgreSQL scaffold мөн VPS дээр үлдсэн.

`#security` хэсгийн нүүрний алхмаас нэвтэрсэн хэрэглэгч камерын шалгалт эхлүүлнэ.
Сервер шалгалтыг амжилттай дуусгавал дараагийн алхам нээгдэнэ. Бүртгэлийн
баталгаажсан төлөвийг тусдаа баталгаажуулалтын үйлчилгээ олгоно.

Өмнөх **VPS maintenance deployment** workflow зөвхөн гараар ажиллана;
`main` push нь VPS deployment эхлүүлэхгүй. Hostinger-ийн хуучин хаяг хэвээр.
Custom domain-ийг Cloudflare-д тусад нь холбох шаардлагатай.

Local шалгах: `frontend` дотроос `npm test`, `npm run lint`,
`npm run build`, `npx wrangler deploy --dry-run --config ../infrastructure/cloudflare/wrangler.jsonc`.
`npm run preview:cloudflare` нь Worker-ийг local дээр ажиллуулна.
Зар, зураг, profile-ийн demo мэдээлэл browser дотроо хэвээр.

VPS administrator нь `sudo bash infrastructure/vps/install-ml-service.sh backend/liveness`
командаар ML service-ийг тусад нь суулгана. Installer нь Python орчин, model
хадгалах хавтас, `hamtry-liveness` service болон зөвхөн Hamtry-ийн NGINX ML замыг
тохируулна. Model анх татагдахад хэдэн минут шаардагдаж болно. Health болон
session шалгалтын дараа жинхэнэ камераар тусад нь турших шаардлагатай.

2026-10-22-нд VPS болон Cloudflare замаар health, session, буруу зураг,
дахин ашигласан session, хэт том хүсэлт болон нүүргүй туршилтын зургийн шалгалт
амжилттай болсон. Бодит камераар амжилттай selfie баталгаажуулахыг тусад нь шалгана.
