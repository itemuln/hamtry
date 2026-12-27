import { listen, onCleanup, useEffect } from "@hamtry/library";
import { calendarGrid } from "../../../../shared/dates/calendar.js";
import { accountCache } from "../../../../shared/http/client.js";
import { emptyGuide } from "../../molecules/empty-guide/empty-guide.js";
import { loadingSkeleton } from "../../../../shared/molecules/loading-skeleton/loading-skeleton.js";
import "../../workspace.css";


export const calendarMarkup =
  () => `<section class="workspace-calendar" aria-label="Хуанли" hidden>
  <header class="workspace-page-heading"><h1>Хуанли</h1></header>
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
    if (root.state.user.get() === undefined || (owner && accepted === null)) {
      events.replaceChildren(loadingSkeleton("calendar"));
      status.textContent = "";
      return;
    }
    const needsGuide = (!owner || accepted !== null) && !entries.some(item => !item.requestId);
    if (needsGuide) events.append(emptyGuide("calendar"));
    status.textContent =
      visible.length || needsGuide ? ""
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
    if (!accepted) { status.textContent = ""; events.replaceChildren(loadingSkeleton("calendar")); }
    try {
      const [{ data }, { data: leases }] = await Promise.all([
        accountCache.read(owner, "/api/v1/chats/meetings", { signal }),
        accountCache.read(owner, "/api/v1/chats/leases", { signal }),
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
      if (!signal.aborted && !accepted) { events.replaceChildren(); status.textContent = error.message; }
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
  listen(root, "hamtry-meetings-changed", () => { if (root.state.route.get().page === "calendar") void load(); });
  useEffect(() => {
    const account = root.state.user.get(),
      id = account === null ? null : account?.id,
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
