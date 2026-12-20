import { workspaceIcon as menuIcon } from "./workspace-calendar.js";
import { roomWizardMarkup, setupRoomWizard } from "./room-wizard.js";
import { setupLoginOnboarding } from "./account/login-onboarding.js";
import { usePasskey } from "../state/passkeys.js";
import { helpMenuMarkup, setupContextualHelp } from "./contextual-help.js";
import {
  Scope,
  $,
  createMotion,
  listen,
  onCleanup,
  required,
  untrack,
  useEffect,
  flushEffects,
} from "@hamtry/library";
import { conditionOptions, districtOptions } from "../data/search-options.js";
import {
  budgetFromSlider,
  budgetSlider,
  budgetToSlider,
  districtIllustration,
  syncBudgetSlider,
} from "../components/search-controls.js";
import {
  findListings,
  initialFilters,
  money,
  readRoute,
  validLocation,
} from "../state/model.js";
import {
  mobileSearchBar,
  mobileSearchDialog,
  setupMobileSearch,
} from "../components/mobile-search.js";
import { createAppState } from "../state/store.js";
import { signupChallenge } from "../state/turnstile.js";
import {
  request,
  currentUser,
  publishListing,
  savePropertyDraft,
} from "../state/api.js";
import {
  dashboardMarkup,
  setupDashboard,
  updateDashboard,
} from "./dashboard/dashboard.js";
import { notificationMarkup, setupNotifications } from "./dashboard/activity.js";
import {
  accountSettingsMarkup,
  setupAccountSettings,
  setupAuthActions,
} from "./account/account-settings.js";
import { chatMarkup, setupChat } from "./chat/index.js";
import "./chat/style.css";

import { searchIcons, searchIcon } from "../components/search-icons.js";
import roommatePhotoPlaceholder from "../../assets/roommate-photo-placeholder.webp";

function missingRoommatePhotoLabel() {
  const label = document.createElement("span");
  label.className = "roommate-photo-placeholder-label";
  label.textContent = "Зураг оруулаагүй";
  return label;
}

const text = (root, selector, value) => {
  required(selector, root).textContent = value;
};

// Page нь light DOM: layout/SEO нь хуудасных, дахин ашиглах controls нь Shadow DOM-той.
export class HamtryHome extends HTMLElement {
  state = createAppState();
  cards = new Map();
  previousPage = "rooms";
  connectedCallback() {
    if (this.scope) return;
    if (!this.rendered) {
      this.render();
      this.rendered = true;
    }
    this.scope = new Scope();
    this.scope.run(() => this.setup());
  }
  disconnectedCallback() {
    this.scope?.dispose();
    this.scope = undefined;
  }
  render() {
    this.innerHTML = `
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
      </div>
      ${mobileSearchDialog(searchIcon)}
      <main id="main-content">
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
      <hamtry-dialog class="profile-dialog" heading="Миний орон зай"><section class="account-section" hidden><form class="account-form" hidden><label class="account-name" hidden>Таны нэр<input name="name" autocomplete="name" maxlength="80"></label><label>И-мэйл<input name="email" type="email" autocomplete="email" required maxlength="254"></label><label>Нууц үг<input name="password" type="password" autocomplete="current-password" required minlength="10" maxlength="128"></label><div data-signup-challenge hidden></div><p class="account-feedback" role="status"></p><button class="account-submit" type="submit">Нэвтрэх</button><button class="account-mode" type="button">Шинэ бүртгэл үүсгэх</button><button class="account-mode" type="button" data-google-signin hidden>Google-ээр нэвтрэх</button><button class="account-mode" type="button" data-request-reset hidden>Нууц үг мартсан</button></form><div class="account-current" hidden><strong class="account-display-name"></strong><p class="account-email"></p>${accountSettingsMarkup()}<button class="account-logout" type="button">Гарах</button></div></section></hamtry-dialog>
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
  setup() {
    const { state } = this;
    const motion = createMotion();
    let toastTimer,
      mutationController,
      draft,
      draftRecords = [],
      editingId = null,
      saving = false,
      active = true,
      lastIds = null,
      detailId,
      expandedCard;
    const seekerDialog = required(".seeker-dialog", this);
    const profile = required(".profile-dialog", this),
      publish = required(".publish-dialog", this),
      listingType = required("#listing-type-menu", this);
    const toast = (message) => {
      clearTimeout(toastTimer);
      const node = required(".toast", this);
      node.textContent = message;
      node.hidden = false;
      // Модал цонх top layer-д байдаг тул toast-ыг popover болгож цонхны дээр гаргана.
      try {
        if (!node.matches(":popover-open")) node.showPopover();
      } catch {
        /* popover дэмжээгүй хөтөч */
      }
      toastTimer = setTimeout(() => {
        node.hidden = true;
        try {
          node.hidePopover();
        } catch {
          /* аль хэдийн хаагдсан */
        }
      }, 3500);
    };
    onCleanup(() => {
      active = false;
      clearTimeout(toastTimer);
      mutationController?.abort();
      profile.close();
      publish.close();
      seekerDialog.close();
      listingType.hidePopover();
    });
    let accountMode = "login",
      accountBusy = false,
      searchRevision = 0,
      accountRevision = 0,
      loadedPreferenceUser = null,
      searchPreferences = null;
    const accountChannel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("hamtry-account")
        : null;
    onCleanup(() => accountChannel?.close());
    const clearAccount = () => {
      accountRevision++;
      loadedPreferenceUser = null;
      searchPreferences = null;
      state.user.set(null);
      state.saved.set([]);
      state.remoteSaved.set([]);
      state.published.set([]);
      state.detail.set(null);
      state.role.set("seeker");
      state.filters.set({ ...initialFilters });
      state.kind.set("rooms");
      mutationController?.abort();
      publish.close();
      seekerDialog.close();
      draft = undefined;
      draftRecords = [];
      editingId = null;
      const form = required(".seeker-form", this);
      form.reset();
      delete form.dataset.draftId;
      delete form.dataset.draftKey;
      required(".seeker-feedback", form).textContent = "";
      required(".publish-form", this).reset();
      required("hamtry-room-editor", this).reset();
    };
    setupAccountSettings(this, { listen, user: state.user, toast });
    const configureAuth = setupAuthActions(this, {
      listen,
      clearAccount,
      toast,
      onSessionEnded: () => accountChannel?.postMessage("logout"),
    });
    const apiController = new AbortController();
    onCleanup(() => apiController.abort());
    const loadAccount = async () => {
      const revision = ++accountRevision;
      const user = await currentUser(apiController.signal);
      if (!active || revision !== accountRevision) return;
      if (state.user.get() && state.user.get().id !== user?.id) {
        clearAccount();
        if (!user) return;
        return loadAccount();
      }
      if (JSON.stringify(state.user.get()) !== JSON.stringify(user))
        state.user.set(user);
      if (user) {
        const [saved, mine, preferences] = await Promise.all([
          request("/api/v1/saved", { signal: apiController.signal }),
          request("/api/v1/me/listings", { signal: apiController.signal }),
          request("/api/v1/me/search-preferences", {
            signal: apiController.signal,
          }),
        ]);
        if (!active || revision !== accountRevision) return;
        const savedIds = saved.data.map((item) => item.id);
        if (JSON.stringify(state.remoteSaved.get()) !== JSON.stringify(saved.data))
          state.remoteSaved.set(saved.data);
        if (JSON.stringify(state.saved.get()) !== JSON.stringify(savedIds))
          state.saved.set(savedIds);
        if (JSON.stringify(state.published.get()) !== JSON.stringify(mine.data))
          state.published.set(mine.data);
        searchPreferences = preferences.data;
        if (loadedPreferenceUser !== user.id) {
          loadedPreferenceUser = user.id;
          if (!searchPreferences) promptPreferences();
          else {
            state.filters.set({
              district: searchPreferences.districts[0] || "all",
              maxPrice: searchPreferences.maxPrice,
              query: searchPreferences.query,
              conditions: searchPreferences.conditions,
              pets: searchPreferences.pets,
            });
            state.kind.set(searchPreferences.lookingFor);
            if (!location.hash || location.hash === "#rooms")
              location.hash = searchPreferences.lookingFor;
          }
        }
      } else {
        if (state.remoteSaved.get().length) state.remoteSaved.set([]);
        if (state.published.get().length) state.published.set([]);
      }
    };
    if (accountChannel)
      listen(accountChannel, "message", ({ data }) => {
        if (data === "logout") clearAccount();
        if (data === "login")
          void loadAccount().catch((error) => toast(error.message));
      });
    listen(window, "focus", () => {
      if (state.backend.get())
        void loadAccount().catch((error) => {
          if (error.status === 403) clearAccount();
        });
    });
    const accountForm = required(".account-form", this),
      accountFeedback = required(".account-feedback", this);
    const challenge = signupChallenge(
      required("[data-signup-challenge]", this),
    );
    onCleanup(() => {
      void challenge.show(false);
    });
    const accountSubmit = required(".account-submit", this);
    const modeButton = required(".account-mode", this);
    const retryAt = { login: 0, register: 0 };
    let retryTimer;
    const refreshSubmit = () => {
      clearTimeout(retryTimer);
      const seconds = Math.ceil((retryAt[accountMode] - Date.now()) / 1000);
      accountSubmit.disabled = accountBusy || seconds > 0;
      modeButton.disabled = accountBusy;
      accountSubmit.textContent =
        seconds > 0
          ? `Дахин оролдох (${seconds} сек)`
          : accountMode === "register"
            ? "Бүртгүүлэх"
            : "Нэвтрэх";
      if (seconds > 0) retryTimer = setTimeout(refreshSubmit, 1000);
      else if (retryAt[accountMode]) {
        retryAt[accountMode] = 0;
        accountFeedback.textContent = "";
      }
    };
    onCleanup(() => clearTimeout(retryTimer));
    listen(modeButton, "click", () => {
      accountMode = accountMode === "login" ? "register" : "login";
      required(".account-name", this).hidden = accountMode !== "register";
      required('[name="name"]', accountForm).required =
        accountMode === "register";
      required('[name="password"]', accountForm).autocomplete =
        accountMode === "register" ? "new-password" : "current-password";
      refreshSubmit();
      required(".account-mode", this).textContent =
        accountMode === "register"
          ? "Нэвтрэх рүү буцах"
          : "Шинэ бүртгэл үүсгэх";
      accountFeedback.textContent = "";
      void challenge.show(accountMode === "register").catch((error) => {
        accountFeedback.textContent = error.message;
      });
    });
    const authenticate = async (body, mode) => {
      if (accountBusy || retryAt[mode] > Date.now()) return;
      accountBusy = true;
      refreshSubmit();
      accountSubmit.setAttribute("aria-busy", "true");
      accountFeedback.textContent = "Хүлээнэ үү…";
      try {
        await request(
          `/api/auth/${mode === "register" ? "sign-up" : "sign-in"}/email`,
          {
            method: "POST",
            body,
            headers: mode === "register" ? challenge.headers() : undefined,
          },
        );
        await loadAccount();
        accountChannel?.postMessage("login");
        accountForm.reset();
        accountFeedback.textContent = "";
        profile.close();
        toast(
          mode === "register" &&
            required("[data-send-verification-email]", this).dataset
              .available === "true"
            ? "Бүртгэл үүслээ. И-мэйлээ шалгаж хаягаа баталгаажуулна уу."
            : "Нэвтэрлээ.",
        );
      } catch (error) {
        if (error.code === "AUTH_RATE_LIMIT")
          retryAt[mode] = Date.now() + 1000 * (error.retryAfter || 60);
        accountFeedback.textContent =
          mode === "register" && error.code === "AUTH_FAILED"
            ? "Бүртгэл үүсгэж чадсангүй. Мэдээллээ шалгана уу. Өмнө нь бүртгүүлсэн бол нэвтэрнэ үү."
            : error.message;
      } finally {
        if (mode === "register") challenge.reset();
        accountBusy = false;
        accountSubmit.removeAttribute("aria-busy");
        refreshSubmit();
      }
    };
    listen(accountForm, "submit", (event) => {
      event.preventDefault();
      const fields = new FormData(accountForm),
        body = {
          email: fields.get("email").trim(),
          password: fields.get("password"),
        };
      if (accountMode === "register") {
        body.name = fields.get("name").trim();
        if (!body.name) {
          accountFeedback.textContent = "Нэрээ оруулна уу.";
          return;
        }
      }
      void authenticate(body, accountMode);
    });
    const signOut = async () => {
      try {
        await disconnectPush().catch(() => {});
        await request("/api/auth/sign-out", { method: "POST", body: {} });
        clearAccount();
        accountChannel?.postMessage("logout");
        profile.close();
        toast("Гарлаа.");
      } catch (error) {
        toast(error.message);
      }
    };
    listen(required(".account-logout", this), "click", signOut);
    let preferenceSave = Promise.resolve();
    const saveSearch = (kind) => {
      if (!searchPreferences) return;
      const user = state.user.get();
      if (!user) return;
      const filter = state.filters.get();
      const body = {
        lookingFor: kind,
        districts: filter.district === "all" ? [] : [filter.district],
        minPrice: 0,
        maxPrice: filter.maxPrice,
        notifications: searchPreferences?.notifications || false,
        query: filter.query,
        conditions: filter.conditions,
        pets: filter.pets,
      };
      preferenceSave = preferenceSave
        .then(async () => {
          if (
            !active ||
            state.user.get()?.id !== user.id ||
            JSON.stringify(body) === JSON.stringify(searchPreferences)
          )
            return;
          const result = await request("/api/v1/me/search-preferences", {
            method: "PUT",
            body,
          });
          if (active && state.user.get()?.id === user.id)
            searchPreferences = result.data;
        })
        .catch((error) => {
          if (active && state.user.get()?.id === user.id)
            toast(`Шүүлтүүр хадгалж чадсангүй: ${error.message}`);
        });
    };
    useEffect(() => {
      const enabled = state.backend.get(),
        user = state.user.get();
      required(".account-section", this).hidden = !enabled;
      required(".account-current", this).hidden = !user;
      required(".header-logout", this).hidden = !user;
      required(".dashboard-menu-button", this).hidden = !user?.advertiser;
      required("[data-settings-login]", this).hidden = Boolean(user);
      required(".account-display-name", this).textContent = user?.name || "";
      required(".account-email", this).textContent =
        (user?.email?.endsWith("@phone.hamtry.invalid")
          ? "Утсаар бүртгүүлсэн"
          : user?.email) || "";
    });
    const signInWithPasskey = async (signal) => {
      if (accountBusy) throw new Error("Нэвтрэх үйлдэл явагдаж байна.");
      accountBusy = true;
      refreshSubmit();
      try {
        await usePasskey("authentication", signal);
        if (signal.aborted) return;
        await loadAccount();
        accountChannel?.postMessage("login");
        accountForm.reset();
        accountFeedback.textContent = "";
      } finally {
        accountBusy = false;
        if (active) refreshSubmit();
      }
    };
    const healthRequest = request("/api/v1/health", {
      signal: apiController.signal,
    });
    const promptPreferences = setupLoginOnboarding(
      this,
      state,
      loadAccount,
      healthRequest,
      signInWithPasskey,
    );
    listen(this, "hamtry-search-preferences-changed", (event) => {
      if (event.detail) searchPreferences = event.detail;
    });
    const catalogError = required(".catalog-error", this);
    let searchRequest, failedCursor;
    onCleanup(() => searchRequest?.abort());
    listen(required("button", catalogError), "click", () => {
      if (!state.backend.get()) {
        location.reload();
        return;
      }
      void fetchCatalog(failedCursor);
    });
    const fetchCatalog = async (cursor = null) => {
      const revision = ++searchRevision,
        filter = state.filters.get(),
        route = state.route.get();
      const kind = ["rooms", "roommates"].includes(route.page)
        ? route.page
        : state.kind.get();
      const labels = {
        "Тамхи татдаггүй": "non_smoking",
        "Амьтан зөвшөөрнө": "pet_friendly",
        Тавилгатай: "furnished",
        "Wi-Fi": "wifi",
        Цэвэрч: "tidy",
        "Гэрээс ажилладаг": "work_from_home",
      };
      searchRequest?.abort();
      searchRequest = new AbortController();
      catalogError.hidden = true;
      const query = new URLSearchParams({
        kind,
        limit: route.page === "map" ? "100" : "24",
      });
      if (kind !== "roommates" && filter.district !== "all")
        query.set("district", filter.district);
      if (filter.maxPrice) query.set("maxPrice", filter.maxPrice);
      if (filter.query) query.set("q", filter.query);
      if (filter.conditions.length)
        query.set(
          "conditions",
          filter.conditions.map((label) => labels[label]).join(","),
        );
      if (cursor) query.set("cursor", cursor);
      state.loading.set(true);
      try {
        const result = await request(`/api/v1/listings?${query}`, {
          signal: searchRequest.signal,
        });
        if (!active || revision !== searchRevision) return;
        state.catalog.set(
          cursor
            ? [...(state.catalog.get() || []), ...result.data]
            : result.data,
        );
        state.nextCursor.set(result.pagination.nextCursor);
      } catch (error) {
        if (
          active &&
          revision === searchRevision &&
          error.name !== "AbortError"
        ) {
          failedCursor = cursor;
          text(catalogError, "p", error.message);
          catalogError.hidden = false;
        }
      } finally {
        if (active && revision === searchRevision && !searchRequest.signal.aborted) state.loading.set(false);
      }
    };
    useEffect(() => {
      if (!state.backend.get()) return;
      const route = state.route.get();
      if (!["rooms", "roommates", "map", "list", "detail"].includes(route.page)) {
        state.loading.set(false);
        return;
      }
      state.filters.get();
      state.kind.get();
      // Эхний хүсэлт болон шүүлтүүрийн саатлын хооронд хоосон төлөв бүү харуул.
      state.loading.set(true);
      const timer = setTimeout(() => void fetchCatalog(),
        untrack(() => state.catalog.get()) ? 80 : 0,
      );
      onCleanup(() => {
        clearTimeout(timer);
        searchRequest?.abort();
      });
    });
    useEffect(() => {
      const route = state.route.get();
      if (!state.backend.get() || route.page !== "detail") return;
      const account = state.user.get()?.id;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      const { signal } = controller;
      void request(`/api/v1/listings/${encodeURIComponent(route.id)}`, { signal })
        .catch(async (error) => {
          if (error.status !== 404) throw error;
          const { data } = await request("/api/v1/me/listings", { signal }).catch((privateError) => {
            throw privateError.status === 401 ? error : privateError;
          });
          const owned = data.find((item) => item.id === route.id);
          if (!owned) throw error;
          return { data: owned };
        })
        .then((result) => {
          if (!active || signal.aborted || state.user.get()?.id !== account) return;
          state.detailError.set(null);
          state.detail.set(result.data);
          const viewer = state.user.get();
          if (
            viewer &&
            viewer.id !== result.data.ownerId &&
            result.data.kind === "rooms" &&
            result.data.status === "published"
          )
            void request(
              `/api/v1/listings/${encodeURIComponent(route.id)}/views`,
              { method: "POST", signal: controller.signal },
            ).catch(() => {});
          if (result.data.kind === "roommates") {
            this.previousPage = "roommates";
            state.kind.set("roommates");
          }
        })
        .catch((error) => {
          if (active && !controller.signal.aborted)
            state.detailError.set(route.id);
          if (active && error.status !== 404 && error.name !== "AbortError")
            toast(error.message);
        });
    });
    listen(required(".load-more", this), "click", () => {
      if (!state.loading.get()) void fetchCatalog(state.nextCursor.get());
    });
    useEffect(() => {
      required(".load-more", this).hidden = !state.nextCursor.get();
      required(".load-more", this).disabled = state.loading.get();
    });
    void healthRequest
      .then(async (health) => {
        if (!active || health.service !== "hamtry-api") return;
        state.backend.set(true);
        state.connection.set("server");
        configureAuth(health.authFeatures);
        challenge.configure(health.authFeatures?.turnstileSiteKey);
        await loadAccount();
      })
      .catch((error) => {
        if (active && !state.backend.get()) {
          state.connection.set("error");
          text(
            catalogError,
            "p",
            "Заруудыг ачаалж чадсангүй. Холболтоо шалгана уу.",
          );
          catalogError.hidden = false;
        }
        if (active && error.status !== 404 && error.name !== "AbortError")
          toast("Үйлчилгээтэй холбогдож чадсангүй. Хуудсаа дахин ачаална уу.");
      });
    const pendingSaves = new Set();
    const save = async (id) => {
      if (pendingSaves.has(id)) return;
      const account = state.user.get()?.id;
      if (state.backend.get() && account) {
        pendingSaves.add(id);
        try {
          await request(`/api/v1/saved/${encodeURIComponent(id)}`, {
            method: state.saved.get().includes(id) ? "DELETE" : "PUT",
          });
          if (!active || state.user.get()?.id !== account) return;
        } catch (error) {
          const card = this.cards.get(id);
          if (card) card.saved = state.saved.get().includes(id);
          toast(error.message);
          return;
        } finally {
          pendingSaves.delete(id);
        }
      }
      const persisted = state.toggleSaved(id);
      toast(
        persisted
          ? state.saved.get().includes(id)
            ? "Сонголт хадгалагдлаа ♥"
            : "Хадгалсан сонголтоос хаслаа"
          : "Энэ удаа хөтөч дээр хадгалж чадсангүй. Сонголт түр хадгалагдсан.",
      );
    };
    const mainNav = required("#main-nav", this),
      navIndicator = required(".nav-indicator", this);
    const updateNavIndicator = () => {
      const selected = mainNav.querySelector('[aria-current="page"]');
      if (!selected) {
        navIndicator.hidden = true;
        motion.stop(navIndicator);
        return;
      }
      const before = navIndicator.hidden
        ? null
        : navIndicator.getBoundingClientRect();
      const nav = mainNav.getBoundingClientRect(),
        target = selected.getBoundingClientRect();
      navIndicator.hidden = false;
      navIndicator.style.left = `${target.left - nav.left + mainNav.scrollLeft}px`;
      navIndicator.style.top = `${target.top - nav.top}px`;
      navIndicator.style.width = `${target.width}px`;
      navIndicator.style.height = `${target.height}px`;
      if (!before || !target.width || !target.height) return;
      // Өмнөх харагдаж буй байрлалаас шинэ tab руу зөвхөн indicator-ийг хөдөлгөнө.
      motion.play(
        navIndicator,
        {
          transform: [
            `translate(${before.left - target.left}px,${before.top - target.top}px) scale(${before.width / target.width},${before.height / target.height})`,
            "none",
          ],
        },
        { duration: 300, ease: "cubic-bezier(.25,.1,.25,1)" },
      );
    };
    listen(window, "resize", updateNavIndicator);
    this.saveListing = save;
    onCleanup(() => {
      this.saveListing = undefined;
    });
    listen(required(".skip-link", this), "click", (event) => {
      event.preventDefault();
      const heading = required(
        state.route.get().page === "dashboard" ? "#dashboard-top" : "#results",
        this,
      );
      heading.tabIndex = -1;
      heading.focus();
      heading.scrollIntoView();
    });
    const showPublish = (listing = null) => {
      if (saving) return;
      if (!state.backend.get()) {
        toast("Үйлчилгээтэй холбогдож чадсангүй. Дахин оролдоно уу.");
        return;
      }
      if (!state.user.get()) {
        profile.showModal();
        return;
      }
      closeSearchPanels();
      editingId = listing?.id || null;
      draft = undefined;
      draftRecords = [];
      const form = required(".publish-dialog .publish-form", this);
      form.reset();
      const editor = required("hamtry-room-editor", this);
      editor.reset();
      editor.hidden = Boolean(listing);
      required(".edit-media-note", this).hidden = !listing;
      const map = required("[pick-location]", this);
      map.location = listing?.location || null;
      publish.setAttribute(
        "heading",
        listing ? "Зар засах" : "Өрөөний зар нэмэх",
      );
      required(".save-property-draft", this).textContent =
        listing?.status === "published"
          ? "Нийтлэлээс буулгаж ноороглох"
          : "Ноорог хадгалах";
      if (listing) {
        for (const [name, value] of Object.entries({
          title: listing.title,
          district: listing.district,
          price: listing.price,
          available: listing.available.replaceAll(".", "-"),
          description: listing.description,
          longitude: listing.location?.[0] ?? "",
          latitude: listing.location?.[1] ?? "",
          area: listing.area || "",
          size: listing.size || "",
          bills: listing.bills || "",
          deposit: listing.deposit || "",
          propertyType: listing.propertyType || "",
          furnishing: listing.furnishing || "",
          preferredGender: listing.preferredGender || "",
          stayLength: listing.stayLength || "",
        }))
          required(`[name="${name}"]`, form).value = value;
      }
      required(".publish-form", this).hidden = false;
      required(".publish-preview", this).hidden = true;
      publish.showModal();
      wizard.start(Boolean(listing));
    };
    const chat = setupChat(this, listen);
    setupDashboard(this, { chooseListing, listen, openChat: (id) => chat.openThread(id) });
    const disconnectPush = setupNotifications(this, {
      listen,
      user: state.user,
      openChat: (id) => chat.openThread(id),
      onLogin: () => profile.showModal(),
    });
    const addListing = required(".add-listing-button", this);
    const positionHeaderMenu = (menu, button) => {
      const anchor = button.getBoundingClientRect();
      menu.style.left = `${Math.max(12, Math.min(anchor.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 12))}px`;
      menu.style.top = `${anchor.bottom + 10}px`;
      menu.style.maxHeight = `${Math.max(120, window.innerHeight - anchor.bottom - 26)}px`;
    };
    const closeListingMenu = (onComplete) => {
      if (!listingType.matches(":popover-open")) {
        onComplete?.();
        return;
      }
      motion.play(
        listingType,
        {
          opacity: [getComputedStyle(listingType).opacity, 0],
          transform: ["none", "translateY(-5px)"],
        },
        {
          duration: 180,
          onComplete: () => {
            listingType.hidePopover();
            onComplete?.();
          },
        },
      );
    };
    let listingAnchor = addListing;
    function positionListingMenu() {
      positionHeaderMenu(listingType, listingAnchor);
      const anchor = listingAnchor.getBoundingClientRect();
      if (
        anchor.bottom + 10 + listingType.scrollHeight > window.innerHeight &&
        anchor.top > window.innerHeight - anchor.bottom
      ) {
        listingType.style.maxHeight = Math.max(120, anchor.top - 24) + "px";
        listingType.style.top =
          Math.max(12, anchor.top - listingType.offsetHeight - 10) + "px";
      }
    }
    function chooseListing(button) {
      listingAnchor = button;
      if (listingType.matches(":popover-open")) {
        closeListingMenu();
        return;
      }
      closeSearchPanels();
      listingType.showPopover();
      positionListingMenu();
      motion.play(
        listingType,
        { opacity: [0, 1], transform: ["translateY(-8px)", "none"] },
        { duration: 360, ease: "cubic-bezier(.25,.1,.25,1)" },
      );
    }
    listen(addListing, "click", () => chooseListing(addListing));
    listen(listingType, "toggle", () => {
      const open = listingType.matches(":popover-open");
      listingAnchor.setAttribute("aria-expanded", String(open));
      if (!open) motion.stop(listingType);
    });
    listen(window, "resize", () => {
      if (listingType.matches(":popover-open")) positionListingMenu();
    });
    listen(
      window,
      "scroll",
      () => {
        if (listingType.matches(":popover-open")) listingType.hidePopover();
      },
      { passive: true },
    );
    const menuButton = required(".menu-button", this);
    const headerMenu = required("#header-menu", this);
    setupContextualHelp(this, headerMenu, listen);
    let activeMenuButton = menuButton;
    listen(required(".header-logout", this), "click", () => {
      headerMenu.hidePopover();
      void signOut();
    });
    const dashboardMenuButton = required(".dashboard-menu-button", this);
    listen(dashboardMenuButton, "click", () => {
      headerMenu.hidePopover();
      if (state.user.get()?.advertiser) location.hash = "dashboard";
      else profile.showModal();
    });
    listen(required("[data-settings-login]", headerMenu), "click", () => {
      headerMenu.hidePopover();
      profile.showModal();
    });
    listen(required("#settings-options", headerMenu), "click", (event) => {
      if (event.target.closest("a")) headerMenu.hidePopover();
    });
    const appearanceToggle = required(".appearance-toggle", this);
    const appearance = required("[data-theme-choice]", this);
    const system = matchMedia("(prefers-color-scheme: dark)");
    try {
      appearance.value = localStorage.getItem("hamtry:appearance") || "light";
    } catch { appearance.value = "light"; }
    const applyAppearance = () => {
      const dark = appearance.value === "system" ? system.matches : appearance.value === "dark";
      this.dataset.appearance = document.documentElement.dataset.appearance = dark ? "dark" : "light";
      appearanceToggle.setAttribute("aria-checked", String(dark));
    };
    const saveAppearance = () => {
      applyAppearance();
      try {
        localStorage.setItem("hamtry:appearance", appearance.value);
      } catch {
        toast("Өнгө солигдлоо. Энэ хөтөчид хадгалж чадсангүй.");
      }
    };
    applyAppearance();
    listen(system, "change", applyAppearance);
    listen(appearance, "change", saveAppearance);
    listen(appearanceToggle, "click", () => {
      appearance.value = this.dataset.appearance === "dark" ? "light" : "dark";
      saveAppearance();
    });
    listen(menuButton, "click", () => {
      if (headerMenu.matches(":popover-open")) {
        headerMenu.hidePopover();
        return;
      }
      activeMenuButton = menuButton;
      closeSearchPanels();
      headerMenu.showPopover();
      positionHeaderMenu(headerMenu, menuButton);
      motion.play(
        headerMenu,
        { opacity: [0, 1], transform: ["translateY(-6px)", "none"] },
        { duration: 280, ease: "cubic-bezier(.25,.1,.25,1)" },
      );
    });
    listen(headerMenu, "toggle", () => {
      const open = headerMenu.matches(":popover-open");
      menuButton.setAttribute("aria-expanded", String(open));
      if (!open) motion.stop(headerMenu);
    });
    listen(window, "resize", () => {
      if (headerMenu.matches(":popover-open"))
        positionHeaderMenu(headerMenu, activeMenuButton);
    });
    listen(
      window,
      "scroll",
      () => {
        if (headerMenu.matches(":popover-open")) headerMenu.hidePopover();
      },
      { passive: true },
    );
    onCleanup(() => headerMenu.hidePopover());
    for (const node of $("[data-action]", this))
      listen(node, "click", () =>
        node.dataset.action === "profile" ? profile.showModal() : showPublish(),
      );
    listen(required('[data-post-kind="room"]', this), "click", () =>
      closeListingMenu(() => {
        if (active) showPublish();
      }),
    );
    listen(required('[data-post-kind="seeker"]', this), "click", () =>
      closeListingMenu(() => {
        if (!active) return;
        if (state.user.get()) {
          seekerDialog.showModal();
          seekerWizard.start(false);
        } else profile.showModal();
      }),
    );
    const seekerForm = required(".seeker-form", this);
    const seekerWizard = setupRoomWizard(seekerForm);
    listen(seekerForm, "submit", async (event) => {
      event.preventDefault();
      if (saving || !state.user.get() || !seekerWizard.next()) return;
      saving = true;
      const controller = new AbortController();
      mutationController = controller;
      const { signal } = controller;
      const button = required('[type="submit"]', seekerForm),
        feedback = required(".seeker-feedback", seekerForm);
      button.disabled = true;
      feedback.textContent = "Хадгалж байна…";
      try {
        const body = Object.fromEntries(new FormData(seekerForm));
        body.price = Number(body.price);
        body.kind = "roommates";
        const key = JSON.stringify(body);
        if (seekerForm.dataset.draftKey !== key) {
          const { data } = await request("/api/v1/listings", {
            method: "POST",
            body,
            signal,
          });
          seekerForm.dataset.draftId = data.id;
          seekerForm.dataset.draftKey = key;
        }
        const listing = await publishListing(
          seekerForm.dataset.draftId,
          signal,
        );
        if (signal.aborted) return;
        delete seekerForm.dataset.draftId;
        delete seekerForm.dataset.draftKey;
        feedback.textContent = "";
        seekerDialog.close();
        seekerForm.reset();
        state.catalog.set([listing, ...(state.catalog.get() || [])]);
        location.hash = `listing/${listing.id}`;
        toast("Зар нийтлэгдлээ.");
      } catch (error) {
        if (!signal.aborted) feedback.textContent = error.message;
      } finally {
        saving = false;
        button.disabled = false;
      }
    });
    listen(this, "click", (event) => {
      if (!event.target.closest(".site-header nav a")) return;
      for (const options of $(".room-options", this)) options.open = false;
    });
    listen(window, "hashchange", () => {
      const route = readRoute(location.hash);
      const previous = state.route.get();
      const update = () => {
        if (!active) return;
        state.route.set(route);
        flushEffects();
        if (
          route.page !== "detail" &&
          previous.page !== "detail" &&
          !this.querySelector(".search-panel:popover-open")
        ) {
          const heading = required(
            route.page === "dashboard" ? "#dashboard-top" : "#results",
            this,
          );
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      };
      update();
      if (
        route.page !== "detail" &&
        previous.page !== "detail" &&
        !this.querySelector(".search-panel:popover-open")
      ) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
    const applyFilters = (form) => {
      const data = new FormData(form);
      const roommates = this.dataset.searchKind === "roommates";
      state.filters.set({
        ...state.filters.get(),
        district: roommates ? "all" : String(data.get("district")),
        query: "",
        maxPrice: budgetFromSlider(data.get("maxPrice")),
        conditions: data.getAll("conditions"),
      });
    };
    listen(this, "submit", (event) => {
      if (!event.target.matches(".header-search")) return;
      event.preventDefault();
      applyFilters(event.target);
      saveSearch(this.dataset.searchKind);
      closeSearchPanels();
      if (
        !["rooms", "roommates", "map", "list"].includes(state.route.get().page)
      )
        location.hash = state.kind.get();
      required("#results", this).focus({ preventScroll: true });
    });
    listen(this, "change", (event) => {
      const form = event.target.closest(".header-search");
      if (form) applyFilters(form);
    });
    const searchBar = required(".header-search", this);
    const budgetRange = required("#desktop-budget-range", searchBar);
    listen(budgetRange, "input", () => syncBudgetSlider(budgetRange));
    const searchPanels = $(".search-panel", this);
    let panelRevision = 0;
    const closeSearchPanels = () => {
      panelRevision++;
      for (const panel of searchPanels) {
        motion.stop(panel);
        panel.hidePopover();
      }
    };
    const openSearchStep = (id, beforeReveal) => {
      const revision = ++panelRevision;
      const current = searchPanels.find((panel) =>
        panel.matches(":popover-open"),
      );
      const reveal = () => {
        if (revision !== panelRevision || !id) return;
        beforeReveal?.();
        const trigger = required(
          `.search-segment[popovertarget="${id}"]`,
          this,
        );
        const panel = required(`#${id}`, this);
        trigger.focus({ preventScroll: true });
        panel.showPopover();
        positionSearchPanel(panel);
        // Нээлтийн эхний frame-ийг toggle event хүлээлгүй тохируулж анивчихыг зогсооно.
        motion.play(
          panel,
          {
            opacity: [0, 1],
            transform: ["translateY(-12px) scale(.985)", "none"],
          },
          { duration: 155, ease: navbarEase },
        );
        panel
          .querySelector("[data-search-kind], input")
          ?.focus({ preventScroll: true });
      };
      if (!current) {
        reveal();
        return;
      }
      const visual = getComputedStyle(current);
      const opacity = visual.opacity,
        transform = visual.transform;
      motion.play(
        current,
        {
          opacity: [opacity, 0],
          transform: [transform, "translateY(6px) scale(.99)"],
        },
        {
          duration: 105,
          ease: "cubic-bezier(.4,0,1,1)",
          onComplete: () => {
            if (revision !== panelRevision) return;
            current.hidePopover();
            reveal();
          },
        },
      );
    };
    for (const trigger of $(".search-segment[popovertarget]", searchBar))
      listen(trigger, "click", (event) => {
        event.preventDefault();
        const id = trigger.getAttribute("popovertarget");
        openSearchStep(
          required(`#${id}`, this).matches(":popover-open") ? null : id,
        );
      });
    listen(document, "pointerdown", (event) => {
      if (!searchPanels.some((panel) => panel.matches(":popover-open"))) return;
      if (event.target.closest('[data-action="publish"]')) closeSearchPanels();
      else if (
        !event.target.closest(".search-panel, .search-segment[popovertarget]")
      )
        openSearchStep(null);
    });
    listen(document, "keydown", (event) => {
      const current = searchPanels.find((panel) =>
        panel.matches(":popover-open"),
      );
      if (
        event.key !== "Escape" ||
        !current ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      openSearchStep(null);
      required(`.search-segment[popovertarget="${current.id}"]`, this).focus({
        preventScroll: true,
      });
    });
    for (const button of $("[data-search-kind]", this))
      listen(button, "click", () => {
        const kind = button.dataset.searchKind;
        // Хуучин panel хаагдсаны дараа route, төрөл, layout-ийг нэг дор шинэчилнэ.
        openSearchStep(
          kind === "roommates" ? "search-keywords" : "search-district",
          () => {
            state.kind.set(kind);
            if (kind === "roommates")
              state.filters.set({ ...state.filters.get(), district: "all" });
            state.route.set(readRoute(`#${kind}`));
            location.hash = kind;
            flushEffects();
          },
        );
      });
    for (const input of $('[name="district"]', searchBar))
      listen(input, "click", () => {
        applyFilters(searchBar);
        openSearchStep("search-keywords");
      });
    for (const button of $("[data-search-next]", this))
      listen(button, "click", () => {
        openSearchStep(button.dataset.searchNext);
      });
    const searchDock = required(".search-dock", this);
    const captureSearchLayout = () => {
      if (motion.reduced) return [];
      const targets = $(
        ".search-surface, .search-submit-surface, .search-segment:not([hidden]) .step-heading svg, .search-submit > svg",
        searchBar,
      );
      const frames = targets
        .map((target) => ({ target, before: target.getBoundingClientRect() }))
        .filter((frame) => frame.before.width && frame.before.height);
      for (const { target } of frames) motion.stop(target);
      return frames;
    };
    const navbarEase = "cubic-bezier(.25,.1,.25,1)";
    const animateSearchLayout = (frames) => {
      const measured = frames.map((frame) => ({
        ...frame,
        after: frame.target.getBoundingClientRect(),
      }));
      for (const { target, before, after } of measured) {
        if (!target.isConnected || !after.width || !after.height) continue;
        const surface = target.matches(
          ".search-surface, .search-submit-surface",
        );
        const dx = surface
          ? before.left - after.left
          : before.left + before.width / 2 - after.left - after.width / 2;
        const dy = surface
          ? before.top - after.top
          : before.top + before.height / 2 - after.top - after.height / 2;
        const sx = surface ? before.width / after.width : 1,
          sy = surface ? before.height / after.height : 1;
        if (
          Math.abs(dx) + Math.abs(dy) + Math.abs(sx - 1) + Math.abs(sy - 1) <
          0.1
        )
          continue;
        motion.play(
          target,
          {
            transform: [
              `translate(${dx}px,${dy}px) scale(${sx},${sy})`,
              "none",
            ],
          },
          { duration: 185, ease: navbarEase },
        );
      }
    };
    const positionSearchPanel = (panel) => {
      const trigger = required(
        `.search-segment[popovertarget="${panel.id}"]`,
        this,
      );
      const bar = searchBar.getBoundingClientRect(),
        anchor = trigger.getBoundingClientRect();
      const top = Math.min(bar.bottom + 12, window.innerHeight - 180);
      panel.style.top = `${Math.max(16, top)}px`;
      panel.style.left = `${Math.max(16, Math.min(anchor.left, window.innerWidth - panel.offsetWidth - 16))}px`;
      panel.style.maxHeight = `${window.innerHeight - Math.max(16, top) - 16}px`;
    };
    for (const panel of searchPanels)
      listen(panel, "toggle", () => {
        const trigger = required(
          `.search-segment[popovertarget="${panel.id}"]`,
          this,
        );
        const open = panel.matches(":popover-open");
        trigger.setAttribute("aria-expanded", String(open));
        if (!open) motion.stop(panel);
      });
    const updateSearchDock = () => {
      const compact =
        searchDock.getBoundingClientRect().top <= 0 && window.scrollY > 0;
      if (compact !== searchDock.classList.contains("is-compact")) {
        const frames = captureSearchLayout();
        searchDock.classList.toggle("is-compact", compact);
        animateSearchLayout(frames);
        if (!compact)
          for (const value of $(
            ".search-segment:not([hidden]) .search-value",
            searchBar,
          ))
            motion.play(
              value,
              { opacity: [0, 1] },
              { duration: 240, delay: 90, ease: navbarEase },
            );
      }
      for (const panel of searchPanels)
        if (panel.matches(":popover-open")) positionSearchPanel(panel);
    };
    listen(window, "scroll", updateSearchDock, { passive: true });
    listen(window, "resize", () => {
      closeSearchPanels();
      updateSearchDock();
    });
    listen(searchBar, "transitionend", () => {
      for (const panel of searchPanels)
        if (panel.matches(":popover-open")) positionSearchPanel(panel);
    });
    updateSearchDock();
    onCleanup(closeSearchPanels);
    const updateMobileSearch = setupMobileSearch(this, {
      state,
      closeSearchPanels,
      onSearch: saveSearch,
    });
    for (const button of $("[data-clear-search]", this))
      listen(button, "click", () => {
        const key = button.dataset.clearSearch;
        state.filters.set({
          ...state.filters.get(),
          [key]: initialFilters[key],
        });
      });
    listen(required(".search-clear-all", searchBar), "click", () => {
      closeSearchPanels();
      state.filters.set({ ...initialFilters });
    });
    listen(required(".reset-filters", this), "click", () =>
      state.filters.set({ ...initialFilters }),
    );
    listen(required(".empty-action", this), "click", () => {
      if (state.route.get().page === "dashboard") showPublish();
      else if (state.route.get().page === "saved") location.hash = "rooms";
      else state.filters.set({ ...initialFilters });
    });
    const roomEditor = required("hamtry-room-editor", this);
    const mediaNote = document.createElement("p");
    mediaNote.className = "demo-note edit-media-note";
    mediaNote.textContent = "Одоогийн зургууд хэвээр хадгалагдана.";
    mediaNote.hidden = true;
    roomEditor.after(mediaNote);
    const picker = required("[pick-location]", this);
    const publishForm = required(".publish-form", this);
    const wizard = setupRoomWizard(publishForm);
    const latitude = required('[name="latitude"]', publishForm),
      longitude = required('[name="longitude"]', publishForm);
    listen(picker, "hamtry-location-pick", (event) => {
      const [lng, lat] = event.detail.location;
      latitude.value = lat.toFixed(6);
      longitude.value = lng.toFixed(6);
    });
    const syncPoint = () => {
      const point = [Number(longitude.value), Number(latitude.value)];
      picker.location =
        latitude.value && longitude.value && validLocation(point)
          ? point
          : null;
    };
    listen(latitude, "change", syncPoint);
    listen(longitude, "change", syncPoint);
    listen(required(".browse-map", this), "hamtry-map-select", (event) => {
      location.hash = `listing/${event.detail.id}`;
    });
    listen(publishForm, "submit", (event) => {
      event.preventDefault();
      if (saving || !wizard.next()) return;
      const data = new FormData(event.target);
      const point = [
        Number(data.get("longitude")),
        Number(data.get("latitude")),
      ];
      if (
        !data.get("longitude") ||
        !data.get("latitude") ||
        !validLocation(point)
      ) {
        toast("Газрын зураг дээр байршлаа сонгоно уу.");
        return;
      }
      const previous =
        editingId &&
        state.published.get().find((item) => item.id === editingId);
      if (editingId && !previous) {
        toast("Зараа дахин ачаалаад засна уу.");
        return;
      }
      draft = {
        id: `local-${crypto.randomUUID()}`,
        serverId: editingId,
        title: String(data.get("title")).trim(),
        district: String(data.get("district")),
        price: Number(data.get("price")),
        available: String(data.get("available")),
        description: String(data.get("description")).trim(),
        location: point,
        area: String(data.get("area")).trim(),
        size: String(data.get("size")).trim(),
        bills: String(data.get("bills") || "").trim(),
        deposit: String(data.get("deposit") || "").trim(),
        propertyType: String(data.get("propertyType") || "").trim(),
        furnishing: String(data.get("furnishing") || "").trim(),
        preferredGender: String(data.get("preferredGender") || "").trim(),
        stayLength: String(data.get("stayLength") || "").trim(),
        conditionCodes: previous?.conditionCodes || [],
        traits: previous?.traits || [],
        cover: previous?.image || roomEditor.cover,
        rooms: previous?.rooms || roomEditor.value,
      };
      draft.depositAmount = previous?.depositAmount ?? null;
      draft.utilities = previous?.utilities ?? null;
      if (!draft.title || !draft.description) {
        toast("Гарчиг болон тайлбараа бөглөнө үү.");
        return;
      }
      draftRecords = roomEditor.records;
      this.renderDetail(
        required(".preview-copy", this),
        this.toListing(draft),
        false,
        draftRecords,
      );
      event.target.hidden = true;
      required(".publish-preview", this).hidden = false;
      required("hamtry-photo-tour", required(".preview-copy", this)).focus();
    });
    listen(required(".edit-draft", this), "click", () => {
      publishForm.hidden = false;
      required(".publish-preview", this).hidden = true;
      wizard.review();
    });
    const confirm = required(".confirm-publish", this),
      edit = required(".edit-draft", this);
    const saveDraft = required(".save-property-draft", this);
    const saveProperty = async (shouldPublish, savedDraftId) => {
      const user = state.user.get();
      if ((!draft && !savedDraftId) || saving || !user) return;
      const record = draft,
        photos = editingId ? null : draftRecords;
      const controller = new AbortController();
      mutationController = controller;
      const { signal } = controller;
      const original = shouldPublish ? confirm : saveDraft;
      saving = true;
      confirm.disabled = true;
      edit.disabled = true;
      saveDraft.disabled = true;
      original.textContent = "Хадгалж байна…";
      try {
        const id =
          savedDraftId || (await savePropertyDraft(record, photos, signal));
        if (!user.advertiser) {
          await request("/api/v1/me/advertiser", { method: "PUT", signal });
          if (!signal.aborted) state.user.set({ ...user, advertiser: true });
        }
        const listing = shouldPublish ? await publishListing(id, signal) : null;
        if (signal.aborted) return;
        if (!savedDraftId) {
          draft = undefined;
          draftRecords = [];
          editingId = null;
          publish.close();
          publishForm.reset();
          roomEditor.reset();
          roomEditor.hidden = false;
          picker.location = null;
        }
        void loadAccount().catch((error) => toast(error.message));
        if (listing) {
          state.catalog.set([
            listing,
            ...(state.catalog.get() || []).filter(
              (item) => item.id !== listing.id,
            ),
          ]);
          state.filters.set({ ...initialFilters });
          location.hash = `listing/${listing.id}`;
          toast("Зар нийтлэгдлээ.");
        } else {
          state.catalog.set(
            (state.catalog.get() || []).filter((item) => item.id !== id),
          );
          toast("Ноорог хадгалагдлаа.");
        }
      } catch (error) {
        if (!signal.aborted) {
          void loadAccount().catch(() => {});
          if (
            [
              "ADVERTISER_REQUIRED",
              "LIVENESS_REQUIRED",
              "VERIFICATION_INCOMPLETE",
            ].includes(error.code)
          ) {
            publish.close();
            location.hash = "security";
            required(".account-verification", this).open = true;
          }
          toast(error.message);
        }
      } finally {
        saving = false;
        confirm.disabled = false;
        edit.disabled = false;
        saveDraft.disabled = false;
        confirm.textContent = "Зар нийтлэх";
        saveDraft.textContent =
          editingId &&
          state.published.get().find((item) => item.id === editingId)
            ?.status === "published"
            ? "Нийтлэлээс буулгаж ноороглох"
            : "Ноорог хадгалах";
      }
    };
    listen(confirm, "click", () => void saveProperty(true));
    listen(saveDraft, "click", () => void saveProperty(false));
    listen(required(".dashboard-draft-list", this), "click", (event) => {
      const editButton = event.target.closest("[data-edit-listing]");
      if (editButton) {
        const listing = state.published
          .get()
          .find(
            (item) =>
              item.id === editButton.dataset.editListing &&
              item.ownerId === state.user.get()?.id,
          );
        if (listing) showPublish(listing);
        return;
      }
      const button = event.target.closest("[data-submit-draft]");
      if (button) void saveProperty(true, button.dataset.submitDraft);
    });
    listen(this, "animationend", (event) => {
      if (event.animationName === "detail-heart-sparkle")
        event.target.classList.remove("is-celebrating");
    });
    listen(this, "click", (event) => {
      const saveButton = event.target.closest(".detail-save");
      if (saveButton) {
        if (
          saveButton.getAttribute("aria-pressed") !== "true" &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          saveButton.classList.remove("is-celebrating");
          void saveButton.offsetWidth;
          saveButton.classList.add("is-celebrating");
        }
        save(detailId);
      }
      if (
        event.target.closest(
          "button.contact-concept, button.detail-message:not(:disabled)",
        )
      ) {
        chat.openListing(detailId, expandedCard?.querySelector(".detail-content")?.dataset.kind === "rooms");
        location.hash = "chat";
        if (!state.user.get()) profile.showModal();
      }
      if (event.target.closest(".detail-collapse") && expandedCard) {
        const id = detailId;
        const content = required(".detail-content", expandedCard);
        motion.play(
          content,
          {
            opacity: [getComputedStyle(content).opacity, 0],
            transform: [getComputedStyle(content).transform, "scale(.97)"],
          },
          {
            duration: 180,
            ease: "cubic-bezier(.23,1,.32,1)",
            onComplete: () => {
              if (
                state.route.get().page === "detail" &&
                state.route.get().id === id
              ) {
                location.hash = this.previousPage;
                state.route.set(readRoute(location.hash));
                flushEffects();
              }
            },
          },
        );
      }
      if (event.target.closest(".detail-map")) {
        const map = required(".browse-map", this);
        location.hash = "map";
        state.route.set(readRoute("#map"));
        flushEffects();
        map.focusListing?.(detailId);
      }
    });
    // Нээгдсэн зарыг үр дүнгийн эхэнд, бусад сонголтыг доор нь харуулна.
    const placeExpandedCard = (card) => {
      card.style.order = "-1";
    };
    const setExpandedCard = (card, item) => {
      if (expandedCard === card) {
        if (card) placeExpandedCard(card);
        return;
      }
      const anchor = card || expandedCard;
      const anchorBefore = (expandedCard || card)?.getBoundingClientRect();
      if (expandedCard) {
        motion.stop(expandedCard);
        motion.stop(expandedCard.querySelector(".detail-content"));
        expandedCard.querySelector("hamtry-move-in-picker")?.close();
        expandedCard.classList.remove("is-expanded");
        expandedCard.style.order = String(
          Number(expandedCard.dataset.resultIndex || 0) * 2,
        );
        const content = expandedCard.querySelector(".detail-content");
        if (content) content.hidden = true;
        required(".card-title", expandedCard).setAttribute(
          "aria-expanded",
          "false",
        );
      }
      expandedCard = card;
      if (card) {
        let content = card.querySelector(".detail-content");
        if (!content) {
          content = document.createElement("section");
          content.className = "detail-content";
          content.id = `detail-${item.id}`;
          content.setAttribute("aria-label", item.title);
          card.append(content);
          this.renderDetail(content, item, true);
        }
        content.hidden = false;
        card.classList.add("is-expanded");
        placeExpandedCard(card);
        const link = required(".card-title", card);
        link.setAttribute("aria-expanded", "true");
        link.setAttribute("aria-controls", content.id);
      }
      // Grid дахин байрлахад сонгосон card-ийн viewport өндөр хэвээр үлдэнэ.
      if (
        anchorBefore &&
        anchor?.isConnected &&
        (card || (anchorBefore.bottom > 0 && anchorBefore.top < innerHeight))
      ) {
        const targetTop = card
          ? Math.max(
              searchDock.getBoundingClientRect().bottom,
              Math.min(anchorBefore.top, innerHeight / 3),
            )
          : anchorBefore.top;
        const shift = anchor.getBoundingClientRect().top - targetTop;
        if (Math.abs(shift) > 1)
          window.scrollBy({ top: shift, behavior: "instant" });
      }
      if (card)
        motion.play(
          required(".detail-content", card),
          { opacity: [0, 1], transform: ["scale(.97)", "scale(1)"] },
          { duration: 240, ease: "cubic-bezier(.23,1,.32,1)" },
        );
      if (card)
        required(".detail-collapse", card).focus({ preventScroll: true });
      else if (anchor?.isConnected)
        required(".card-title", anchor).focus({ preventScroll: true });
    };
    useEffect(() => {
      const route = state.route.get();
      const page =
        route.page === "detail"
          ? this.previousPage
          : route.page === "dashboard" && ["chat", "documents", "leases"].includes(route.section)
            ? route.section
            : route.page;
      const kind =
        page === "map" || page === "list"
          ? "rooms"
          : page === "rooms" || page === "roommates"
            ? page
            : state.kind.get();
      const savedPage = page === "saved",
        dashboard = page === "dashboard",
        chatting = page === "chat",
        profilePage = [
          "profile",
          "security",
          "calendar",
          "notifications",
          "escrow",
          "documents",
          "blocked",
          "leases",
        ].includes(page);
      const searchFrames =
        this.dataset.searchKind && this.dataset.searchKind !== kind
          ? captureSearchLayout()
          : [];
      this.dataset.searchKind = kind;
      required(
        '.search-segment[popovertarget="search-district"]',
        this,
      ).hidden = kind === "roommates";
      if (kind === "roommates")
        required("#search-district", this).hidePopover();
      required(".provider-dashboard", this).hidden = !dashboard;
      if (dashboard) updateDashboard(this, state.published.get());
      const user = state.user.get();
      chat.setVisible(
        chatting,
        state.backend.get(),
        user === null ? null : user?.id,
        profilePage,
        page === "security",
        page === "calendar",
        page === "notifications",
        page === "escrow",
        page === "documents",
        page === "blocked" || page === "leases" ? page : null,
      );
      if (route.page !== "detail")
        this.previousPage = chatting || profilePage ? "rooms" : page;
      this.dataset.page = page;
      required("#results", this).hidden = dashboard || chatting || profilePage;
      required(".search-dock", this).hidden =
        dashboard || chatting || profilePage;
      if (dashboard || chatting || profilePage) closeSearchPanels();
      const roomMap = page === "map";
      this.dataset.view = roomMap ? "map" : "list";
      required(".browse-map", this).hidden = !roomMap;
      for (const view of $("[data-browse-view]", this)) {
        if (
          (view.dataset.browseView === "map" && roomMap) ||
          view.dataset.browseView === page
        )
          view.setAttribute("aria-current", "page");
        else view.removeAttribute("aria-current");
      }
      for (const node of $("[data-nav]", this)) {
        if (
          node.dataset.nav === page ||
          (node.dataset.nav === "home" &&
            ["rooms", "roommates", "list"].includes(page))
        )
          node.setAttribute("aria-current", "page");
        else node.removeAttribute("aria-current");
      }
      updateNavIndicator();
      required("#results", this).setAttribute(
        "aria-label",
        savedPage
          ? "Хадгалсан сонголтууд"
          : kind === "roommates"
            ? "Хамтрагчид"
            : "Өрөөнүүд",
      );
      const filter = state.filters.get(),
        saved = state.saved.get();
      updateMobileSearch(kind, filter);
      // Control-ийн .value setter доторх getter-үүд page effect-ийн dependency болох ёсгүй.
      untrack(() => {
        for (const node of $(".header-search [name]", this)) {
          if (node.type === "checkbox")
            node.checked = filter.conditions.includes(node.value);
          else if (node.type === "radio")
            node.checked = node.value === String(filter[node.name]);
          else if (node === budgetRange) {
            node.value = budgetToSlider(filter.maxPrice);
            syncBudgetSlider(node);
          } else node.value = filter[node.getAttribute("name")];
        }
      });
      text(
        this,
        '[data-search-summary="kind"]',
        kind === "roommates" ? "Хамтрагч" : "Өрөө",
      );
      for (const button of $("[data-search-kind]", this))
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.searchKind === kind),
        );
      required(".browse-choice", this).hidden = kind === "roommates";
      text(
        this,
        '[data-search-summary="district"]',
        filter.district === "all" ? "Бүх дүүрэг" : filter.district,
      );
      text(
        this,
        '[data-search-summary="maxPrice"]',
        filter.maxPrice ? money(filter.maxPrice) : "Хязгааргүй",
      );
      const conditionSummary = [
        filter.query,
        filter.conditions.length ? `${filter.conditions.length} нөхцөл` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      text(
        this,
        '[data-search-summary="query"]',
        conditionSummary || "Сонголтоор",
      );
      text(this, ".search-compact-summary", conditionSummary || "Нөхцөл");
      for (const trigger of $(".search-segment", this)) {
        const label = required(".step-heading", trigger).textContent.trim();
        const summary = required(".search-value", trigger).textContent;
        trigger.setAttribute("aria-label", `${label}: ${summary}`);
        trigger.title = `${label}: ${summary}`;
      }
      required(
        '[popovertarget="search-kind"] .step-heading svg',
        this,
      ).innerHTML = searchIcons[kind === "roommates" ? "roommates" : "rooms"];
      const catalog = state.catalog.get() ?? [];
      const detail = route.page === "detail" ? state.detail.get() : null;
      const canViewDetail = detail &&
        (detail.status === "published" || detail.ownerId === state.user.get()?.id);
      const all = [
        ...new Map(
          [
            ...state.published.get().map((item) => this.toListing(item)),
            ...catalog,
            ...state.remoteSaved.get(),
            ...(canViewDetail ? [detail] : []),
          ].map((item) => [item.id, item]),
        ).values(),
      ];
      const searchFilter =
        kind === "roommates" ? { ...filter, district: "all" } : filter;
      const visibleListings = all.filter(
        (item) => !item.remote || item.status === "published" || dashboard,
      );
      const items = dashboard
        ? all.filter(
            (item) =>
              item.ownerId === state.user.get()?.id ||
              item.id.startsWith("local-"),
          )
        : findListings(
            visibleListings,
            searchFilter,
            savedPage ? null : kind,
            savedPage ? saved : null,
          );
      const located = items.filter((item) => validLocation(item.location));
      if (roomMap || page === "rooms")
        required(".browse-map", this).listings = located;
      required(".listing-grid", this).hidden =
        roomMap && Boolean(located.length) && route.page !== "detail";
      required(".map-location-note", this).hidden =
        !roomMap ||
        kind !== "roommates" ||
        Boolean(located.length) ||
        !items.length;
      if (route.page === "detail")
        required(".browse-map", this).selectedId = route.id;
      text(
        this,
        ".browse-title",
        savedPage
          ? "Хадгалсан зарууд"
          : kind === "roommates"
            ? "Өрөө хайж буй хүмүүс"
            : filter.district === "all"
              ? "Түрээслэх өрөөнүүд"
              : filter.district + " дүүргийн өрөөнүүд",
      );
      const loading =
        state.connection.get() === "loading" || state.loading.get();
      required(".catalog-pending", this).hidden =
        !loading || items.length > 0 || savedPage || dashboard || roomMap;
      required(".listing-grid", this).setAttribute(
        "aria-busy",
        String(loading),
      );
      text(
        this,
        ".result-count",
        loading && !items.length ? "Уншиж байна…" : `${items.length} ${
          savedPage ? "хадгалсан сонголт" : dashboard ? "зар" : "сонголт"
        }`,
      );
      for (const count of $(".saved-count", this)) {
        count.textContent = saved.length;
        count.dataset.empty = String(saved.length === 0);
      }
      const nodes = items.map((item, index) => {
        if (!this.cards.has(item.id))
          this.cards.set(item.id, this.makeCard(item));
        const card = this.cards.get(item.id);
        card.toggleAttribute("priority", index === 0);
        card.dataset.resultIndex = String(index);
        if (card !== expandedCard) card.style.order = String(index * 2);
        card.saved = saved.includes(item.id);
        return card;
      });
      required(".listing-results", this).hidden =
        roomMap && Boolean(located.length) && route.page !== "detail";
      const ids = items.map((item) => item.id).join(",");
      // Save хийхэд grid дахин зурахгүй: keyboard focus, component state хадгалагдана.
      if (ids !== lastIds) {
        const grid = required(".listing-grid", this);
        const oldIds = new Set((lastIds || "").split(","));
        const previous = new Map(
          !roomMap && !motion.reduced
            ? [...grid.children]
                .slice(0, 8)
                .map((node) => [node, node.getBoundingClientRect()])
            : [],
        );
        const current = [...grid.children];
        const appending =
          current.length > 0 &&
          current.length < nodes.length &&
          current.every((node, index) => node === nodes[index]);
        if (appending) grid.append(...nodes.slice(current.length));
        else {
          for (const node of current) motion.stop(node);
          grid.replaceChildren(...nodes);
          const retained = new Set(nodes);
          for (const [id, card] of this.cards) {
            if (card !== expandedCard && !retained.has(card))
              this.cards.delete(id);
          }
        }
        lastIds = ids;
        if (!appending && !roomMap && !motion.reduced) {
          const visible = nodes
            .slice(0, 8)
            .map((node) => ({ node, bounds: node.getBoundingClientRect() }))
            .filter(
              ({ bounds }) => bounds.top < innerHeight && bounds.bottom > 0,
            );
          visible.forEach(({ node, bounds }, index) => {
            const before = previous.get(node);
            if (before && oldIds.has(node.dataset.id)) {
              const dx = before.left - bounds.left,
                dy = before.top - bounds.top;
              if (Math.abs(dx) + Math.abs(dy) > 1)
                motion.play(
                  node,
                  { transform: [`translate(${dx}px,${dy}px)`, "none"] },
                  { duration: 260 },
                );
            } else
              motion.play(
                node,
                { opacity: [0.65, 1] },
                { duration: 240, delay: Math.min(index * 25, 100) },
              );
          });
        }
      }
      const empty = required(".empty-state", this);
      empty.hidden = Boolean(items.length) || loading || !catalogError.hidden;
      text(
        empty,
        "h3",
        savedPage
          ? "Таалагдсан сонголтоо энд хадгалаарай."
          : dashboard
            ? "Таны анхны зар энд харагдана."
            : "Тохирох сонголт олдсонгүй.",
      );
      text(
        empty,
        "p",
        savedPage
          ? "Өрөө эсвэл хамтрагчийн картын зүрхэн дээр дараарай."
          : dashboard
            ? "Өрөөний мэдээллээ бэлдэж, урьдчилан хараад хадгалаарай."
            : "Төсөв, нөхцөлөө өөрчилж эсвэл шүүлтүүрээ цэвэрлээд үзээрэй.",
      );
      text(
        empty,
        ".empty-action",
        savedPage
          ? "Өрөөнүүд үзэх"
          : dashboard
            ? "Анхны өрөөгөө нэмэх"
            : "Шүүлтүүр цэвэрлэх",
      );
      if (route.page === "detail") {
        if (state.detailError.get() === route.id) {
          location.replace("#rooms");
          toast("Энэ зар олдсонгүй.");
          return;
        }
        const item = all.find((item) => item.id === route.id);
        if (!item) {
          if (
            state.connection.get() === "loading" ||
            (state.backend.get() && state.detailError.get() !== route.id)
          )
            return;
          location.replace("#rooms");
          toast("Энэ зар олдсонгүй. Өөр сонголт үзээрэй.");
          return;
        }
        detailId = item.id;
        if (!this.cards.has(item.id))
          this.cards.set(item.id, this.makeCard(item));
        const card = this.cards.get(item.id),
          grid = required(".listing-grid", this);
        if (!grid.contains(card)) grid.append(card);
        setExpandedCard(card, item);
        if (roomMap) {
          const pane = required(".listing-results", this);
          pane.scrollTop +=
            card.getBoundingClientRect().top - pane.getBoundingClientRect().top;
        }
        for (const button of card.querySelectorAll(".detail-save")) {
          button.setAttribute(
            "aria-label",
            saved.includes(item.id) ? "Хадгалснаас хасах" : "Хадгалах",
          );
          button.title = saved.includes(item.id)
            ? "Хадгалснаас хасах"
            : "Хадгалах";
          button.querySelector("span").textContent = saved.includes(item.id)
            ? "Хадгалсан"
            : "Хадгалах";
          button.toggleAttribute("data-saved", saved.includes(item.id));
          button.setAttribute("aria-pressed", String(saved.includes(item.id)));
        }
      } else {
        setExpandedCard(null);
        const grid = required(".listing-grid", this);
        for (const card of grid.children)
          if (!nodes.includes(card)) card.remove();
      }
      animateSearchLayout(searchFrames);
    });
  }
  toListing(item) {
    if (item.remote) return item;
    return {
      ...item,
      kind: "rooms",
      image: item.cover || "",
      imageAlt: item.cover ? "Таны байрны эхний өрөөний зураг" : "",
      area: item.area || "",
      size: item.size || "",
      available: item.available?.replaceAll("-", ".") || "Тохиролцоно",
      owner: this.state.user.get()?.name || "Та",
      traits: item.traits || [],
      pets: item.conditionCodes?.includes("pet_friendly") || false,
    };
  }
  makeCard(item) {
    const card = document.createElement(
      item.kind === "rooms" ? "hamtry-property-card" : "hamtry-roommate-card",
    );
    card.setAttribute("compact-preview", "");
    card.dataset.id = item.id;
    const heading = item.demo
      ? item.title.replace(/^\[demo\]\s*|\s*·\s*демо$/gi, "")
      : item.title;
    if (item.demo) {
      const badge = document.createElement("span");
      badge.slot = "media-overlay";
      badge.className = "demo-tag";
      badge.textContent = "Демо";
      card.append(badge);
    }
    const missingPhoto = item.kind === "roommates" && !item.image;
    if (missingPhoto) {
      const label = missingRoommatePhotoLabel();
      label.slot = "media-overlay";
      card.append(label);
    }
    const attributes = {
      heading,
      image: missingPhoto ? roommatePhotoPlaceholder : item.image,
      "image-alt": missingPhoto ? "" : item.imageAlt,
      location: [item.district, item.area].filter(Boolean).join(" · "),
      price: `${money(item.price)} / сар`,
      description: [item.size, `Нүүх: ${item.available}`]
        .filter(Boolean)
        .join(" · "),
    };
    for (const [key, value] of Object.entries(attributes))
      card.setAttribute(key, value);
    const extras = document.createElement("div");
    extras.className = "card-extras";
    const tags = document.createElement("div");
    tags.className = "card-tags";
    for (const trait of item.traits) {
      const tag = document.createElement("span");
      tag.textContent = trait;
      tags.append(tag);
    }
    const link = document.createElement("a");
    link.href = `#listing/${item.id}`;
    link.className = "card-title";
    link.slot = "heading";
    link.setAttribute("aria-expanded", "false");
    link.textContent = heading;
    link.setAttribute("aria-label", `${item.title} — Дэлгэрэнгүй үзэх`);
    extras.append(tags);
    card.append(link, extras);
    if (item.kind === "rooms" && item.traits?.length) {
      const overlay = document.createElement("div");
      overlay.className = "card-media-traits";
      overlay.slot = "media-overlay";
      const icons = {
        "Тамхи татдаггүй": "smokeFree",
        "Амьтан зөвшөөрнө": "pets",
        Тавилгатай: "furnished",
        "Wi-Fi": "wifi",
        Цэвэрч: "clean",
        "Ажлын ширээ": "work",
      };
      for (const trait of item.traits.slice(0, 4)) {
        const badge = document.createElement("span");
        badge.className = "card-media-trait";
        badge.title = trait;
        badge.setAttribute("aria-label", trait);
        badge.setAttribute("role", "img");
        badge.innerHTML = searchIcon(icons[trait] || "conditions");
        overlay.append(badge);
      }
      card.append(overlay);
    }
    // Listener нь card-той хамт эзэмшигдэнэ; page reconnect үед давхар нэмэхгүй.
    card.addEventListener("hamtry-save", () => this.saveListing?.(item.id));
    card.addEventListener("click", (event) => {
      if (
        card.classList.contains("is-expanded") ||
        event
          .composedPath()
          .some(
            (node) =>
              node instanceof Element &&
              node.matches("button, a, input, select, textarea"),
          )
      )
        return;
      if (window.getSelection()?.toString()) return;
      location.hash = `listing/${item.id}`;
    });
    return card;
  }
  renderDetail(root, item, actions, previewRecords = []) {
    root.dataset.kind = item.kind;
    // Зар/хэрэглэгчийн текстийг зөвхөн textContent-оор оруулна; innerHTML нь static skeleton.
    const canContact =
      item.remote && !item.demo && item.status === "published" && item.ownerId !== this.state.user.get()?.id;
    const ownerProfile =
      '<div class="detail-owner"><span class="owner-avatar" aria-hidden="true"></span><div><span class="owner-label">Зар оруулсан</span><strong class="owner-name"></strong><small class="owner-description"></small></div></div>';
    root.innerHTML =
      (actions
        ? '<button type="button" class="detail-collapse" aria-label="Хураах" title="Хураах">' +
          searchIcon("close") +
          "</button>"
        : "") +
      '<div class="detail-head"><h3></h3>' +
      (actions && item.status === "published"
        ? '<div class="detail-head-actions"><button type="button" class="detail-share">' +
          searchIcon("share") +
          '<span>Хуваалцах</span></button><button type="button" class="detail-save" aria-label="Хадгалах" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.4 8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/></svg><span>Хадгалах</span></button></div>'
        : "") +
      '</div><div class="detail-layout"><aside class="detail-aside"><div class="detail-media"></div>' +
      (actions
        ? '<div class="detail-contact-box">' +
          ownerProfile +
          '<p>Өрөөний талаар эзэнтэй холбогдоорой.</p><button type="button" class="detail-message"' +
          (canContact ? "" : " disabled") +
          ">Мессеж бичих</button>" +
          (canContact
            ? ""
            : "<small>Энэ зар руу мессеж илгээх боломжгүй.</small>") +
          "</div>"
        : "") +
      '</aside><div class="detail-info"><p class="detail-location"></p>' +
      (actions ? "" : ownerProfile) +
      '<div class="detail-summary"><span class="detail-row-label"></span><span><strong class="detail-price"></strong><span class="price-period"> / сар</span></span></div><div class="detail-terms"></div><div class="detail-property-facts"><div class="detail-term detail-size-row"><span class="detail-size-label"></span><strong class="detail-size"></strong></div><div class="detail-term detail-available-row"><span>Нүүх боломжтой</span><strong class="detail-available"></strong></div></div><div class="detail-facts"><span>Нүүх өдрөө сонгох</span><hamtry-move-in-picker></hamtry-move-in-picker></div><div class="detail-traits" aria-label="Нөхцөл"></div><section class="detail-about"><h4></h4><p class="detail-description"></p></section>' +
      (actions
        ? '<div class="detail-actions">' +
          (validLocation(item.location)
            ? '<button type="button" class="detail-map">' +
              searchIcon("map") +
              "Map</button>"
            : "") +
          "</div>"
        : "") +
      "</div></div>";
    const media = required(".detail-media", root);
    if (item.kind === "rooms") {
      const tour = document.createElement("hamtry-photo-tour");
      tour.setAttribute("hide-single-room-label", "");
      // Preview нь санах ой дахь бүрэн Blob; хадгалсан tour нь IndexedDB Blob-оо уншина.
      tour.rooms = item.rooms?.length
        ? item.rooms.map((room) => ({
            ...room,
            photos: room.photos.map((photo) => {
              const preview = previewRecords.find(
                (record) => record.id === photo.id,
              );
              return preview ? { ...photo, blob: preview.blob } : photo;
            }),
          }))
        : item.image
          ? [
              {
                id: "cover",
                name: "Өрөө",
                photos: [{ id: "cover", src: item.image }],
              },
            ]
          : [];
      media.append(tour);
    } else {
      const image = document.createElement("img");
      image.className = "detail-image";
      image.src = item.image || roommatePhotoPlaceholder;
      image.alt = item.image ? item.imageAlt : "";
      media.append(image);
      if (!item.image) media.append(missingRoommatePhotoLabel());
    }
    // Холбоосыг clipboard руу хуулна; дэмжихгүй бол хөтчийн хаягийг гараар хуулахыг хэлнэ.
    root
      .querySelector(".detail-share")
      ?.addEventListener("click", async (event) => {
        const label = event.currentTarget.querySelector("span"),
          original = label.textContent;
        try {
          await navigator.clipboard.writeText(
            `${location.origin}${location.pathname}#listing/${item.id}`,
          );
          label.textContent = "Хуулагдлаа";
        } catch {
          label.textContent = "Холбоос хуулж чадсангүй";
        }
        setTimeout(() => {
          label.textContent = original;
        }, 1800);
      });
    required(".detail-summary", root).setAttribute(
      "aria-label",
      item.kind === "rooms" ? "Сарын түрээс" : "Сарын төсөв",
    );
    text(root, ".detail-price", money(item.price));
    const utilitiesLabels = {
      included: "Тийм",
      excluded: "Үгүй",
      partial: "Хэсэгчлэн",
      negotiable: "Ярилцана",
    };
    text(root, "h3", item.title);
    text(
      root,
      ".detail-location",
      [item.district, item.area].filter(Boolean).join(" · "),
    );
    text(root, ".detail-row-label", item.kind === "rooms" ? "Түрээс" : "Төсөв");
    // Хуучин зарын тайлбар дахь нөхцөлийг шинэ талбар хоосон үед уншина.
    const lines = (item.description || "").split("\n"),
      legacy = {},
      description = [];
    const legacyLabels = {
      "Хэрэглээний зардал": "bills",
      Барьцаа: "deposit",
      "Байх хугацаа": "stayLength",
    };
    for (const line of lines) {
      const label = Object.keys(legacyLabels).find((key) =>
        line.startsWith(key + ": "),
      );
      if (label && !legacy[legacyLabels[label]])
        legacy[legacyLabels[label]] = line.slice(label.length + 2);
      else description.push(line);
    }
    const addFact = (parent, label, value, before = null) => {
      if (!value) return;
      const row = document.createElement("div");
      row.className = "detail-term";
      const name = document.createElement("span");
      name.textContent = label;
      const content = document.createElement("strong");
      content.textContent = value;
      row.append(name, content);
      parent.insertBefore(row, before);
    };
    const terms = required(".detail-terms", root),
      facts = required(".detail-property-facts", root);
    addFact(
      terms,
      "Хэрэглээний зардал",
      item.bills || legacy.bills || utilitiesLabels[item.utilities],
    );
    addFact(
      terms,
      "Барьцаа",
      item.deposit ||
        legacy.deposit ||
        (item.depositAmount == null ? "" : money(item.depositAmount)),
    );
    const dateRow = required(".detail-available-row", root);
    addFact(facts, "Байрны төрөл", item.propertyType, dateRow);
    addFact(facts, "Өрөөний тавилга", item.furnishing, dateRow);
    addFact(facts, "Хамтрагчийн сонголт", item.preferredGender, dateRow);
    addFact(facts, "Байх хугацаа", item.stayLength || legacy.stayLength);
    text(
      root,
      ".detail-about h4",
      item.kind === "rooms" ? "Өрөөний тухай" : "Танилцуулга",
    );
    text(root, ".detail-description", description.join("\n").trim());
    required(".detail-about", root).hidden = !required(
      ".detail-description",
      root,
    ).textContent;
    text(root, ".detail-available", item.available || "Тохиролцоно");
    const picker = required("hamtry-move-in-picker", root);
    if (/^\d{4}\.\d{2}\.\d{2}$/.test(item.available))
      picker.setAttribute("min", item.available.replaceAll(".", "-"));
    text(
      root,
      ".detail-size-label",
      item.kind === "rooms" ? "Талбай" : "Мэргэжил",
    );
    text(root, ".detail-size", item.size);
    required(".detail-size-row", root).hidden = !item.size;
    const owner = item.demo
      ? item.owner || ""
      : item.ownerId === this.state.user.get()?.id
        ? "Та"
        : "Нууцлалтай хэрэглэгч";
    text(root, ".owner-name", owner || "Зар оруулсан хүн");
    text(root, ".owner-avatar", owner.slice(0, 1) || "?");
    text(
      root,
      ".owner-description",
      item.kind === "roommates" ? item.size : "",
    );
    required(".owner-description", root).hidden = item.kind !== "roommates";
    const factIcons = {
      "Хэрэглээний зардал": "energy",
      Барьцаа: "money",
      Талбай: "measure",
      Мэргэжил: "work",
      "Байрны төрөл": "rooms",
      "Өрөөний тавилга": "furnished",
      "Хамтрагчийн сонголт": "roommates",
      "Байх хугацаа": "time",
      "Нүүх боломжтой": "date",
    };
    for (const label of root.querySelectorAll(".detail-term > span")) {
      label.insertAdjacentHTML(
        "afterbegin",
        searchIcon(factIcons[label.textContent] || "conditions"),
      );
    }
    required(".detail-location", root).insertAdjacentHTML(
      "afterbegin",
      searchIcon("location"),
    );
    if (actions && canContact)
      required(".detail-message", root).insertAdjacentHTML(
        "afterbegin",
        searchIcon("message"),
      );
    const traits = required(".detail-traits", root);
    const icons = {
      "Тамхи татдаггүй": "smokeFree",
      "Амьтан зөвшөөрнө": "pets",
      "Амьтанд дуртай": "pets",
      Тавилгатай: "furnished",
      "Wi-Fi": "wifi",
      Цэвэрч: "clean",
      "Гэрээс ажилладаг": "work",
      "Ажлын ширээ": "work",
    };
    for (const trait of item.traits) {
      if (trait === item.furnishing) continue;
      const chip = document.createElement("span");
      chip.innerHTML = searchIcon(icons[trait] || "conditions");
      chip.append(document.createTextNode(trait));
      traits.append(chip);
    }
  }
}
