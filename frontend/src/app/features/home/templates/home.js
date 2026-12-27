import { workspaceIcon as menuIcon } from "../../../shared/atoms/icons/workspace-icons.js";
import { roomWizardMarkup } from "../../listings/organisms/room-wizard/room-wizard.js";
import { helpMenuMarkup } from "../molecules/contextual-help/contextual-help.js";
import { conditionOptions, districtOptions } from "../../search/options.js";
import { budgetSlider, districtIllustration } from "../../search/molecules/search-controls/search-controls.js";
import { mobileSearchBar, mobileSearchDialog } from "../../search/organisms/mobile-search/mobile-search.js";
import { dashboardMarkup } from "../../dashboard/controller.js";
import { notificationMarkup } from "../../dashboard/activity.js";
import { accountSettingsMarkup } from "../../account/organisms/account-settings/account-settings.js";
import { chatMarkup } from "../../chat/controller.js";
import { searchIcon } from "../../../shared/atoms/icons/search-icons.js";

export function homeMarkup() {
  return `
      <a class="skip-link" href="#main-content">Үндсэн агуулга руу очих</a>
      <header class="site-header">
        <a class="wordmark" href="#rooms" aria-label="Hamtry нүүр"><span class="brand-mark" aria-hidden="true">h.</span>hamtry<span class="brand-period">.</span></a>
        <nav id="main-nav" class="main-nav" aria-label="Үндсэн цэс"><span class="nav-indicator" aria-hidden="true" hidden></span><a href="#map" data-nav="map"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5Z"/></svg><span>Map</span></a><a href="#rooms" data-nav="home">${searchIcon("rooms")}<span>Нүүр хуудас</span></a><a href="#chat" data-nav="chat">${searchIcon("message")}<span>Чат</span></a></nav>
        <div class="header-actions"><button type="button" class="header-notifications" data-notifications aria-label="Мэдэгдэл">${searchIcon("bell")}<span class="notification-badge" data-notification-count hidden></span></button><button type="button" class="host-button add-listing-button" aria-haspopup="dialog" aria-controls="listing-type-menu" aria-expanded="false">${searchIcon("plus")}Зар нэмэх</button><button type="button" class="menu-button" aria-label="Цэс" aria-haspopup="dialog" aria-controls="header-menu" aria-expanded="false">${searchIcon("menu")}</button><button type="button" class="profile-button" data-action="profile" aria-label="Миний орон зай"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="3"/><path d="M6 19a6 6 0 0 1 12 0"/></svg></button></div>
      </header>
      <div class="search-dock browse-search-dock">
      ${mobileSearchBar(searchIcon)}
      <form class="header-search" aria-label="Өрөө эсвэл хамтрагч хайх"><div class="search-surface" aria-hidden="true"></div>
        <button type="button" class="search-segment" popovertarget="search-kind" aria-expanded="false"><span class="step-heading">${searchIcon("roommates")}Юу хайх вэ?</span><span class="search-value" data-search-summary="kind">Өрөө</span></button>
        <button type="button" class="search-segment" popovertarget="search-district" aria-expanded="false"><span class="step-heading">${searchIcon("location")}Хаана</span><span class="search-value" data-search-summary="district">Бүх дүүрэг</span></button>
        <button type="button" class="search-segment search-query" popovertarget="search-keywords" aria-expanded="false"><span class="step-heading">${searchIcon("conditions")}Нөхцөл </span><span class="search-value" data-search-summary="query">Нөхцөл сонгох</span><span class="search-compact-summary" aria-hidden="true">Нөхцөл</span></button>
        <button type="button" class="search-segment" popovertarget="search-budget" aria-expanded="false"><span class="step-heading">${searchIcon("budget")}Төсөв</span><span class="search-value" data-search-summary="maxPrice">Төсөв сонгох</span></button>
        <div id="search-kind" class="search-panel" popover="manual" role="dialog" aria-labelledby="kind-panel-title">
          <h2 id="kind-panel-title">Юу хайж байна?</h2><p class="search-panel-hint">Хайх зүйлээ сонгоод эхэлье.</p>
          <div class="search-kind-choices"><button type="button" data-search-kind="roommates" aria-pressed="false">${searchIcon("roommates")}<strong>Өрөөний хамтрагч</strong><span>Нэг хэмнэлтэй хүнээ олох</span>${searchIcon("next")}</button><button type="button" data-search-kind="rooms" aria-pressed="true">${searchIcon("rooms")}<strong>Өрөө</strong><span>Амьдрах орон зайгаа олох</span>${searchIcon("next")}</button></div>
        </div>
        <div id="search-district" class="search-panel" popover="manual" role="dialog" aria-labelledby="district-panel-title">
          <div class="location-panel-heading"><h2 id="district-panel-title">Дүүргээ сонгох</h2><section class="browse-choice" aria-label="Өрөөнүүдийг харах хэлбэр"><nav class="browse-mode" aria-label="Жагсаалт эсвэл газрын зураг"><a href="#list" data-browse-view="list"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/></svg>Өрөөнүүд</a><a href="#map" data-browse-view="map" aria-label="Газрын зураг" title="Газрын зураг"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/></svg><span class="map-label">Газрын зураг</span></a></nav></section></div><fieldset class="search-options"><legend>Хаана амьдрах вэ?</legend>${districtOptions.map(([value, label]) => `<label><input type="radio" name="district" value="${value}" ${value === "all" ? "checked" : ""}>${districtIllustration(value)}<span>${label}</span></label>`).join("")}</fieldset>
          <div class="search-panel-actions"><button type="button" data-clear-search="district">Цэвэрлэх</button><button type="button" data-search-next="search-keywords">Үргэлжлүүлэх</button></div>
        </div>
        <div id="search-budget" class="search-panel" popover="manual" role="dialog" aria-labelledby="budget-panel-title">
          <h2 id="budget-panel-title">Сарын төсөв</h2>${budgetSlider("desktop-budget-range")}
          <div class="search-panel-actions"><button type="button" data-clear-search="maxPrice">Цэвэрлэх</button><button class="finish-search" type="submit">Хайх</button></div>
        </div>
        <div id="search-keywords" class="search-panel" popover="manual" role="dialog" aria-labelledby="keywords-panel-title">
          <h2 id="keywords-panel-title">Танд юу чухал вэ?</h2>
          <fieldset class="search-options condition-options" aria-label="Хүссэн нөхцөлүүд">${conditionOptions.map(([condition, icon]) => `<label><input type="checkbox" name="conditions" value="${condition}">${searchIcon(icon)}<span>${condition}</span></label>`).join("")}</fieldset>
          <div class="search-panel-actions"><button type="button" class="reset-filters">Цэвэрлэх</button><button type="button" data-search-next="search-budget">Үргэлжлүүлэх</button></div>
        </div>
        <button type="button" class="search-clear-all">Цэвэрлэх</button>
        <button type="submit" class="search-submit" aria-label="Хайх"><span class="search-submit-surface" aria-hidden="true"></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><span class="search-submit-label">Хайх</span></button>
      </form>
      <a class="search-discover desktop-discover" href="#discover" aria-label="Сонголт">${searchIcon("discover")}<span>Сонголт</span></a>
      </div>
      ${mobileSearchDialog(searchIcon)}
      <main id="main-content">
      <hamtry-discovery hidden tabindex="-1" aria-label="Сонголт"></hamtry-discovery>
      <section id="listing-detail" class="listing-detail-page page-width" hidden tabindex="-1" aria-label="Зарын дэлгэрэнгүй"><a class="listing-back" href="#rooms"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 5-7 7 7 7M5 12h14"/></svg><span>Буцах</span></a><p class="listing-detail-status" role="status"></p><div class="detail-content" hidden></div></section>
      ${dashboardMarkup()}
      ${notificationMarkup()}
      ${chatMarkup()}
          <section class="listing-section page-width" id="results" tabindex="-1" aria-label="Өрөөнүүд">
                        <div class="results-meta"><h1 class="browse-title"></h1><p class="result-count" role="status" aria-live="polite"></p></div>
                        <div class="browse-layout"><hamtry-immersive-map class="browse-map" embedded></hamtry-immersive-map><div class="listing-results"><p class="map-location-note" hidden>Эдгээр хамтрагчийн байршил оруулаагүй байна.</p><div class="catalog-pending" hidden aria-hidden="true">${"<span></span>".repeat(8)}</div><div class="listing-grid"></div>
          <div class="catalog-error" role="status" hidden><p></p><button type="button">Дахин оролдох</button></div>
                        <button class="load-more" type="button" hidden>Дараагийн сонголтууд</button><div class="empty-state" hidden><span aria-hidden="true">⌂</span><h3></h3><p></p><hamtry-button class="empty-action">Шүүлтүүр цэвэрлэх</hamtry-button></div></div></div>
                      </section>
                </main>
      <footer class="page-width"><a class="wordmark" href="#rooms">hamtry.</a><div><a href="/policy.html#privacy">Нууцлал</a><a href="/policy.html#terms">Үйлчилгээний нөхцөл</a></div></footer>
      <div class="toast" role="status" aria-live="polite" popover="manual" hidden></div>
      <hamtry-dialog class="profile-dialog" heading="Миний орон зай"><section class="account-section" hidden><form class="account-form" hidden><label class="account-name" hidden>Таны нэр<input name="name" autocomplete="name" maxlength="80"></label><label>И-мэйл<input name="email" type="email" autocomplete="email" required maxlength="254"></label><label>Нууц үг<input name="password" type="password" autocomplete="current-password" required minlength="10" maxlength="128"></label><button class="login-forgot" type="button" data-request-reset hidden>Нууц үг мартсан?</button><div data-signup-challenge hidden></div><p class="account-feedback" role="status"></p><button class="account-submit" type="submit">Нэвтрэх</button><button class="account-mode" type="button">Шинэ бүртгэл үүсгэх</button><button class="account-mode" type="button" data-google-signin hidden>Google-ээр нэвтрэх</button></form><div class="account-current" hidden><strong class="account-display-name"></strong><p class="account-email"></p>${accountSettingsMarkup()}<button class="account-logout" type="button">Гарах</button></div></section></hamtry-dialog>
      <div id="header-menu" class="header-menu" popover="auto" role="dialog" aria-label="Цэс"><button type="button" class="dashboard-menu-button">${searchIcon("dashboard")}<span>Хяналтын самбар</span></button><button type="button" class="appearance-toggle" role="switch" aria-checked="false">${searchIcon("moon")}<span>Харанхуй горим</span><span class="appearance-switch" aria-hidden="true"></span></button>
        <div class="settings-heading">
          <details class="context-help-menu" name="header-submenu">
            <summary data-settings>${menuIcon("settings")}<span>Тохиргоо</span></summary>
            <div id="settings-options" class="context-help-flyout">
              <label>Харагдах байдал<select data-theme-choice><option value="light">Цайвар</option><option value="dark">Харанхуй</option><option value="system">Системийн дагуу</option></select></label>
              <a href="#notifications">${menuIcon("bell")}Мэдэгдэл, суваг</a>
              <a href="#security">${menuIcon("shield")}Аюулгүй байдал, төхөөрөмжүүд</a>
              <a href="#blocked">${menuIcon("user")}Блоклосон хэрэглэгчид</a>
            </div>
          </details>
          <button type="button" data-settings-login>Нэвтрэх</button>
        </div>
        <div class="future-options">${helpMenuMarkup(searchIcon("help"))}</div><button type="button" class="header-logout" hidden>${searchIcon("logout")}<span>Гарах</span></button></div>
      <div id="listing-type-menu" class="listing-type-menu" popover="auto" role="dialog" aria-label="Зар нэмэх"><button type="button" data-post-kind="room">${searchIcon("rooms")}<span><strong>Өрөөгөө санал болгох</strong><small>Өрөөний зар нэмэх</small></span>${searchIcon("next")}</button><button type="button" data-post-kind="seeker">${searchIcon("roommates")}<span><strong>Өөрийгөө танилцуулах</strong><small>Хамтрагч хайх зар нэмэх</small></span>${searchIcon("next")}</button></div>
      <hamtry-dialog class="publish-dialog" heading="Өрөөний зар нэмэх">${roomWizardMarkup()}<div class="publish-preview" hidden><div class="preview-copy"></div><div class="dialog-actions"><hamtry-button variant="secondary" class="edit-draft">Засах</hamtry-button><hamtry-button variant="outline" class="save-property-draft">Ноорог хадгалах</hamtry-button><hamtry-button class="confirm-publish">Зар нийтлэх</hamtry-button></div></div></hamtry-dialog>
      <hamtry-dialog class="account-reset-dialog" heading="Нууц үг солих"><form class="account-form">
        <label>Шинэ нууц үг<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="128"></label>
        <p role="status"></p><button type="submit">Нууц үг солих</button>
      </form></hamtry-dialog>
      <hamtry-dialog class="seeker-dialog" heading="Өөрийгөө танилцуулах">${roomWizardMarkup(true)}</hamtry-dialog>`;
}
