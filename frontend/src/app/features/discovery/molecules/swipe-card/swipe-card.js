import { listingTraits } from "../../../search/options.js";
import { icon } from "../../atoms/icons/swipe-icons.js";
import { money } from "../../../../shared/format/money.js";

export function createSwipeCard(item, behind) {
    const el = document.createElement("article");
    el.className = "dd-card" + (behind ? " dd-behind" : "");
    el.inert = behind;
    el.innerHTML = `<div class="dd-image"></div><span class="dd-badge"></span>
      <div class="dd-copy"><small></small><h2></h2><strong></strong><div></div></div>
      <button data-act="info" aria-label="Дэлгэрэнгүй">${icon("info")}</button>`;
    const cover = el.querySelector(".dd-image");
    cover.textContent = "Зураг оруулаагүй";
    if (item.image) {
      const image = new Image();
      image.draggable = false;
      image.alt = item.imageAlt || "";
      image.onerror = () => image.remove();
      image.src = item.image;
      cover.append(image);
    }
    el.querySelector("small").textContent = [item.demo && "Демо", item.district, item.area].filter(Boolean).join(" · ");
    el.querySelector("h2").textContent = item.title;
    el.querySelector("strong").textContent = (item.kind === "roommates" ? "Төсөв · " : "") + money(item.price) + " / сар";
    for (const trait of listingTraits(item).slice(0, 3)) {
      const chip = document.createElement("span");
      chip.textContent = trait;
      el.querySelector(".dd-copy div").append(chip);
    }
    return el;
}
