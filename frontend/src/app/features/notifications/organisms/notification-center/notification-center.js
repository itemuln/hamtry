import { onCleanup, useEffect } from "@hamtry/library";
import { request, accountCache } from "../../../../shared/http/client.js";
import { workspaceIcon } from "../../../../shared/atoms/icons/workspace-icons.js";
import { loadingSkeleton } from "../../../../shared/molecules/loading-skeleton/loading-skeleton.js";
import "./notification-center.css";

const types = {
  message: "Шинэ мессеж",
  inquiry: "Чатын хүсэлт",
  publication: "Зарын төлөв",
  reminder: "Уулзалтын сануулга",
  matching: "Танд тохирох шинэ зар",
};
export const notificationPopoverMarkup = () =>
  `<div id="notification-popover" class="notification-popover" popover="auto" role="dialog" aria-label="Мэдэгдэл"><header><h2>Мэдэгдэл</h2><a href="#notifications" data-notification-all>Бүгдийг харах</a></header><p data-notification-status role="status">Одоогоор мэдэгдэл алга.</p><ul class="notification-items" data-notification-feed="popup"></ul><footer><a href="#notifications" data-notification-all>Мэдэгдэл ба тохиргоо →</a></footer></div>`;
export const notificationCenterMarkup =
  () => `<section class="notification-screen" aria-label="Мэдэгдэл" hidden><header class="notification-page-heading"><h1>Мэдэгдэл</h1></header>
  <section class="notification-search-settings"><h2>Хайлтын тохиргоо</h2></section>
  <section class="notification-feed-section"><h2>Сүүлийн мэдэгдлүүд</h2><p data-notification-status role="status"></p><ul class="notification-items" data-notification-feed="screen"></ul><button class="notification-login" type="button" hidden>Нэвтрэх</button></section>
  <section class="notification-options"><h2>Мэдэгдлийн тохиргоо</h2><p>Ямар мэдээллийг, ямар сувгаар авахаа өөрөө сонгоорой.</p><div data-center-preferences></div><p data-center-status role="status" aria-live="polite"></p></section>
</section>`;

export function setupNotificationCenter(
  root,
  { listen, user, openChat, onLogin, disconnectPush, canPush, currentPush },
) {
  const popup = root.querySelector(".notification-popover"),
    screen = root.querySelector(".notification-screen");
  const settings = screen.querySelector("[data-center-preferences]"),
    feedback = screen.querySelector("[data-center-status]");
  let account = null,
    controller,
    settingsController,
    capabilities = {},
    preferences = [],
    feedLoaded = false,
    refreshing = false,
    refreshAgain = false;
  const isPopupOpen = () => popup.matches(":popover-open");
  const emailReady = () =>
    Boolean(
      user.get()?.email &&
      !user.get().email.endsWith("@phone.hamtry.invalid") &&
      user.get().emailVerified,
    );
  const updateCount = (count) => {
    for (const badge of root.querySelectorAll("[data-notification-count]")) {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = !count;
    }
    for (const bell of root.querySelectorAll("[data-notifications]"))
      bell.setAttribute(
        "aria-label",
        count ? `Мэдэгдэл · ${count} уншаагүй` : "Мэдэгдэл",
      );
  };
  const renderFeed = (items, unread) => {
    const combined = [...items].sort((a, b) => b.createdAt - a.createdAt);
    updateCount(unread);
    for (const list of root.querySelectorAll("[data-notification-feed]")) {
      const displayed =
        list.dataset.notificationFeed === "popup" ?
          combined.slice(0, 6)
        : combined;
      const parent = list.closest(".notification-screen,.notification-popover");
      parent.querySelector("[data-notification-status]").textContent =
        !account ? "Нэвтэрч мэдэгдлээ хараарай."
        : displayed.length ? ""
        : "Шинэ мэдэгдэл алга. Уулзалт, чат болон тохирох зарын мэдээлэл энд харагдана.";
      list.replaceChildren(
        ...displayed.map((item) => {
          const row = document.createElement("li"),
            button = document.createElement("button");
          button.type = "button";
          button.className = "notification-row";
          button.classList.toggle("notification-unread", !item.readAt);
          const symbol = document.createElement("span");
          symbol.className = "notification-row-icon";
          symbol.innerHTML = workspaceIcon(
            item.kind === "reminder" ? "calendar"
            : item.kind === "matching" ? "image"
            : "bell",
          );
          const copy = document.createElement("span");
          copy.className = "notification-row-copy";
          const title = document.createElement("strong");
          title.textContent = types[item.kind] || "Мэдэгдэл";
          const body = document.createElement("span");
          if (item.kind === "reminder" && item.startsAt) {
            body.append(new Date(item.startsAt).toLocaleString("mn-MN", {
              timeZone: "Asia/Ulaanbaatar", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
            }));
            if (item.title) body.append(" · ");
          }
          if (item.title) {
            const listing = document.createElement("b");
            listing.textContent = item.title;
            body.append(listing);
          }
          const date = document.createElement("small");
          const stamp = new Date(item.createdAt);
          date.textContent = `${stamp.getMonth() + 1}-р сарын ${stamp.getDate()}`;
          copy.append(title, body);
          if (item.kind === "message" && item.messageBody) {
            const preview = document.createElement("span");
            preview.className = "notification-preview";
            preview.textContent = item.messageBody;
            copy.append(preview);
          }
          copy.append(date);
          button.append(symbol, copy);
          button.addEventListener("click", async () => {
            const owner = account;
            try {
              await request(
                `/api/v1/me/notifications/${encodeURIComponent(item.id)}/read`,
                { method: "PUT" },
              );
              if (owner !== account) return;
              accountCache.invalidate(account, ["/api/v1/me/notifications"]);
              item.readAt ||= Date.now();
              renderFeed(items, Math.max(0, unread - (button.classList.contains("notification-unread") ? 1 : 0)));
              if (isPopupOpen()) popup.hidePopover();
              if (item.chatId) openChat(item.chatId);
              else if (item.listingId)
                location.hash = `listing/${encodeURIComponent(item.listingId)}`;
              void refresh();
            } catch (error) {
              feedback.textContent = error.message;
            }
          });
          row.append(button);
          return row;
        }),
      );
    }
  };
  const refresh = async () => {
    if (!account || document.hidden) return;
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    const cached = accountCache.peek(account, "/api/v1/me/notifications");
    if (cached) { if (!feedLoaded) renderFeed(cached.data.items, cached.data.unread); feedLoaded = true; return; }
    refreshing = true;
    const screenFeed = screen.querySelector('[data-notification-feed="screen"]');
    if (!feedLoaded && !screenFeed.children.length) {
      const row = document.createElement("li");
      row.append(loadingSkeleton("feed"));
      screenFeed.append(row);
      screen.querySelector("[data-notification-status]").textContent = "";
    }
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    try {
      const { data } = await accountCache.read(account, "/api/v1/me/notifications", { signal });
      if (signal.aborted) return;
      feedLoaded = true;
      renderFeed(data.items, data.unread);
    } catch (error) {
      if (!signal.aborted) {
        screenFeed.querySelector(".loading-skeleton")?.parentElement.remove();
        for (const status of root.querySelectorAll(
          "[data-notification-status]",
        ))
          status.textContent = error.message;
      }
    } finally {
      refreshing = false;
      if (refreshAgain) {
        refreshAgain = false;
        void refresh();
      }
    }
  };
  const ensurePush = async (owner) => {
    if (!canPush() || !capabilities.pushKey)
      throw Error("Хөтчийн push үйлчилгээ хараахан тохируулагдаагүй байна.");
    if ((await Notification.requestPermission()) !== "granted")
      throw Error("Хөтчийн мэдэгдлийн зөвшөөрөл хэрэгтэй.");
    if (owner !== account) throw Error("Бүртгэл өөрчлөгдсөн байна.");
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration?.active)
      throw Error(
        "Үйлчилгээний worker идэвхгүй байна. Хуудсаа дахин ачаална уу.",
      );
    let sub = await currentPush();
    if (!sub) {
      sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: capabilities.pushKey,
      });
      try {
        await request("/api/v1/me/push-device", {
          method: "PUT",
          body: { endpoint: sub.endpoint, keys: sub.toJSON().keys },
        });
      } catch (error) {
        await sub.unsubscribe();
        throw error;
      }
    }
  };
  const renderSettings = () => {
    const definitions = [
      [
        "reminder",
        "Уулзалтын сануулга",
        "Баталгаажсан уулзалтаас 1 цагийн өмнө сануулах.",
      ],
      [
        "matching",
        "Танд тохирох шинэ зар",
        "Хайлтын тохиргоонд тохирсон зар шинээр нийтлэгдэхэд.",
      ],
      ["message", "Шинэ мессеж", "Чатаар ирсэн шинэ мессежийн мэдээлэл."],
      [
        "inquiry",
        "Холбогдох хүсэлт",
        "Шинээр ирсэн холбогдох хүсэлтийн мэдээлэл.",
      ],
      [
        "publication",
        "Зарын мэдээлэл",
        "Өөрийн зар нийтлэгдсэн болон төлөвийн мэдээлэл.",
      ],
    ];
    settings.replaceChildren(
      ...definitions.map(([kind, title, description]) => {
        const value = preferences.find((item) => item.kind === kind) || {
          inApp: true,
          push: false,
          email: false,
        };
        const row = document.createElement("section");
        row.className = "notification-setting-row";
        const heading = document.createElement("h3");
        heading.textContent = title;
        const detail = document.createElement("p");
        detail.textContent = description;
        const summary = document.createElement("p");
        summary.className = "notification-setting-summary";
        summary.textContent =
          [
            value.inApp && "Апп дотор",
            value.push && "Веб мэдэгдэл",
            value.email && "И-мэйл",
          ]
            .filter(Boolean)
            .join(" · ") || "Унтраалттай";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "notification-edit";
        edit.innerHTML = workspaceIcon("pencil") + "<span>Засах</span>";
        edit.setAttribute("aria-label", title + " засах");
        edit.setAttribute("aria-expanded", "false");
        edit.disabled = !account;
        const form = document.createElement("form");
        form.className = "notification-channel-form";
        form.hidden = true;
        for (const [key, label] of [
          ["inApp", "Апп дотор"],
          ["push", "Веб мэдэгдэл"],
          ["email", "И-мэйл"],
        ]) {
          const field = document.createElement("label"),
            input = document.createElement("input");
          input.type = "checkbox";
          input.name = key;
          input.defaultChecked = Boolean(value[key]);
          input.checked = Boolean(value[key]);
          input.setAttribute("role", "switch");
          input.disabled =
            (key === "email" &&
              (!emailReady() || !capabilities.emailAvailable)) ||
            (key === "push" && (!canPush() || !capabilities.pushKey));
          field.append(input, label);
          form.append(field);
        }
        const note = document.createElement("p");
        note.className = "notification-channel-note";
        note.textContent =
          !capabilities.emailAvailable ?
            "И-мэйл илгээх үйлчилгээ хараахан тохируулагдаагүй байна."
          : "";
        const email = document.createElement("a");
        email.href = "#security";
        email.textContent =
          emailReady() ?
            `И-мэйл: ${user.get().email}`
          : "И-мэйл нэмэх, баталгаажуулах";
        email.className = "notification-email-link";
        const actions = document.createElement("div"),
          save = document.createElement("button"),
          cancel = document.createElement("button");
        actions.className = "notification-channel-actions";
        save.type = "submit";
        save.textContent = "Хадгалах";
        cancel.type = "button";
        cancel.textContent = "Болих";
        actions.append(cancel, save);
        form.append(note, email, actions);
        edit.addEventListener("click", () => {
          form.hidden = !form.hidden;
          edit.setAttribute("aria-expanded", String(!form.hidden));
        });
        cancel.addEventListener("click", () => {
          form.reset();
          form.hidden = true;
          edit.setAttribute("aria-expanded", "false");
        });
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const owner = account;
          save.disabled = cancel.disabled = true;
          feedback.textContent = "";
          const next = {
            inApp: form.elements.inApp.checked,
            push: form.elements.push.checked,
            email: form.elements.email.checked,
          };
          try {
            if (next.push && !value.push) await ensurePush(owner);
            if (owner !== account) return;
            {
              await request(`/api/v1/me/notification-preferences/${kind}`, {
                method: "PUT",
                body: next,
              });
              if (owner !== account) return;
              const index = preferences.findIndex((item) => item.kind === kind);
              if (index < 0) preferences.push({ kind, ...next });
              else preferences[index] = { kind, ...next };
            }
            if (owner !== account) return;
            accountCache.set(account, "/api/v1/me/notification-preferences", { data: { ...capabilities, categories: preferences } });
            feedback.textContent = "Тохиргоо хадгалагдлаа.";
            renderSettings();
            void refresh();
          } catch (error) {
            if (owner === account) feedback.textContent = error.message;
          } finally {
            save.disabled = cancel.disabled = false;
          }
        });
        row.append(heading, detail, summary, edit, form);
        return row;
      }),
    );
  };
  const loadSettings = async () => {
    settingsController?.abort();
    if (!account) {
      if (user.get() === undefined) settings.replaceChildren(loadingSkeleton("settings"));
      else renderSettings();
      return;
    }
    const cached = accountCache.peek(account, "/api/v1/me/notification-preferences");
    if (cached && capabilities.categories && JSON.stringify(capabilities) === JSON.stringify(cached.data)) return;
    if (!cached && !preferences.length) settings.replaceChildren(loadingSkeleton("settings"));
    settingsController = new AbortController();
    const { signal } = settingsController;
    try {
      const { data } = cached || await accountCache.read(account, "/api/v1/me/notification-preferences", {
        signal,
      });
      if (signal.aborted) return;
      capabilities = data;
      preferences = data.categories;
      renderSettings();
    } catch (error) {
      if (!signal.aborted) { settings.replaceChildren(); feedback.textContent = error.message; }
    }
  };
  listen(screen.querySelector(".notification-login"), "click", onLogin);
  for (const button of root.querySelectorAll("[data-notifications]"))
    listen(button, "click", () => {
      if (!account) {
        onLogin();
        return;
      }
      button.closest("[popover]")?.hidePopover();
      if (isPopupOpen()) popup.hidePopover();
      else popup.showPopover();
      void refresh();
    });
  for (const link of popup.querySelectorAll("[data-notification-all]"))
    listen(link, "click", () => {
      if (isPopupOpen()) popup.hidePopover();
    });
  listen(root, "hamtry-notifications-changed", () => void refresh());
  listen(root, "hamtry-meetings-changed", () => void refresh());
  listen(root, "hamtry-search-preferences-changed", () => {
    accountCache.invalidate(account, ["/api/v1/me/notification-preferences"]);
    if (!screen.hidden) void loadSettings();
  });
  listen(document, "visibilitychange", () => void refresh());
  useEffect(() => {
    const current = user.get();
    const next = current === null ? null : current?.id;
    if (account === next) return;
    account = next;
    feedLoaded = false;
    controller?.abort();
    settingsController?.abort();
    capabilities = {};
    preferences = [];
    if (isPopupOpen()) popup.hidePopover();
    screen.querySelector(".notification-login").hidden = Boolean(account);
    feedback.textContent = "";
    renderFeed([], 0);
    if (user.get() === undefined) {
      settings.replaceChildren(loadingSkeleton("settings"));
      const feed = screen.querySelector('[data-notification-feed="screen"]');
      const row = document.createElement("li");
      row.append(loadingSkeleton("feed"));
      feed.replaceChildren(row);
      screen.querySelector("[data-notification-status]").textContent = "";
    } else {
      if (account) { void loadSettings(); void refresh(); }
      else renderSettings();
    }
  });
  useEffect(() => {
    const route = root.state.route.get();
    if (route.page === "notifications") {
      if (isPopupOpen()) popup.hidePopover();
      void loadSettings();
      void refresh();
    }
  });
  const timer = setInterval(refresh, 60000);
  onCleanup(() => {
    clearInterval(timer);
    controller?.abort();
    settingsController?.abort();
    if (isPopupOpen()) popup.hidePopover();
  });
  return disconnectPush;
}
