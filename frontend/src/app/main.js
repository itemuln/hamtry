import "../styles/base.css";
import "./features/home/home.css";
import "./features/dashboard/dashboard.css";
import { registerComponents, applyDefaultTheme } from "@hamtry/library";
import { HamtryHome } from "./features/home/controller.js";
import { HamtryApartmentMap } from "./features/map/organisms/apartment-map/apartment-map.js";
import { HamtryRoomEditor } from "./features/listings/organisms/room-editor/room-editor.js";
import { HamtryMoveInPicker } from "./features/listings/molecules/move-in-picker/move-in-picker.js";
import { HamtryPhotoTour } from "./features/listings/organisms/photo-tour/photo-tour.js";
import { HamtryImmersiveExplore } from "./features/map/organisms/immersive-explore/immersive-explore.js";
import "./features/listings/marketplace.css";

// 3D хуудас нь ижил header, хайлтын урсгалтай map route-ийг нээнэ.
if (location.pathname === "/explore.html" && !location.hash)
  history.replaceState(null, "", "#map");

// App нь сангаа public entry-ээр импортлоно. React document editor, analytics нь тусдаа интеграцтай.
try {
  const appearance =
    localStorage.getItem("hamtry:appearance") === "dark" ? "dark" : "light";
  document.documentElement.dataset.appearance = appearance;
} catch {
  /* Хадгалалт хаалттай үед анхны цайвар өнгөөр ажиллана. */
}
applyDefaultTheme();
function redirectLegacyPolicy() {
  if (location.hash === "#policy" || location.hash === "#policy-terms") {
    location.replace("/policy.html" + (location.hash === "#policy-terms" ? "#terms" : "#privacy"));
    return true;
  }
  return false;
}
window.addEventListener("hashchange", redirectLegacyPolicy);
if (!redirectLegacyPolicy()) {
  registerComponents();
  for (const [name, component] of [
    ["hamtry-immersive-map", HamtryImmersiveExplore],
    ["hamtry-apartment-map", HamtryApartmentMap],
    ["hamtry-room-editor", HamtryRoomEditor],
    ["hamtry-photo-tour", HamtryPhotoTour],
    ["hamtry-move-in-picker", HamtryMoveInPicker],
  ]) {
    if (!customElements.get(name)) customElements.define(name, component);
  }
  if (!customElements.get("hamtry-home"))
    customElements.define("hamtry-home", HamtryHome);
}

void import("./offline/register.js").then(({ registerOffline }) =>
  registerOffline(),
);
