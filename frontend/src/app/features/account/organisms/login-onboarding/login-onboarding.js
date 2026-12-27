import { roommateSteps, fillRoommate, limitInterests, readRoommate, preferenceLabels } from "../../molecules/roommate-preferences/roommate-preferences.js";
import { watchSession } from "../../verification/verify-session.js";
import { setupSecurityScreen } from "../security-screen/security-screen.js";
import { setupProfileScreen } from "../profile-screen/profile-screen.js";
import { listen, onCleanup, useEffect } from "@hamtry/library";
import { request, accountCache } from "../../../../shared/http/client.js";
import {
  listPasskeys,
  supportsPasskeys,
  usePasskey,
} from "../../verification/passkeys.js";
import { districtIllustration } from "../../../search/molecules/search-controls/search-controls.js";
import { districts } from "../../../search/options.js";
import "./login-onboarding.css";

export function setupLoginOnboarding(
  root,
  state,
  loadAccount,
  healthRequest,
  signInWithPasskey,
) {
  const dialog = root.querySelector(".profile-dialog");
  const email = root.querySelector(".account-form");
  const current = root.querySelector(".account-current");
  setupProfileScreen(root, state);
  const passkeyReady = healthRequest.then(
    (health) => Boolean(health.authFeatures?.passkey),
    () => false,
  );
  const passkeySupport = supportsPasskeys();
  setupSecurityScreen(root, state, passkeyReady);
  const section = root.querySelector(".account-section");
  const entry = document.createElement("div");
  entry.className = "login-entry";
  const icon = (path) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const phoneIcon = icon(
    '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 7h.01M14 7h.01M10 11h.01M14 11h.01M10 15h.01M14 15h.01M12 19h.01"/>',
  );
  const dev =
    import.meta.env.DEV &&
    ["localhost", "127.0.0.1"].includes(location.hostname);
  entry.innerHTML = `<div class="login-controls">
    <button type="button" class="login-back" aria-label="Буцах" hidden>${icon('<path d="m12 4-8 8 8 8M4 12h16"/>')}</button>
    <button type="button" class="login-close" aria-label="Цонх хаах">${icon('<path d="m6 6 12 12M6 18 18 6"/>')}</button>
    </div><div class="login-heading"><span class="login-brand" aria-hidden="true">h.</span><span class="login-phone-icon" hidden>${phoneIcon}</span>
    <h2 class="login-title">Нэвтрэх эсвэл бүртгүүлэх</h2><p class="login-description" hidden></p></div>
    <div class="login-methods" role="group" aria-label="Нэвтрэх арга">
      <button type="button" data-method="entry" aria-pressed="true">${phoneIcon}Утасны дугаар</button>
      <button type="button" data-method="email" aria-pressed="false">${icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>')}И-мэйл</button>
    </div>
    <button type="button" class="login-alternative login-passkey" hidden>${icon('<circle cx="8" cy="7" r="3"/><path d="M2 20v-2a6 6 0 0 1 9-5M15 10a4 4 0 1 0 4 4h3v3h-3v3h-3v-6"/>')}Passkey-ээр нэвтрэх</button>
    <p class="phone-feedback" data-passkey-feedback role="status"></p>
    <form class="phone-login">
    <div class="phone-step"><label class="sr-only" for="login-identifier">Утасны дугаар</label>
    <input id="login-identifier" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="Утасны дугаар" required autofocus>
    <button type="submit" class="login-continue" disabled>Үргэлжлүүлэх</button></div>
    <div class="otp-step" hidden>
    <div class="verify-session" hidden>
      <strong></strong>
      <canvas hidden aria-label="Кодыг илгээхийн тулд утсаараа уншуулна уу"></canvas>
      <p>Нэг SMS илгээхэд оператор 150 ₮ авна. Амжилттай баталгаажвал Hamtry 40 ₮ авна.</p>
      <a>Мессеж нээх</a>
      <small></small><button type="button" hidden>Шинэ код авах</button>
    </div><label class="sr-only" for="login-code">Зургаан оронтой баталгаажуулах код</label>
    <input id="login-code" name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="------" aria-describedby="login-code-note">
    <p class="login-resend">Код ирээгүй юу? <button type="button" class="resend-code">Дахин код авах</button></p>
    <small id="login-code-note" class="local-phone-note">${dev ? "Туршилтын горим · SMS илгээхгүй. Дурын 6 оронтой код оруулна уу." : "Утасны баталгаажуулалт хараахан холбогдоогүй."}</small>
    <button type="submit" hidden>Код баталгаажуулах</button>
    <button type="button" class="login-alternative">Өөр дугаараар нэвтрэх</button></div>
    <p class="phone-feedback" role="status" aria-live="polite"></p></form>`;
  section.prepend(entry);
  email.hidden = true;
  const methods = entry.querySelector(".login-methods");
  const passkeyButton = entry.querySelector(".login-passkey");
  const passkeyFeedback = entry.querySelector("[data-passkey-feedback]");
  let passkeyEnabled = false,
    passkeyLogin;
  void passkeyReady.then((enabled) => {
    passkeyEnabled = enabled && passkeySupport;
    passkeyButton.hidden = !passkeyEnabled || stage === "otp";
  });
  const password = email.elements.password;
  for (const field of [email.elements.email, password]) {
    const label = field.parentElement,
      caption = document.createElement("span");
    caption.textContent = label.firstChild.textContent;
    label.firstChild.remove();
    label.classList.add("login-field");
    field.placeholder = " ";
    label.append(caption);
  }
  password.setAttribute("aria-label", "Нууц үг");
  const eye = document.createElement("button");
  eye.type = "button";
  eye.className = "login-eye";
  eye.setAttribute("aria-label", "Нууц үг харуулах");
  eye.setAttribute("aria-pressed", "false");
  eye.innerHTML = icon(
    '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M4 4l16 16"/>',
  );
  password.parentElement.append(eye);
  listen(eye, "click", () => {
    password.type = password.type === "password" ? "text" : "password";
    eye.setAttribute("aria-pressed", String(password.type === "text"));
  });
  listen(methods, "click", (event) => {
    const button = event.target.closest("button");
    if (!button || busy) return;
    select(button.dataset.method);
    (stage === "email" ? email.elements.email : identifier).focus();
  });
  const phone = entry.querySelector(".phone-login");
  const identifier = phone.elements.phone,
    codeInput = phone.elements.code;
  const feedback = phone.querySelector("[role=status]");
  const numberStep = phone.querySelector(".phone-step"),
    otpStep = phone.querySelector(".otp-step");
  const back = entry.querySelector(".login-back"),
    description = entry.querySelector(".login-description");
  const title = entry.querySelector(".login-title");
  let stage = "entry",
    busy = false,
    livePhone = false,
    retryAt = 0;
  const note = phone.querySelector(".local-phone-note");
  const normalizePhone = (value) =>
    value.replace(/[ ()-]/g, "").replace(/^(?:\+976|00976|976)(?=\d{8}$)/, "");
  const continueButton = phone.querySelector(".login-continue");
  const refreshPhoneSubmit = () => {
    continueButton.disabled = busy || !/^[1-9][0-9]{7}$/.test(normalizePhone(identifier.value.trim()));
  };
  listen(identifier, "input", refreshPhoneSubmit);
  listen(identifier, "change", refreshPhoneSubmit);
  const phoneReady = healthRequest
    .then((health) => {
      livePhone = Boolean(health.authFeatures?.phone);
      note.textContent = livePhone
        ? "Код 5 минутын хугацаанд хүчинтэй."
        : dev
          ? "Туршилтын горим · SMS илгээхгүй. Дурын 6 оронтой код оруулна уу."
          : "Утасны баталгаажуулалт хараахан холбогдоогүй.";
    })
    .catch(() => {});
  const panel = phone.querySelector(".verify-session");
  let challenge,
    confirmed = false,
    stopSession,
    generation = 0;
  const cancelSession = () => {
    generation++;
    stopSession?.();
    challenge = null;
    confirmed = false;
  };
  onCleanup(cancelSession);
  listen(panel.querySelector("button"), "click", () => {
    if (confirmed) return phone.requestSubmit();
    goBack();
    phone.requestSubmit();
  });
  const sendCode = async () => {
    await phoneReady;
    if (Date.now() < retryAt)
      throw Error("Дахин код авахын өмнө нэг минут хүлээнэ үү.");
    if (!livePhone) {
      if (!dev) throw Error("Утасны баталгаажуулалт хараахан холбогдоогүй.");
      return;
    }
    const result = await request("/api/auth/phone-number/send-otp", {
      method: "POST",
      body: { phoneNumber: identifier.value },
    });
    if (!result.challenge?.code) throw Error("Баталгаажуулах код үүссэнгүй.");
    challenge = result.challenge;
    retryAt = Date.now() + 60000;
  };
  // Утасны дугаар болон кодын алхамд DOM-ийг солихгүйгээр төлөвийг шинэчилнэ.
  const select = (next) => {
    stage = next;
    if (next === "email") {
      email.querySelector(".login-forgot").after(passkeyButton, passkeyFeedback);
    } else {
      identifier.after(passkeyButton, passkeyFeedback);
    }
    email.hidden = next !== "email";
    phone.hidden = next === "email";
    methods.hidden = next === "otp";
    passkeyButton.hidden = !passkeyEnabled || next === "otp";
    passkeyFeedback.textContent = "";
    for (const button of methods.children)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.method === next),
      );
    if (next !== "email") {
      password.type = "password";
      eye.setAttribute("aria-pressed", "false");
      password.value = "";
    }
    numberStep.hidden = next !== "entry";
    otpStep.hidden = next !== "otp";
    identifier.required = next === "entry";
    panel.hidden = !livePhone;
    codeInput.hidden =
      note.hidden =
      phone.querySelector(".login-resend").hidden =
        livePhone;
    codeInput.required = !livePhone && next === "otp";
    codeInput.disabled = livePhone || next !== "otp" || !dev;
    back.hidden = next !== "otp";
    entry.querySelector(".login-brand").hidden = next === "otp";
    entry.querySelector(".login-phone-icon").hidden = next !== "otp";
    title.textContent =
      next === "otp"
        ? "Та мөн гэдгээ баталгаажуулна уу"
        : "Нэвтрэх эсвэл бүртгүүлэх";
    dialog.setAttribute("heading", title.textContent);
    description.hidden = next !== "otp";
    description.textContent = livePhone
      ? `${identifier.value.trim()} дугаараасаа 144773 руу доорх кодыг SMS-ээр илгээнэ үү.`
      : dev
        ? `${identifier.value.trim()} дугаарын туршилтын кодоо оруулна уу.`
        : "Утасны баталгаажуулалт хараахан холбогдоогүй.";
    feedback.textContent = "";
    entry.dataset.step = next;
    refreshPhoneSubmit();
    email.dispatchEvent(new Event("input"));
  };
  const goBack = () => {
    if (busy) return;
    cancelSession();
    codeInput.value = "";
    select("entry");
    identifier.focus();
  };
  listen(back, "click", goBack);
  listen(entry.querySelector(".login-close"), "click", () => dialog.close());
  select("entry");
  listen(passkeyButton, "click", async () => {
    if (busy || !passkeyEnabled) return;
    busy = passkeyButton.disabled = true;
    refreshPhoneSubmit();
    passkeyButton.setAttribute("aria-busy", "true");
    const controller = new AbortController();
    passkeyLogin = controller;
    passkeyFeedback.textContent = "Passkey сонгоно уу…";
    try {
      await signInWithPasskey(controller.signal);
      if (!controller.signal.aborted && state.user.get()) dialog.close();
    } catch (error) {
      if (!controller.signal.aborted)
        passkeyFeedback.textContent = error.message;
    } finally {
      passkeyLogin = null;
      busy = passkeyButton.disabled = false;
      refreshPhoneSubmit();
      passkeyButton.removeAttribute("aria-busy");
      if (
        !controller.signal.aborted &&
        !state.user.get() &&
        passkeyFeedback.textContent === "Passkey сонгоно уу…"
      )
        passkeyFeedback.textContent = "";
    }
  });
  listen(otpStep.querySelector(".login-alternative"), "click", goBack);
  listen(phone.querySelector(".resend-code"), "click", async () => {
    if (busy) return;
    busy = true;
    try {
      await sendCode();
      codeInput.value = "";
      feedback.textContent = livePhone
        ? "Код дахин илгээгдлээ."
        : "Туршилтын горим · Дурын 6 оронтой код ашиглана уу.";
      codeInput.focus();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      busy = false;
    }
  });
  listen(codeInput, "input", () => {
    codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
    if (codeInput.value.length === 6 && !busy) phone.requestSubmit();
  });
  listen(phone, "submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    if (stage === "entry") {
      const value = normalizePhone(identifier.value.trim());
      identifier.value = value;
      if (!value) {
        identifier.value = "";
        identifier.reportValidity();
        return;
      }
      if (!/^[1-9][0-9]{7}$/.test(value)) {
        feedback.textContent = "Утасны дугаараа зөв оруулна уу.";
        identifier.focus();
        return;
      }
      busy = true;
      phone.setAttribute("aria-busy", "true");
      phone.querySelector(".login-continue").disabled = true;
      try {
        const current = generation;
        identifier.readOnly = true;
        await sendCode();
        if (current !== generation) return;
        select("otp");
        if (livePhone) {
          panel.querySelector("button").textContent = "Шинэ код авах";
          stopSession = watchSession(panel, challenge, () => {
            confirmed = true;
            phone.requestSubmit();
          });
        } else codeInput.focus();
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        busy = false;
        identifier.readOnly = false;
        phone.removeAttribute("aria-busy");
        refreshPhoneSubmit();
      }
      return;
    }
    if (stage !== "otp" || (!dev && !livePhone)) return;
    if (livePhone && !confirmed) return;
    const code = livePhone ? challenge.code : codeInput.value;
    if (!livePhone && !/^[0-9]{6}$/.test(code)) {
      feedback.textContent = "Зургаан оронтой кодоо оруулна уу.";
      return;
    }
    busy = true;
    codeInput.readOnly = true;
    phone.setAttribute("aria-busy", "true");
    feedback.textContent = "Нэвтэрч байна…";
    try {
      const number = identifier.value.trim();
      await request(
        livePhone ? "/api/auth/phone-number/verify" : "/api/dev/verify",
        {
          method: "POST",
          body: livePhone
            ? { phoneNumber: number, code }
            : { phone: number, code },
        },
      );
      await loadAccount();
      retryAt = 0;
      phone.reset();
      select("entry");
      dialog.close();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      busy = false;
      if (confirmed) {
        panel.querySelector("button").hidden = false;
        panel.querySelector("button").textContent = "Дахин шалгах";
      }
      codeInput.readOnly = false;
      phone.removeAttribute("aria-busy");
    }
  });
  listen(dialog, "hamtry-dialog-close", () => {
    cancelSession();
    passkeyLogin?.abort();
    passkeyFeedback.textContent = "";
    if (!busy || stage === "otp") {
      codeInput.value = "";
      select("entry");
    }
    if (
      !state.user.get() &&
      ["profile", "security"].includes(state.route.get().page)
    )
      location.hash = "rooms";
  });
  const onboarding = document.createElement("hamtry-dialog");
  onboarding.className = "onboarding-dialog";
  onboarding.setAttribute("heading", "Та юу хайж байна вэ?");
  onboarding.innerHTML = `<form class="onboarding-form">
    <div class="preference-progress" role="progressbar" aria-label="Хайлтын тохиргооны явц" aria-valuemin="1"></div>
    <div class="looking-choices" data-preference-step="kind"><label><input type="radio" name="lookingFor" value="rooms" required>${icon('<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8"/>')}<span>Өрөө</span><small>Түрээслэх өрөө хайж байна</small></label><label><input type="radio" name="lookingFor" value="roommates">${icon('<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2"/>')}<span>Өрөөний хамтрагч</span><small>Хамт амьдрах хүн хайж байна</small></label></div>
    <div class="room-preferences">${roommateSteps()}<fieldset data-preference-step="district" hidden><legend class="sr-only">Хаана</legend><div class="onboarding-districts">${districts.map((name) => `<label><input type="checkbox" name="district" value="${name}">${districtIllustration(name)}<span>${name}</span></label>`).join("")}</div></fieldset>
    <fieldset data-preference-step="budget" hidden><legend class="sr-only">Сарын төсөв</legend><output></output>
    <label class="rent-slider"><span class="sr-only">Сарын түрээсийн дээд хэмжээ</span><input type="range" name="maxPrice" min="0" max="3000000" step="50000" value="3000000"></label></fieldset>
    <div data-preference-step="notifications" hidden><label class="matching-optin"><span class="matching-copy">${icon('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>')}<span>Шинэ зарын мэдэгдэл</span></span><input type="checkbox" name="notifications" role="switch"><span class="matching-switch" aria-hidden="true"></span></label></div></div>
    <p role="status"></p><div class="onboarding-actions"><button type="button" data-skip>Дараа сонгох</button><button type="button" data-step-back hidden>Буцах</button><button type="submit">Үргэлжлүүлэх</button></div></form>`;
  root.append(onboarding);
  const offer = document.createElement("hamtry-dialog");
  offer.className = "onboarding-dialog";
  offer.setAttribute("heading", "Passkey тохируулах уу?");
  offer.innerHTML = `<div class="onboarding-form">
    <p>Дараагийн удаа төхөөрөмжийнхөө хурууны хээ, царай танилт эсвэл PIN-ээр нэвтэрч болно.</p>
    <p class="phone-feedback" role="status"></p>
    <div class="onboarding-actions"><button type="button" data-skip>Дараа</button><button type="button" data-create>Passkey үүсгэх</button></div>
    </div>`;
  root.append(offer);
  const createPasskey = offer.querySelector("[data-create]");
  const offerStatus = offer.querySelector('[role="status"]');
  const offeredAccounts = new Set();
  let offerRequest, offerOwner;
  const offerPasskey = async (account) => {
    if (
      !passkeySupport ||
      offeredAccounts.has(account) ||
      !(await passkeyReady) ||
      state.user.get()?.id !== account
    )
      return;
    const storageKey = `hamtry:passkey-offered:${account}`;
    try {
      if (localStorage.getItem(storageKey)) return;
    } catch {
      /* Санах ой дахь төлөвийг ашиглана. */
    }
    offeredAccounts.add(account);
    const controller = new AbortController();
    offerRequest = controller;
    try {
      const keys = await listPasskeys(controller.signal);
      if (
        keys.length ||
        controller.signal.aborted ||
        state.user.get()?.id !== account
      )
        return;
      offerOwner = account;
      offerStatus.textContent = "";
      offer.showModal();
      try {
        localStorage.setItem(storageKey, "1");
      } catch {
        /* Санах ой дахь төлөвийг ашиглана. */
      }
    } catch {
      offeredAccounts.delete(account);
    } finally {
      if (offerRequest === controller) offerRequest = null;
    }
  };
  listen(offer.querySelector("[data-skip]"), "click", () => offer.close());
  listen(offer, "hamtry-dialog-close", () => offerRequest?.abort());
  listen(createPasskey, "click", async () => {
    if (offerRequest || state.user.get()?.id !== offerOwner) return;
    const controller = new AbortController();
    offerRequest = controller;
    createPasskey.disabled = true;
    offerStatus.textContent = "Төхөөрөмж дээрээ баталгаажуулна уу…";
    try {
      await usePasskey("registration", controller.signal);
      if (controller.signal.aborted || state.user.get()?.id !== offerOwner)
        return;
      root.dispatchEvent(new Event("hamtry-passkey-added"));
      offer.close();
    } catch (error) {
      if (!controller.signal.aborted) offerStatus.textContent = error.message;
    } finally {
      if (offerRequest === controller) offerRequest = null;
      createPasskey.disabled = false;
    }
  });
  const form = onboarding.querySelector("form"),
    fields = form.elements;
  const steps = {
    kind: "Та юу хайж байна вэ?",
    selfAge: "Та аль насны бүлэгт багтах вэ?",
    preferredAge: "Ямар насны хамтрагч хайж байна вэ?",
    preferredInterests: "Хамтрагч тань юу сонирхдог байвал таатай вэ?",
    district: "Хаана амьдрах вэ?",
    budget: "Сарын төсөв хэд вэ?",
    notifications: "Шинэ зарын мэдэгдэл авах уу?",
  };
  let step = 0;
  const stepNames = () => fields.lookingFor.value === "roommates"
    ? ["kind", "budget", "preferredAge", "preferredInterests"] : ["kind", "district", "budget", "selfAge", "notifications"];
  const sync = () => {
    limitInterests(form);
    const names = stepNames();
    step = Math.min(step, names.length - 1);
    const active = names[step];
    onboarding.setAttribute("heading", steps[active]);
    for (const pane of form.querySelectorAll("[data-preference-step]"))
      pane.hidden = pane.dataset.preferenceStep !== active;
    form.querySelector(".room-preferences").hidden = active === "kind";
    const next = form.querySelector("[type=submit]");
    next.disabled = !fields.lookingFor.value;
    next.textContent = step === names.length - 1 ? "Хадгалах" : "Үргэлжлүүлэх";
    form.querySelector("[data-skip]").hidden = step > 0;
    form.querySelector("[data-step-back]").hidden = step === 0;
    const progress = form.querySelector(".preference-progress");
    progress.setAttribute("aria-valuemax", String(names.length));
    progress.setAttribute("aria-valuenow", String(step + 1));
    progress.replaceChildren(...names.map((_, i) => {
      const bar = document.createElement("span");
      bar.classList.toggle("is-complete", i <= step);
      return bar;
    }));
    form.querySelector("output").textContent =
      `${Number(fields.maxPrice.value).toLocaleString("mn-MN")} ₮ хүртэл`;
  };
  listen(form.querySelector("[data-step-back]"), "click", () => {
    step = Math.max(0, step - 1);
    sync();
  });
  listen(form, "change", sync);
  listen(form, "input", sync);
  let owner, original;
  const openPreferences = (data = null) => {
    owner = state.user.get()?.id;
    if (!owner || onboarding.open) return;
    original = data;
    step = 0;
    form.reset();
    fillRoommate(form, data?.roommate);
    form.querySelector("[role=status]").textContent = "";
    form.querySelector("[data-skip]").textContent = data
      ? "Цуцлах"
      : "Дараа сонгох";
    if (data) {
      fields.lookingFor.value = data.lookingFor;
      fields.maxPrice.value = data.maxPrice;
      fields.notifications.checked = data.notifications;
      for (const input of form.querySelectorAll("[name=district]"))
        input.checked = data.districts.includes(input.value);
    }
    sync();
    onboarding.showModal();
  };
  listen(form.querySelector("[data-skip]"), "click", () => onboarding.close());
  listen(onboarding, "hamtry-dialog-close", () => {
    if (owner && !original && owner === state.user.get()?.id)
      void offerPasskey(owner);
  });
  listen(form, "submit", async (event) => {
    event.preventDefault();
    if (owner !== state.user.get()?.id || !fields.lookingFor.value) return;
    if (step < stepNames().length - 1) {
      step++;
      sync();
      return;
    }
    const status = form.querySelector("[role=status]"),
      button = form.querySelector("[type=submit]");
    button.disabled = true;
    status.textContent = "Хадгалж байна…";
    try {
      const account = owner;
      const { data } = await request("/api/v1/me/search-preferences", {
        method: "PUT",
        body: {
          ...original,
          roommate: readRoommate(form, original?.roommate),
          lookingFor: fields.lookingFor.value,
          districts:
            fields.lookingFor.value === "rooms"
              ? [...form.querySelectorAll("[name=district]:checked")].map(
                  (input) => input.value,
                )
              : [],
          minPrice: 0,
          maxPrice: Number(fields.maxPrice.value),
          notifications:
            fields.lookingFor.value === "rooms" && fields.notifications.checked,
        },
      });
      if (state.user.get()?.id !== account) return;
      status.textContent = "";
      accountCache.set(account, "/api/v1/me/search-preferences", { data });
      if (!original) {
        state.kind.set(data.lookingFor);
        state.filters.set({
          ...state.filters.get(),
          district: data.districts[0] || "all",
          maxPrice: data.maxPrice,
        });
        if (!location.hash || ["#rooms", "#roommates"].includes(location.hash))
          location.hash = data.lookingFor;
      }
      onboarding.close();
      root.dispatchEvent(
        new CustomEvent("hamtry-search-preferences-changed", { detail: data }),
      );
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  const preferences = document.createElement("button");
  preferences.type = "button";
  preferences.innerHTML =
    icon(
      '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    ) +
    '<span class="preferences-copy"><strong>Та юу хайж байна вэ?</strong><small>Дүүрэг, төсөв, мэдэгдэл</small></span>' +
    icon('<path d="m9 6 6 6-6 6"/>');
  preferences.className = "preferences-open";
  const preferencesSection = document.createElement("section");
  preferencesSection.className = "profile-preferences";
  preferencesSection.setAttribute("aria-label", "Хайлтын тохиргоо");
  preferencesSection.append(preferences);
  root
    .querySelector(".notification-search-settings")
    .append(preferencesSection);
  const preferencePath = "/api/v1/me/search-preferences";
  const preferenceTitle = preferences.querySelector("strong");
  const preferenceSummary = preferences.querySelector("small");
  const showPreferences = (data) => {
    preferences.removeAttribute("aria-busy");
    preferenceTitle.textContent = data?.lookingFor === "rooms" ? "Өрөө хайж байна"
      : data?.lookingFor === "roommates" ? "Өрөөний хамтрагч хайж байна"
      : "Та юу хайж байна вэ?";
    preferenceSummary.textContent = data?.lookingFor ? [
      data.lookingFor === "rooms" && (data.districts?.join(", ") || "Бүх дүүрэг"),
      Number(data.maxPrice).toLocaleString("mn-MN") + " ₮ хүртэл",
      ...(data.lookingFor === "roommates" ? preferenceLabels(data.roommate) : [data.roommate?.ageBand]),
      data.lookingFor === "rooms" && (data.notifications ? "Мэдэгдэл асаалттай" : "Мэдэгдэл унтраалттай"),
    ].filter(Boolean).join(" · ") : "Дүүрэг, төсөв, мэдэгдэл";
  };
  const loadPreferences = async (account) => {
    const cached = accountCache.peek(account, preferencePath);
    if (!cached) preferences.setAttribute("aria-busy", "true");
    try {
      const { data } = cached || await accountCache.read(account, preferencePath);
      if (account === state.user.get()?.id) showPreferences(data);
      return data;
    } catch (error) {
      if (account === state.user.get()?.id) {
        showPreferences(null);
        preferenceSummary.textContent = error.message;
      }
      throw error;
    }
  };
  listen(preferences, "click", async () => {
    const account = state.user.get()?.id;
    if (!account) { dialog.showModal(); return; }
    preferences.disabled = true;
    try {
      const data = await loadPreferences(account);
      if (account === state.user.get()?.id) openPreferences(data || { lookingFor: "", districts: [], maxPrice: 3000000, notifications: false });
    } catch { /* Summary shows the error. */ }
    finally { preferences.disabled = false; }
  });
  listen(root, "hamtry-search-preferences-changed", (event) => showPreferences(event.detail));
  let preferenceOwner;
  useEffect(() => {
    const account = state.user.get()?.id;
    const route = state.route.get().page;
    if (preferenceOwner !== account) { preferenceOwner = account; showPreferences(null); }
    if (account && route === "notifications") void loadPreferences(account).catch(() => {});
  });
  const nav = root.querySelector("[data-nav=chat]");
  nav.dataset.nav = "profile";
  nav.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/></svg><span>Профайл</span>';
  root.querySelector(".header-actions .profile-button")?.remove();
  const chatLink = document.createElement("a");
  chatLink.href = "#chat";
  chatLink.textContent = "Чат";
  current.append(chatLink);
  listen(nav, "click", (event) => {
    if (state.user.get()) return;
    event.preventDefault();
    dialog.showModal();
  });
  useEffect(() => {
    state.backend.get();
    const user = state.user.get();
    if (owner !== user?.id) onboarding.close();
    if (offerOwner && offerOwner !== user?.id) {
      offerRequest?.abort();
      offer.close();
      offerOwner = null;
    }
    entry.hidden = Boolean(user);
    if (user) {
      root.querySelector(".profile-screen-content").append(current);
      dialog.close();
    } else {
      section.append(current);
    }
    if (!user) select(stage);
    else email.hidden = true;
    nav.href = "#profile";
    if (user) dialog.setAttribute("heading", "Миний профайл");
    if (user?.email?.endsWith("@phone.hamtry.invalid"))
      current.querySelector(".account-email").textContent =
        "Утсаар бүртгүүлсэн";
  });
  useEffect(() => {
    if (
      state.route.get().page === "profile" &&
      !state.user.get() &&
      state.backend.get()
    )
      dialog.showModal();
  });
  onCleanup(() => {
    passkeyLogin?.abort();
    offerRequest?.abort();
    for (const field of [email.elements.email, password]) {
      const label = field.parentElement;
      label.prepend(label.querySelector("span").textContent);
      label.querySelector("span").remove();
      label.classList.remove("login-field");
    }
    eye.remove();
    section.append(current);
    entry.remove();
    onboarding.remove();
    offer.remove();
    preferences.remove();
    preferencesSection.remove();
    chatLink.remove();
  });
  return openPreferences;
}
