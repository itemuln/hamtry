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
            ".chat-contract-files hamtry-button",
            "Урьдчилан харах гэрээгээ сонгоно уу.",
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
          [".chat-conversation", "Харилцах хүнээ сонгоно уу."],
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
          [".chat-requests-toggle", "Хүсэлтүүд дээр дарна уу."],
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
          [
            '.chat-meeting-form button[type="submit"]',
            "Өдөр, цагаа сонгоод Санал илгээх дээр дарна уу.",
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
        "#profile",
        [
          [
            ".phone-login, .profile-information",
            "Бүртгэлдээ нэвтэрч, хувийн мэдээллээ шалгаж хадгална уу. Дараа нь Дараах дээр дарна уу.",
            "manual",
          ],
          ['[data-workspace="security"]', "Аюулгүй байдал хэсгийг нээнэ үү."],
          [
            ".verification-stage button",
            "И-мэйлийн алхмыг дуусгаад камерын шалгалтыг эхлүүлнэ үү.",
            "manual",
          ],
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
        "Мэдэгдэл харах",
        "#notifications",
        [
          [
            ".notification-screen",
            "Мэдэгдлийн жагсаалтаас харах зүйлээ сонгоно уу.",
            "manual",
          ],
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
            ".header-search .search-segment, .mobile-search-open",
            "Хайлтаа нээгээд дүүрэг, төсөв, нөхцөлөө сонгоно уу.",
            "manual",
          ],
          ["#results", "Илэрцээс сонирхсон зараа нээнэ үү."],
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
        "Зар бэлтгэх",
        "#dashboard",
        [
          [".dashboard-add", "Шинэ зар нэмэх дээр дарна уу."],
          [
            ".publish-form",
            "Өрөөний мэдээлэл, зураг, байршлаа оруулаад нооргоо хадгална уу.",
            "manual",
          ],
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
    const parent = found?.closest("hamtry-dialog, dialog") || root;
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
    const bounds = found?.getBoundingClientRect();
    cursor.hidden =
      !bounds ||
      bounds.bottom < 0 ||
      bounds.top > innerHeight ||
      bounds.right < 0 ||
      bounds.left > innerWidth;
    if (bounds && !cursor.hidden) {
      cursor.style.setProperty(
        "--help-x",
        `${Math.min(innerWidth - 28, Math.max(0, bounds.right - 14))}px`,
      );
      cursor.style.setProperty(
        "--help-y",
        `${Math.min(innerHeight - 28, Math.max(0, bounds.bottom - 12))}px`,
      );
    }
    panel.toggleAttribute(
      "data-help-top",
      Boolean(bounds && bounds.top > innerHeight / 2),
    );
    if (!panel.matches(":popover-open")) panel.showPopover();
  };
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
