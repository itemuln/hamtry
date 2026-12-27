import { onCleanup, useEffect } from "@hamtry/library";
import { request } from "../../shared/http/client.js";
import {
  notificationPopoverMarkup,
  setupNotificationCenter,
} from "../notifications/organisms/notification-center/notification-center.js";
import { calendarGrid } from "../../shared/dates/calendar.js";
import "../chat/molecules/meeting-picker/meeting-picker.css";

const number = new Intl.NumberFormat("mn-MN");

export function analyticsMarkup() {
  return `<section class="dashboard-panel dashboard-analytics" aria-labelledby="analytics-title">
    <h2 id="analytics-title">Зарын үзүүлэлт</h2>
    <form class="analytics-filters" hidden>
      <label>Зар<select name="listing"><option value="">Бүх зар</option></select></label>
      ${["start", "end"].map((name, index) => `<div class="analytics-date"><span>${index ? "Дуусах өдөр" : "Эхлэх өдөр"}</span><input name="${name}" type="hidden"><details><summary aria-label="${index ? "Дуусах өдөр сонгох" : "Эхлэх өдөр сонгох"}"></summary><div class="analytics-date-popover"><div class="meeting-month-navigation"><button type="button" data-date-month="-1" aria-label="Өмнөх сар">‹</button><button type="button" data-date-month="1" aria-label="Дараах сар">›</button></div><section class="meeting-month"><h3></h3><div class="meeting-weekdays">${["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"].map((day) => `<span>${day}</span>`).join("")}</div><div class="meeting-day-grid"></div></section></div></details></div>`).join("")}
      <button type="submit">Харах</button>
    </form>
    <p data-analytics-status role="status"></p>
    <div class="dashboard-empty analytics-empty" hidden><strong>Одоогоор үзүүлэлт алга</strong><p>Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана.</p></div>
    <dl class="analytics-totals"></dl>
    <div class="analytics-chart" aria-label="Өдөр тутмын үзэлт, хадгалалт, лавлагааны график" hidden></div>
    <details hidden class="analytics-daily"><summary>Өдөр бүрийн үзүүлэлт</summary>
      <table><thead><tr><th scope="col">Огноо</th><th scope="col">Үзэлт</th><th scope="col">Хадгалалт</th><th scope="col">Лавлагаа</th></tr></thead><tbody></tbody></table>
    </details>
  </section>`;
}

export function setupAnalytics(root, listen) {
  const section = root.querySelector(".dashboard-analytics"),
    form = section.querySelector("form");
  const filters = form.elements,
    totals = section.querySelector("dl"),
    rows = section.querySelector("tbody");
  const details = section.querySelector(".analytics-daily"),
    status = section.querySelector('[role="status"]');
  const empty = section.querySelector(".analytics-empty");
  const chart = section.querySelector(".analytics-chart");
  const iso = (timestamp) => new Date(timestamp).toISOString().slice(0, 10);
  filters.start.value = iso(Date.now() - 29 * 86400000);
  filters.end.value = iso(Date.now());
  for (const picker of form.querySelectorAll(".analytics-date")) {
    const input = picker.querySelector("input"),
      dropdown = picker.querySelector("details"),
      summary = picker.querySelector("summary");
    let month;
    const updateLabel = () => {
      summary.textContent = input.value;
    };
    const render = () => {
      picker.querySelector("h3").textContent =
        `${month.getFullYear()} оны ${month.getMonth() + 1}-р сар`;
      picker.querySelector(".meeting-day-grid").replaceChildren(
        ...calendarGrid(month.getFullYear(), month.getMonth()).map((day) => {
          if (!day) return document.createElement("span");
          const button = document.createElement("button"),
            value = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          button.type = "button";
          button.textContent = day;
          button.setAttribute(
            "aria-label",
            `${month.getFullYear()} оны ${month.getMonth() + 1}-р сарын ${day}`,
          );
          button.setAttribute("aria-pressed", String(value === input.value));
          button.addEventListener("click", () => {
            input.value = value;
            updateLabel();
            dropdown.open = false;
            summary.focus();
          });
          return button;
        }),
      );
    };
    listen(dropdown, "toggle", () => {
      if (dropdown.open) {
        for (const other of form.querySelectorAll(".analytics-date details"))
          if (other !== dropdown) other.open = false;
        const date = new Date(`${input.value}T12:00:00`);
        month = new Date(date.getFullYear(), date.getMonth(), 1);
        render();
      }
    });
    for (const button of picker.querySelectorAll("[data-date-month]"))
      listen(button, "click", () => {
        month = new Date(
          month.getFullYear(),
          month.getMonth() + Number(button.dataset.dateMonth),
          1,
        );
        render();
      });
    listen(dropdown, "keydown", (event) => {
      if (event.key === "Escape") {
        dropdown.open = false;
        summary.focus();
      }
    });
    updateLabel();
  }
  let current, unmountChart;
  const clear = () => {
    unmountChart?.();
    unmountChart = undefined;
    chart.hidden = true;
    totals.replaceChildren();
    rows.replaceChildren();
    details.hidden = true;
  };
  const load = async () => {
    current?.abort();
    const controller = new AbortController(),
      { signal } = controller;
    current = controller;
    const query = new URLSearchParams(new FormData(form));
    clear();
    empty.hidden = true;
    form.hidden = false;
    empty.querySelector("p").textContent =
      "Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана.";
    status.textContent = "Уншиж байна…";
    try {
      const { data } = await request(`/api/v1/me/analytics?${query}`, {
        signal,
      });
      if (signal.aborted) return;
      const sum = (key) =>
        data.daily.reduce((total, day) => total + day[key], 0);
      const views = sum("views"),
        saves = sum("saves"),
        inquiries = sum("inquiries");
      if (!views && !saves && !inquiries && !data.uniqueVisitors) {
        clear();
        status.textContent = "";
        empty.hidden = false;
        return;
      }
      chart.hidden = false;
      // Графикийн санг зөвхөн үзүүлэлттэй дашбоард нээхэд татна.
      void import("./organisms/analytics-chart/analytics-chart.js")
        .then(({ mountAnalyticsChart }) => {
          if (!signal.aborted)
            unmountChart = mountAnalyticsChart(chart, data.daily);
        })
        .catch(() => {
          if (!signal.aborted) {
            chart.hidden = true;
            details.open = true;
          }
        });
      const metrics = [
        ["Үзэлт", views],
        ["Давтагдаагүй зочин", data.uniqueVisitors],
        ["Хадгалалт", saves],
        ["Лавлагаа", inquiries],
        [
          "Үзэлтэд ногдох лавлагаа",
          views ?
            `${number.format(Math.round((inquiries / views) * 100))}%`
          : "—",
        ],
      ];
      totals.replaceChildren(
        ...metrics.map(([label, value]) => {
          const box = document.createElement("div"),
            term = document.createElement("dt"),
            count = document.createElement("dd");
          term.textContent = label;
          count.textContent =
            typeof value === "number" ? number.format(value) : value;
          box.append(term, count);
          return box;
        }),
      );
      rows.replaceChildren(
        ...data.daily.map((item) => {
          const row = document.createElement("tr");
          for (const value of [
            item.day,
            item.views,
            item.saves,
            item.inquiries,
          ])
            row.insertCell().textContent = value;
          return row;
        }),
      );
      details.hidden = !data.daily.length;
      status.textContent = data.daily.length ? "" : "Сонгосон хугацаанд бүртгэгдсэн үйлдэл алга.";
    } catch (error) {
      if (!signal.aborted) {
        clear();
        form.hidden = false;
        status.textContent = error.message;
      }
    }
  };
  const applyFilters = () => {
    if (filters.start.value > filters.end.value) {
      status.textContent = "Эхлэх өдөр дуусах өдрөөс өмнө байх ёстой.";
      return;
    }
    if (root.state.user.get()?.advertiser) void load();
  };
  listen(filters.listing, "change", applyFilters);
  listen(form, "submit", (event) => {
    event.preventDefault();
    applyFilters();
  });
  useEffect(() => {
    const route = root.state.route.get(),
      user = root.state.user.get(),
      advertiser = user?.advertiser;
    if (advertiser && route.page === "dashboard" && !route.section) void load();
    else {
      current?.abort();
      clear();
      form.hidden = true;
      status.textContent = "";
      empty.hidden =
        Boolean(advertiser) ||
        route.page !== "dashboard" ||
        Boolean(route.section);
      empty.querySelector("p").textContent =
        user ?
          "Зарын үзэлт, хадгалалт болон лавлагаа бүртгэгдэхэд энд харагдана."
        : "Үзүүлэлтээ харахын тулд нэвтэрнэ үү.";
    }
  });
  useEffect(() => {
    const selected = filters.listing.value,
      listings = root.state.published.get();
    filters.listing.replaceChildren(
      new Option("Бүх зар", ""),
      ...listings
        .filter((item) => item.kind === "rooms")
        .map((item) => new Option(item.title, item.id)),
    );
    if (
      [...filters.listing.options].some((option) => option.value === selected)
    )
      filters.listing.value = selected;
  });
  onCleanup(() => {
    current?.abort();
    unmountChart?.();
  });
}

export const notificationMarkup = notificationPopoverMarkup;

const canPush = () =>
  Boolean(navigator.serviceWorker && window.PushManager && window.Notification);
const currentPush = async () =>
  (
    await navigator.serviceWorker?.getRegistration()
  )?.pushManager?.getSubscription();
async function forgetPush() {
  const sub = await currentPush();
  if (!sub) return;
  try {
    await request("/api/v1/me/push-device", {
      method: "DELETE",
      body: { endpoint: sub.endpoint },
    });
  } finally {
    await sub.unsubscribe();
  }
}

export function setupNotifications(root, options) {
  return setupNotificationCenter(root, {
    ...options,
    disconnectPush: forgetPush,
    canPush,
    currentPush,
  });
}
