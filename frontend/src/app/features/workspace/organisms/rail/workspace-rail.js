import { workspaceIcon } from "../../../../shared/atoms/icons/workspace-icons.js";
import { listen } from "@hamtry/library";

export function setupRail(rail, toggle) {
  const setOpen = (expanded) => {
    rail.classList.toggle("is-expanded", expanded);
    rail.classList.toggle("is-dismissed", !expanded);
    toggle?.setAttribute("aria-expanded", String(expanded));
    toggle?.setAttribute(
      "aria-label",
      expanded ? "Хажуугийн цэсийг хураах" : "Хажуугийн цэсийг дэлгэх",
    );
  };
  if (toggle) listen(toggle, "click", () => {
    const hovering =
      matchMedia("(hover: hover)").matches &&
      rail.matches(":hover") &&
      !rail.classList.contains("is-dismissed");
    setOpen(!hovering && !rail.classList.contains("is-expanded"));
  });
  listen(
    rail,
    "click",
    (event) => {
      if (!event.target.closest("a")) return;
      for (const menu of document.querySelectorAll(
        ".chat-app-rail, .dashboard-app-rail",
      )) {
        menu.classList.add("is-dismissed");
        menu.classList.remove("is-expanded");
        const control = menu.querySelector("button");
        control?.setAttribute("aria-expanded", "false");
        control?.setAttribute("aria-label", "Хажуугийн цэсийг дэлгэх");
      }
    },
    { capture: true },
  );
  listen(document, "pointermove", (event) => {
    if (
      !rail.classList.contains("is-dismissed") ||
      event.pointerType !== "mouse"
    )
      return;
    if (!event.composedPath().includes(rail))
      rail.classList.remove("is-dismissed");
  });
  listen(rail, "keydown", (event) => {
    if (event.key === "Tab") rail.classList.remove("is-dismissed");
    if (event.key === "Escape") {
      (toggle || rail.querySelector("a[aria-current]") || rail.querySelector("a"))?.focus();
      setOpen(false);
    }
  });
  listen(document, "pointerdown", (event) => {
    if (
      rail.classList.contains("is-expanded") &&
      !event.composedPath().includes(rail)
    )
      setOpen(false);
  });
}

export function workspaceRail(dashboard = false) {
  const links = [
    ["dashboard", "#dashboard", "dashboard", "Хяналтын самбар"],
    ["profile", "#profile", "user", "Хувийн мэдээлэл"],
    ["security", "#security", "shield", "Аюулгүй байдал"],
    ["chat", "#chat", "chat", "Чат"],
    ["escrow", "#escrow", "contract", "Эскроу"],
    ["documents", "#dashboard/documents", "file", "Гэрээ, баримт бичиг"],
  ];
  return `<nav class="${dashboard ? "dashboard" : "chat"}-app-rail" aria-label="Миний орон зай">${links.map(([page, href, icon, label]) =>
    `<a href="${href}" aria-label="${label}" data-workspace="${page}" ${page === "dashboard" ? 'data-dashboard-link hidden' : ''} ${dashboard && page === "dashboard" ? 'aria-current="page"' : ''}>${workspaceIcon(icon)}<span>${label}</span></a>`
  ).join("")}</nav>`;
}
