import "../styles/base.css";
import "./policy.css";
import { applyDefaultTheme, registerComponents } from "@hamtry/library";

try {
  document.documentElement.dataset.appearance =
    localStorage.getItem("hamtry:appearance") === "dark" ? "dark" : "light";
} catch {
  document.documentElement.dataset.appearance = "light";
}
applyDefaultTheme();
registerComponents();

const tabs = document.querySelector("hamtry-tabs");
const hero = document.querySelector(".policy-hero");
const slot = document.querySelector(".policy-hero-slot");
let collapseDistance = 0;
const updateHeader = () => {
  const scrolled = Math.min(window.scrollY, collapseDistance);
  const progress = collapseDistance ? scrolled / collapseDistance : 0;
  hero.style.setProperty("--policy-scroll", `${scrolled}px`);
  hero.style.setProperty("--policy-progress", progress);
  hero.classList.toggle("is-compact", progress >= 1);
};
const measureHeader = () => {
  collapseDistance =
    slot.offsetHeight - hero.querySelector(".policy-header").offsetHeight;
  updateHeader();
};
measureHeader();
window.addEventListener("resize", measureHeader);
window.addEventListener("scroll", updateHeader, { passive: true });
const navs = [...document.querySelectorAll("[data-policy-nav]")];
const showNav = (selected) => {
  navs.forEach((nav, index) => {
    nav.hidden = index !== selected;
  });
};
const selectHash = () => {
  tabs.selected = ["#terms", "#policy-terms"].includes(location.hash) ? 1 : 0;
  showNav(tabs.selected);
};
selectHash();
window.addEventListener("hashchange", selectHash);
tabs.addEventListener("hamtry-tab-change", ({ detail }) => {
  showNav(detail.selected);
  const rootRoute = ["/", "/index.html"].includes(location.pathname);
  history.replaceState(
    null,
    "",
    detail.selected === 1 ?
      rootRoute ? "#policy-terms"
      : "#terms"
    : rootRoute ? "#policy"
    : "#privacy",
  );
});
document.querySelector(".policy-toc").addEventListener("click", (event) => {
  const button = event.target.closest("[data-policy-target]");
  if (!button) return;
  button.parentElement
    .querySelector("[aria-current]")
    ?.removeAttribute("aria-current");
  button.setAttribute("aria-current", "true");
  document
    .getElementById(button.dataset.policyTarget)
    .scrollIntoView({ behavior: "smooth" });
});
