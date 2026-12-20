import { onCleanup } from "@hamtry/library";
import "./contextual-help.css";

const topics = [
  [
    "Гэрээ, баримт бичиг",
    [
      [
        "Гэрээ бэлтгэх",
        "#dashboard/documents",
        [
          [
            "[data-contract-upload], [data-contract-example]",
            "DOCX загвараа байршуулах эсвэл жишээ гэрээг нээнэ үү.",
            "hamtry-contract-opened",
            ".contract-editor-dialog",
          ],
          [
            ".contract-key-list button",
            "Баримт дотор курсороо тавиад оруулах түлхүүрээ сонгоно уу.",
          ],
          [".contract-actions-menu summary", "Үйлдлүүд цэсийг нээнэ үү."],
          [
            "[data-contract-save]",
            "Хадгалах товчийг дарна уу.",
            "hamtry-contract-saved",
          ],
          [
            ".contract-editor-mount",
            "Баримтаас «Гарын үсэг» хүрээгээ сонгоно уу. Хүрээ байхгүй бол тухайн талын гарын үсгийн түлхүүрийг оруулаад сонгоно уу.",
            "manual",
          ],
          [".contract-actions-menu summary", "Үйлдлүүд цэсийг дахин нээнэ үү."],
          ["[data-contract-sign]", "Гарын үсэг зурах дээр дарна уу."],
          [
            "[data-signature-insert]",
            "Гарын үсгээ зураад Гэрээнд нэмэх дээр дарна уу.",
            "hamtry-contract-signed",
          ],
          [
            ".contract-actions-menu summary",
            "Гарын үсэгтэй гэрээг хадгалахын тулд Үйлдлүүд цэсийг нээнэ үү.",
          ],
          [
            "[data-contract-save]",
            "Гарын үсэгтэй гэрээгээ хадгална уу.",
            "hamtry-contract-saved",
          ],
        ],
      ],
      [
        "Чатаас гэрээ нээх, гарын үсэг зурах",
        "#chat",
        [
          [".chat-conversation", "Гэрээ бэлтгэх харилцан яриагаа сонгоно уу."],
          [".chat-more", "Нэмэлт үйлдлүүдийг нээнэ үү."],
          ['[data-chat-action="contract"]', "Гэрээ харах дээр дарна уу."],
          [
            ".chat-contract-files [data-contract-id], [data-contract-local]",
            "Өөрийн талын гарын үсгийн хүрээтэй гэрээ сонгох эсвэл DOCX файл нээнэ үү.",
          ],
          ["[data-contract-sign]", "Гарын үсэг зурах дээр дарна уу."],
          [
            "[data-contract-apply]",
            "Хүрээнд гарын үсгээ зураад Гэрээнд нэмэх дээр дарна уу.",
          ],
          [
            "[data-contract-print]",
            "PDF хадгалах дээр дарж файлаа татна уу.",
            "hamtry-contract-pdf-saved",
          ],
        ],
      ],
    ],
  ],
  [
    "Чат, уулзалт",
    [
      [
        "Мессеж бичих",
        "#chat",
        [
          [".chat-conversation", "Харилцах чатаа сонгоно уу. Чат байхгүй бол зарын дэлгэрэнгүйгээс чат эхлүүлээрэй."],
          [
            "#chat-message-input",
            "Мессежээ бичнэ үү. Бэлэн бол Дараах дээр дарна уу.",
            "manual",
          ],
          [".chat-send", "Илгээх товчийг дарна уу."],
        ],
      ],
      [
        "Хүсэлтүүд харах",
        "#chat",
        [
          [".chat-requests-toggle", "Хүсэлтүүдийг нээгээд шинэ чатын хүсэлтээ шалгана уу."],
          [
            ".chat-messages-toggle",
            "Мессежүүд дээр дараад үндсэн жагсаалт руу буцна уу.",
          ],
        ],
      ],
      [
        "Уулзалт товлох",
        "#chat",
        [
          [".chat-conversation", "Уулзах хүнтэйгээ чатаа нээнэ үү."],
          [".chat-meeting", "Уулзалт товлох товчийг дарна уу."],
          [".chat-meeting-form .meeting-day-grid button:enabled", "Хуанлиас уулзах өдрөө сонгоно уу."],
          ['.chat-meeting-form input[name="time"]', "Уулзах цагаа оруулаад Дараахыг дарна уу.", "manual"],
          [
            '.chat-meeting-form button[type="submit"]',
            "Өдөр, цагаа шалгаад Санал илгээх дээр дарна уу.",
          ],
        ],
      ],
    ],
  ],
  [
    "Бүртгэл, аюулгүй байдал",
    [
      [
        "Бүртгэл, нүүрний баталгаажуулалт",
        "#security",
        [
          [
            ".account-verification summary",
            "Нэвтэрч ороод Баталгаажуулалт хэсгээс утас, и-мэйлийн төлвөө шалгана уу. Бэлэн бол Дараахыг дарна уу.",
            "manual",
          ],
          ["[data-camera]", "Нүүрний баталгаажуулалтыг эхлүүлнэ үү. Аль хэдийн баталгаажсан бол Хаахыг дарна уу."],
          [
            '.selfie-flow[data-stage="intro"] [data-selfie-next]',
            "Камер ашиглах зөвшөөрөл өгөөд дэлгэцийн зааврыг дагана уу.",
          ],
          [
            ".selfie-flow[data-passed] [data-selfie-next]",
            "Нүүрний шалгалт амжилттай болсны дараа Дуусгах товчийг дарна уу.",
          ],
        ],
      ],
      [
        "Мэдэгдэл харах, тохируулах",
        "#notifications",
        [
          [
            ".notification-screen .notification-row, .notification-feed-section:not(:has(.notification-row)) h2",
            "Цэгтэй мэдэгдлийг дарж уншвал тоолуур буурна. Суваг сонгох бол Дараахыг дарна уу.",
            "manual",
          ],
          [".notification-edit", "Тохируулах мэдэгдлийнхээ Засах товчийг дарна уу."],
          [".notification-channel-actions button[type=submit]", "Мэдэгдэл авах сувгаа сонгоод Хадгалахыг дарна уу."],
        ],
      ],
    ],
  ],
  [
    "Зар хайх, нийтлэх",
    [
      [
        "Өрөө хайх",
        "#rooms",
        [
          [
            '.header-search [popovertarget="search-district"], .mobile-search-open',
            "Хайлтаа нээгээд дүүрэг, төсөв, нөхцөлөө сонгоод хайна уу. Дараа нь Дараахыг дарна уу.",
            "manual",
          ],
          [".listing-grid .card-title", "Илэрцээс сонирхсон зараа нээнэ үү."],
        ],
      ],
      [
        "Газрын зураг ашиглах",
        "#rooms",
        [
          [".listing-grid .card-title", "Байршлыг нь харах зараа сонгоно уу."],
          [".detail-map", "Газрын зураг дээр харах товчийг дарна уу."],
          [
            ".browse-map",
            "Сонгосон зарын байршил газрын зураг дээр харагдана.",
            "manual",
          ],
        ],
      ],
      [
        "Өрөөний зар бэлтгэх",
        "#dashboard",
        [
          ["[data-dashboard-publish]", "Шинэ зар нэмэх дээр дарна уу."],
          ['[data-post-kind="room"]', "Өрөөгөө санал болгохыг сонгоно уу."],
          [".publish-dialog .rw-next", "Өрөөний мэдээлэл, зураг, байршлаа алхам бүрд оруулна уу. Урьдчилан харах хэсэгт очоод Дараахыг дарна уу.", "manual"],
          [".confirm-publish, .save-property-draft", "Зараа шалгаад Зар нийтлэх эсвэл Ноорог хадгалахыг сонгоно уу."],
        ],
      ],
      [
        "Өөрийгөө танилцуулах",
        "#dashboard",
        [
          ["[data-dashboard-publish]", "Шинэ зар нэмэх дээр дарна уу."],
          ['[data-post-kind="seeker"]', "Өөрийгөө танилцуулахыг сонгоно уу."],
          [".seeker-form .rw-next", "Танилцуулга, хайж буй өрөөнийхөө мэдээллийг бөглөж, алхмуудыг дуусгаад зараа нийтлээрэй.", "manual"],
        ],
      ],
    ],
  ],
];

export function helpMenuMarkup(icon) {
  return `<details class="context-help-menu"><summary>${icon}<span>Тусламж</span></summary>
    <div class="context-help-flyout">
      ${topics
        .map(
          (
            [category, guides],
            group,
          ) => `<details class="context-help-category" name="context-help-category">
        <summary>${category}</summary>
        <div class="context-help-flyout">${guides.map(([title], guide) => `<button type="button" data-help-guide="${group} ${guide}">${title}</button>`).join("")}</div>
      </details>`,
        )
        .join("")}
    </div>
  </details>`;
}

export function setupContextualHelp(root, menu, listen) {
  const helpMenu = menu.querySelector(".context-help-menu");
  const positionFlyouts = () => {
    const bounds = menu.getBoundingClientRect();
    helpMenu.toggleAttribute(
      "data-flyout-right",
      innerWidth - bounds.right >= 450,
    );
    if (!helpMenu.open) return;
    for (const item of [
      helpMenu,
      ...helpMenu.querySelectorAll("details[open]"),
    ]) {
      const flyout = item.querySelector(":scope > .context-help-flyout");
      flyout?.style.removeProperty("--help-offset");
      if (!flyout || getComputedStyle(flyout).position !== "absolute") continue;
      const rect = flyout.getBoundingClientRect();
      flyout.style.setProperty(
        "--help-offset",
        `${Math.min(0, innerHeight - rect.bottom - 8)}px`,
      );
    }
  };
  listen(helpMenu, "toggle", positionFlyouts, { capture: true });
  listen(menu, "beforetoggle", (event) => {
    if (event.newState !== "closed") return;
    helpMenu.open = false;
    for (const category of helpMenu.querySelectorAll("details[open]"))
      category.open = false;
  });
  listen(window, "resize", positionFlyouts);
  const panel = document.createElement("aside");
  panel.className = "context-help-guide";
  panel.popover = "manual";
  panel.setAttribute("aria-label", "Алхамчилсан тусламж");
  panel.innerHTML = `<span class="context-help-cursor" aria-hidden="true" hidden></span>
    <p class="context-help-instruction" role="status"></p>
    <div><button type="button" data-help-close>Хаах</button><button type="button" data-help-next>Дараах</button></div>`;
  root.append(panel);
  const message = panel.querySelector("p"),
    next = panel.querySelector("[data-help-next]");
  const cursor = panel.querySelector(".context-help-cursor");
  let guide,
    step = 0,
    target,
    timer,
    completionTimer;
  const stop = () => {
    clearInterval(timer);
    clearTimeout(completionTimer);
    guide = undefined;
    target?.removeAttribute("data-help-target");
    target = undefined;
    panel.hidePopover();
    delete panel.dataset.completed;
    root.append(panel);
  };
  const showTarget = () => {
    const selector = guide?.[2][step]?.[0];
    if (!selector) return;
    const found = [...root.querySelectorAll(selector)].find((node) => {
      const dialog = node.closest("hamtry-dialog, dialog");
      return (
        node.getClientRects().length &&
        !node.closest("[hidden]") &&
        (!dialog || dialog.open)
      );
    });
    const parent = found?.closest("hamtry-dialog, dialog") ||
      document.activeElement?.closest("hamtry-dialog, dialog") || root;
    if (target !== found) {
      target?.removeAttribute("data-help-target");
      target = found;
      target?.setAttribute("data-help-target", "");
      target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    if (panel.parentElement !== parent) {
      panel.hidePopover();
      parent.append(panel);
    }
    if (!panel.matches(":popover-open")) panel.showPopover();
    const rect = found?.getBoundingClientRect();
    cursor.hidden = !rect || rect.bottom <= 0 || rect.top >= innerHeight ||
      rect.right <= 0 || rect.left >= innerWidth;
    if (cursor.hidden) {
      panel.style.removeProperty("inset");
      return;
    }
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    const card = panel.getBoundingClientRect();
    const clamp = (value, max) => Math.max(8, Math.min(value, max - 8));
    const x = clamp(rect.right - 14, width - 28);
    const below = rect.bottom + card.height + 30 <= height ||
      height - rect.bottom >= rect.top;
    const y = below
      ? clamp(rect.bottom - 10, height - card.height - 32)
      : clamp(Math.max(rect.top + 2, card.height + 14), height - 28);
    const left = clamp(x - card.width + 36, width - card.width);
    const top = clamp(below ? y + 32 : y - card.height - 6, height - card.height);
    panel.style.inset = `${top}px auto auto ${left}px`;
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
  };
  listen(window, "scroll", showTarget, { capture: true, passive: true });
  listen(window, "resize", showTarget);
  const showStep = () => {
    message.textContent = guide[2][step][1];
    if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      for (const animation of message.getAnimations()) animation.cancel();
      message.animate(
        [
          { opacity: 0.55, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 180, easing: "cubic-bezier(.23,1,.32,1)" },
      );
    }
    next.textContent = step === guide[2].length - 1 ? "Дуусгах" : "Дараах";
    showTarget();
  };
  const advance = () => {
    if (!guide) return;
    if (++step < guide[2].length) {
      showStep();
      return;
    }
    clearInterval(timer);
    guide = undefined;
    target?.removeAttribute("data-help-target");
    target = undefined;
    cursor.hidden = true;
    panel.style.removeProperty("inset");
    panel.dataset.completed = "";
    message.textContent = "Заавар дууслаа.";
    completionTimer = setTimeout(stop, 3500);
  };
  const onTargetAction = (event) => {
    const current = guide,
      currentStep = step;
    const action = current?.[2][currentStep];
    if (!action || (action[2] || "click") !== event.type) return;
    const clicked = event.target.closest?.(action[3] || action[0]);
    if (
      !clicked ||
      clicked.closest("[hidden]") ||
      (event.type === "click" && clicked.matches(":disabled,[disabled]"))
    )
      return;
    queueMicrotask(() => {
      if (guide === current && step === currentStep) advance();
    });
  };
  listen(root, "click", onTargetAction, { capture: true });
  for (const event of [
    "hamtry-contract-opened",
    "hamtry-contract-pdf-saved",
    "hamtry-contract-saved",
    "hamtry-contract-signed",
  ]) {
    listen(root, event, onTargetAction);
  }
  listen(menu, "click", (event) => {
    const button = event.target.closest("[data-help-guide]");
    if (!button) return;
    const [group, index] = button.dataset.helpGuide.split(" ").map(Number);
    stop();
    guide = topics[group][1][index];
    step = 0;
    menu.hidePopover();
    if (location.hash !== guide[1]) location.hash = guide[1];
    showStep();
    timer = setInterval(showTarget, 150);
  });
  listen(panel.querySelector("[data-help-close]"), "click", stop);
  listen(next, "click", advance);
  onCleanup(() => {
    stop();
    panel.remove();
  });
}
