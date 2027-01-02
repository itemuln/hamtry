import { listingTraits } from "../../../search/options.js";
import { text } from "../../../../shared/dom.js";
import { required } from "@hamtry/library";
import { money } from "../../../../shared/format/money.js";
import { validLocation } from "../../../../shared/geo/location.js";
import { mountStreetView } from "../street-view/street-view.js";
import { searchIcon } from "../../../../shared/atoms/icons/search-icons.js";
import roommatePhotoPlaceholder from "../../../../../assets/roommate-photo-placeholder.webp";
import { missingRoommatePhotoLabel } from "../../atoms/missing-photo/missing-photo.js";

// Өрөөний бүтэн хуудсанд цомог, мэдээлэл, түрээсийн хэсгийг тусад нь байрлуулна.
function arrangeRoom(root, media, item) {
  const get = selector => required(selector, root);
  const layout = get(".detail-layout");
  const info = get(".detail-info");
  const contact = get(".detail-contact-box");
  const save = root.querySelector(".detail-save");
  if (save) get(".detail-head-actions").append(save);
  layout.before(media);
  info.prepend(get(".detail-owner"));
  contact.querySelector("p").remove();
  contact.prepend(get(".detail-summary"), get(".detail-terms"));
  layout.append(get(".detail-aside"));
  get(".detail-property-facts").insertAdjacentHTML("beforebegin", "<h4>Өрөөний мэдээлэл</h4>");
  const actions = get(".detail-actions");
  if (validLocation(item.location)) {
    const location = document.createElement("section");
    location.className = "room-location";
    location.innerHTML = '<header><h4>Байршил</h4></header>';
    location.querySelector("header").append(actions);
    const map = document.createElement("hamtry-apartment-map");
    map.setAttribute("single-room", "");
    map.setAttribute("show-listing-details", "");
    map.listings = [item];
    location.append(map);
    layout.after(location);
  } else actions.remove();
}

export function renderDetail(user, root, item, actions, previewRecords = []) {
  root.dataset.kind = item.kind;
  // Зар/хэрэглэгчийн текстийг зөвхөн textContent-оор оруулна; innerHTML нь static skeleton.
  const canContact =
    item.remote && !item.demo && item.status === "published" && item.ownerId !== user?.id;
  const surroundings = actions && item.kind === "rooms" && item.status === "published" && !item.demo
    && validLocation(item.location);
  const saveButton = actions && item.status === "published"
    ? '<button type="button" class="detail-save" aria-label="Хадгалах" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.4 8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/></svg><span>Хадгалах</span></button>'
    : "";
  const ownerProfile =
    '<div class="detail-owner"><span class="owner-avatar" aria-hidden="true"></span><div class="owner-info"><span class="owner-label">Зар оруулсан</span><strong class="owner-name"></strong><small class="owner-description"></small></div>' +
    saveButton + '</div>';
  root.innerHTML =
    '<div class="detail-head"><h3></h3>' +
    (actions && item.status === "published"
      ? '<div class="detail-head-actions"><button type="button" class="detail-share" aria-label="Хуваалцах">' +
        searchIcon("share") +
        '<span>Хуваалцах</span></button></div>'
      : "") +
    '</div><div class="detail-layout"><aside class="detail-aside"><div class="detail-media"></div>' +
    (actions
      ? '<div class="detail-contact-box">' +
        ownerProfile +
        '<p>Зарын талаар холбогдоорой.</p><button type="button" class="detail-message"' +
        (canContact ? "" : " disabled") +
        ">Мессеж бичих</button>" +
        (canContact
          ? ""
          : "<small>Энэ зар руу мессеж илгээх боломжгүй.</small>") +
        "</div>"
      : "") +
    '</aside><div class="detail-info"><p class="detail-location"></p>' +
    (actions ? "" : ownerProfile) +
    '<div class="detail-summary"><span class="detail-row-label"></span><span><strong class="detail-price"></strong><span class="price-period"> / сар</span></span></div><div class="detail-terms"></div><div class="detail-property-facts"><div class="detail-term detail-size-row"><span class="detail-size-label"></span><strong class="detail-size"></strong></div><div class="detail-term detail-available-row"><span>Нүүх боломжтой</span><strong class="detail-available"></strong></div></div>' +
    (item.kind === "rooms" ? "" : '<div class="detail-facts"><span>Нүүх өдрөө сонгох</span><hamtry-move-in-picker></hamtry-move-in-picker></div>') +
    '<div class="detail-traits" aria-label="Нөхцөл"></div><section class="detail-about"><h4></h4><p class="detail-description"></p></section>' +
    (actions
      ? '<div class="detail-actions">' +
        (item.kind !== "rooms" && validLocation(item.location)
          ? '<button type="button" class="detail-map">' +
            searchIcon("map") +
            "Map</button>"
          : "") +
        (surroundings
          ? '<button type="button" class="detail-street-view" aria-haspopup="dialog">' +
            searchIcon("location") + 'Орчныг 360° үзэх</button>'
          : "") +
        "</div>"
      : "") +
    "</div></div>";
  const media = required(".detail-media", root);
  const fullRoom = actions && item.kind === "rooms";
  root.classList.toggle("room-page", Boolean(fullRoom));
  if (fullRoom) arrangeRoom(root, media, item);
  if (surroundings) mountStreetView(root, required(".detail-street-view", root), item.location);
  if (item.kind === "rooms") {
    const tour = document.createElement("hamtry-photo-tour");
    tour.setAttribute("hide-single-room-label", "");
    tour.toggleAttribute("wide", Boolean(fullRoom));
    // Preview нь санах ой дахь бүрэн Blob; хадгалсан tour нь IndexedDB Blob-оо уншина.
    tour.rooms = item.rooms?.length
      ? item.rooms.map((room) => ({
          ...room,
          photos: room.photos.map((photo) => {
            const preview = previewRecords.find(
              (record) => record.id === photo.id,
            );
            return preview ? { ...photo, blob: preview.blob } : photo;
          }),
        }))
      : item.image
        ? [
            {
              id: "cover",
              name: "Өрөө",
              photos: [{ id: "cover", src: item.image }],
            },
          ]
        : [];
    media.append(tour);
  } else {
    const image = document.createElement("img");
    image.className = "detail-image";
    image.src = item.image || roommatePhotoPlaceholder;
    image.alt = item.image ? item.imageAlt : "";
    media.append(image);
    if (!item.image) media.append(missingRoommatePhotoLabel());
  }
  // Холбоосыг clipboard руу хуулна; дэмжихгүй бол хөтчийн хаягийг гараар хуулахыг хэлнэ.
  root
    .querySelector(".detail-share")
    ?.addEventListener("click", async (event) => {
      const label = event.currentTarget.querySelector("span"),
        original = label.textContent;
      try {
        await navigator.clipboard.writeText(
          `${location.origin}${location.pathname}#listing/${item.id}`,
        );
        label.textContent = "Хуулагдлаа";
      } catch {
        label.textContent = "Холбоос хуулж чадсангүй";
      }
      setTimeout(() => {
        label.textContent = original;
      }, 1800);
    });
  required(".detail-summary", root).setAttribute(
    "aria-label",
    item.kind === "rooms" ? "Сарын түрээс" : "Сарын төсөв",
  );
  text(root, ".detail-price", money(item.price));
  const utilitiesLabels = {
    included: "Тийм",
    excluded: "Үгүй",
    partial: "Хэсэгчлэн",
    negotiable: "Ярилцана",
  };
  text(root, "h3", item.title);
  text(
    root,
    ".detail-location",
    [item.district, item.area].filter(Boolean).join(" · "),
  );
  text(root, ".detail-row-label", item.kind === "rooms" ? "Түрээс" : "Төсөв");
  // Хуучин зарын тайлбар дахь нөхцөлийг шинэ талбар хоосон үед уншина.
  const lines = (item.description || "").split("\n"),
    legacy = {},
    description = [];
  const legacyLabels = {
    "Хэрэглээний зардал": "bills",
    Барьцаа: "deposit",
    "Байх хугацаа": "stayLength",
  };
  for (const line of lines) {
    const label = Object.keys(legacyLabels).find((key) =>
      line.startsWith(key + ": "),
    );
    if (label && !legacy[legacyLabels[label]])
      legacy[legacyLabels[label]] = line.slice(label.length + 2);
    else description.push(line);
  }
  const addFact = (parent, label, value, before = null) => {
    if (!value) return;
    const row = document.createElement("div");
    row.className = "detail-term";
    const name = document.createElement("span");
    name.textContent = label;
    const content = document.createElement("strong");
    content.textContent = value;
    row.append(name, content);
    parent.insertBefore(row, before);
  };
  const terms = required(".detail-terms", root),
    facts = required(".detail-property-facts", root);
  addFact(
    terms,
    "Хэрэглээний зардал",
    item.bills || legacy.bills || utilitiesLabels[item.utilities],
  );
  addFact(
    terms,
    "Барьцаа",
    item.deposit ||
      legacy.deposit ||
      (item.depositAmount == null ? "" : money(item.depositAmount)),
  );
  const dateRow = required(".detail-available-row", root);
  addFact(facts, "Байрны төрөл", item.propertyType, dateRow);
  if (!fullRoom) addFact(facts, "Өрөөний тавилга", item.furnishing, dateRow);
  addFact(facts, "Хамтрагчийн сонголт", item.preferredGender, dateRow);
  addFact(fullRoom ? terms : facts, fullRoom ? "Түрээсийн хугацаа" : "Байх хугацаа", item.stayLength || legacy.stayLength);
  text(
    root,
    ".detail-about h4",
    item.kind === "rooms" ? "Өрөөний тухай" : "Танилцуулга",
  );
  text(root, ".detail-description", description.join("\n").trim());
  required(".detail-about", root).hidden = !required(
    ".detail-description",
    root,
  ).textContent;
  text(root, ".detail-available", item.available || "Тохиролцоно");
  const picker = root.querySelector("hamtry-move-in-picker");
  if (/^\d{4}\.\d{2}\.\d{2}$/.test(item.available))
    picker?.setAttribute("min", item.available.replaceAll(".", "-"));
  text(
    root,
    ".detail-size-label",
    item.kind === "rooms" ? "Талбай" : "Мэргэжил",
  );
  text(root, ".detail-size", item.size);
  required(".detail-size-row", root).hidden = !item.size;
  const owner = item.demo
    ? item.owner || ""
    : item.ownerId === user?.id
      ? "Та"
      : "Нууцлалтай хэрэглэгч";
  text(root, ".owner-name", owner || "Зар оруулсан хүн");
  text(root, ".owner-avatar", owner.slice(0, 1) || "?");
  text(
    root,
    ".owner-description",
    item.kind === "roommates" ? item.size : "",
  );
  required(".owner-description", root).hidden = item.kind !== "roommates";
  const factIcons = {
    "Хэрэглээний зардал": "energy",
    Барьцаа: "money",
    Талбай: "measure",
    Мэргэжил: "work",
    "Байрны төрөл": "rooms",
    "Өрөөний тавилга": "furnished",
    "Хамтрагчийн сонголт": "roommates",
    "Байх хугацаа": "time",
    "Түрээсийн хугацаа": "time",
    "Нүүх боломжтой": "date",
  };
  for (const label of root.querySelectorAll(".detail-term > span")) {
    label.insertAdjacentHTML(
      "afterbegin",
      searchIcon(factIcons[label.textContent] || "conditions"),
    );
  }
  required(".detail-location", root).insertAdjacentHTML(
    "afterbegin",
    searchIcon("location"),
  );
  if (actions && canContact)
    required(".detail-message", root).insertAdjacentHTML(
      "afterbegin",
      searchIcon("message"),
    );
  const traits = required(".detail-traits", root);
  const icons = {
    "Тамхи татахгүй орчин": "smokeFree", "Тамхи татдаггүй": "smokeFree",
    "Амьтан зөвшөөрнө": "pets",
    "Амьтанд дуртай": "pets",
    Тавилгатай: "furnished",
    "Wi-Fi": "wifi",
    Цэвэрч: "clean",
    "Гэрээс ажилладаг": "work",
    "Ажлын ширээ": "work",
  };
  const options = new Set(listingTraits(item));
  if (fullRoom && item.furnishing) {
    options.delete("Тавилгатай");
    options.add(item.furnishing);
  }
  if (fullRoom && item.pets) options.add("Амьтан зөвшөөрнө");
  if (fullRoom && options.size) {
    traits.insertAdjacentHTML("beforebegin", "<h4>Өрөөний нөхцөл</h4>");
    traits.setAttribute("role", "list");
  }
  for (const trait of options) {
    if (!fullRoom && trait === item.furnishing) continue;
    const chip = document.createElement("span");
    if (fullRoom) chip.setAttribute("role", "listitem");
    chip.innerHTML = searchIcon(icons[trait] || (trait === item.furnishing ? "furnished" : "conditions"));
    chip.append(document.createTextNode(trait));
    traits.append(chip);
  }
}
