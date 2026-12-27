import { applyDefaultTheme } from "@hamtry/library";

try {
  document.documentElement.dataset.appearance =
    localStorage.getItem("hamtry:appearance") === "dark" ? "dark" : "light";
} catch {
  document.documentElement.dataset.appearance = "light";
}
applyDefaultTheme();

const tabs = document.querySelectorAll(".policy-tabs a");
const toc = document.querySelector(".policy-toc");
let entries = [];
function updateSection() {
  const nearEnd =
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 2;
  const active =
    nearEnd && window.scrollY > 0
      ? entries.at(-1)
      : entries.findLast(
          ({ section }) => section.getBoundingClientRect().top <= 100,
        ) || entries[0];
  for (const entry of entries) {
    if (entry === active) entry.button.setAttribute("aria-current", "location");
    else entry.button.removeAttribute("aria-current");
  }
}
function showPage() {
  const page = location.hash === "#terms" ? "terms" : "privacy";
  for (const link of tabs) {
    if (link.hash === "#" + page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const article = document.querySelector('[data-page="' + page + '"]');
  document.title = article.querySelector("h2").textContent + " — Hamtry";
  entries = Array.from(
    toc.querySelectorAll('[data-policy-nav="' + page + '"] button'),
    (button) => ({
      button,
      section: document.getElementById(button.dataset.policyTarget),
    }),
  );
  updateSection();
}
showPage();
window.addEventListener("hashchange", () => {
  if (location.hash === "#policy-content") return;
  window.scrollTo(0, 0);
  showPage();
});
window.addEventListener("scroll", updateSection, { passive: true });
toc.addEventListener("click", (event) => {
  const button = event.target.closest("[data-policy-target]");
  if (button)
    document.getElementById(button.dataset.policyTarget).scrollIntoView();
});
document.querySelector(".policy-skip").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector(".policy-main").focus();
});
