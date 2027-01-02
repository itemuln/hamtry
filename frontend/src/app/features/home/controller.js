import { dashboardAccess } from "../dashboard/access.js";
import { text } from "../../shared/dom.js";
import { homeMarkup } from "./templates/home.js";
import { setupCatalog } from "../listings/catalog.js";
import { setupSearch } from "../search/controller.js";
import { makeCard } from "../listings/molecules/listing-card/listing-card.js";
import { renderDetail } from "../listings/organisms/listing-details/listing-details.js";
import { toListing } from "../listings/model.js";
import { setupDiscovery } from "../discovery/controller.js";
import { setupRoomWizard } from "../listings/organisms/room-wizard/room-wizard.js";
import { setupLoginOnboarding } from "../account/organisms/login-onboarding/login-onboarding.js";
import { usePasskey } from "../account/verification/passkeys.js";
import { setupContextualHelp } from "./molecules/contextual-help/contextual-help.js";
import {
  Scope,
  $,
  createMotion,
  listen,
  onCleanup,
  required,
  signal,
  untrack,
  useEffect,
  flushEffects,
} from "@hamtry/library";
import { budgetToSlider, syncBudgetSlider } from "../search/molecules/search-controls/search-controls.js";
import { syncConditions, conditionOptions } from "../search/options.js";
import { findListings, initialFilters, catalogQuery, filtersForKind } from "../search/model.js";
import { money } from "../../shared/format/money.js";
import { readRoute } from "../../routing/routes.js";
import { validLocation } from "../../shared/geo/location.js";
import { createAppState } from "../../state/store.js";
import { signupChallenge } from "../account/verification/turnstile.js";
import { request, accountCache } from "../../shared/http/client.js";
import { currentUser } from "../account/service.js";
import { publishListing, savePropertyDraft } from "../listings/service.js";
import { setupDashboard, updateDashboard } from "../dashboard/controller.js";
import { setupNotifications } from "../dashboard/activity.js";
import { setupAccountSettings, setupAuthActions } from "../account/organisms/account-settings/account-settings.js";
import { setupChat } from "../chat/controller.js";
import "../chat/chat.css";
import { searchIcons } from "../../shared/atoms/icons/search-icons.js";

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
    this.innerHTML = homeMarkup();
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
      renderedDetail,
      animatedDetailId;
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

      accountRevision = 0,
      loadedPreferenceUser = null,
      searchPreferences = null;
    const accountChannel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("hamtry-account")
        : null;
    onCleanup(() => accountChannel?.close());
    const clearAccount = () => {
      accountCache.invalidate();
      accountRevision++;
      loadedPreferenceUser = null;
      searchPreferences = null;
      publishedDialog.close();
      state.user.set(null);
      state.saved.set([]);
      state.remoteSaved.set([]);
      state.published.set([]);
      state.detail.set(null);
      state.role.set("seeker");
      state.showSearchMap.set(false);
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
          accountCache.read(user.id, "/api/v1/me/search-preferences", { signal: apiController.signal }),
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
          // Saved notification/search preferences are not active browse filters.
          // A restored session must never replace a user's current search or deep link.
          if (!searchPreferences) promptPreferences();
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
      accountSubmit.disabled = accountBusy || seconds > 0 || !accountForm.checkValidity() || (accountMode === "register" && !accountForm.elements.name.value.trim());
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
    listen(accountForm, "input", refreshSubmit);
    listen(accountForm, "change", refreshSubmit);
    refreshSubmit();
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
      const filter = filtersForKind(state.filters.get(), kind);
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
            Object.keys(body).every(key => JSON.stringify(body[key]) === JSON.stringify(searchPreferences[key]))
          )
            return;
          const result = await request("/api/v1/me/search-preferences", {
            method: "PUT",
            body,
          });
          if (active && state.user.get()?.id === user.id) {
            searchPreferences = result.data;
            accountCache.set(user.id, "/api/v1/me/search-preferences", result);
            this.dispatchEvent(new CustomEvent("hamtry-search-preferences-changed", { detail: result.data }));
          }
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
      const access = user && dashboardAccess(state.published.get());
      const available = Boolean(access);
      const draftOnly = access === "drafts";
      for (const link of this.querySelectorAll("[data-dashboard-link], .dashboard-menu-button")) {
        link.hidden = !available;
        const label = draftOnly ? "Миний ноорог" : "Хяналтын самбар";
        link.querySelector("span").textContent = label;
        link.setAttribute("aria-label", label);
      }
      for (const panel of this.querySelectorAll(".dashboard-insights, .dashboard-metrics, .dashboard-side-column"))
        panel.hidden = !available || draftOnly;
      required(".dashboard-page-heading h1", this).textContent = draftOnly ? "Миний ноорог" : "Миний зарууд";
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
    const { catalogError, fetchCatalog, invalidateCatalog } = setupCatalog(this, toast);
    void healthRequest
      .then(async (health) => {
        if (!active) return;
        if (health.service !== "hamtry-api") throw Error("API unavailable");
        state.backend.set(true);
        state.connection.set("server");
        configureAuth(health.authFeatures);
        challenge.configure(health.authFeatures?.turnstileSiteKey);
        await loadAccount();
      })
      .catch((error) => {
        if (active && error.name !== "AbortError" && state.user.get() === undefined) state.user.set(null);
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
        state.route.get().page === "discover" ? "hamtry-discovery" : state.route.get().page === "dashboard" ? "#dashboard-top" : "#results",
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
        for (const field of $('input[name="conditions"]', form))
          field.checked = listing.conditionCodes?.includes(field.value) ?? false;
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
    const deck = required("hamtry-discovery", this);
    setupDiscovery(deck, state, {
      chat: id => chat.openThread(id),
      login: () => profile.showModal(),
      publishRoom: () => showPublish(),
      more: () => fetchCatalog(state.nextCursor.get()),
      retry: () => required("button", catalogError).click(),
    });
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
      if (state.user.get() && !dashboardMenuButton.hidden) location.hash = "dashboard";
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
    const wideScreen = matchMedia("(min-width: 60rem)");
    const canSplit = signal(wideScreen.matches);
    listen(wideScreen, "change", event => canSplit.set(event.matches));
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
        const fields = new FormData(seekerForm);
        const body = Object.fromEntries(fields);
        body.conditions = fields.getAll("conditions");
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
        invalidateCatalog();
        state.catalog.set([listing, ...(state.catalog.get() || [])]);
        state.catalogKey.set(null);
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
      const update = () => {
        if (!active) return;
        state.route.set(route);
        flushEffects();
        if (
          !this.querySelector(".search-panel:popover-open")
        ) {
          const heading = required(
            route.page === "detail" ? "#listing-detail" : route.page === "discover" ? "hamtry-discovery" : route.page === "dashboard" ? "#dashboard-top" : "#results",
            this,
          );
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      };
      update();
      if (
        !this.querySelector(".search-panel:popover-open")
      ) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
    const { budgetRange, closeSearchPanels, captureSearchLayout, animateSearchLayout, updateMobileSearch } = setupSearch(this, motion, saveSearch);
    listen(required(".empty-action", this), "click", () => {
      if (state.route.get().page === "dashboard") showPublish();
      else if (state.route.get().page === "saved") location.hash = "rooms";
      else if (state.route.get().page === "map") required(".browse-map", this).resetFilters();
      else {
        state.showSearchMap.set(false);
        state.filters.set({ ...initialFilters });
      }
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
    listen(required(".browse-map", this), "hamtry-map-filter", event => state.mapFilters.set(event.detail));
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
      const conditionCodes = data.getAll("conditions");
      // Хуучин зарын засварлах боломжгүй хувийн шинжүүдийг хадгална.
      for (const code of previous?.conditionCodes || [])
        if (code === "tidy" || code === "work_from_home") conditionCodes.push(code);
      if (data.get("furnishing") === "Тавилгатай" ||
          (!data.get("furnishing") && previous?.conditionCodes?.includes("furnished")))
        conditionCodes.push("furnished");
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
        conditionCodes,
        traits: conditionOptions.filter(([, , code]) => conditionCodes.includes(code)).map(([label]) => label),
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
      renderDetail(state.user.get(),
        required(".preview-copy", this),
        toListing(draft, state.user.get()),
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
    const publishedDialog = document.createElement("hamtry-dialog");
    publishedDialog.setAttribute("heading", "Зар амжилттай нийтлэгдлээ");
    publishedDialog.innerHTML = '<div class="published-actions"><a data-open-room>Зараа харах</a><a href="#dashboard">Хяналтын самбар руу очих →</a></div>';
    this.append(publishedDialog);
    listen(publishedDialog, "click", event => {
      if (event.target.closest("a")) publishedDialog.close();
    });
    onCleanup(() => publishedDialog.remove());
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
        invalidateCatalog();
        state.catalogKey.set(null);
        if (listing) {
          state.catalog.set([
            listing,
            ...(state.catalog.get() || []).filter(
              (item) => item.id !== listing.id,
            ),
          ]);
          state.showSearchMap.set(false);
          state.filters.set({ ...initialFilters });
          const firstRoom = dashboardAccess(state.published.get()) !== "dashboard";
          state.published.set([listing, ...state.published.get().filter(item => item.id !== listing.id)]);
          if (firstRoom) {
            publishedDialog.querySelector("[data-open-room]").href = "#listing/" + listing.id;
            publishedDialog.showModal();
            if (["rooms", "roommates", "map", "list", "discover"].includes(state.route.get().page)) void fetchCatalog();
          } else {
            location.hash = `listing/${listing.id}`;
            toast("Зар нийтлэгдлээ.");
          }
        } else {
          state.catalog.set(
            (state.catalog.get() || []).filter((item) => item.id !== id),
          );
          if (["rooms", "roommates", "map", "list", "discover"].includes(state.route.get().page))
            void fetchCatalog();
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
        chat.openListing(detailId, detailContent.dataset.kind === "rooms");
        location.hash = "chat";
        if (!state.user.get()) profile.showModal();
      }
      if (event.target.closest(".detail-map")) {
        const map = required(".browse-map", this);
        location.hash = "map";
        state.route.set(readRoute("#map"));
        flushEffects();
        map.focusListing?.(detailId);
      }
    });
    const detailPage = required("#listing-detail", this);
    const detailContent = required(".detail-content", detailPage);
    const detailStatus = required(".listing-detail-status", detailPage);
    const detailBack = required(".listing-back", detailPage);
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
        dashboard = route.page !== "detail" && page === "dashboard",
        chatting = route.page !== "detail" && page === "chat",
        profilePage = route.page !== "detail" && [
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
        profilePage && page === "security",
        profilePage && page === "calendar",
        profilePage && page === "notifications",
        profilePage && page === "escrow",
        profilePage && page === "documents",
        page === "blocked" || page === "leases" ? page : null,
      );
      if (route.page !== "detail")
        this.previousPage = chatting || profilePage ? "rooms" : page;
      const showingDetail = route.page === "detail";
      const previousView = this.dataset.page;
      this.dataset.page = showingDetail ? "detail" : page;
      detailPage.hidden = !showingDetail;
      const discovering = page === "discover" && !showingDetail;
      required("#results", this).hidden = dashboard || chatting || profilePage || discovering || showingDetail;
      required(".search-dock", this).hidden =
        page === "map" || dashboard || chatting || profilePage || discovering || showingDetail;
      if (page === "map" || dashboard || chatting || profilePage || discovering || showingDetail) closeSearchPanels();
      const roomMap = page === "map" && !showingDetail;
      this.dataset.view = roomMap ? "map" : "list";
      const split = ["rooms", "list"].includes(route.page) && state.showSearchMap.get() && canSplit.get();
      const browseMap = required(".browse-map", this);
      this.toggleAttribute("data-split", split);
      browseMap.toggleAttribute("search-results", split);
      browseMap.hidden = !roomMap && !split;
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
          ((profilePage || dashboard) && node.dataset.nav === "profile") ||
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
      const filter = roomMap ? state.mapFilters.get() : filtersForKind(state.filters.get(), kind),
        saved = state.saved.get();
      syncConditions(required(".condition-options", this), kind);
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
            ...state.published.get().map((item) => toListing(item, state.user.get())),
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
      const browse = ["rooms", "roommates", "map", "list", "discover"].includes(page);
      const matchedCatalog = state.catalogKey.get() === catalogQuery(route, filter, kind);
      const catalogItems = browse && state.backend.get()
        ? (matchedCatalog ? catalog : [])
        : visibleListings;
      const items = dashboard
        ? all.filter(
            (item) =>
              item.ownerId === state.user.get()?.id ||
              item.id.startsWith("local-"),
          )
        : findListings(
            savedPage ? visibleListings : catalogItems,
            searchFilter,
            savedPage ? null : kind,
            savedPage ? saved : null,
          );
      const account = state.user.get()?.id;
      deck.update({
        active: discovering,
        account,
        kind,
        hasPublishedRoom: state.published.get().some(item => item.kind === "rooms" && item.status === "published" && !item.demo),
        items: discovering ? items.filter(item => !item.demo && item.remote && item.ownerId !== account) : [],
        loading: state.loading.get() || state.connection.get() === "loading",
        failed: !catalogError.hidden || state.connection.get() === "error",
        hasMore: Boolean(state.nextCursor.get()),
      });
      if (discovering && previousView !== "discover") {
        motion.play(deck, { opacity: [0, 1], transform: ["translateY(12px) scale(.985)", "none"] }, { duration: 280 });
      }
      if (!discovering) motion.stop(deck);
      if (showingDetail) {
        const item = all.find(item => item.id === route.id);
        detailBack.href = "#" + (this.previousPage === "discover" ? "discover" : item?.kind === "roommates" && this.previousPage === "rooms" ? "roommates" : this.previousPage);
        const missing = state.detailError.get() === route.id || (!item && !state.backend.get() && state.connection.get() !== "loading");
        detailStatus.textContent = missing ? "Энэ зар олдсонгүй." : item ? "" : "Уншиж байна…";
        detailContent.hidden = missing || !item;
        if (!missing && item) {
          const key = JSON.stringify([item, account]);
          detailId = item.id;
          if (renderedDetail !== key) {
            detailContent.querySelector("hamtry-move-in-picker")?.close();
            renderDetail(state.user.get(), detailContent, item, true);
            renderedDetail = key;
          }
          if (animatedDetailId !== item.id) {
            animatedDetailId = item.id;
            motion.play(detailContent, { opacity: [0, 1], transform: ["translateY(12px)", "none"] }, { duration: 300 });
          }
          for (const button of detailContent.querySelectorAll(".detail-save")) {
            const isSaved = saved.includes(item.id);
            button.setAttribute("aria-label", isSaved ? "Хадгалснаас хасах" : "Хадгалах");
            button.title = isSaved ? "Хадгалснаас хасах" : "Хадгалах";
            button.querySelector("span").textContent = isSaved ? "Хадгалсан" : "Хадгалах";
            button.toggleAttribute("data-saved", isSaved);
            button.setAttribute("aria-pressed", String(isSaved));
          }
        } else {
          detailId = null;
          renderedDetail = null;
          detailContent.replaceChildren();
        }
        return;
      }
      animatedDetailId = undefined;
      motion.stop(detailContent);
      if (renderedDetail) {
        detailContent.querySelector("hamtry-move-in-picker")?.close();
        detailContent.replaceChildren();
        renderedDetail = null;
        detailId = null;
      }
      if (discovering) return;
      const located = items.filter((item) => validLocation(item.location));
      if (roomMap || split)
        browseMap.listings = located.map((item) => ({
          ...item, saved: saved.includes(item.id),
        }));
      required(".listing-grid", this).hidden =
        roomMap && Boolean(located.length) && route.page !== "detail";
      required(".map-location-note", this).hidden =
        !roomMap ||
        kind !== "roommates" ||
        Boolean(located.length) ||
        !items.length;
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
        state.connection.get() === "loading" || state.loading.get() || (browse && state.backend.get() && !matchedCatalog && catalogError.hidden);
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
          this.cards.set(item.id, makeCard(item, id => this.saveListing?.(id)));
        const card = this.cards.get(item.id);
        card.toggleAttribute("priority", index === 0);
        card.dataset.resultIndex = String(index);
        card.style.order = String(index * 2);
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
            if (!retained.has(card))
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
      animateSearchLayout(searchFrames);
    });
  }

}
