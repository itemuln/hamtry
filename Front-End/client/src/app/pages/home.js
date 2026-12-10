import { setupLoginOnboarding } from './login-onboarding.js'
import { Scope, $, createMotion, listen, onCleanup, required, untrack, useEffect, flushEffects } from '@hamtry/library'
import { conditionOptions, districtOptions, districts } from '../data/search-options.js'
import { budgetFromSlider, budgetSlider, budgetToSlider, districtIllustration, syncBudgetSlider } from '../components/search-controls.js'
import { findListings, initialFilters, money, readRoute, validLocation } from '../state/model.js'
import { mobileSearchBar, mobileSearchDialog, setupMobileSearch } from '../components/mobile-search.js'
import { createAppState } from '../state/store.js'
import { signupChallenge } from '../state/turnstile.js'
import { request, currentUser, publishListing, savePropertyDraft } from '../state/api.js'
import { dashboardMarkup, setupDashboard, updateDashboard } from './dashboard.js'
import { notificationMarkup, setupNotifications } from './activity.js'
import { accountSettingsMarkup, setupAccountSettings, setupAuthActions } from './account-settings.js'
import { chatMarkup, setupChat } from './chat/index.js'
import './chat/style.css'

const searchIcons = {
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  rooms: '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
  roommates: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2"/>',
  location: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  conditions: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  budget: '<path d="M3 7V5a2 2 0 0 1 2-2h13v4M3 7h18v14H5a2 2 0 0 1-2-2Z"/><path d="M16 12h5v5h-5Z"/>',
  smokeFree: '<path d="M3 14h13v4H3ZM19 14v4M22 14v4M17 9c0-2-3-2-3-4M3 3l18 18"/>',
  pets: '<ellipse cx="12" cy="16" rx="5" ry="4"/><ellipse cx="5" cy="9" rx="2" ry="3"/><ellipse cx="10" cy="5" rx="2" ry="3"/><ellipse cx="16" cy="5" rx="2" ry="3"/><ellipse cx="21" cy="10" rx="2" ry="3"/>',
  furnished: '<path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M4 10a2 2 0 0 1 2 2v3h12v-3a2 2 0 0 1 4 0v7H2v-7a2 2 0 0 1 2-2ZM5 19v2M19 19v2"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r="1"/>',
  clean: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4M18 4h4"/>',
  work: '<rect x="5" y="4" width="14" height="12" rx="2"/><path d="M5 16 2 20h20l-3-4M10 8h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  message: '<path d="M21 11a8 8 0 0 1-8 8H7l-5 3V11a9 9 0 0 1 18 0Z"/>',
  money: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9h.01M18 15h.01"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/>',
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M9 4H4v16h5m5-13 5 5-5 5M8 12h11"/>',
  moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4M12 17h.01"/>',
  bell: '<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4ZM10 20h4"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  next: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  share: '<path d="M12 15V4m-4 4 4-4 4 4M5 12v7h14v-7"/>',
}
const searchIcon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${searchIcons[name]}</svg>`
const text = (root, selector, value) => { required(selector, root).textContent = value }

// Page нь light DOM: layout/SEO нь хуудасных, дахин ашиглах controls нь Shadow DOM-той.
export class HamtryHome extends HTMLElement {
  state = createAppState()
  cards = new Map()
  previousPage = 'rooms'
  connectedCallback() {
    if (this.scope) return
    if (!this.rendered) { this.render(); this.rendered = true }
    this.scope = new Scope()
    this.scope.run(() => this.setup())
  }
  disconnectedCallback() { this.scope?.dispose(); this.scope = undefined }
  render() {
    this.innerHTML = `
      <a class="skip-link" href="#main-content">Үндсэн агуулга руу очих</a>
      <header class="site-header">
        <a class="wordmark" href="#rooms" aria-label="Hamtry нүүр"><span class="brand-mark" aria-hidden="true">h.</span>hamtry<span class="brand-period">.</span></a>
        <nav id="main-nav" class="main-nav" aria-label="Үндсэн цэс"><span class="nav-indicator" aria-hidden="true" hidden></span><a href="#map" data-nav="map"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5Z"/></svg><span>Map</span></a><a href="#rooms" data-nav="home">${searchIcon('rooms')}<span>Нүүр хуудас</span></a><a href="#chat" data-nav="chat">${searchIcon('message')}<span>Чат</span></a></nav>
        <div class="header-actions"><button type="button" class="header-notifications" data-notifications aria-label="Мэдэгдэл">${searchIcon('bell')}<span class="notification-badge" data-notification-count hidden></span></button><button type="button" class="host-button add-listing-button" aria-haspopup="dialog" aria-controls="listing-type-menu" aria-expanded="false">${searchIcon('plus')}Зар нэмэх</button><button type="button" class="menu-button" aria-label="Цэс" aria-haspopup="dialog" aria-controls="header-menu" aria-expanded="false">${searchIcon('menu')}</button><button type="button" class="profile-button" data-action="profile" aria-label="Миний орон зай"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="3"/><path d="M6 19a6 6 0 0 1 12 0"/></svg></button></div>
      </header>
      <div class="search-dock browse-search-dock">
      ${mobileSearchBar(searchIcon)}
      <form class="header-search" aria-label="Өрөө эсвэл хамтрагч хайх"><div class="search-surface" aria-hidden="true"></div>
        <button type="button" class="search-segment" popovertarget="search-kind" aria-expanded="false"><span class="step-heading">${searchIcon('roommates')}Юу хайх вэ?</span><span class="search-value" data-search-summary="kind">Өрөө</span></button>
        <button type="button" class="search-segment" popovertarget="search-district" aria-expanded="false"><span class="step-heading">${searchIcon('location')}Хаана</span><span class="search-value" data-search-summary="district">Бүх дүүрэг</span></button>
        <button type="button" class="search-segment search-query" popovertarget="search-keywords" aria-expanded="false"><span class="step-heading">${searchIcon('conditions')}Нөхцөл </span><span class="search-value" data-search-summary="query">Нөхцөл сонгох</span><span class="search-compact-summary" aria-hidden="true">Нөхцөл</span></button>
        <button type="button" class="search-segment" popovertarget="search-budget" aria-expanded="false"><span class="step-heading">${searchIcon('budget')}Төсөв</span><span class="search-value" data-search-summary="maxPrice">Төсөв сонгох</span></button>
        <div id="search-kind" class="search-panel" popover="manual" role="dialog" aria-labelledby="kind-panel-title">
          <h2 id="kind-panel-title">Юу хайж байна?</h2><p class="search-panel-hint">Хайх зүйлээ сонгоод эхэлье.</p>
          <div class="search-kind-choices"><button type="button" data-search-kind="roommates" aria-pressed="false">${searchIcon('roommates')}<strong>Өрөөний хамтрагч</strong><span>Нэг хэмнэлтэй хүнээ олох</span>${searchIcon('next')}</button><button type="button" data-search-kind="rooms" aria-pressed="true">${searchIcon('rooms')}<strong>Өрөө</strong><span>Амьдрах орон зайгаа олох</span>${searchIcon('next')}</button></div>
        </div>
        <div id="search-district" class="search-panel" popover="manual" role="dialog" aria-labelledby="district-panel-title">
          <div class="location-panel-heading"><h2 id="district-panel-title">Дүүргээ сонгох</h2><section class="browse-choice" aria-label="Өрөөнүүдийг харах хэлбэр"><nav class="browse-mode" aria-label="Жагсаалт эсвэл газрын зураг"><a href="#list" data-browse-view="list"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/></svg>Өрөөнүүд</a><a href="#map" data-browse-view="map" aria-label="Газрын зураг" title="Газрын зураг"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/></svg><span class="map-label">Газрын зураг</span></a></nav></section></div><fieldset class="search-options"><legend>Хаана амьдрах вэ?</legend>${districtOptions.map(([value, label]) => `<label><input type="radio" name="district" value="${value}" ${value === 'all' ? 'checked' : ''}>${districtIllustration(value)}<span>${label}</span></label>`).join('')}</fieldset>
          <div class="search-panel-actions"><button type="button" data-clear-search="district">Цэвэрлэх</button><button type="button" data-search-next="search-keywords">Үргэлжлүүлэх</button></div>
        </div>
        <div id="search-budget" class="search-panel" popover="manual" role="dialog" aria-labelledby="budget-panel-title">
          <h2 id="budget-panel-title">Сарын төсөв</h2>${budgetSlider('desktop-budget-range')}
          <div class="search-panel-actions"><button type="button" data-clear-search="maxPrice">Цэвэрлэх</button><button class="finish-search" type="submit">Хайх</button></div>
        </div>
        <div id="search-keywords" class="search-panel" popover="manual" role="dialog" aria-labelledby="keywords-panel-title">
          <h2 id="keywords-panel-title">Танд юу чухал вэ?</h2>
          <fieldset class="search-options condition-options" aria-label="Хүссэн нөхцөлүүд">${conditionOptions.map(([condition, icon]) => `<label><input type="checkbox" name="conditions" value="${condition}">${searchIcon(icon)}<span>${condition}</span></label>`).join('')}</fieldset>
          <div class="search-panel-actions"><button type="button" class="reset-filters">Цэвэрлэх</button><button type="button" data-search-next="search-budget">Үргэлжлүүлэх</button></div>
        </div>
        <button type="submit" class="search-submit" aria-label="Хайх"><span class="search-submit-surface" aria-hidden="true"></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><span class="search-submit-label">Хайх</span></button>
      </form>
      </div>
      ${mobileSearchDialog(searchIcon)}
      <main id="main-content">
      ${dashboardMarkup()}
      ${notificationMarkup()}
      ${chatMarkup()}
          <section class="listing-section page-width" id="results" tabindex="-1" aria-label="Өрөөнүүд">
                        <div class="results-meta"><p class="result-count" role="status" aria-live="polite"></p></div>
                        <div class="browse-layout"><hamtry-immersive-map class="browse-map" embedded></hamtry-immersive-map><div class="listing-results"><p class="map-location-note" hidden>Эдгээр хамтрагчийн байршил оруулаагүй байна.</p><div class="listing-grid"></div>
                        <button class="load-more" type="button" hidden>Дараагийн сонголтууд</button><div class="empty-state" hidden><span aria-hidden="true">⌂</span><h3></h3><p></p><hamtry-button class="empty-action">Шүүлтүүр цэвэрлэх</hamtry-button></div></div></div>
                      </section>
                </main>
      <footer class="page-width"><a class="wordmark" href="#rooms">hamtry.</a><div><a href="/#policy">Нууцлал</a><a href="/#policy-terms">Үйлчилгээний нөхцөл</a></div></footer>
      <div class="toast" role="status" aria-live="polite" hidden></div>
      <hamtry-dialog class="profile-dialog" heading="Миний орон зай"><section class="account-section" hidden><form class="account-form"><label class="account-name" hidden>Таны нэр<input name="name" autocomplete="name" maxlength="80"></label><label>И-мэйл<input name="email" type="email" autocomplete="email" required maxlength="254"></label><label>Нууц үг<input name="password" type="password" autocomplete="current-password" required minlength="10" maxlength="128"></label><div data-signup-challenge hidden></div><p class="account-feedback" role="status"></p><button class="account-submit" type="submit">Нэвтрэх</button><button class="account-mode" type="button">Шинэ бүртгэл үүсгэх</button><button class="account-mode" type="button" data-google-signin hidden>Google-ээр нэвтрэх</button><button class="account-mode" type="button" data-request-reset hidden>Нууц үг мартсан</button></form><div class="account-current" hidden><strong class="account-display-name"></strong><p class="account-email"></p>${accountSettingsMarkup()}<button class="account-logout" type="button">Гарах</button></div></section><div class="role-choices"><button type="button" data-role="seeker"><span>⌕</span><strong>Өрөө, хамтрагч хайх</strong><small>Сонголтоо хайж, хадгалах</small></button><button type="button" data-role="provider"><span>⌂</span><strong>Өрөө санал болгох</strong><small>Өрөөний мэдээллээ бэлдэх</small></button></div><p class="demo-note" hidden></p></hamtry-dialog>
      <div id="header-menu" class="header-menu" popover="auto" role="dialog" aria-label="Цэс"><button type="button" class="dashboard-menu-button">${searchIcon('dashboard')}<span>Дашбоард руу орох</span></button><button type="button" class="appearance-toggle" role="switch" aria-checked="false">${searchIcon('moon')}<span>Харанхуй горим</span><span class="appearance-switch" aria-hidden="true"></span></button><div class="future-options" aria-label="Тун удахгүй"><button type="button" data-notifications>${searchIcon('bell')}<span>Мэдэгдэл</span></button><button type="button" disabled>${searchIcon('shield')}<span>Аюулгүй амьдрах</span><small>Тун удахгүй</small></button><button type="button" disabled>${searchIcon('help')}<span>Тусламж</span><small>Тун удахгүй</small></button></div><button type="button" class="header-logout" hidden>${searchIcon('logout')}<span>Гарах</span></button></div>
      <div id="listing-type-menu" class="listing-type-menu" popover="auto" role="dialog" aria-label="Зар нэмэх"><button type="button" data-post-kind="room">${searchIcon('rooms')}<span><strong>Өрөөгөө санал болгох</strong><small>Өрөөний зар нэмэх</small></span>${searchIcon('next')}</button><button type="button" data-post-kind="seeker">${searchIcon('roommates')}<span><strong>Өөрийгөө танилцуулах</strong><small>Хамтрагч хайх зар нэмэх</small></span></button></div>
      <hamtry-dialog class="publish-dialog" heading="Өрөөгөө санал болгох"><p class="demo-note">Зар нийтлэхийн тулд үйлчилгээтэй холбогдож нэвтэрнэ үү.</p><form class="publish-form"><div class="form-intro"><h3>Өрөөний зар үүсгэх</h3><p>Хүмүүс таны байрыг ойлгоход хэрэгтэй мэдээллээ оруулаарай. Урьдчилан хараад нийтлэх боломжтой.</p></div><div class="form-section"><h4>Үндсэн мэдээлэл</h4><p>Байршил, үнэ болон нүүх боломжтой өдрөө оруулна уу.</p><hamtry-input name="title" label="Зарын гарчиг" required maxlength="100" placeholder="Жишээ: Гэрэлтэй хувийн өрөө"></hamtry-input><hamtry-select name="district" label="Дүүрэг" required>${districts.map(name => `<option>${name}</option>`).join('')}</hamtry-select><hamtry-input name="price" type="number" label="Сарын түрээс (₮)" required min="1" max="100000000" step="1" placeholder="750000"></hamtry-input><hamtry-input name="available" type="date" label="Нүүх боломжтой өдөр" required></hamtry-input><hamtry-input name="area" label="Хороолол, ойр орчим" maxlength="100" placeholder="Жишээ: 11-р хороолол"></hamtry-input><hamtry-input name="size" label="Өрөөний талбай (заавал биш)" maxlength="80" placeholder="Жишээ: 18 м²"></hamtry-input></div><fieldset class="location-fields"><legend>Байрны байршил</legend><p>Газрын зураг дээр дарж цэгээ сонгоно уу. Эсвэл координатаа оруулж болно.</p><hamtry-apartment-map pick-location></hamtry-apartment-map><div class="coordinates"><hamtry-input name="latitude" type="number" label="Өргөрөг" required min="-85" max="85" step="any" placeholder="47.918"></hamtry-input><hamtry-input name="longitude" type="number" label="Уртраг" required min="-180" max="180" step="any" placeholder="106.917"></hamtry-input></div></fieldset><div class="form-section"><h4>Зураг</h4><p>Өрөө болон хамтын хэсгүүдийн тод, бодит зургуудыг нэмээрэй.</p><hamtry-room-editor></hamtry-room-editor></div><div class="form-section"><h4>Амьдрах нөхцөл</h4><p>Төлбөр болон хамт амьдрах нөхцөлийг тодорхой бичвэл хүмүүс шийдвэр гаргахад хялбар.</p><hamtry-input name="bills" label="Хэрэглээний зардал (заавал биш)" maxlength="100" placeholder="Жишээ: Түрээсэнд багтсан"></hamtry-input><hamtry-input name="deposit" label="Барьцаа (заавал биш)" maxlength="100" placeholder="Жишээ: Нэг сарын түрээс"></hamtry-input><hamtry-select name="propertyType" label="Байрны төрөл"><option value="">Сонгох</option><option value="Орон сууц">Орон сууц</option><option value="Хувийн байшин">Хувийн байшин</option><option value="Бусад">Бусад</option></hamtry-select><hamtry-select name="furnishing" label="Өрөөний тавилга"><option value="">Сонгох</option><option value="Тавилгатай">Тавилгатай</option><option value="Тавилгагүй">Тавилгагүй</option><option value="Хэсэгчлэн тавилгатай">Хэсэгчлэн тавилгатай</option></hamtry-select><hamtry-select name="preferredGender" label="Хамтрагчийн сонголт"><option value="">Сонгох</option><option value="Хүйс харгалзахгүй">Хүйс харгалзахгүй</option><option value="Эмэгтэй">Эмэгтэй</option><option value="Эрэгтэй">Эрэгтэй</option><option value="Хос зөвшөөрнө">Хос зөвшөөрнө</option><option value="Хос зөвшөөрөхгүй">Хос зөвшөөрөхгүй</option></hamtry-select><hamtry-input name="stayLength" label="Байх хугацаа (заавал биш)" maxlength="100" placeholder="Жишээ: 3–24 сар"></hamtry-input><hamtry-textarea name="description" label="Өрөө ба хамтын амьдралын нөхцөл" required maxlength="1500" placeholder="Өрөө, хамтын хэсэг, гэрийн дүрэм болон хамт амьдрах хүмүүсийн тухай бичээрэй."></hamtry-textarea></div><hamtry-button type="submit">Урьдчилан харах ↗</hamtry-button></form><div class="publish-preview" hidden><div class="preview-copy"></div><div class="dialog-actions"><hamtry-button variant="secondary" class="edit-draft">Засах</hamtry-button><hamtry-button variant="outline" class="save-property-draft">Ноорог хадгалах</hamtry-button><hamtry-button class="confirm-publish">Зар нийтлэх</hamtry-button></div></div></hamtry-dialog>
      <hamtry-dialog class="account-reset-dialog" heading="Нууц үг солих"><form class="account-form">
        <label>Шинэ нууц үг<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="128"></label>
        <p role="status"></p><button type="submit">Нууц үг солих</button>
      </form></hamtry-dialog>
      <hamtry-dialog class="seeker-dialog" heading="Хамтрагч хайх зар"><form class="publish-form seeker-form">
        <hamtry-input name="title" label="Зарын гарчиг" required minlength="3" maxlength="100"></hamtry-input>
        <hamtry-select name="district" label="Сонирхож буй дүүрэг" required>${districts.map(name => `<option>${name}</option>`).join('')}</hamtry-select>
        <hamtry-input name="price" type="number" label="Сарын төсөв (₮)" min="1" max="100000000" step="1" required></hamtry-input>
        <hamtry-input name="available" type="date" label="Нүүх боломжтой өдөр" required></hamtry-input>
        <hamtry-textarea name="description" label="Өөрийн тухай" required minlength="10" maxlength="1500"></hamtry-textarea>
        <p class="seeker-feedback" role="status"></p><hamtry-button type="submit">Зар нийтлэх</hamtry-button>
      </form></hamtry-dialog>`
  }
  setup() {
    const { state } = this
    const motion = createMotion()
    let toastTimer, mutationController, draft, draftRecords = [], editingId = null, saving = false, active = true, lastIds = null, lastSearchLabel, detailId, expandedCard
    const seekerDialog = required('.seeker-dialog', this)
    const profile = required('.profile-dialog', this), publish = required('.publish-dialog', this), listingType = required('#listing-type-menu', this)
    const toast = message => {
      clearTimeout(toastTimer)
      const node = required('.toast', this); node.textContent = message; node.hidden = false
      toastTimer = setTimeout(() => { node.hidden = true }, 3500)
    }
    onCleanup(() => { active = false; clearTimeout(toastTimer); mutationController?.abort(); profile.close(); publish.close(); seekerDialog.close(); listingType.hidePopover() })
    let accountMode = 'login', accountBusy = false, searchRevision = 0, accountRevision = 0, loadedPreferenceUser = null, searchPreferences = null
    const accountChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('hamtry-account') : null
    onCleanup(() => accountChannel?.close())
    const clearAccount = () => {
      accountRevision++
      loadedPreferenceUser = null; searchPreferences = null
      state.user.set(null); state.saved.set([]); state.remoteSaved.set([]); state.published.set([]); state.role.set('seeker')
      state.filters.set({ ...initialFilters }); state.kind.set('rooms')
      mutationController?.abort(); publish.close(); seekerDialog.close(); draft = undefined; draftRecords = []; editingId = null
      const form = required('.seeker-form', this)
      form.reset()
      delete form.dataset.draftId
      delete form.dataset.draftKey
      required('.seeker-feedback', form).textContent = ''
      required('.publish-form', this).reset()
      required('hamtry-room-editor', this).reset()
    }
    setupAccountSettings(this, { listen, user: state.user })
    const configureAuth = setupAuthActions(this, {
      listen, clearAccount, onSessionEnded: () => accountChannel?.postMessage('logout')
    })
    const apiController = new AbortController()
    onCleanup(() => apiController.abort())
    const loadAccount = async () => {
      const revision = ++accountRevision
      const user = await currentUser(apiController.signal)
      if (!active || revision !== accountRevision) return
      if (state.user.get() && state.user.get().id !== user?.id) {
        clearAccount()
        if (!user) return
        return loadAccount()
      }
      state.user.set(user)
      if (user) {
        const [saved, mine, preferences] = await Promise.all([
          request('/api/v1/saved', { signal: apiController.signal }),
          request('/api/v1/me/listings', { signal: apiController.signal }),
          request('/api/v1/me/search-preferences', { signal: apiController.signal })
        ])
        if (!active || revision !== accountRevision) return
        state.remoteSaved.set(saved.data); state.saved.set(saved.data.map(item => item.id)); state.published.set(mine.data)
        searchPreferences = preferences.data
        if (loadedPreferenceUser !== user.id) {
          loadedPreferenceUser = user.id
          if (searchPreferences) {
            state.filters.set({ district: searchPreferences.districts[0] || 'all', maxPrice: searchPreferences.maxPrice, query: searchPreferences.query, conditions: searchPreferences.conditions, pets: searchPreferences.pets })
            state.kind.set(searchPreferences.lookingFor)
            if (!location.hash || location.hash === '#rooms') location.hash = searchPreferences.lookingFor
          }
        }
      } else { state.remoteSaved.set([]); state.published.set([]) }
    }
    if (accountChannel) listen(accountChannel, 'message', ({ data }) => {
      if (data === 'logout') clearAccount()
      if (data === 'login') void loadAccount().catch(error => toast(error.message))
    })
    listen(window, 'focus', () => {
      if (state.backend.get()) void loadAccount().catch(error => {
        if (error.status === 403) clearAccount()
      })
    })
    const accountForm = required('.account-form', this), accountFeedback = required('.account-feedback', this)
    const challenge = signupChallenge(required('[data-signup-challenge]', this))
    onCleanup(() => { void challenge.show(false) })
    listen(required('.account-mode', this), 'click', () => {
      accountMode = accountMode === 'login' ? 'register' : 'login'
      required('.account-name', this).hidden = accountMode !== 'register'
      required('[name="name"]', accountForm).required = accountMode === 'register'
      required('[name="password"]', accountForm).autocomplete = accountMode === 'register' ? 'new-password' : 'current-password'
      required('.account-submit', this).textContent = accountMode === 'register' ? 'Бүртгүүлэх' : 'Нэвтрэх'
      required('.account-mode', this).textContent = accountMode === 'register' ? 'Нэвтрэх рүү буцах' : 'Шинэ бүртгэл үүсгэх'
      accountFeedback.textContent = ''
      void challenge.show(accountMode === 'register').catch(error => { accountFeedback.textContent = error.message })
    })
    const authenticate = async (body, mode, demoRole) => {
      if (accountBusy) return
      accountBusy = true; required('.account-submit', this).disabled = true
      accountFeedback.textContent = 'Хүлээнэ үү…'
      try {
        await request(`/api/auth/${mode === 'register' ? 'sign-up' : 'sign-in'}/email`, { method: 'POST', body, headers: mode === 'register' ? challenge.headers() : undefined })
        if (demoRole) state.role.set(demoRole)
        await loadAccount(); accountChannel?.postMessage('login'); accountForm.reset(); accountFeedback.textContent = ''; profile.close(); toast('Нэвтэрлээ.')
        if (demoRole && this.dataset.page !== 'chat') location.hash = demoRole === 'provider' ? 'dashboard' : 'rooms'
      } catch (error) { accountFeedback.textContent = error.message }
      finally { if (mode === 'register') challenge.reset(); accountBusy = false; required('.account-submit', this).disabled = false }
    }
    listen(accountForm, 'submit', event => {
      event.preventDefault()
      const fields = new FormData(accountForm), body = { email: fields.get('email'), password: fields.get('password') }
      if (accountMode === 'register') body.name = fields.get('name')
      void authenticate(body, accountMode)
    })
    const signOut = async () => {
      try { await disconnectPush().catch(() => {}); await request('/api/auth/sign-out', { method: 'POST', body: {} }); clearAccount(); accountChannel?.postMessage('logout'); profile.close(); toast('Гарлаа.') } catch (error) { toast(error.message) }
    }
    listen(required('.account-logout', this), 'click', signOut)
    let preferenceSave = Promise.resolve()
    const saveSearch = kind => {
      const user = state.user.get()
      if (!user) return
      const filter = state.filters.get()
      const body = { lookingFor: kind, districts: filter.district === 'all' ? [] : [filter.district], minPrice: 0, maxPrice: filter.maxPrice, notifications: searchPreferences?.notifications || false, query: filter.query, conditions: filter.conditions, pets: filter.pets }
      preferenceSave = preferenceSave.then(async () => {
        if (!active || state.user.get()?.id !== user.id || JSON.stringify(body) === JSON.stringify(searchPreferences)) return
        const result = await request('/api/v1/me/search-preferences', { method: 'PUT', body })
        if (active && state.user.get()?.id === user.id) searchPreferences = result.data
      }).catch(error => { if (active && state.user.get()?.id === user.id) toast(`Шүүлтүүр хадгалж чадсангүй: ${error.message}`) })
    }
    useEffect(() => {
      const enabled = state.backend.get(), user = state.user.get()
      required('.account-section', this).hidden = !enabled
      accountForm.hidden = Boolean(user); required('.account-current', this).hidden = !user
      required('.header-logout', this).hidden = !user
      required('.account-display-name', this).textContent = user?.name || ''; required('.account-email', this).textContent = (user?.email?.endsWith('@phone.hamtry.invalid') ? 'Утсаар бүртгүүлсэн' : user?.email) || ''
      required('.profile-dialog .role-choices', this).hidden = true
      required('.profile-dialog .demo-note', this).textContent = enabled ? 'Бүртгэлээрээ нэвтэрч зар нийтэлж, сонголтоо хадгалаарай.' : 'Үйлчилгээтэй холбогдож байна. Холболтгүй бол хуудсаа дахин ачаална уу.'
      required('.publish-dialog > .demo-note', this).textContent = enabled ? 'Нийтэлсэн зар бусад хэрэглэгчдэд харагдана. Байршил болон зургаа шалгаарай.' : 'Зар нийтлэхийн тулд үйлчилгээтэй холбогдож нэвтэрнэ үү.'
    })
    setupLoginOnboarding(this, state, loadAccount)
    const fetchCatalog = async (cursor = null) => {
      const revision = ++searchRevision, filter = state.filters.get(), route = state.route.get()
      const kind = ['rooms','roommates'].includes(route.page) ? route.page : state.kind.get()
      const labels = { 'Тамхи татдаггүй':'non_smoking','Амьтан зөвшөөрнө':'pet_friendly','Тавилгатай':'furnished','Wi-Fi':'wifi','Цэвэрч':'tidy','Гэрээс ажилладаг':'work_from_home' }
      const query = new URLSearchParams({ kind, limit: '100' })
      if (kind !== 'roommates' && filter.district !== 'all') query.set('district', filter.district)
      if (filter.maxPrice) query.set('maxPrice', filter.maxPrice)
      if (filter.query) query.set('q', filter.query)
      if (filter.conditions.length) query.set('conditions', filter.conditions.map(label => labels[label]).join(','))
      if (cursor) query.set('cursor', cursor)
      state.loading.set(true)
      try {
        const result = await request(`/api/v1/listings?${query}`, { signal: apiController.signal })
        if (!active || revision !== searchRevision) return
        state.catalog.set(cursor ? [...(state.catalog.get() || []), ...result.data] : result.data); state.nextCursor.set(result.pagination.nextCursor)
      } catch (error) { if (active && error.name !== 'AbortError') toast(error.message) }
      finally { if (active && revision === searchRevision) state.loading.set(false) }
    }
    useEffect(() => {
      if (!state.backend.get()) return
      state.filters.get(); state.kind.get(); state.route.get()
      const timer = setTimeout(() => { void fetchCatalog() }, 150)
      onCleanup(() => clearTimeout(timer))
    })
    useEffect(() => {
      const route = state.route.get()
      if (!state.backend.get() || route.page !== 'detail') return
      const controller = new AbortController()
      onCleanup(() => controller.abort())
      void request(`/api/v1/listings/${encodeURIComponent(route.id)}`, { signal: controller.signal }).then(result => {
        if (!active || controller.signal.aborted) return
        state.detailError.set(null); state.detail.set(result.data)
        const viewer = state.user.get()
        if (viewer && viewer.id !== result.data.ownerId && result.data.kind === 'rooms')
          void request(`/api/v1/listings/${encodeURIComponent(route.id)}/views`, { method: 'POST', signal: controller.signal }).catch(() => {})
        if (result.data.kind === 'roommates') { this.previousPage = 'roommates'; state.kind.set('roommates') }
      }).catch(error => { if (active && !controller.signal.aborted) state.detailError.set(route.id); if (active && error.status !== 404 && error.name !== 'AbortError') toast(error.message) })
    })
    listen(required('.load-more', this), 'click', () => { if (!state.loading.get()) void fetchCatalog(state.nextCursor.get()) })
    useEffect(() => { required('.load-more', this).hidden = !state.nextCursor.get(); required('.load-more', this).disabled = state.loading.get() })
    void request('/api/v1/health', { signal: apiController.signal }).then(async health => {
      if (!active || health.service !== 'hamtry-api') return
      state.connection.set('server'); state.backend.set(true); configureAuth(health.authFeatures); challenge.configure(health.authFeatures?.turnstileSiteKey)
      await loadAccount()
    }).catch(error => { if (active) state.connection.set('error'); if (active && error.status !== 404 && error.name !== 'AbortError') toast('Үйлчилгээтэй холбогдож чадсангүй. Хуудсаа дахин ачаална уу.') })
    const save = async id => {
      if (state.backend.get() && state.user.get()) {
        try { await request(`/api/v1/saved/${encodeURIComponent(id)}`, { method: state.saved.get().includes(id) ? 'DELETE' : 'PUT' }) } catch (error) { toast(error.message); return }
      }
      const persisted = state.toggleSaved(id)
      toast(persisted ? state.saved.get().includes(id) ? 'Сонголт хадгалагдлаа ♥' : 'Хадгалсан сонголтоос хаслаа' : 'Энэ удаа хөтөч дээр хадгалж чадсангүй. Сонголт түр хадгалагдсан.')
    }
    const mainNav = required('#main-nav', this), navIndicator = required('.nav-indicator', this)
    const updateNavIndicator = () => {
      const selected = mainNav.querySelector('[aria-current="page"]')
      if (!selected) { navIndicator.hidden = true; motion.stop(navIndicator); return }
      const before = navIndicator.hidden ? null : navIndicator.getBoundingClientRect()
      const nav = mainNav.getBoundingClientRect(), target = selected.getBoundingClientRect()
      navIndicator.hidden = false
      navIndicator.style.left = `${target.left - nav.left + mainNav.scrollLeft}px`
      navIndicator.style.top = `${target.top - nav.top}px`
      navIndicator.style.width = `${target.width}px`
      navIndicator.style.height = `${target.height}px`
      if (!before || !target.width || !target.height) return
      // Өмнөх харагдаж буй байрлалаас шинэ tab руу зөвхөн indicator-ийг хөдөлгөнө.
      motion.play(navIndicator, { transform: [`translate(${before.left - target.left}px,${before.top - target.top}px) scale(${before.width / target.width},${before.height / target.height})`, 'none'] }, { duration: 300, ease: 'cubic-bezier(.25,.1,.25,1)' })
    }
    listen(window, 'resize', updateNavIndicator)
    this.saveListing = save
    onCleanup(() => { this.saveListing = undefined })
    listen(required('.skip-link', this), 'click', event => {
      event.preventDefault()
      const heading = required(state.route.get().page === 'dashboard' ? '#dashboard-top' : '#results', this)
      heading.tabIndex = -1; heading.focus(); heading.scrollIntoView()
    })
    const showPublish = (listing = null) => {
      if (saving) return
      if (!state.backend.get()) { toast('Үйлчилгээтэй холбогдож чадсангүй. Дахин оролдоно уу.'); return }
      if (!state.user.get()) { profile.showModal(); return }
      closeSearchPanels()
      editingId = listing?.id || null; draft = undefined; draftRecords = []
      const form = required('.publish-dialog .publish-form', this)
      form.reset()
      const editor = required('hamtry-room-editor', this)
      editor.reset(); editor.hidden = Boolean(listing)
      required('.edit-media-note', this).hidden = !listing
      const map = required('[pick-location]', this)
      map.location = listing?.location || null
      publish.setAttribute('heading', listing ? 'Зар засах' : 'Өрөөгөө санал болгох')
      required('.save-property-draft', this).textContent = listing?.status === 'published' ? 'Нийтлэлээс буулгаж ноороглох' : 'Ноорог хадгалах'
      if (listing) {
        for (const [name, value] of Object.entries({
          title: listing.title, district: listing.district, price: listing.price,
          deposit: listing.deposit ?? '', utilities: listing.utilities ?? '',
          available: listing.available.replaceAll('.', '-'), description: listing.description,
          longitude: listing.location?.[0] ?? '', latitude: listing.location?.[1] ?? '',
          area: listing.area || '', size: listing.size || '', bills: listing.bills || '', deposit: listing.deposit || '',
          propertyType: listing.propertyType || '', furnishing: listing.furnishing || '', preferredGender: listing.preferredGender || '', stayLength: listing.stayLength || ''
        })) required(`[name="${name}"]`, form).value = value
      }
      required('.publish-form', this).hidden = false; required('.publish-preview', this).hidden = true
      publish.showModal()
    }
    setupDashboard(this, { showPublish, toast, listen })
    const chat = setupChat(this, listen)
    const disconnectPush = setupNotifications(this, {
      listen, user: state.user, openChat: id => chat.openThread(id), onLogin: () => profile.showModal()
    })
    const addListing = required('.add-listing-button', this)
    const positionHeaderMenu = (menu, button) => {
      const anchor = button.getBoundingClientRect()
      menu.style.left = `${Math.max(12, Math.min(anchor.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 12))}px`
      menu.style.top = `${anchor.bottom + 10}px`
      menu.style.maxHeight = `${Math.max(120, window.innerHeight - anchor.bottom - 26)}px`
    }
    const closeListingMenu = onComplete => {
      if (!listingType.matches(':popover-open')) { onComplete?.(); return }
      motion.play(listingType, { opacity: [getComputedStyle(listingType).opacity, 0], transform: ['none', 'translateY(-5px)'] }, { duration: 180, onComplete: () => { listingType.hidePopover(); onComplete?.() } })
    }
    listen(addListing, 'click', () => {
      if (listingType.matches(':popover-open')) { closeListingMenu(); return }
      closeSearchPanels()
      listingType.showPopover()
      positionHeaderMenu(listingType, addListing)
      motion.play(listingType, { opacity: [0, 1], transform: ['translateY(-8px)', 'none'] }, { duration: 360, ease: 'cubic-bezier(.25,.1,.25,1)' })
    })
    listen(listingType, 'toggle', () => {
      const open = listingType.matches(':popover-open')
      addListing.setAttribute('aria-expanded', String(open))
      if (!open) motion.stop(listingType)
    })
    listen(window, 'resize', () => { if (listingType.matches(':popover-open')) positionHeaderMenu(listingType, addListing) })
    listen(window, 'scroll', () => { if (listingType.matches(':popover-open')) listingType.hidePopover() }, { passive: true })
    const menuButton = required('.menu-button', this), dashboardToggle = required('.dashboard-menu-toggle', this)
    const headerMenu = required('#header-menu', this)
    let activeMenuButton = menuButton
    listen(required('.header-logout', this), 'click', () => { headerMenu.hidePopover(); void signOut() })
    const dashboardMenuButton = required('.dashboard-menu-button', this)
    listen(dashboardMenuButton, 'click', () => {
      headerMenu.hidePopover()
      if (state.user.get()?.advertiser) location.hash = 'dashboard'
      else if (state.user.get()) location.hash = 'profile'
      else profile.showModal()
    })
    const appearanceToggle = required('.appearance-toggle', this)
    const applyAppearance = mode => {
      this.dataset.appearance = mode
      document.documentElement.dataset.appearance = mode
      appearanceToggle.setAttribute('aria-checked', String(mode === 'dark'))
    }
    applyAppearance(document.documentElement.dataset.appearance === 'dark' ? 'dark' : 'light')
    listen(appearanceToggle, 'click', () => {
      const mode = this.dataset.appearance === 'dark' ? 'light' : 'dark'
      applyAppearance(mode)
      try { localStorage.setItem('hamtry:appearance', mode) } catch { toast('Өнгө солигдлоо. Энэ хөтөчид хадгалж чадсангүй.') }
    })
    for (const button of [menuButton, dashboardToggle]) listen(button, 'click', () => {
      if (headerMenu.matches(':popover-open')) { headerMenu.hidePopover(); return }
      activeMenuButton = button
      closeSearchPanels()
      headerMenu.showPopover()
      positionHeaderMenu(headerMenu, button)
      motion.play(headerMenu, { opacity: [0, 1], transform: ['translateY(-6px)', 'none'] }, { duration: 280, ease: 'cubic-bezier(.25,.1,.25,1)' })
    })
    listen(headerMenu, 'toggle', () => {
      const open = headerMenu.matches(':popover-open')
      for (const button of [menuButton, dashboardToggle]) button.setAttribute('aria-expanded', String(open))
      if (!open) motion.stop(headerMenu)
    })
    listen(window, 'resize', () => { if (headerMenu.matches(':popover-open')) positionHeaderMenu(headerMenu, activeMenuButton) })
    listen(window, 'scroll', () => { if (headerMenu.matches(':popover-open')) headerMenu.hidePopover() }, { passive: true })
    onCleanup(() => headerMenu.hidePopover())
    for (const node of $('[data-action]', this)) listen(node, 'click', () => node.dataset.action === 'profile' ? profile.showModal() : showPublish())
    listen(required('[data-post-kind="room"]', this), 'click', () => closeListingMenu(() => { if (active) showPublish() }))
    listen(required('[data-post-kind="seeker"]', this), 'click', () => closeListingMenu(() => {
      if (!active) return
      if (state.user.get()) seekerDialog.showModal()
      else profile.showModal()
    }))
    const seekerForm = required('.seeker-form', this)
    listen(seekerForm, 'submit', async event => {
      event.preventDefault()
      if (saving || !state.user.get()) return
      saving = true
      const controller = new AbortController()
      mutationController = controller
      const { signal } = controller
      const button = required('[type="submit"]', seekerForm), feedback = required('.seeker-feedback', seekerForm)
      button.disabled = true
      feedback.textContent = 'Хадгалж байна…'
      try {
        const body = Object.fromEntries(new FormData(seekerForm))
        body.price = Number(body.price)
        body.kind = 'roommates'
        const key = JSON.stringify(body)
        if (seekerForm.dataset.draftKey !== key) {
          const { data } = await request('/api/v1/listings', { method: 'POST', body, signal })
          seekerForm.dataset.draftId = data.id
          seekerForm.dataset.draftKey = key
        }
        const listing = await publishListing(seekerForm.dataset.draftId, signal)
        if (signal.aborted) return
        delete seekerForm.dataset.draftId
        delete seekerForm.dataset.draftKey
        feedback.textContent = ''
        seekerDialog.close(); seekerForm.reset()
        state.catalog.set([listing, ...(state.catalog.get() || [])])
        location.hash = `listing/${listing.id}`
        toast('Зар нийтлэгдлээ.')
      } catch (error) { if (!signal.aborted) feedback.textContent = error.message }
      finally { saving = false; button.disabled = false }
    })
    listen(this, 'click', event => {
      if (!event.target.closest('.site-header nav a')) return
      for (const options of $('.room-options', this)) options.open = false
    })
    listen(window, 'hashchange', () => {
      const route = readRoute(location.hash)
      const previous = state.route.get()
      const update = () => {
        if (!active) return
        state.route.set(route); flushEffects()
        if (route.page !== 'detail' && previous.page !== 'detail' && !this.querySelector('.search-panel:popover-open')) {
          const heading = required(route.page === 'dashboard' ? '#dashboard-top' : '#results', this)
          heading.tabIndex = -1; heading.focus({ preventScroll:true })
        }
      }
      update()
      if (route.page !== 'detail' && previous.page !== 'detail' && !this.querySelector('.search-panel:popover-open')) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    })
    const applyFilters = form => {
      const data = new FormData(form)
      const roommates = this.dataset.searchKind === 'roommates'
      state.filters.set({ ...state.filters.get(), district: roommates ? 'all' : String(data.get('district')), query: '', maxPrice: budgetFromSlider(data.get('maxPrice')), conditions: data.getAll('conditions') })
    }
    listen(this, 'submit', event => {
      if (!event.target.matches('.header-search')) return
      event.preventDefault(); applyFilters(event.target)
      saveSearch(this.dataset.searchKind)
      closeSearchPanels()
      if (!['rooms', 'roommates', 'map', 'list'].includes(state.route.get().page)) location.hash = state.kind.get()
      required('#results', this).focus({ preventScroll: true })
    })
    listen(this, 'change', event => {
      const form = event.target.closest('.header-search')
      if (form) applyFilters(form)
    })
    const searchBar = required('.header-search', this)
    const budgetRange = required('#desktop-budget-range', searchBar)
    listen(budgetRange, 'input', () => syncBudgetSlider(budgetRange))
    const searchPanels = $('.search-panel', this)
    let panelRevision = 0
    const closeSearchPanels = () => {
      panelRevision++
      for (const panel of searchPanels) { motion.stop(panel); panel.hidePopover() }
    }
    const openSearchStep = (id, beforeReveal) => {
      const revision = ++panelRevision
      const current = searchPanels.find(panel => panel.matches(':popover-open'))
      const reveal = () => {
        if (revision !== panelRevision || !id) return
        beforeReveal?.()
        const trigger = required(`.search-segment[popovertarget="${id}"]`, this)
        const panel = required(`#${id}`, this)
        trigger.focus({ preventScroll: true })
        panel.showPopover()
        positionSearchPanel(panel)
        // Нээлтийн эхний frame-ийг toggle event хүлээлгүй тохируулж анивчихыг зогсооно.
        motion.play(panel, { opacity: [0, 1], transform: ['translateY(-12px) scale(.985)', 'none'] }, { duration: 620, ease: navbarEase })
        panel.querySelector('[data-search-kind], input')?.focus({ preventScroll: true })
      }
      if (!current) { reveal(); return }
      const visual = getComputedStyle(current)
      const opacity = visual.opacity, transform = visual.transform
      motion.play(current, { opacity: [opacity, 0], transform: [transform, 'translateY(6px) scale(.99)'] }, {
        duration: 220, ease: 'cubic-bezier(.4,0,1,1)',
        onComplete: () => {
          if (revision !== panelRevision) return
          current.hidePopover()
          reveal()
        },
      })
    }
    for (const trigger of $('.search-segment[popovertarget]', searchBar)) listen(trigger, 'click', event => {
      event.preventDefault()
      const id = trigger.getAttribute('popovertarget')
      openSearchStep(required(`#${id}`, this).matches(':popover-open') ? null : id)
    })
    listen(document, 'pointerdown', event => {
      if (!searchPanels.some(panel => panel.matches(':popover-open'))) return
      if (event.target.closest('[data-action="publish"]')) closeSearchPanels()
      else if (!event.target.closest('.search-panel, .search-segment[popovertarget]')) openSearchStep(null)
    })
    listen(document, 'keydown', event => {
      const current = searchPanels.find(panel => panel.matches(':popover-open'))
      if (event.key !== 'Escape' || !current || document.querySelector('dialog[open]')) return
      event.preventDefault()
      openSearchStep(null)
      required(`.search-segment[popovertarget="${current.id}"]`, this).focus({ preventScroll: true })
    })
    for (const button of $('[data-search-kind]', this)) listen(button, 'click', () => {
      const kind = button.dataset.searchKind
      // Хуучин panel хаагдсаны дараа route, төрөл, layout-ийг нэг дор шинэчилнэ.
      openSearchStep(kind === 'roommates' ? 'search-keywords' : 'search-district', () => {
        state.kind.set(kind)
        if (kind === 'roommates') state.filters.set({ ...state.filters.get(), district: 'all' })
        state.route.set(readRoute(`#${kind}`))
        location.hash = kind
        flushEffects()
      })
    })
    for (const input of $('[name="district"]', searchBar)) listen(input, 'click', () => {
      applyFilters(searchBar)
      openSearchStep('search-keywords')
    })
    for (const button of $('[data-search-next]', this)) listen(button, 'click', () => {
      openSearchStep(button.dataset.searchNext)
    })
    const searchDock = required('.search-dock', this)
    const captureSearchLayout = () => {
      if (motion.reduced) return []
      const targets = $('.search-surface, .search-submit-surface, .search-segment:not([hidden]) .step-heading svg, .search-submit > svg', searchBar)
      const frames = targets.map(target => ({ target, before: target.getBoundingClientRect() })).filter(frame => frame.before.width && frame.before.height)
      for (const { target } of frames) motion.stop(target)
      return frames
    }
    const navbarEase = 'cubic-bezier(.25,.1,.25,1)'
    const animateSearchLayout = frames => {
      const measured = frames.map(frame => ({ ...frame, after: frame.target.getBoundingClientRect() }))
      for (const { target, before, after } of measured) {
        if (!target.isConnected || !after.width || !after.height) continue
        const surface = target.matches('.search-surface, .search-submit-surface')
        const dx = surface ? before.left - after.left : before.left + before.width / 2 - after.left - after.width / 2
        const dy = surface ? before.top - after.top : before.top + before.height / 2 - after.top - after.height / 2
        const sx = surface ? before.width / after.width : 1, sy = surface ? before.height / after.height : 1
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(sx - 1) + Math.abs(sy - 1) < .1) continue
        motion.play(target, { transform: [`translate(${dx}px,${dy}px) scale(${sx},${sy})`, 'none'] }, { duration: 480, ease: navbarEase })
      }
    }
    const positionSearchPanel = panel => {
      const trigger = required(`.search-segment[popovertarget="${panel.id}"]`, this)
      const bar = searchBar.getBoundingClientRect(), anchor = trigger.getBoundingClientRect()
      const top = Math.min(bar.bottom + 12, window.innerHeight - 180)
      panel.style.top = `${Math.max(16, top)}px`
      panel.style.left = `${Math.max(16, Math.min(anchor.left, window.innerWidth - panel.offsetWidth - 16))}px`
      panel.style.maxHeight = `${window.innerHeight - Math.max(16, top) - 16}px`
    }
    for (const panel of searchPanels) listen(panel, 'toggle', () => {
      const trigger = required(`.search-segment[popovertarget="${panel.id}"]`, this)
      const open = panel.matches(':popover-open')
      trigger.setAttribute('aria-expanded', String(open))
      if (!open) motion.stop(panel)
    })
    const updateSearchDock = () => {
      const compact = searchDock.getBoundingClientRect().top <= 0 && window.scrollY > 0
      if (compact !== searchDock.classList.contains('is-compact')) {
        const frames = captureSearchLayout()
        searchDock.classList.toggle('is-compact', compact)
        animateSearchLayout(frames)
        if (!compact) for (const value of $('.search-segment:not([hidden]) .search-value', searchBar)) motion.play(value, { opacity: [0, 1] }, { duration: 240, delay: 90, ease: navbarEase })
      }
      for (const panel of searchPanels) if (panel.matches(':popover-open')) positionSearchPanel(panel)
    }
    listen(window, 'scroll', updateSearchDock, { passive: true })
    listen(window, 'resize', () => { closeSearchPanels(); updateSearchDock() })
    listen(searchBar, 'transitionend', () => {
      for (const panel of searchPanels) if (panel.matches(':popover-open')) positionSearchPanel(panel)
    })
    updateSearchDock()
    onCleanup(closeSearchPanels)
    const updateMobileSearch = setupMobileSearch(this, { state, closeSearchPanels, onSearch: saveSearch })
    for (const button of $('[data-clear-search]', this)) listen(button, 'click', () => {
      const key = button.dataset.clearSearch
      state.filters.set({ ...state.filters.get(), [key]: initialFilters[key] })
    })
    listen(required('.reset-filters', this), 'click', () => state.filters.set({ ...initialFilters }))
    listen(required('.empty-action', this), 'click', () => {
      if (state.route.get().page === 'dashboard') showPublish()
      else if (state.route.get().page === 'saved') location.hash = 'rooms'
      else state.filters.set({ ...initialFilters })
    })
    for (const button of $('[data-role]', this)) listen(button, 'click', async () => {
      const user = state.user.get()
      if (!user || button.disabled) return
      button.disabled = true
      try {
        if (button.dataset.role === 'provider' && !user.advertiser) {
          await request('/api/v1/me/advertiser', { method: 'PUT' })
          if (!active || state.user.get()?.id !== user.id) return
          state.user.set({ ...user, advertiser: true })
        }
        state.role.set(button.dataset.role); profile.close()
        location.hash = button.dataset.role === 'provider' ? 'dashboard' : 'rooms'
      } catch (error) { toast(error.message) }
      finally { button.disabled = false }
    })
    const roomEditor = required('hamtry-room-editor', this)
    const mediaNote = document.createElement('p')
    mediaNote.className = 'demo-note edit-media-note'
    mediaNote.textContent = 'Одоогийн зургууд хэвээр хадгалагдана.'
    mediaNote.hidden = true
    roomEditor.after(mediaNote)
    const picker = required('[pick-location]', this)
    const publishForm = required('.publish-form', this)
    const latitude = required('[name="latitude"]', publishForm), longitude = required('[name="longitude"]', publishForm)
    listen(picker, 'hamtry-location-pick', event => {
      const [lng, lat] = event.detail.location
      latitude.value = lat.toFixed(6); longitude.value = lng.toFixed(6)
    })
    const syncPoint = () => {
      const point = [Number(longitude.value), Number(latitude.value)]
      picker.location = latitude.value && longitude.value && validLocation(point) ? point : null
    }
    listen(latitude, 'change', syncPoint); listen(longitude, 'change', syncPoint)
    listen(required('.browse-map', this), 'hamtry-map-select', event => { location.hash = `listing/${event.detail.id}` })
    listen(publishForm, 'submit', event => {
      event.preventDefault()
      if (saving || (!editingId && !roomEditor.validate())) return
      const data = new FormData(event.target)
      const point = [Number(data.get('longitude')), Number(data.get('latitude'))]
      if (!data.get('longitude') || !data.get('latitude') || !validLocation(point)) { toast('Газрын зураг дээр байршлаа сонгоно уу.'); return }
      const previous = editingId && state.published.get().find(item => item.id === editingId)
      if (editingId && !previous) { toast('Зараа дахин ачаалаад засна уу.'); return }
      draft = { id: `local-${crypto.randomUUID()}`, serverId: editingId, title: String(data.get('title')).trim(), district: String(data.get('district')), price: Number(data.get('price')), available: String(data.get('available')), description: String(data.get('description')).trim(), location: point, area: String(data.get('area')).trim(), size: String(data.get('size')).trim(), bills: String(data.get('bills') || '').trim(), deposit: String(data.get('deposit') || '').trim(), propertyType: String(data.get('propertyType') || '').trim(), furnishing: String(data.get('furnishing') || '').trim(), preferredGender: String(data.get('preferredGender') || '').trim(), stayLength: String(data.get('stayLength') || '').trim(), conditionCodes: previous?.conditionCodes || [], traits: previous?.traits || [], cover: previous?.image || roomEditor.cover, rooms: previous?.rooms || roomEditor.value }
      if (!draft.title || !draft.description) { toast('Гарчиг болон тайлбараа бөглөнө үү.'); return }
      draftRecords = roomEditor.records
      this.renderDetail(required('.preview-copy', this), this.toListing(draft), false, draftRecords)
      event.target.hidden = true; required('.publish-preview', this).hidden = false
      required('hamtry-photo-tour', required('.preview-copy', this)).focus()
    })
    listen(required('.edit-draft', this), 'click', () => {
      publishForm.hidden = false; required('.publish-preview', this).hidden = true
      required('[name="title"]', publishForm).focus()
    })
    const confirm = required('.confirm-publish', this), edit = required('.edit-draft', this)
    const saveDraft = required('.save-property-draft', this)
    const saveProperty = async (shouldPublish, savedDraftId) => {
      const user = state.user.get()
      if ((!draft && !savedDraftId) || saving || !user) return
      const record = draft, photos = editingId ? null : draftRecords
      const controller = new AbortController()
      mutationController = controller
      const { signal } = controller
      const original = shouldPublish ? confirm : saveDraft
      saving = true; confirm.disabled = true; edit.disabled = true; saveDraft.disabled = true
      original.textContent = 'Хадгалж байна…'
      try {
        const id = savedDraftId || await savePropertyDraft(record, photos, signal)
        if (!user.advertiser) {
          await request('/api/v1/me/advertiser', { method: 'PUT', signal })
          if (!signal.aborted) state.user.set({ ...user, advertiser: true })
        }
        const listing = shouldPublish ? await publishListing(id, signal) : null
        if (signal.aborted) return
        if (!savedDraftId) {
          draft = undefined; draftRecords = []; editingId = null; publish.close(); publishForm.reset()
          roomEditor.reset(); roomEditor.hidden = false; picker.location = null
        }
        void loadAccount().catch(error => toast(error.message))
        if (listing) {
          state.catalog.set([listing, ...(state.catalog.get() || []).filter(item => item.id !== listing.id)])
          state.filters.set({ ...initialFilters }); location.hash = `listing/${listing.id}`
          toast('Зар нийтлэгдлээ.')
        } else {
          state.catalog.set((state.catalog.get() || []).filter(item => item.id !== id))
          toast('Ноорог хадгалагдлаа.')
        }
      } catch (error) {
        if (!signal.aborted) {
          void loadAccount().catch(() => {})
          if (['ADVERTISER_REQUIRED', 'LIVENESS_REQUIRED', 'DAN_REQUIRED'].includes(error.code)) {
            publish.close(); profile.showModal()
            required('.account-verification', this).open = true
          }
          toast(error.message)
        }
      } finally {
        saving = false; confirm.disabled = false; edit.disabled = false; saveDraft.disabled = false
        confirm.textContent = 'Зар нийтлэх'
        saveDraft.textContent = editingId && state.published.get().find(item => item.id === editingId)?.status === 'published'
          ? 'Нийтлэлээс буулгаж ноороглох' : 'Ноорог хадгалах'
      }
    }
    listen(confirm, 'click', () => void saveProperty(true))
    listen(saveDraft, 'click', () => void saveProperty(false))
    listen(required('.dashboard-draft-list', this), 'click', event => {
      const editButton = event.target.closest('[data-edit-listing]')
      if (editButton) {
        const listing = state.published.get().find(item => item.id === editButton.dataset.editListing && item.ownerId === state.user.get()?.id)
        if (listing) showPublish(listing)
        return
      }
      const button = event.target.closest('[data-submit-draft]')
      if (button) void saveProperty(true, button.dataset.submitDraft)
    })
    listen(this, 'animationend', event => { if (event.animationName === 'detail-heart-sparkle') event.target.classList.remove('is-celebrating') })
    listen(this, 'click', event => {
      const saveButton = event.target.closest('.detail-save')
      if (saveButton) {
        if (saveButton.getAttribute('aria-pressed') !== 'true' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          saveButton.classList.remove('is-celebrating'); void saveButton.offsetWidth; saveButton.classList.add('is-celebrating')
        }
        save(detailId)
      }
      if (event.target.closest('button.contact-concept, button.detail-message:not(:disabled)')) {
        chat.openListing(detailId)
        location.hash = 'chat'
        if (!state.user.get()) profile.showModal()
      }
      if (event.target.closest('.detail-collapse') && expandedCard) {
        const id = detailId
        const content = required('.detail-content', expandedCard)
        motion.play(content, { opacity: [getComputedStyle(content).opacity, 0], transform: [getComputedStyle(content).transform, 'scale(.97)'] }, { duration: 180, ease: 'cubic-bezier(.23,1,.32,1)', onComplete: () => {
          if (state.route.get().page === 'detail' && state.route.get().id === id) {
            location.hash = this.previousPage
            state.route.set(readRoute(location.hash)); flushEffects()
          }
        } })
      }
      if (event.target.closest('.detail-map')) {
        const map = required('.browse-map', this)
        location.hash = 'map'
        state.route.set(readRoute('#map')); flushEffects()
        map.focusListing?.(detailId)
      }
    })
    // Нээгдсэн зарыг үр дүнгийн эхэнд, бусад сонголтыг доор нь харуулна.
    const placeExpandedCard = card => { card.style.order = '-1' }
    const setExpandedCard = (card, item) => {
      if (expandedCard === card) { if (card) placeExpandedCard(card); return }
      const anchor = card || expandedCard
      const anchorBefore = (expandedCard || card)?.getBoundingClientRect()
      if (expandedCard) {
        motion.stop(expandedCard)
        motion.stop(expandedCard.querySelector('.detail-content'))
        expandedCard.querySelector('hamtry-move-in-picker')?.close()
        expandedCard.classList.remove('is-expanded')
        expandedCard.style.order = String(Number(expandedCard.dataset.resultIndex || 0) * 2)
        const content = expandedCard.querySelector('.detail-content')
        if (content) content.hidden = true
        required('.card-title', expandedCard).setAttribute('aria-expanded', 'false')
      }
      expandedCard = card
      if (card) {
        let content = card.querySelector('.detail-content')
        if (!content) {
          content = document.createElement('section'); content.className = 'detail-content'
          content.id = `detail-${item.id}`; content.setAttribute('aria-label', item.title)
          card.append(content)
          this.renderDetail(content, item, true)
        }
        content.hidden = false
        card.classList.add('is-expanded')
        placeExpandedCard(card)
        const link = required('.card-title', card)
        link.setAttribute('aria-expanded', 'true'); link.setAttribute('aria-controls', content.id)
      }
      // Grid дахин байрлахад сонгосон card-ийн viewport өндөр хэвээр үлдэнэ.
      if (anchorBefore && anchor?.isConnected && (card || (anchorBefore.bottom > 0 && anchorBefore.top < innerHeight))) {
        const targetTop = card ? Math.max(searchDock.getBoundingClientRect().bottom, Math.min(anchorBefore.top, innerHeight / 3)) : anchorBefore.top
        const shift = anchor.getBoundingClientRect().top - targetTop
        if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' })
      }
      if (card) motion.play(required('.detail-content', card), { opacity: [0, 1], transform: ['scale(.97)', 'scale(1)'] }, { duration: 240, ease: 'cubic-bezier(.23,1,.32,1)' })
      if (card) required('.detail-collapse', card).focus({ preventScroll: true })
      else if (anchor?.isConnected) required('.card-title', anchor).focus({ preventScroll: true })
    }
    useEffect(() => {
      const route = state.route.get()
      const page = route.page === 'detail' ? this.previousPage
        : route.page === 'dashboard' && route.section === 'chat' ? 'chat' : route.page
      const kind = page === 'map' || page === 'list' ? 'rooms' : page === 'rooms' || page === 'roommates' ? page : state.kind.get()
      const savedPage = page === 'saved', dashboard = page === 'dashboard', chatting = page === 'chat', profilePage = ['profile','security','calendar','notifications'].includes(page)
      const searchFrames = this.dataset.searchKind && this.dataset.searchKind !== kind ? captureSearchLayout() : []
      this.dataset.searchKind = kind
      required('.search-segment[popovertarget="search-district"]', this).hidden = kind === 'roommates'
      if (kind === 'roommates') required('#search-district', this).hidePopover()
      required('.provider-dashboard', this).hidden = !dashboard
      updateDashboard(this, state.published.get().filter(item => item.kind === 'rooms'))
      chat.setVisible(chatting, state.backend.get(), state.user.get()?.id, profilePage, page === 'security', page === 'calendar', page === 'notifications')
      if (route.page !== 'detail') this.previousPage = chatting || profilePage ? 'rooms' : page
      this.dataset.page = page
      required('#results', this).hidden = dashboard || chatting || profilePage
      required('.search-dock', this).hidden = dashboard || chatting || profilePage
      if (dashboard || chatting || profilePage) closeSearchPanels()
      const roomMap = page === 'map'
      this.dataset.view = roomMap ? 'map' : 'list'
      required('.browse-map', this).hidden = !roomMap
      for (const view of $('[data-browse-view]', this)) {
        if ((view.dataset.browseView === 'map' && roomMap) || view.dataset.browseView === page) view.setAttribute('aria-current', 'page'); else view.removeAttribute('aria-current')
      }
      for (const node of $('[data-nav]', this)) {
        if (node.dataset.nav === page || (node.dataset.nav === 'home' && ['rooms', 'roommates', 'list'].includes(page))) node.setAttribute('aria-current', 'page'); else node.removeAttribute('aria-current')
      }
      updateNavIndicator()
      required('#results', this).setAttribute('aria-label', savedPage ? 'Хадгалсан сонголтууд' : kind === 'roommates' ? 'Хамтрагчид' : 'Өрөөнүүд')
      const filter = state.filters.get(), saved = state.saved.get()
      updateMobileSearch(kind, filter)
      // Control-ийн .value setter доторх getter-үүд page effect-ийн dependency болох ёсгүй.
      untrack(() => { for (const node of $('.header-search [name]', this)) {
        if (node.type === 'checkbox') node.checked = filter.conditions.includes(node.value)
        else if (node.type === 'radio') node.checked = node.value === String(filter[node.name])
        else if (node === budgetRange) {
          node.value = budgetToSlider(filter.maxPrice)
          syncBudgetSlider(node)
        } else node.value = filter[node.getAttribute('name')]
      } })
      text(this, '[data-search-summary="kind"]', kind === 'roommates' ? 'Хамтрагч' : 'Өрөө')
      for (const button of $('[data-search-kind]', this)) button.setAttribute('aria-pressed', String(button.dataset.searchKind === kind))
      required('.browse-choice', this).hidden = kind === 'roommates'
      text(this, '[data-search-summary="district"]', filter.district === 'all' ? 'Бүх дүүрэг' : filter.district)
      text(this, '[data-search-summary="maxPrice"]', filter.maxPrice ? money(filter.maxPrice) : 'Хязгааргүй')
      const conditionSummary = [filter.query, filter.conditions.length ? `${filter.conditions.length} нөхцөл` : ''].filter(Boolean).join(' · ')
      text(this, '[data-search-summary="query"]', conditionSummary || 'Сонголтоор')
      text(this, '.search-compact-summary', conditionSummary || 'Нөхцөл')
      for (const trigger of $('.search-segment', this)) {
        const label = required('.step-heading', trigger).textContent.trim()
        const summary = required('.search-value', trigger).textContent
        trigger.setAttribute('aria-label', `${label}: ${summary}`)
        trigger.title = `${label}: ${summary}`
      }
      required('[popovertarget="search-kind"] .step-heading svg', this).innerHTML = searchIcons[kind === 'roommates' ? 'roommates' : 'rooms']
      const catalog = state.catalog.get() ?? []
      const all = [...new Map([...state.published.get().map(item => this.toListing(item)), ...catalog, ...state.remoteSaved.get(), ...(route.page === 'detail' && state.detail.get() ? [state.detail.get()] : [])].map(item => [item.id, item])).values()]
      const searchFilter = kind === 'roommates' ? { ...filter, district: 'all' } : filter
      const visibleListings = all.filter(item => !item.remote || item.status === 'published' || dashboard)
      const items = dashboard ? all.filter(item => item.ownerId === state.user.get()?.id || item.id.startsWith('local-')) : findListings(visibleListings, searchFilter, savedPage ? null : kind, savedPage ? saved : null)
      const searchLabel = 'Хайх'
      text(this, '.search-submit-label', searchLabel)
      if (lastSearchLabel && lastSearchLabel !== searchLabel && !searchDock.classList.contains('is-compact')) motion.play(required('.search-submit-label', this), { opacity: [.45, 1], transform: ['translateY(3px)', 'none'] }, { duration: 220, ease: navbarEase })
      lastSearchLabel = searchLabel
      required('.search-submit', this).setAttribute('aria-label', searchLabel)
      text(this, '.finish-search', searchLabel)
      text(this, '[data-search-next="search-budget"]', 'Үргэлжлүүлэх')
      const located = items.filter(item => validLocation(item.location))
      required('.browse-map', this).listings = located
      required('.listing-grid', this).hidden = roomMap && Boolean(located.length) && route.page !== 'detail'
      required('.map-location-note', this).hidden = !roomMap || kind !== 'roommates' || Boolean(located.length) || !items.length
      if (route.page === 'detail') required('.browse-map', this).selectedId = route.id
      text(this, '.result-count', `${items.length} ${savedPage ? 'хадгалсан сонголт' : dashboard ? 'зар' : 'сонголт'}`)
      for (const count of $('.saved-count', this)) { count.textContent = saved.length; count.dataset.empty = String(saved.length === 0) }
      for (const button of $('[data-role]', this)) button.setAttribute('aria-pressed', String(button.dataset.role === state.role.get()))
      const nodes = items.map((item, index) => {
        if (!this.cards.has(item.id)) this.cards.set(item.id, this.makeCard(item))
        const card = this.cards.get(item.id)
        card.dataset.resultIndex = String(index)
        if (card !== expandedCard) card.style.order = String(index * 2)
        card.saved = saved.includes(item.id); return card
      })
      required('.listing-results', this).hidden = roomMap && Boolean(located.length) && route.page !== 'detail'
      const ids = items.map(item => item.id).join(',')
      // Save хийхэд grid дахин зурахгүй: keyboard focus, component state хадгалагдана.
      if (ids !== lastIds) {
        const grid = required('.listing-grid', this)
        const oldIds = new Set((lastIds || '').split(','))
        const previous = new Map(!roomMap && !motion.reduced ? [...grid.children].slice(0, 8).map(node => [node, node.getBoundingClientRect()]) : [])
        for (const node of grid.children) motion.stop(node)
        grid.replaceChildren(...nodes); lastIds = ids
        if (!roomMap) {
          const visible = nodes.slice(0, 8).map(node => ({ node, bounds: node.getBoundingClientRect() })).filter(({ bounds }) => bounds.top < innerHeight && bounds.bottom > 0)
          visible.forEach(({ node, bounds }, index) => {
            const before = previous.get(node)
            if (before && oldIds.has(node.dataset.id)) {
              const dx = before.left - bounds.left, dy = before.top - bounds.top
              if (Math.abs(dx) + Math.abs(dy) > 1) motion.play(node, { transform: [`translate(${dx}px,${dy}px)`, 'none'] }, { duration: 260 })
            } else motion.play(node, { opacity: [.65, 1], transform: ['translateY(10px)', 'none'] }, { duration: 240, delay: Math.min(index * 25, 100) })
          })
        }
      }
      const empty = required('.empty-state', this); empty.hidden = Boolean(items.length) || state.connection.get() === 'loading' || state.loading.get()
      text(empty, 'h3', savedPage ? 'Таалагдсан сонголтоо энд хадгалаарай.' : dashboard ? 'Таны анхны зар энд харагдана.' : 'Тохирох сонголт олдсонгүй.')
      text(empty, 'p', savedPage ? 'Өрөө эсвэл хамтрагчийн картын зүрхэн дээр дараарай.' : dashboard ? 'Өрөөний мэдээллээ бэлдэж, урьдчилан хараад хадгалаарай.' : 'Төсөв, нөхцөлөө өөрчилж эсвэл шүүлтүүрээ цэвэрлээд үзээрэй.')
      text(empty, '.empty-action', savedPage ? 'Өрөөнүүд үзэх' : dashboard ? 'Анхны өрөөгөө нэмэх' : 'Шүүлтүүр цэвэрлэх')
      if (route.page === 'detail') {
        if (state.detailError.get() === route.id) { location.replace('#rooms'); toast('Энэ зар олдсонгүй.'); return }
        const item = all.find(item => item.id === route.id)
        if (!item) {
          if (state.connection.get() === 'loading' || (state.backend.get() && state.detailError.get() !== route.id)) return
          location.replace('#rooms'); toast('Энэ зар олдсонгүй. Өөр сонголт үзээрэй.'); return
        }
        detailId = item.id
        if (!this.cards.has(item.id)) this.cards.set(item.id, this.makeCard(item))
        const card = this.cards.get(item.id), grid = required('.listing-grid', this)
        if (!grid.contains(card)) grid.append(card)
        setExpandedCard(card, item)
        if (roomMap) {
          const pane = required('.listing-results', this)
          pane.scrollTop += card.getBoundingClientRect().top - pane.getBoundingClientRect().top
        }
        for (const button of card.querySelectorAll('.detail-save')) {
          button.setAttribute('aria-label', saved.includes(item.id) ? 'Хадгалснаас хасах' : 'Хадгалах')
          button.title = saved.includes(item.id) ? 'Хадгалснаас хасах' : 'Хадгалах'
          button.querySelector('span').textContent = saved.includes(item.id) ? 'Хадгалсан' : 'Хадгалах'
          button.toggleAttribute('data-saved', saved.includes(item.id))
          button.setAttribute('aria-pressed', String(saved.includes(item.id)))
        }
      } else {
        setExpandedCard(null)
        const grid = required('.listing-grid', this)
        for (const card of grid.children) if (!nodes.includes(card)) card.remove()
      }
      animateSearchLayout(searchFrames)
    })
  }
  toListing(item) {
    if (item.remote) return item
    return { ...item, kind: 'rooms', image: item.cover || '', imageAlt: item.cover ? 'Таны байрны эхний өрөөний зураг' : '', area: item.area || '', size: item.size || '', available: item.available?.replaceAll('-', '.') || 'Тохиролцоно', owner: this.state.user.get()?.name || 'Та', traits: item.traits || [], pets: item.conditionCodes?.includes('pet_friendly') || false }
  }
  makeCard(item) {
    const card = document.createElement(item.kind === 'rooms' ? 'hamtry-property-card' : 'hamtry-roommate-card')
    card.setAttribute('compact-preview', '')
    card.dataset.id = item.id
    const attributes = { heading: item.title, image: item.image, 'image-alt': item.imageAlt, location: [item.district, item.area].filter(Boolean).join(' · '), price: `${money(item.price)} / сар`, description: [item.size, `Нүүх: ${item.available}`].filter(Boolean).join(' · ') }
    for (const [key, value] of Object.entries(attributes)) card.setAttribute(key, value)
    const extras = document.createElement('div'); extras.className = 'card-extras'
    const tags = document.createElement('div'); tags.className = 'card-tags'
    for (const trait of item.traits) { const tag = document.createElement('span'); tag.textContent = trait; tags.append(tag) }
    const link = document.createElement('a'); link.href = `#listing/${item.id}`; link.className = 'card-title'; link.slot = 'heading'; link.setAttribute('aria-expanded', 'false'); link.textContent = item.title; link.setAttribute('aria-label', `${item.title} — Дэлгэрэнгүй үзэх`)
    extras.append(tags); card.append(link, extras)
    if (item.kind === 'rooms' && item.traits?.length) {
      const overlay = document.createElement('div'); overlay.className = 'card-media-traits'; overlay.slot = 'media-overlay'
      const icons = { 'Тамхи татдаггүй': 'smokeFree', 'Амьтан зөвшөөрнө': 'pets', 'Тавилгатай': 'furnished', 'Wi-Fi': 'wifi', 'Цэвэрч': 'clean', 'Ажлын ширээ': 'work' }
      for (const trait of item.traits.slice(0, 4)) {
        const badge = document.createElement('span'); badge.className = 'card-media-trait'; badge.title = trait; badge.setAttribute('aria-label', trait); badge.setAttribute('role', 'img')
        badge.innerHTML = searchIcon(icons[trait] || 'conditions'); overlay.append(badge)
      }
      card.append(overlay)
    }
    // Listener нь card-той хамт эзэмшигдэнэ; page reconnect үед давхар нэмэхгүй.
    card.addEventListener('hamtry-save', () => this.saveListing?.(item.id))
    card.addEventListener('click', event => {
      if (card.classList.contains('is-expanded') || event.composedPath().some(node => node instanceof Element && node.matches('button, a, input, select, textarea'))) return
      if (window.getSelection()?.toString()) return
      location.hash = `listing/${item.id}`
    })
    return card
  }
  renderDetail(root, item, actions, previewRecords = []) {
    // Зар/хэрэглэгчийн текстийг зөвхөн textContent-оор оруулна; innerHTML нь static skeleton.
    const canContact = item.remote && !item.demo && item.ownerId !== this.state.user.get()?.id
    const ownerProfile = '<div class="detail-owner"><span class="owner-avatar" aria-hidden="true"></span><div><span class="owner-label">Зар оруулсан</span><strong class="owner-name"></strong><small class="owner-description"></small></div></div>'
    root.innerHTML = (actions ? '<button type="button" class="detail-collapse" aria-label="Хураах" title="Хураах">' + searchIcon('close') + '</button>' : '') + '<div class="detail-head"><h3></h3>' + (actions ? '<div class="detail-head-actions"><button type="button" class="detail-share">' + searchIcon('share') + '<span>Хуваалцах</span></button><button type="button" class="detail-save" aria-label="Хадгалах" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.4 8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/></svg><span>Хадгалах</span></button></div>' : '') + '</div><div class="detail-layout"><aside class="detail-aside"><div class="detail-media"></div>' + (actions ? '<div class="detail-contact-box">' + ownerProfile + '<p>Өрөөний талаар эзэнтэй холбогдоорой.</p><button type="button" class="detail-message"' + (canContact ? '' : ' disabled') + '>Мессеж бичих</button>' + (canContact ? '' : '<small>Энэ зар руу мессеж илгээх боломжгүй.</small>') + '</div>' : '') + '</aside><div class="detail-info"><p class="detail-location"></p>' + (actions ? '' : ownerProfile) + '<div class="detail-summary"><span class="detail-row-label"></span><span><strong class="detail-price"></strong><span class="price-period"> / сар</span></span></div><div class="detail-terms"></div><div class="detail-property-facts"><div class="detail-term detail-size-row"><span class="detail-size-label"></span><strong class="detail-size"></strong></div><div class="detail-term detail-available-row"><span>Нүүх боломжтой</span><strong class="detail-available"></strong></div></div><div class="detail-facts"><hamtry-move-in-picker></hamtry-move-in-picker></div><div class="detail-traits" aria-label="Нөхцөл"></div><section class="detail-about"><h4>Өрөөний тухай</h4><p class="detail-description"></p></section>' + (actions ? '<div class="detail-actions">' + (validLocation(item.location) ? '<button type="button" class="detail-map">' + searchIcon('map') + 'Map</button>' : '') + '</div>' : '') + '</div></div>'
    const media = required('.detail-media', root)
    if (item.kind === 'rooms') {
      const tour = document.createElement('hamtry-photo-tour')
      tour.setAttribute('hide-single-room-label', '')
      // Preview нь санах ой дахь бүрэн Blob; хадгалсан tour нь IndexedDB Blob-оо уншина.
      tour.rooms = item.rooms?.length ? item.rooms.map(room => ({ ...room, photos: room.photos.map(photo => {
        const preview = previewRecords.find(record => record.id === photo.id)
        return preview ? { ...photo, blob: preview.blob } : photo
      }) })) : item.image ? [{ id: 'cover', name: 'Өрөө', photos: [{ id: 'cover', src: item.image }] }] : []
      media.append(tour)
    } else { const image = document.createElement('img'); image.className = 'detail-image'; image.src = item.image; image.alt = item.imageAlt; media.append(image) }
    // Холбоосыг clipboard руу хуулна; дэмжихгүй бол хөтчийн хаягийг гараар хуулахыг хэлнэ.
    root.querySelector('.detail-share')?.addEventListener('click', async event => {
      const label = event.currentTarget.querySelector('span'), original = label.textContent
      try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}#listing/${item.id}`); label.textContent = 'Хуулагдлаа' }
      catch { label.textContent = 'Холбоос хуулж чадсангүй' }
      setTimeout(() => { label.textContent = original }, 1800)
    })
    required('.detail-summary', root).setAttribute('aria-label', item.kind === 'rooms' ? 'Сарын түрээс' : 'Сарын төсөв')
    text(root, '.detail-price', money(item.price))
    const utilitiesLabels = { included: 'Тийм', excluded: 'Үгүй', partial: 'Хэсэгчлэн', negotiable: 'Ярилцана' }
    text(root, '.detail-deposit', item.deposit == null ? '' : `Барьцаа: ${money(item.deposit)}`)
    text(root, '.detail-utilities', utilitiesLabels[item.utilities] ? `Урсгал зардал түрээсэнд орсон: ${utilitiesLabels[item.utilities]}` : '')
    required('.detail-costs', root).hidden = item.deposit == null && !utilitiesLabels[item.utilities]
    text(root, 'h3', item.title); text(root, '.detail-location', [item.district, item.area].filter(Boolean).join(' · '))
    text(root, '.detail-row-label', item.kind === 'rooms' ? 'Түрээс' : 'Төсөв')
    // Хуучин зарын тайлбар дахь нөхцөлийг шинэ талбар хоосон үед уншина.
    const lines = (item.description || '').split('\n'), legacy = {}, description = []
    const legacyLabels = { 'Хэрэглээний зардал': 'bills', 'Барьцаа': 'deposit', 'Байх хугацаа': 'stayLength' }
    for (const line of lines) {
      const label = Object.keys(legacyLabels).find(key => line.startsWith(key + ': '))
      if (label && !legacy[legacyLabels[label]]) legacy[legacyLabels[label]] = line.slice(label.length + 2)
      else description.push(line)
    }
    const addFact = (parent, label, value, before = null) => {
      if (!value) return
      const row = document.createElement('div'); row.className = 'detail-term'
      const name = document.createElement('span'); name.textContent = label
      const content = document.createElement('strong'); content.textContent = value
      row.append(name, content); parent.insertBefore(row, before)
    }
    const terms = required('.detail-terms', root), facts = required('.detail-property-facts', root)
    addFact(terms, 'Хэрэглээний зардал', item.bills || legacy.bills)
    addFact(terms, 'Барьцаа', item.deposit || legacy.deposit)
    const dateRow = required('.detail-available-row', root)
    addFact(facts, 'Байрны төрөл', item.propertyType, dateRow)
    addFact(facts, 'Өрөөний тавилга', item.furnishing, dateRow)
    addFact(facts, 'Хамтрагчийн сонголт', item.preferredGender, dateRow)
    addFact(facts, 'Байх хугацаа', item.stayLength || legacy.stayLength)
    text(root, '.detail-description', description.join('\n').trim())
    required('.detail-about', root).hidden = !required('.detail-description', root).textContent
    text(root, '.detail-available', item.available || 'Тохиролцоно')
    const picker = required('hamtry-move-in-picker', root)
    if (/^\d{4}\.\d{2}\.\d{2}$/.test(item.available)) picker.setAttribute('min', item.available.replaceAll('.', '-'))
    text(root, '.detail-size-label', item.kind === 'rooms' ? 'Талбай' : 'Мэргэжил')
    text(root, '.detail-size', item.size)
    required('.detail-size-row', root).hidden = !item.size
    const owner = item.kind === 'roommates' ? item.title.split(',')[0] : item.owner || ''
    text(root, '.owner-name', owner || 'Зар оруулсан хүн')
    text(root, '.owner-avatar', owner.slice(0, 1) || '?')
    text(root, '.owner-description', item.kind === 'roommates' ? item.size : '')
    required('.owner-description', root).hidden = item.kind !== 'roommates'
    const traits = required('.detail-traits', root)
    const icons = { 'Тамхи татдаггүй': 'smokeFree', 'Амьтан зөвшөөрнө': 'pets', 'Амьтанд дуртай': 'pets', 'Тавилгатай': 'furnished', 'Wi-Fi': 'wifi', 'Цэвэрч': 'clean', 'Гэрээс ажилладаг': 'work', 'Ажлын ширээ': 'work' }
    for (const trait of item.traits) {
      const chip = document.createElement('span')
      chip.innerHTML = searchIcon(icons[trait] || 'conditions')
      chip.append(document.createTextNode(trait)); traits.append(chip)
    }
  }
}
