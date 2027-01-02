import { listingTraits } from "../../../search/options.js";
import { money } from "../../../../shared/format/money.js";
import { searchIcon } from "../../../../shared/atoms/icons/search-icons.js";
import roommatePhotoPlaceholder from "../../../../../assets/roommate-photo-placeholder.webp";
import { missingRoommatePhotoLabel } from "../../atoms/missing-photo/missing-photo.js";

export function makeCard(item, save) {
  const card = document.createElement(
    item.kind === "rooms" ? "hamtry-property-card" : "hamtry-roommate-card",
  );
  card.setAttribute("compact-preview", "");
  card.dataset.id = item.id;
  const heading = item.demo
    ? item.title.replace(/^\[demo\]\s*|\s*·\s*демо$/gi, "")
    : item.title;
  if (item.demo) {
    const badge = document.createElement("span");
    badge.slot = "media-overlay";
    badge.className = "demo-tag";
    badge.textContent = "Демо";
    card.append(badge);
  }
  const missingPhoto = item.kind === "roommates" && !item.image;
  if (missingPhoto) {
    const label = missingRoommatePhotoLabel();
    label.slot = "media-overlay";
    card.append(label);
  }
  const attributes = {
    heading,
    image: missingPhoto ? roommatePhotoPlaceholder : item.image,
    "image-alt": missingPhoto ? "" : item.imageAlt,
    location: [item.district, item.area].filter(Boolean).join(" · "),
    price: `${money(item.price)} / сар`,
    description: [item.size, `Нүүх: ${item.available}`]
      .filter(Boolean)
      .join(" · "),
  };
  for (const [key, value] of Object.entries(attributes))
    card.setAttribute(key, value);
  const extras = document.createElement("div");
  extras.className = "card-extras";
  const tags = document.createElement("div");
  tags.className = "card-tags";
  const traits = listingTraits(item);
  for (const trait of traits) {
    const tag = document.createElement("span");
    tag.textContent = trait;
    tags.append(tag);
  }
  const link = document.createElement("a");
  link.href = `#listing/${item.id}`;
  link.className = "card-title";
  link.slot = "heading";
  link.textContent = heading;
  link.setAttribute("aria-label", `${item.title} — Дэлгэрэнгүй үзэх`);
  extras.append(tags);
  card.append(link, extras);
  if (item.kind === "rooms" && traits.length) {
    const overlay = document.createElement("div");
    overlay.className = "card-media-traits";
    overlay.slot = "media-overlay";
    const icons = {
      "Тамхи татахгүй орчин": "smokeFree", "Тамхи татдаггүй": "smokeFree",
      "Амьтан зөвшөөрнө": "pets",
      Тавилгатай: "furnished",
      "Wi-Fi": "wifi",
      Цэвэрч: "clean",
      "Ажлын ширээ": "work",
    };
    for (const trait of traits.slice(0, 4)) {
      const badge = document.createElement("span");
      badge.className = "card-media-trait";
      badge.title = trait;
      badge.setAttribute("aria-label", trait);
      badge.setAttribute("role", "img");
      badge.innerHTML = searchIcon(icons[trait] || "conditions");
      overlay.append(badge);
    }
    card.append(overlay);
  }
  // Listener нь card-той хамт эзэмшигдэнэ; page reconnect үед давхар нэмэхгүй.
  card.addEventListener("hamtry-save", () => save(item.id));
  card.addEventListener("click", (event) => {
    if (
      event
        .composedPath()
        .some(
          (node) =>
            node instanceof Element &&
            node.matches("button, a, input, select, textarea"),
        )
    )
      return;
    if (window.getSelection()?.toString()) return;
    location.hash = `listing/${item.id}`;
  });
  return card;
}
