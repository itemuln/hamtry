import { listen, required } from "@hamtry/library";
import { districtIllustration } from "../../../search/molecules/search-controls/search-controls.js";
import { searchIcon, searchIcons } from "../../../../shared/atoms/icons/search-icons.js";
import { districts, conditionsFor, conditionTitle } from "../../../search/options.js";
import { money } from "../../../../shared/format/money.js";
import { validLocation } from "../../../../shared/geo/location.js";
import "./room-wizard.css";

const paths = {
  apartment:
    '<path d="M2 21h20M5 21V3h10v18M15 8h5v13M8 7h1m2 0h1M8 11h1m2 0h1M8 15h1m2 0h1M9 21v-3h2v3"/>',
  house: '<path d="m2 11 10-8 10 8M5 9v12h14V9M9 21v-7h6v7M16 6V3h3v5"/>',
  other:
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><path d="M14 17h7m-3.5-3.5v7"/>',
  empty: '<path d="M3 21h18M6 21V3h12v18m-4-9h1"/>',
  chair:
    '<path d="M6 12V5q0-2 2-2h8q2 0 2 2v7M5 12h14v4H5ZM7 16l-1 5m11-5 1 5"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h3"/>',
  photo:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m3 18 5-4 4 3 4-5 5 5"/>',
  pen: '<path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4M13 21h8"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
};
const icon = (key) =>
  searchIcons[key] ?
    searchIcon(key)
  : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]}</svg>`;

function choices(name, options) {
  return `<input type="hidden" name="${name}"><div class="rw-choices rw-${name}">
    ${options
      .map(
        ([
          value,
          symbol,
        ]) => `<button type="button" data-choice="${value}" aria-pressed="false">
      ${symbol ? icon(symbol) : districtIllustration(value)}<span>${value}</span></button>`,
      )
      .join("")}
  </div>`;
}

function listingConditions(kind) {
  const choices = conditionsFor(kind).filter(([, , code]) => code !== "furnished");
  return `<fieldset class="rw-conditions"><legend>${kind === "rooms" ? "Өрөөний нөхцөл" : "Миний дадал"}</legend>
    ${choices.map(([label, symbol, code]) => `<label><input type="checkbox" name="conditions" value="${code}">${icon(symbol)}${conditionTitle(label, kind)}</label>`).join("")}
    </fieldset>`;
}

const roomSteps = [
  [
    "propertyType",
    "rooms",
    "Байрны төрөл",
    "Ямар байранд өрөө түрээслүүлэх вэ?",
    choices("propertyType", [
      ["Орон сууц", "apartment"],
      ["Хувийн байшин", "house"],
      ["Бусад", "other"],
    ]),
    true,
  ],
  [
    "district",
    "location",
    "Дүүрэг",
    "Аль дүүрэгт байрладаг вэ?",
    choices(
      "district",
      districts.map((name) => [name]),
    ),
  ],
  [
    "area",
    "location",
    "Байршил",
    "Байраа газрын зураг дээр заана уу",
    `<hamtry-apartment-map pick-location></hamtry-apartment-map>
    <details><summary>Координатаар оруулах</summary><div class="coordinates">
    <hamtry-input name="latitude" type="number" label="Өргөрөг" required min="-85" max="85" step="any" placeholder="47.918"></hamtry-input>
    <hamtry-input name="longitude" type="number" label="Уртраг" required min="-180" max="180" step="any" placeholder="106.917"></hamtry-input></div></details>
    <hamtry-input name="area" label="Хороолол, ойр орчим (заавал биш)" maxlength="100" placeholder="Жишээ нь 11-р хороолол"></hamtry-input>`,
  ],
  [
    "furnishing",
    "furnished",
    "Тавилга",
    "Өрөө тавилгатай юу?",
    choices("furnishing", [
      ["Тавилгатай", "furnished"],
      ["Хэсэгчлэн тавилгатай", "chair"],
      ["Тавилгагүй", "empty"],
    ]) +
      '<hamtry-input name="size" label="Өрөөний талбай (заавал биш)" maxlength="80" placeholder="18 м²"></hamtry-input>',
    true,
  ],
  [
    "price",
    "budget",
    "Түрээс",
    "Сарын түрээс хэд вэ?",
    `<hamtry-input name="price" type="number" label="Сарын түрээс (₮)" required min="1" max="100000000" step="1" placeholder="750000"></hamtry-input>
    <details><summary>Барьцаа, хэрэглээний зардал нэмэх</summary>
    <hamtry-input name="deposit" label="Барьцаа" maxlength="100" placeholder="Нэг сарын түрээс"></hamtry-input>
    <hamtry-input name="bills" label="Хэрэглээний зардал" maxlength="100" placeholder="Түрээсэнд багтсан"></hamtry-input></details>`,
  ],
  [
    "available",
    "date",
    "Хугацаа",
    "Хэзээнээс нүүж орох боломжтой вэ?",
    `<hamtry-input name="available" type="date" label="Нүүж орох өдөр" required></hamtry-input>
    <hamtry-input name="stayLength" label="Түрээслэх хугацаа (заавал биш)" maxlength="100" placeholder="6 сараас дээш"></hamtry-input>`,
  ],
  [
    "preferredGender",
    "roommates",
    "Хамтрагч",
    "Хэнтэй хамт амьдрах вэ?",
    choices(
      "preferredGender",
      [
        "Хүйс харгалзахгүй",
        "Эмэгтэй",
        "Эрэгтэй",
        "Хос зөвшөөрнө",
        "Хос зөвшөөрөхгүй",
      ].map((name) => [name, "check"]),
    ),
    true,
  ],
  [
    "photos",
    "photo",
    "Зураг",
    "Өрөөний зургаа нэмээрэй",
    "<hamtry-room-editor></hamtry-room-editor>",
  ],
  [
    "title",
    "pen",
    "Гарчиг",
    "Зартаа нэр өгнө үү",
    '<hamtry-input name="title" label="Зарын гарчиг" required maxlength="100" placeholder="Нэр"></hamtry-input>',
  ],
  [
    "description",
    "list",
    "Тайлбар",
    "Хамт амьдрахад ямар вэ?",
    '<hamtry-textarea name="description" label="Өрөөний танилцуулга" required maxlength="1500" placeholder="Өрөөний онцлог, дундын талбай, хамт амьдрах хүмүүс, гэрийн дүрмээ бичээрэй."></hamtry-textarea>' + listingConditions('rooms'),
  ],
];

const seekerSteps = [
  [
    "title",
    "pen",
    "Гарчиг",
    "Таны бүтэн нэр",
    '<hamtry-input name="title" label="Зарын гарчиг" required maxlength="100" placeholder="Жишээ нь МУИС-ийн ойролцоо өрөө хайж байна"></hamtry-input>',
  ],
  [
    "district",
    "location",
    "Дүүрэг",
    "Аль дүүрэгт амьдрах вэ?",
    choices(
      "district",
      districts.map((name) => [name]),
    ),
  ],
  [
    "price",
    "money",
    "Төсөв",
    "Сард хэдэн төгрөг төлөх боломжтой вэ?",
    '<hamtry-input name="price" type="number" label="Сарын төсөв (₮)" min="1" max="100000000" step="1" required placeholder="750000"></hamtry-input>',
  ],
  [
    "available",
    "date",
    "Нүүх өдөр",
    "Хэзээнээс нүүх боломжтой вэ?",
    '<hamtry-input name="available" type="date" label="Нүүх өдөр" required></hamtry-input>',
  ],
  [
    "description",
    "roommates",
    "Танилцуулга",
    "Өөрийнхөө тухай бичээрэй",
    '<hamtry-textarea name="description" label="Миний тухай" required maxlength="1500" placeholder="Өдөр тутмын хэмнэл, сонирхол, хамт амьдрах хүнээсээ юу хүсдэгээ бичээрэй."></hamtry-textarea>' + listingConditions('roommates'),
  ],
];

export function roomWizardMarkup(seeker = false) {
  const steps = seeker ? seekerSteps : roomSteps;
  return `<form class="publish-form room-wizard${seeker ? " seeker-form" : ""}" novalidate>
    <div class="rw-track" aria-hidden="true"><span></span></div>
    <div class="rw-content">
      <div class="rw-meta"><span></span><button type="button" data-overview>${icon("list")} Алхмууд</button></div>
      ${steps
        .map(
          ([
            key,
            ,
            ,
            title,
            content,
          ]) => `<section class="rw-step" data-step="${key}" hidden>
        <h3 tabindex="-1">${title}</h3>${content}</section>`,
        )
        .join("")}
      <section class="rw-overview" hidden><h3 tabindex="-1">Зарын мэдээлэл</h3><div></div></section>
      <p class="rw-error${seeker ? " seeker-feedback" : ""}" role="alert"></p>
    </div>
    <div class="rw-footer"><button type="button" data-back>${icon("next")} Буцах</button>
    <button type="submit" class="rw-next"><span></span>${icon("next")}</button></div>
  </form>`;
}

export function setupRoomWizard(form) {
  const find = (selector) => required(selector, form);
  const field = (key) => find(`[name="${key}"]`);
  const panels = [...form.querySelectorAll(".rw-step")];
  const overview = find(".rw-overview");
  const error = find(".rw-error");
  const seeker = form.classList.contains("seeker-form");
  const steps = seeker ? seekerSteps : roomSteps;
  const editor = seeker ? null : find("hamtry-room-editor");
  let index = 0,
    editing = false,
    reviewing = false,
    reached = 0;
  const optional = (i) => steps[i][5];
  const visible = (i) => !(editing && steps[i][0] === "photos");
  const activeSteps = () => panels.map((_, i) => i).filter(visible);
  const value = (i) => {
    const key = steps[i][0];
    if (key === "photos")
      return editor.records.length ? `${editor.records.length} зураг` : "";
    if (key === "area")
      return (
        field("area").value ||
        (field("latitude").value && "Газрын зурагт тэмдэглэсэн")
      );
    return key === "price" && field(key).value ?
        money(Number(field(key).value))
      : field(key).value;
  };
  function syncChoices() {
    for (const button of panels[index].querySelectorAll("[data-choice]")) {
      button.setAttribute(
        "aria-pressed",
        String(field(steps[index][0]).value === button.dataset.choice),
      );
    }
    const last = !reviewing && index === steps.length - 1;
    find(".rw-next span").textContent =
      last ? "Урьдчилан харах"
      : reviewing ? "Дуусгах"
      : (
        optional(index) &&
        !value(index) &&
        !panels[index].querySelector('[name="size"]')?.value
      ) ?
        "Алгасах"
      : "Үргэлжлүүлэх";
  }

  function show(i, summary = false) {
    const indices = activeSteps();
    index = i;
    reached = Math.max(reached, i);
    error.textContent = "";
    panels.forEach((panel, n) => {
      panel.hidden = summary || n !== i;
    });
    overview.hidden = !summary;
    const [key, symbol, label] = steps[i];
    const position = indices.indexOf(i) + 1;
    find(".rw-track span").style.width =
      (summary && reviewing ? 100 : (100 * position) / indices.length) + "%";
    find(".rw-meta span").innerHTML =
      summary ?
        icon("list") + "Алхмууд"
      : icon(symbol) + label + " · " + position + " / " + indices.length;
    find("[data-overview]").hidden = summary || (!reached && !reviewing);
    find("[data-back]").hidden = !summary && !i && !reviewing;
    find(".rw-next").hidden = summary && !reviewing;
    if (summary) {
      const rows = find(".rw-overview div");
      rows.replaceChildren();
      for (const n of indices) {
        if (!reviewing && n > reached) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.jump = n;
        button.innerHTML =
          icon(steps[n][1]) + "<strong></strong><span></span>" + icon("pen");
        button.querySelector("strong").textContent = steps[n][2];
        button.querySelector("span").textContent = value(n) || "Оруулаагүй";
        rows.append(button);
      }
      find(".rw-next span").textContent =
        seeker && reviewing ? "Зар нийтлэх" : "Урьдчилан харах";
    } else {
      syncChoices();
      if (
        !seeker &&
        key === "price" &&
        (field("deposit").value || field("bills").value)
      )
        panels[i].querySelector("details").open = true;
    }
    const panel = summary ? overview : panels[i];
    find(".rw-content").scrollTop = 0;
    panel.querySelector("h3").focus({ preventScroll: true });
  }

  listen(form, "click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-choice")) {
      const input = field(steps[index][0]);
      input.value =
        optional(index) && input.value === button.dataset.choice ?
          ""
        : button.dataset.choice;
      error.textContent = "";
      syncChoices();
    } else if (button.hasAttribute("data-overview")) show(index, true);
    else if (button.hasAttribute("data-jump"))
      show(Number(button.dataset.jump));
    else if (button.hasAttribute("data-back")) {
      if (!overview.hidden) show(index);
      else if (reviewing) show(index, true);
      else show(activeSteps()[activeSteps().indexOf(index) - 1]);
    }
  });
  listen(form, "input", () => {
    error.textContent = "";
    if (overview.hidden) syncChoices();
  });
  listen(form, "hamtry-location-pick", () => {
    error.textContent = "";
  });
  function valid(i) {
    const key = steps[i][0];
    let message = "";
    if (key === "title" && value(i).trim().length < 3)
      message = "Гарчиг дор хаяж 3 тэмдэгттэй байна.";
    if (key === "description" && value(i).trim().length < 10)
      message = "Тайлбар дор хаяж 10 тэмдэгттэй байна.";
    if (key === "district" && !value(i)) message = "Дүүргээ сонгоно уу.";
    if (key === "area") {
      const coordinates = [field("longitude").value, field("latitude").value];
      if (
        coordinates.some((v) => !v) ||
        !validLocation(coordinates.map(Number))
      )
        message = "Газрын зураг дээр байршлаа сонгоно уу.";
    }
    if (key === "photos" && !editor.validate()) {
      if (!overview.hidden || index !== i) show(i);
      return false;
    }
    const invalid = [
      ...panels[i].querySelectorAll("hamtry-input,hamtry-textarea"),
    ].find(
      (input) =>
        !input.checkValidity() ||
        ((input.required || input.hasAttribute("required")) &&
          !String(input.value).trim()),
    );
    if (!invalid && !message) return true;
    if (!overview.hidden || index !== i) show(i);
    error.textContent =
      message ||
      (key === "price" ?
        "Дүнг 1–100 000 000 ₮ хооронд бүхэл тоогоор оруулна уу."
      : "Энэ талбарыг бөглөнө үү.");
    if (invalid && !invalid.closest("details:not([open])")) invalid.focus();
    error.scrollIntoView({ block: "nearest" });
    return false;
  }
  return {
    start(isEdit) {
      editing = reviewing = isEdit;
      reached = 0;
      if (!editing && !seeker)
        for (const input of form.querySelectorAll("input[type=hidden]"))
          input.value = "";
      for (const detail of form.querySelectorAll("details"))
        detail.open = false;
      show(0, editing);
    },
    review() {
      reviewing = true;
      show(index, true);
    },
    next() {
      if (!overview.hidden && !reviewing) return false;
      if (overview.hidden) {
        if (!valid(index)) return false;
        if (reviewing) {
          show(index, true);
          return false;
        }
        if (index < steps.length - 1) {
          show(activeSteps()[activeSteps().indexOf(index) + 1]);
          return false;
        }
      }
      if (!activeSteps().every(valid)) return false;
      if (seeker && !reviewing) {
        reviewing = true;
        show(index, true);
        return false;
      }
      return true;
    },
  };
}
