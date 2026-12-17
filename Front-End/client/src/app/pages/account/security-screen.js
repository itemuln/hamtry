import { currentUser, request } from "../../state/api.js";
import { watchSession } from "./verify-session.js";
import { searchIcon } from "../../components/search-icons.js";
import { setupVerification } from "./selfie-verification.js";
import { listen, onCleanup, useEffect } from "@hamtry/library";
import {
  deletePasskey,
  listPasskeys,
  supportsPasskeys,
  usePasskey,
} from "../../state/passkeys.js";
import "./security-screen.css";

export function setupSecurityScreen(root, state, passkeyReady) {
  const section = root.querySelector(".security-screen");
  const verification = root.querySelector(".account-verification");
  const sessions = root.querySelector(".account-sessions");
  const originalParent = verification.parentElement;
  const title = document.createElement("h1");
  title.textContent = "Аюулгүй байдал";
  const progress = document.createElement("section");
  progress.className = "security-progress";
  progress.innerHTML = `<div>Баталгаажуулалтын явц <strong></strong></div>
    <progress max="100" aria-label="Баталгаажуулалтын явц"></progress>
    <ol><li>Утас</li><li>И-мэйл</li><li>Нүүр</li><li>Passkey</li><li>ДАН</li></ol>`;
  const symbols = ["phone", "mail", "face", "passkey", "identity"];
  const progressSteps = [...progress.querySelectorAll("li")];
  progressSteps.forEach((step, index) => {
    step.insertAdjacentHTML("afterbegin", searchIcon(symbols[index]) + searchIcon("verified"));
  });
  for (const [block, symbol] of [
    [verification, "shield"],
    [sessions, "devices"],
  ]) {
    const summary = block.querySelector("summary");
    if (!summary.querySelector("svg"))
      summary.insertAdjacentHTML("afterbegin", searchIcon(symbol));
  }
  let status;
  let hasPasskey = false;
  const rows = [...verification.querySelectorAll("[data-check]")];
  const renderProgress = (user) => {
    const steps = [
      user?.phoneVerified,
      status?.email ?? user?.emailVerified,
      status?.faceCheckPassed || status?.liveness,
      hasPasskey,
      status?.dan,
    ];
    const percent = steps.filter(Boolean).length * 20;
    progress.querySelector("strong").textContent = percent + "%";
    progress.querySelector("progress").value = percent;
    progressSteps.forEach((li, index) => {
      const complete = Boolean(steps[index]);
      const row = rows[index];
      row.querySelector(".verified-mark").hidden = !complete;
      row.querySelector("button").hidden = complete || !user;
      li.classList.toggle("complete", complete);
      li.setAttribute(
        "aria-label",
        li.textContent + (steps[index] ? " баталгаажсан" : " баталгаажаагүй"),
      );
    });
  };
  listen(verification, "verification-status", (event) => {
    status = event.detail;
    renderProgress(state.user.get());
  });
  const camera = verification.querySelector("[data-camera]");
  const createKey = verification.querySelector("[data-create-key]");
  const feedback = verification.querySelector("[data-verification-feedback]");
  const phone = verification.querySelector("[data-phone-verify]");
  const phoneForm = document.createElement("form");
  phoneForm.className = "link-email";
  phoneForm.hidden = true;
  phoneForm.innerHTML = `<label>Утасны дугаар<input type="tel" inputmode="numeric" pattern="[1-9][0-9]{7}" maxlength="8" required></label>
    <small>Verify.mn руу илгээх нэг мессежийн төлбөр 150 ₮.</small>
    <button type="submit">Код авах</button>
    <div hidden><strong></strong><canvas hidden></canvas><a>Мессеж илгээх</a><small></small><button type="button">Шинэ код авах</button></div>`;
  phone.closest("[data-check]").after(phoneForm);
  const number = phoneForm.querySelector("input");
  const panel = phoneForm.querySelector("div");
  const send = phoneForm.querySelector("[type=submit]");
  let stopPhone, phoneRequest;
  const resetPhone = () => {
    stopPhone?.();
    phoneRequest?.abort();
    phoneForm.hidden = panel.hidden = true;
    send.hidden = send.disabled = number.readOnly = false;
    phoneForm.reset();
  };
  listen(phone, "click", () => {
    if (!phoneForm.hidden) return resetPhone();
    phoneForm.hidden = false;
    number.focus();
  });
  listen(panel.querySelector("button"), "click", () => {
    resetPhone();
    phone.click();
  });
  listen(phoneForm, "submit", async (event) => {
    event.preventDefault();
    if (send.disabled || send.hidden) return;
    send.disabled = true;
    number.readOnly = true;
    const phoneNumber = number.value;
    phoneRequest = new AbortController();
    const { signal } = phoneRequest;
    const fail = (error) => {
      if (signal.aborted) return;
      resetPhone();
      feedback.textContent = error.message;
    };
    try {
      const { challenge } = await request("/api/auth/phone-number/send-otp", {
        method: "POST",
        body: { phoneNumber },
        signal,
      });
      if (signal.aborted) return;
      if (!challenge?.code) throw Error("Баталгаажуулах код үүссэнгүй.");
      send.hidden = true;
      panel.hidden = false;
      panel.querySelector("a").textContent =
        challenge.shortcode + " руу мессеж илгээх";
      stopPhone = watchSession(panel, challenge, async () => {
        try {
          await request("/api/auth/phone-number/verify", {
            method: "POST",
            signal,
            body: {
              phoneNumber,
              code: challenge.code,
              updatePhoneNumber: true,
            },
          });
          const account = await currentUser(signal);
          if (!signal.aborted && account?.id === state.user.get()?.id) {
            state.user.set(account);
            resetPhone();
          }
        } catch (error) {
          fail(error);
        }
      });
    } catch (error) {
      fail(error);
    }
  });
  const selfie = setupVerification(root, listen, () => {
    verification.dispatchEvent(new Event("toggle"));
    feedback.textContent = "Нүүрний хөдөлгөөний шалгалт амжилттай.";
  });
  listen(camera, "click", () => selfie.open());
  const passkeys = document.createElement("details");
  passkeys.className = "account-settings account-passkeys";
  passkeys.hidden = true;
  passkeys.innerHTML = `<summary>${searchIcon("passkey")}Passkey</summary>
    <ul aria-label="Бүртгэлтэй passkey"></ul>
    <div class="account-settings-actions"><button type="button" data-add-passkey>${searchIcon("plus")}Passkey нэмэх</button></div>
    <p role="status"></p>`;
  const list = passkeys.querySelector("ul");
  const add = passkeys.querySelector("[data-add-passkey]");
  const passkeyStatus = passkeys.querySelector('[role="status"]');
  const formatDate = new Intl.DateTimeFormat("mn-MN", { dateStyle: "medium" });
  const canCreate = supportsPasskeys();
  add.hidden = !canCreate;
  let passkeyRequest;
  listen(createKey, "click", () => {
    if (passkeys.hidden || !canCreate) {
      feedback.textContent = "Энэ орчинд passkey нэмэх боломжгүй.";
      return;
    }
    passkeys.open = true;
    add.click();
  });
  const updatePasskeys = async (change) => {
    if (passkeyRequest) return;
    const controller = new AbortController();
    const { signal } = controller;
    passkeyRequest = controller;
    const buttons = [createKey, ...passkeys.querySelectorAll("button")];
    buttons.forEach((button) => {
      button.disabled = true;
    });
    passkeyStatus.textContent = "Уншиж байна…";
    try {
      const message = await change?.(signal);
      const keys = await listPasskeys(signal);
      if (signal.aborted) return;
      hasPasskey = keys.length > 0;
      renderProgress(state.user.get());
      list.replaceChildren(
        ...keys.map((key) => {
          const row = document.createElement("li");
          const label = document.createElement("span");
          const date = document.createElement("small");
          const remove = document.createElement("button");
          label.textContent = key.name || "Passkey";
          const created = new Date(key.createdAt);
          date.textContent =
            key.createdAt && !Number.isNaN(created.getTime())
              ? formatDate.format(created)
              : "";
          remove.type = "button";
          remove.innerHTML = searchIcon("trash") + "Устгах";
          remove.dataset.passkeyId = key.id;
          remove.setAttribute(
            "aria-label",
            `${label.textContent} ${date.textContent} устгах`.replace(
              /\s+/g,
              " ",
            ),
          );
          row.append(label, date, remove);
          return row;
        }),
      );
      passkeyStatus.textContent =
        message ||
        [
          hasPasskey ? "" : "Бүртгэлтэй passkey алга.",
          canCreate ? "" : "Энэ хөтчөөс passkey нэмэх боломжгүй.",
        ]
          .filter(Boolean)
          .join(" ");
    } catch (error) {
      if (!signal.aborted) passkeyStatus.textContent = error.message;
    } finally {
      if (passkeyRequest === controller) {
        passkeyRequest = null;
        buttons.forEach((button) => {
          button.disabled = false;
        });
      }
    }
  };
  const resetPasskeys = () => {
    passkeyRequest?.abort();
    passkeyRequest = null;
    add.disabled = createKey.disabled = false;
    list.replaceChildren();
    passkeyStatus.textContent = "";
    hasPasskey = false;
  };
  listen(add, "click", () =>
    updatePasskeys(async (signal) => {
      await usePasskey("registration", signal);
      return "Passkey нэмэгдлээ.";
    }),
  );
  listen(list, "click", (event) => {
    const id = event.target.closest("button")?.dataset.passkeyId;
    if (id && window.confirm("Энэ passkey-г устгах уу?")) {
      void updatePasskeys(async (signal) => {
        await deletePasskey(id, signal);
        return "Passkey устгагдлаа.";
      });
    }
  });
  listen(passkeys, "toggle", () => {
    if (passkeys.open && !passkeys.hidden && !section.hidden)
      void updatePasskeys();
  });
  listen(root, "hamtry-passkey-added", () => {
    if (!section.hidden && !passkeys.hidden) void updatePasskeys();
  });
  section.append(title, progress, verification, passkeys, sessions);
  let owner;
  let securityVisible = false;

  useEffect(() => {
    const user = state.user.get();
    const visible = state.route.get().page === "security";
    section.hidden = !visible || !user;
    const changed = owner !== user?.id;
    if (!visible || changed) {
      resetPhone();
      selfie.close();
      feedback.textContent = "";
      if (changed) status = null;
      owner = user?.id;
    }
    if (changed || (!visible && securityVisible)) resetPasskeys();
    const shouldLoad = Boolean(
      user && visible && (changed || !securityVisible),
    );
    securityVisible = visible;
    if (shouldLoad) {
      const account = user.id;
      void passkeyReady.then((enabled) => {
        if (!enabled || section.hidden || state.user.get()?.id !== account)
          return;
        passkeys.hidden = false;
        void updatePasskeys();
      });
    }
    if (!visible) return;
    if (!user) {
      if (state.connection.get() !== "loading")
        root.querySelector(".profile-dialog").showModal();
      return;
    }
    renderProgress(user);
    if (shouldLoad && verification.open)
      verification.dispatchEvent(new Event("toggle"));
    verification.open = true;
  });

  onCleanup(() => {
    resetPasskeys();
    originalParent.append(verification, sessions);
    selfie.close();
    resetPhone();
    phoneForm.remove();
    passkeys.remove();
    progress.remove();
    title.remove();
  });
}
