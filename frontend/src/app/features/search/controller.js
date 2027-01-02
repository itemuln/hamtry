import { $, listen, onCleanup, required, flushEffects } from "@hamtry/library";
import { budgetFromSlider, syncBudgetSlider } from "./molecules/search-controls/search-controls.js";
import { initialFilters } from "./model.js";
import { readRoute } from "../../routing/routes.js";
import { setupMobileSearch } from "./organisms/mobile-search/mobile-search.js";

export function setupSearch(root, motion, saveSearch) {
  const { state } = root;
  const submitSearch = kind => {
    state.showSearchMap.set(kind === "rooms");
    saveSearch(kind);
  };
  const applyFilters = (form) => {
    const data = new FormData(form);
    const roommates = root.dataset.searchKind === "roommates";
    state.filters.set({
      ...state.filters.get(),
      district: roommates ? "all" : String(data.get("district")),
      query: "",
      maxPrice: budgetFromSlider(data.get("maxPrice")),
      conditions: data.getAll("conditions"),
    });
  };
  listen(root, "submit", (event) => {
    if (!event.target.matches(".header-search")) return;
    event.preventDefault();
    applyFilters(event.target);
    submitSearch(root.dataset.searchKind);
    window.scrollTo({ top: 0, behavior: "instant" });
    closeSearchPanels();
    if (
      !["rooms", "roommates", "map", "list"].includes(state.route.get().page)
    )
      location.hash = state.kind.get();
    required("#results", root).focus({ preventScroll: true });
  });
  listen(root, "change", (event) => {
    const form = event.target.closest(".header-search");
    if (form) applyFilters(form);
  });
  const searchBar = required(".header-search", root);
  const budgetRange = required("#desktop-budget-range", searchBar);
  listen(budgetRange, "input", () => syncBudgetSlider(budgetRange));
  const searchPanels = $(".search-panel", root);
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
        root,
      );
      const panel = required(`#${id}`, root);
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
        required(`#${id}`, root).matches(":popover-open") ? null : id,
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
    required(`.search-segment[popovertarget="${current.id}"]`, root).focus({
      preventScroll: true,
    });
  });
  for (const button of $("[data-search-kind]", root))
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
  for (const button of $("[data-search-next]", root))
    listen(button, "click", () => {
      openSearchStep(button.dataset.searchNext);
    });
  const searchDock = required(".search-dock", root);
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
      root,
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
        root,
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
  const updateMobileSearch = setupMobileSearch(root, {
    state,
    closeSearchPanels,
    onSearch: submitSearch,
  });
  for (const button of $("[data-clear-search]", root))
    listen(button, "click", () => {
      const key = button.dataset.clearSearch;
      state.filters.set({
        ...state.filters.get(),
        [key]: initialFilters[key],
      });
    });
  listen(required(".search-clear-all", searchBar), "click", () => {
    closeSearchPanels();
    state.showSearchMap.set(false);
    state.filters.set({ ...initialFilters });
  });
  listen(required(".reset-filters", root), "click", () => {
    state.showSearchMap.set(false);
    state.filters.set({ ...initialFilters });
  });
  return { budgetRange, closeSearchPanels, searchDock, captureSearchLayout, animateSearchLayout, updateMobileSearch };
}
