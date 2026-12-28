import { dashboardAccess } from "./access.js";
import "./organisms/dashboard-viewer-matches/dashboard-viewer-matches.js";
import { setupRail, workspaceRail } from "../workspace/organisms/rail/workspace-rail.js";
import searchIcon from "./assets/search.svg";
import plusIcon from "./assets/plus.svg";
import { viewingsMarkup } from "./organisms/dashboard-attention/dashboard-attention.js";
import { analyticsMarkup, setupAnalytics } from "./activity.js";
import { useEffect } from "@hamtry/library";
import { accountCache } from "../../shared/http/client.js";
import { toListing } from "../listings/model.js";
import { makeCard } from "../listings/molecules/listing-card/listing-card.js";

const icon = (src, alt = "") => `<img src="${src}" alt="${alt}">`;

export function dashboardMarkup() {
  return `<section class="provider-dashboard" id="dashboard-top" aria-label="Миний зарууд" tabindex="-1" hidden>
    <div class="dashboard-layout">
      ${workspaceRail(true)}
      <div class="dashboard-workspace">
        <div class="dashboard-home-panel" data-provider-section="home"><header class="dashboard-page-heading"><div><h1>Миний зарууд</h1><p>Зар, хүсэлт болон уулзалтаа нэг дор удирдаарай.</p></div><hamtry-button class="dashboard-add" data-dashboard-publish>${icon(plusIcon)}Шинэ зар нэмэх</hamtry-button></header><div class="dashboard-heading"><label class="dashboard-search">${icon(searchIcon)}<span class="sr-only">Зар хайх</span><input type="search" placeholder="Зар хайх…"></label></div>
        <div class="dashboard-metrics" aria-label="Товч мэдээлэл"><article><strong>Идэвхтэй зар</strong><b data-listing-count>0</b><small data-listing-summary></small></article><article class="dashboard-metric-new-requests"><strong>Шинэ хүсэлт</strong><b data-request-count>0</b><small data-request-summary>Хүсэлт алга</small></article><article class="dashboard-metric-unread-messages"><strong>Чат</strong><b data-chat-count-summary>0</b><small><a href="#chat">Харилцан яриа харах</a></small></article></div>
        <section class="dashboard-empty dashboard-first-listing" hidden>
          <h2>Анхны зараа бэлдэх</h2>
          <p>Өрөөний байршил, түрээс, зургаа нэмээд нооргоор хадгалаарай. Баталгаажуулалтаа дуусгаад нийтэлнэ.</p>
          <hamtry-button data-dashboard-publish>Зар бэлдэх</hamtry-button>
        </section>
        <div class="dashboard-insights">
          ${analyticsMarkup()}
          <hamtry-dashboard-viewer-matches hidden>
            <section class="dashboard-panel" aria-labelledby="dashboard-matches-title">
              <div class="dashboard-panel-heading"><h2 id="dashboard-matches-title">Тохирох сонирхогчид</h2><a href="#notifications">Нөхцөл засах</a></div>
              <hamtry-dashboard-carousel aria-labelledby="dashboard-matches-title" hidden></hamtry-dashboard-carousel>
              <div class="dashboard-empty dashboard-matches-empty" data-matches-empty hidden>
                <strong>Одоогоор тохирох сонирхогч алга</strong>
                <p>Зарыг үзсэн хүмүүсийг хайлт, насны бүлэг, сонирхлын тохирлоор эрэмбэлнэ.</p>
              </div>
              <p role="status"></p>
            </section>
            <hamtry-dialog class="viewer-profile-dialog" heading="Профайл"></hamtry-dialog>
          </hamtry-dashboard-viewer-matches>
        </div>
        <div class="dashboard-columns"><div class="dashboard-main-column">
          <section class="dashboard-panel dashboard-listings" id="dashboard-listings" aria-labelledby="dashboard-listings-title"><div class="dashboard-panel-heading"><h2 id="dashboard-listings-title">Миний зарууд</h2><button type="button" data-listings-all>Бүгдийг харах</button></div><div class="dashboard-filters" role="group" aria-label="Зарын төлөв"><hamtry-chip selected data-filter="all">Бүгд <span data-all-count>0</span></hamtry-chip><hamtry-chip data-filter="active">Идэвхтэй <span data-active-count>0</span></hamtry-chip><hamtry-chip data-filter="draft">Ноорог <span data-draft-count>0</span></hamtry-chip></div><hamtry-dashboard-carousel class="dashboard-draft-list" aria-labelledby="dashboard-listings-title" hidden></hamtry-dashboard-carousel><div class="dashboard-empty" role="status"><strong>Одоогоор зар алга</strong><p>Өрөөний мэдээллээ оруулаад анхны зараа нийтлээрэй.</p><hamtry-button type="button" data-dashboard-publish>Шинэ зар нэмэх</hamtry-button></div></section>

        </div><div class="dashboard-side-column">
          ${viewingsMarkup()}
        </div></div>
        </div>
      </div>
    </div>
    <footer class="dashboard-footer"><strong>hamtry</strong><nav aria-label="Нэмэлт холбоос"><a href="/policy.html#privacy">Нууцлал</a> · <a href="/policy.html#terms">Үйлчилгээний нөхцөл</a></nav><small>© 2026 hamtry.</small></footer>

  </section>`;
}

export function setupDashboard(root, { chooseListing, listen, openChat }) {
  const dashboard = root.querySelector(".provider-dashboard");
  dashboard.querySelector("hamtry-dashboard-viewer-matches").setup(root, openChat);
  setupAnalytics(root, listen);
  const rail = dashboard.querySelector(".dashboard-app-rail"),
    railToggle = rail.querySelector(".dashboard-rail-toggle");
  setupRail(rail, railToggle);
  let chatMeetings = [],
    meetingRevision = 0;
  let filter = "all";
  const renderChatMeetings = () => {
    const viewings = dashboard.querySelector(".dashboard-viewings");
    viewings
      .querySelectorAll("[data-chat-meeting]")
      .forEach((row) => row.remove());
    const empty = viewings.querySelector(".dashboard-viewings-empty");
    for (const entry of chatMeetings) {
      const start = new Date(entry.starts_at);
      const row = document.createElement("article");
      row.className = "dashboard-viewing";
      row.dataset.chatMeeting = entry.id;
      const photo = document.createElement("div");
      photo.className = "dashboard-viewing-photo";
      if (entry.photo_id) {
        const image = document.createElement("img");
        image.src = `/api/v1/media/${encodeURIComponent(entry.photo_id)}`;
        image.alt = entry.listing_title;
        photo.append(image);
      }
      const copy = document.createElement("div");
      copy.className = "dashboard-viewing-copy";
      const status = document.createElement("span");
      status.className = "dashboard-meeting-status";
      status.textContent = "Зөвшөөрсөн";
      const name = document.createElement("strong");
      name.textContent = entry.other_name;
      const time = document.createElement("time");
      time.dateTime = start.toISOString();
      time.textContent = `${start.toLocaleDateString("mn-MN", { month: "numeric", day: "numeric" })} · ${start.toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
      const listing = document.createElement("small");
      listing.textContent = entry.listing_title;
      copy.append(status, name, time, listing);
      if (entry.note) {
        const note = document.createElement("small");
        note.textContent = entry.note;
        copy.append(note);
      }
      row.append(photo, copy);
      viewings.insertBefore(row, empty);
    }
    empty.hidden = chatMeetings.length > 0;
  };
  const loadChatMeetings = async () => {
    const current = ++meetingRevision,
      user = root.state.user.get()?.id;
    if (!user) {
      chatMeetings = [];
      renderChatMeetings();
      return;
    }
    try {
      const { data } = await accountCache.read(user, "/api/v1/chats/meetings");
      if (current !== meetingRevision || root.state.user.get()?.id !== user)
        return;
      chatMeetings = data;
      renderChatMeetings();
    } catch {
      if (current !== meetingRevision) return;
      chatMeetings = [];
      renderChatMeetings();
      dashboard.querySelector(".dashboard-viewings-empty p").textContent =
        "Уулзалтын мэдээлэл ачаалж чадсангүй.";
    }
  };
  useEffect(() => {
    const route = root.state.route.get(),
      user = root.state.user.get();
    if (
      route.page === "dashboard" &&
      (!route.section || route.section === "home") &&
      user && dashboardAccess(root.state.published.get()) === "dashboard"
    )
      void loadChatMeetings();
    else if (!user) {
      meetingRevision++;
      chatMeetings = [];
      renderChatMeetings();
    }
  });
  listen(root, "hamtry-meetings-changed", () => {
    if (root.state.route.get().page === "dashboard" && !root.state.route.get().section && dashboardAccess(root.state.published.get()) === "dashboard") void loadChatMeetings();
  });
  for (const button of dashboard.querySelectorAll("[data-dashboard-publish]"))
    listen(button, "click", () => chooseListing(button));
  for (const button of dashboard.querySelectorAll("[data-dashboard-scroll]"))
    listen(button, "click", () => {
      const target = dashboard.querySelector(
        `#${button.dataset.dashboardScroll}`,
      );
      target.scrollIntoView({
        behavior:
          matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : (
            "smooth"
          ),
        block: "start",
      });
      target.querySelector("h2")?.focus({ preventScroll: true });
    });
  for (const chip of dashboard.querySelectorAll("[data-filter]"))
    listen(chip, "hamtry-toggle", () => {
      filter = chip.dataset.filter;
      for (const item of dashboard.querySelectorAll("[data-filter]"))
        item.selected = item === chip;
      updateDashboard(root, root.state.published.get(), filter);
    });
  listen(dashboard.querySelector("[data-listings-all]"), "click", () => {
    filter = "all";
    for (const item of dashboard.querySelectorAll("[data-filter]"))
      item.selected = item.dataset.filter === "all";
    updateDashboard(root, root.state.published.get(), filter);
  });
  listen(dashboard.querySelector(".dashboard-search input"), "input", () =>
    updateDashboard(root, root.state.published.get(), filter),
  );
}

export function updateDashboard(
  root,
  published,
  filter = root.querySelector(".dashboard-filters [selected]")?.dataset
    .filter || "all",
) {
  const dashboard = root.querySelector(".provider-dashboard");
  const section = root.state.route.get().section || "home";
  for (const panel of dashboard.querySelectorAll("[data-provider-section]"))
    panel.hidden = panel.dataset.providerSection !== section;
  const entries = published
    .filter((item) => item.status !== "archived")
    .map((item) => ({ ...item, detail: item.district }));
  dashboard.querySelector(".dashboard-first-listing").hidden =
    !root.state.user.get()?.advertiser || entries.length > 0;
  dashboard.querySelector("[data-listing-count]").textContent = String(
    entries.filter((item) => item.status === "published").length,
  );
  dashboard.querySelector("[data-all-count]").textContent = entries.length;
  dashboard.querySelector("[data-active-count]").textContent = entries.filter(
    (item) => item.status === "published",
  ).length;
  dashboard.querySelector("[data-draft-count]").textContent = entries.filter(
    (item) => item.status === "draft",
  ).length;
  dashboard.querySelector("[data-listing-summary]").textContent =
    `${entries.filter((item) => item.status === "draft").length} ноорог`;
  const query = dashboard
    .querySelector(".dashboard-search input")
    .value.trim()
    .toLocaleLowerCase("mn");
  const visible = entries.filter(
    (item) =>
      (filter === "all" ||
        item.status === (filter === "active" ? "published" : "draft")) &&
      `${item.title} ${item.detail}`.toLocaleLowerCase("mn").includes(query),
  );
  const empty = dashboard.querySelector(".dashboard-listings .dashboard-empty");
  empty.hidden = visible.length > 0;
  empty.querySelector("strong").textContent =
    entries.length ? "Тохирох зар олдсонгүй" : "Одоогоор зар алга";
  empty.querySelector("p").textContent =
    entries.length ?
      "Хайлт эсвэл төлөвийн шүүлтээ өөрчилж үзнэ үү."
    : "Өрөөний мэдээллээ оруулаад анхны зараа нийтлээрэй.";
  empty.querySelector("hamtry-button").hidden = entries.length > 0;
  const drafts = dashboard.querySelector(".dashboard-draft-list");
  drafts.cards = visible.map((item) => {
    const row = document.createElement("li");
    row.dataset.cardId = item.id;
    const card = makeCard(toListing(item, root.state.user.get()), (id) => root.saveListing?.(id));
    const status = document.createElement("small");
    status.textContent = item.status === "draft" ? "Ноорог" : "Нийтэлсэн";
    row.append(card, status);
    if (item.kind !== "rooms") return row;
    const actions = document.createElement("span");
    actions.className = "dashboard-listing-actions";
    const edit = document.createElement("hamtry-button");
    edit.dataset.editListing = item.id;
    edit.setAttribute("variant", "outline");
    edit.textContent = "Засах";
    actions.append(edit);
    if (item.status === "draft") {
      const publish = document.createElement("hamtry-button");
      publish.dataset.submitDraft = item.id;
      publish.setAttribute("variant", "outline");
      publish.textContent = "Нийтлэх";
      actions.append(publish);
    }
    row.append(actions);
    return row;
  });
}
