import { listen, onCleanup, useEffect } from "@hamtry/library";
import { request } from "../../../../shared/http/client.js";
import {
  profileIcon as icon,
  profileIcons as icons,
  profileHighlights,
  profileInterests,
  emptyProfileDetails,
} from "../../molecules/profile-details/profile-details.js";
import "./profile-screen.css";

export function setupProfileScreen(root, state) {
  const current = root.querySelector(".account-current"),
    panel = document.createElement("section");
  panel.className = "profile-information";
  panel.setAttribute("aria-label", "Хувийн мэдээлэл");
  panel.innerHTML = `<aside class="profile-identity"><div class="profile-avatar-wrap"><div class="profile-avatar" aria-hidden="true"></div><button type="button" class="profile-photo-add">${icon(icons.camera)}<span>Зураг нэмэх</span></button><input type="file" class="profile-photo-input" accept="image/jpeg,image/png,image/webp" hidden></div><button type="button" class="profile-photo-remove" hidden>Зураг хасах</button><div class="profile-name-field" data-profile-field="name"></div></aside>
    <div class="profile-content"><header class="profile-page-heading"><h1>Хувийн мэдээлэл</h1><p>Өөрийгөө танилцуулж, ижил сонирхолтой хамтрагчаа олоорой.</p></header>
    <section class="profile-about"><h2>Өөрийн тухай</h2><div data-profile-field="bio"></div></section>
    <div class="profile-tab-content"><div data-about-tab><section class="profile-highlights"><div class="profile-fields"></div></section>
    <section class="profile-interests"><h2>Миний сонирхол</h2><p>Сонирхлоо нэмээд, хамтран амьдрах хүнтэйгээ нийтлэг зүйлээ олоорой.</p><div class="profile-interest-chips"></div><button type="button" class="profile-interest-open">Сонирхол нэмэх</button></section></div></div>
    <p class="profile-feedback" role="status" aria-live="polite"></p></div>`;
  const profileShell = root.querySelector(".profile-screen-content");
  profileShell.prepend(panel);
  const tabContent = panel.querySelector(".profile-tab-content");
  tabContent.prepend(root.querySelector(".profile-tabs"));
  tabContent.append(root.querySelector(".notification-screen"), root.querySelector(".workspace-calendar"));
  const logoutIcon = document.createElement("span");
  logoutIcon.className = "profile-action-icon";
  logoutIcon.innerHTML = icon('<path d="M9 4H4v16h5m5-13 5 5-5 5M8 12h11"/>');
  current.querySelector(".account-logout")?.prepend(logoutIcon);
  const rows = panel.querySelector(".profile-fields"),
    feedback = panel.querySelector(".profile-feedback");
  let editing,
    busy = false,
    owner,
    details = emptyProfileDetails(),
    dialogOwner,
    draftInterests = [];
  const dialog = document.createElement("dialog");
  dialog.className = "profile-interests-dialog";
  dialog.setAttribute("aria-labelledby", "profile-interests-title");
  dialog.innerHTML = `<form><header><div><h2 id="profile-interests-title">Таны сонирхол</h2><p>5 хүртэл сонирхол сонгоорой.</p></div><button type="button" class="profile-interest-close" aria-label="Цонх хаах">${icon('<path d="m6 6 12 12M18 6 6 18"/>')}</button></header><div class="profile-interest-options"></div><p class="profile-interest-status" role="status" aria-live="polite"></p><footer><button type="button" class="profile-interest-cancel">Болих</button><button type="submit">Хадгалах</button></footer></form>`;
  root.append(dialog);
  const saveDetails = async (next) => {
    const account = owner;
    const { data } = await request("/api/v1/me/details", {
      method: "PUT",
      body: { values: next.values, interests: next.interests },
    });
    if (account !== state.user.get()?.id) return;
    details = { ...details, ...data };
    state.user.set({ ...state.user.get(), details });
  };
  const savePhoto = async (blob) => {
    const account = owner;
    await request(
      "/api/v1/me/avatar",
      blob ? { method: "PUT", body: blob } : { method: "DELETE" },
    );
    if (account !== state.user.get()?.id) return;
    details = {
      ...details,
      photo: blob ? "/api/v1/me/avatar?v=" + Date.now() : "",
    };
    state.user.set({ ...state.user.get(), details });
    feedback.textContent = blob ? "Зураг хадгалагдлаа." : "Зургийг хаслаа.";
  };
  const openInterests = () => {
    if (!owner || busy) return;
    dialogOwner = owner;
    draftInterests = [...details.interests];
    renderInterestOptions();
    dialog.showModal();
  };
  const renderInterestOptions = () => {
    dialog.querySelector(".profile-interest-options").replaceChildren(
      ...profileInterests.map(([id, symbol, label], index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "profile-interest-chip";
        button.setAttribute(
          "aria-pressed",
          String(draftInterests.includes(id)),
        );
        const image = document.createElement("span");
        image.innerHTML = icon(icons[symbol]);
        image.setAttribute("aria-hidden", "true");
        button.append(image, label);
        button.disabled =
          draftInterests.length >= 5 && !draftInterests.includes(id);
        button.addEventListener("click", () => {
          draftInterests =
            draftInterests.includes(id) ?
              draftInterests.filter((value) => value !== id)
            : [...draftInterests, id];
          renderInterestOptions();
          const options = dialog.querySelectorAll(
            ".profile-interest-options button",
          );
          options[index]?.focus();
        });
        return button;
      }),
    );
    dialog.querySelector(".profile-interest-status").textContent =
      `${draftInterests.length} / 5 сонгосон`;
  };
  const fieldValue = (user, key) =>
    ["name", "bio", "occupation"].includes(key) ?
      user?.[key] || ""
    : details.values[key] || "";
  const render = (user) => {
    const avatar = panel.querySelector(".profile-avatar");
    avatar.replaceChildren();
    if (details.photo) {
      const image = document.createElement("img");
      image.src = details.photo;
      image.alt = "";
      avatar.append(image);
    } else
      avatar.textContent = (user?.name || "Х")
        .trim()
        .slice(0, 1)
        .toLocaleUpperCase();
    panel.querySelector(".profile-photo-add span").textContent =
      details.photo ? "Зураг солих" : "Зураг нэмэх";
    panel.querySelector(".profile-photo-remove").hidden = !details.photo;
    const name = panel.querySelector("[data-profile-field=name]");
    name.replaceChildren();
    const nameButton = document.createElement("button");
    nameButton.type = "button";
    nameButton.className = "profile-name-edit";
    nameButton.setAttribute("aria-label", "Нэр засах");
    const nameText = document.createElement("strong");
    nameText.textContent = user?.name || "Хэрэглэгч";
    nameButton.append(nameText);
    nameButton.insertAdjacentHTML("beforeend", icon(icons.pencil));
    nameButton.disabled = busy;
    nameButton.addEventListener("click", () => edit("name", "Нэр", 80));
    name.append(nameButton);
    const intro = panel.querySelector("[data-profile-field=bio]");
    intro.replaceChildren();
    const bio = document.createElement("button");
    bio.type = "button";
    bio.className = "profile-intro-trigger";
    bio.classList.toggle("is-empty", !user?.bio);
    bio.setAttribute("aria-label", "Өөрийн тухай засах");
    bio.disabled = busy;
    const body = document.createElement("span");
    body.textContent = user?.bio || "Өөрийгөө товч танилцуулаарай.";
    const action = document.createElement("span");
    action.className = "profile-intro-action";
    action.textContent = user?.bio ? "Засах" : "Танилцуулга нэмэх";
    action.insertAdjacentHTML("beforeend", icon(icons.pencil));
    bio.append(body, action);
    bio.addEventListener("click", () => edit("bio", "Өөрийн тухай", 1500));
    intro.append(bio);
    rows.replaceChildren(
      ...profileHighlights.map(([key, label, placeholder, symbol]) => {
        const row = document.createElement("div");
        row.className = "profile-field";
        row.dataset.profileField = key;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "profile-detail-trigger";
        button.disabled = busy;
        button.setAttribute("aria-label", label + " засах");
        const leading = document.createElement("span");
        leading.className = "profile-detail-icon";
        leading.innerHTML = icon(icons[symbol]);
        const copy = document.createElement("span"),
          value = fieldValue(user, key);
        copy.className = "profile-detail-copy";
        copy.classList.toggle("is-empty", !value);
        copy.textContent = value ? `${label}: ${value}` : label;
        const pencil = document.createElement("span");
        pencil.className = "profile-detail-pencil";
        pencil.innerHTML = icon(icons.pencil);
        button.append(leading, copy, pencil);
        button.addEventListener("click", () =>
          edit(key, label, key === "occupation" ? 80 : 160, placeholder),
        );
        row.append(button);
        return row;
      }),
    );
    const chips = panel.querySelector(".profile-interest-chips");
    chips.replaceChildren();
    for (const [id, symbol, label] of profileInterests.filter(([id]) =>
      details.interests.includes(id),
    )) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "profile-interest-chip";
      chip.setAttribute("aria-label", label + " · сонирхлоо засах");
      chip.dataset.interest = id;
      const image = document.createElement("span");
      image.innerHTML = icon(icons[symbol]);
      image.setAttribute("aria-hidden", "true");
      chip.append(image, label);
      chip.addEventListener("click", openInterests);
      chips.append(chip);
    }
    for (let i = 0; i < (details.interests.length ? 0 : 3); i++) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "profile-interest-placeholder";
      add.textContent = "+";
      add.setAttribute("aria-label", "Сонирхол нэмэх");
      add.addEventListener("click", openInterests);
      chips.append(add);
    }
    panel.querySelector(".profile-interest-open").textContent =
      details.interests.length ? "Сонирхлоо засах" : "Сонирхол нэмэх";
  };
  const edit = (key, label, max, placeholder = "") => {
    if (busy || !owner) return;
    editing = key;
    const user = state.user.get();
    render(user);
    const target = panel.querySelector(`[data-profile-field="${key}"]`),
      form = document.createElement("form");
    form.className = "profile-edit-form";
    const caption = document.createElement("label");
    caption.textContent = label;
    const input = document.createElement(key === "bio" ? "textarea" : "input");
    input.name = key;
    input.id = "profile-edit-" + key;
    input.value = fieldValue(user, key);
    input.maxLength = max;
    input.required = key === "name";
    input.placeholder = placeholder;
    caption.htmlFor = input.id;
    if (key === "bio") input.rows = 4;
    const wrapper = document.createElement("div");
    wrapper.className = "profile-input-wrapper";
    wrapper.append(input);
    const actions = document.createElement("div");
    actions.className = "profile-edit-actions";
    const save = document.createElement("button"),
      cancel = document.createElement("button");
    save.type = "submit";
    cancel.type = "button";
    save.innerHTML = icon('<path d="m5 12 4 4L19 6"/>');
    save.setAttribute("aria-label", "Хадгалах");
    cancel.innerHTML = icon('<path d="m6 6 12 12M18 6 6 18"/>');
    cancel.setAttribute("aria-label", "Болих");
    actions.append(save, cancel);
    wrapper.append(actions);
    form.append(caption, wrapper);
    target.replaceChildren(form);
    input.focus();
    const close = () => {
      editing = null;
      render(state.user.get());
    };
    cancel.addEventListener("click", () => {
      feedback.textContent = "";
      close();
    });
    form.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        close();
      }
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy || state.user.get()?.id !== user.id) return;
      busy = true;
      save.disabled = cancel.disabled = input.disabled = true;
      feedback.textContent = "Хадгалж байна…";
      try {
        const value = input.value.trim();
        if (key === "name" && !value) throw Error("Нэрээ оруулна уу.");
        if (["name", "bio", "occupation"].includes(key)) {
          const body = {
            name: user.name,
            bio: user.bio || "",
            occupation: user.occupation || "",
            [key]: value,
          };
          await request("/api/v1/me", { method: "PATCH", body });
          if (state.user.get()?.id !== user.id) return;
          editing = null;
          state.user.set({ ...state.user.get(), ...body });
        } else {
          await saveDetails({
            ...details,
            values: { ...details.values, [key]: value },
          });
          editing = null;
        }
        feedback.textContent = "Хадгалагдлаа.";
      } catch (error) {
        if (state.user.get()?.id === user.id)
          feedback.textContent = error.message;
      } finally {
        busy = false;
        save.disabled = cancel.disabled = input.disabled = false;
        if (!editing) render(state.user.get());
      }
    });
  };
  listen(panel.querySelector(".profile-interest-open"), "click", openInterests);
  for (const selector of [
    ".profile-interest-close",
    ".profile-interest-cancel",
  ])
    listen(dialog.querySelector(selector), "click", () => dialog.close());
  listen(dialog.querySelector("form"), "submit", async (event) => {
    event.preventDefault();
    if (owner !== dialogOwner || busy) return;
    busy = true;
    try {
      await saveDetails({ ...details, interests: [...draftInterests] });
      dialog.close();
    } catch (error) {
      dialog.querySelector(".profile-interest-status").textContent =
        error.message;
    } finally {
      busy = false;
      render(state.user.get());
    }
  });
  const photoInput = panel.querySelector(".profile-photo-input");
  listen(panel.querySelector(".profile-photo-add"), "click", () =>
    photoInput.click(),
  );
  listen(panel.querySelector(".profile-photo-remove"), "click", async () => {
    if (busy) return;
    busy = true;
    try {
      await savePhoto(null);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      busy = false;
      render(state.user.get());
    }
  });
  listen(photoInput, "change", async () => {
    const file = photoInput.files[0];
    photoInput.value = "";
    if (!file || !owner || busy) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    ) {
      feedback.textContent =
        "8 MB хүртэлх JPEG, PNG эсвэл WebP зураг сонгоно уу.";
      return;
    }
    const account = owner;
    let bitmap;
    busy = true;
    try {
      bitmap = await createImageBitmap(file);
      if (owner !== account) return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 240;
      const side = Math.min(bitmap.width, bitmap.height);
      canvas
        .getContext("2d")
        .drawImage(
          bitmap,
          (bitmap.width - side) / 2,
          (bitmap.height - side) / 2,
          side,
          side,
          0,
          0,
          240,
          240,
        );
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.85),
      );
      if (!blob) throw Error("Зургийг бэлдэж чадсангүй.");
      if (account === owner) await savePhoto(blob);
    } catch (error) {
      if (owner === account)
        feedback.textContent =
          error.status ?
            error.message
          : "Зургийг хадгалж чадсангүй. Дахин оролдоно уу.";
    } finally {
      bitmap?.close();
      busy = false;
      render(state.user.get());
    }
  });
  useEffect(() => {
    const user = state.user.get();
    if (owner !== user?.id) {
      owner = user?.id;
      editing = null;
      details = user?.details || emptyProfileDetails();
      feedback.textContent = "";
      dialog.close();
    }
    panel.classList.toggle("profile-guest", user === null);
    panel.querySelector(".profile-identity").hidden = user === null;
    panel.querySelector(".profile-about").hidden = user === null;
    panel.classList.toggle("profile-loading", user === undefined);
    panel.setAttribute("aria-busy", String(user === undefined));
    for (const section of panel.querySelectorAll(".profile-identity, .profile-about, [data-about-tab]")) section.inert = user === undefined;
    if (!editing) render(user);
  });
  listen(window, "hashchange", () => {
    editing = null;
    render(state.user.get());
    dialog.close();
  });
  onCleanup(() => {
    dialog.close();
    dialog.remove();
    panel.remove();
    logoutIcon.remove();
  });
}
