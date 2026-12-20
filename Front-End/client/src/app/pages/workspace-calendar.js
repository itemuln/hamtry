import { listen, onCleanup, useEffect } from "@hamtry/library";
import { calendarGrid } from "../state/model.js";
import { request } from "../state/api.js";
import "./workspace.css";

export const workspaceIcon = (name) => {
  const paths = {
    settings: '<path d="M3 6h4m4 0h10M3 18h10m4 0h4M3 12h12m4 0h2"/><circle cx="9" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
    dashboard:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9h8m-8 3h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    menu: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16m4-11h4m-4 4h4"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h6"/>',
    contract:
      '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8m-8 5 2 2 5-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    burger: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
    smile:
      '<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 9h.01M16 9h.01"/>',
    shield:
      '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
};

export const calendarMarkup =
  () => `<section class="workspace-calendar" aria-label="Хуанли" hidden>
  <header class="workspace-page-heading"><div><p>Таны төлөвлөгөө</p><h1>Хуанли</h1></div><a href="#chat" class="chat-secondary">Чатаас уулзалт товлох</a></header>
  <div class="workspace-calendar-layout"><section class="workspace-month"><header><h2></h2><div><button type="button" data-calendar-month="-1" aria-label="Өмнөх сар">‹</button><button type="button" data-calendar-today>Өнөөдөр</button><button type="button" data-calendar-month="1" aria-label="Дараах сар">›</button></div></header>
  <div class="workspace-weekdays">${["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"].map((day) => `<span>${day}</span>`).join("")}</div><div class="workspace-days"></div></section>
  <section class="workspace-agenda"><h2>Уулзалтын хуваарь</h2><p data-calendar-status role="status"></p><div data-calendar-events></div></section></div></section>`;

export function setupWorkspaceCalendar(root) {
  const panel = root.querySelector(".workspace-calendar"),
    days = panel.querySelector(".workspace-days");
  const events = panel.querySelector("[data-calendar-events]"),
    status = panel.querySelector("[data-calendar-status]");
  let month = new Date(),
    selectedDay = null,
    accepted = null,
    owner,
    controller;
  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  const render = () => {
    const entries = [...(accepted ?? [])].sort((a, b) => a.starts_at - b.starts_at);
    panel.querySelector(".workspace-month h2").textContent =
      `${month.getFullYear()} оны ${month.getMonth() + 1} сар`;
    days.replaceChildren(
      ...calendarGrid(month.getFullYear(), month.getMonth()).map((day) => {
        const button = document.createElement(day ? "button" : "span");
        if (!day) return button;
        const date = new Date(month.getFullYear(), month.getMonth(), day);
        button.type = "button";
        button.textContent = day;
        button.classList.toggle("is-today", sameDay(date, new Date()));
        button.setAttribute(
          "aria-label",
          date.toLocaleDateString("mn-MN", { dateStyle: "long" }),
        );
        button.setAttribute(
          "aria-pressed",
          String((selectedDay && sameDay(date, selectedDay)) || false),
        );
        if (entries.some((item) => sameDay(new Date(item.starts_at), date)))
          button.classList.add("has-meeting");
        button.addEventListener("click", () => {
          selectedDay = date;
          render();
        });
        return button;
      }),
    );
    const visible = entries.filter((item) =>
      selectedDay ?
        sameDay(new Date(item.starts_at), selectedDay)
      : new Date(item.starts_at).getMonth() === month.getMonth() &&
        new Date(item.starts_at).getFullYear() === month.getFullYear(),
    );
    events.replaceChildren(
      ...visible.map((item) => {
        const link = document.createElement("a");
        link.className = "workspace-meeting";
        link.href = item.requestId ? "#dashboard/leases/" + item.requestId : "#chat";
        const time = document.createElement("time");
        time.dateTime = new Date(item.starts_at).toISOString();
        time.textContent = new Date(item.starts_at).toLocaleString("mn-MN", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
        if (item.requestId) time.textContent = item.end_date;
        const title = document.createElement("strong");
        title.textContent = item.listing_title || "Уулзалт";
        const note = document.createElement("span");
        note.textContent = item.note || "Чатад дэлгэрэнгүйг харах";
        const badge = document.createElement("small");
        badge.textContent = "Баталгаажсан";
        link.append(time, title, note, badge);
        if (!item.requestId) link.addEventListener("click", () =>
          root.dispatchEvent(
            new CustomEvent("hamtry-open-calendar-chat", {
              detail: item.chat_id,
            }),
          ),
        );
        return link;
      }),
    );
    status.textContent =
      visible.length ? ""
      : selectedDay ? "Энэ өдөр уулзалт товлоогүй байна."
      : "Энэ сард баталгаажсан уулзалт алга.";
  };
  const load = async () => {
    controller?.abort();
    if (!owner) {
      accepted = null;
      render();
      return;
    }
    controller = new AbortController();
    const { signal } = controller;
    if (!accepted) status.textContent = "Уншиж байна…";
    try {
      const [{ data }, { data: leases }] = await Promise.all([
        request("/api/v1/chats/meetings", { signal }),
        request("/api/v1/chats/leases", { signal }),
      ]);
      for (const lease of leases.items) {
        if (lease.state !== "accepted") continue;
        data.push({
          requestId: lease.requestId, end_date: lease.end_date,
          listing_title: lease.listing_title, note: "Түрээсийн гэрээ дуусах өдөр",
          starts_at: new Date(lease.end_date + "T00:00:00").getTime(),
        });
      }
      if (!signal.aborted && JSON.stringify(accepted) !== JSON.stringify(data)) {
        accepted = data;
        render();
      }
    } catch (error) {
      if (!signal.aborted && !accepted) status.textContent = error.message;
    }
  };
  for (const button of panel.querySelectorAll("[data-calendar-month]"))
    listen(button, "click", () => {
      month = new Date(
        month.getFullYear(),
        month.getMonth() + Number(button.dataset.calendarMonth),
        1,
      );
      selectedDay = null;
      render();
    });
  listen(panel.querySelector("[data-calendar-today]"), "click", () => {
    month = new Date();
    selectedDay = null;
    render();
  });
  listen(root, "hamtry-meetings-changed", () => void load());
  useEffect(() => {
    const id = root.state.user.get()?.id,
      route = root.state.route.get().page;
    if (owner !== id) {
      owner = id;
      accepted = null;
      selectedDay = null;
      controller?.abort();
      render();
    }
    if (route === "calendar") void load();
  });
  onCleanup(() => controller?.abort());
  render();
}
