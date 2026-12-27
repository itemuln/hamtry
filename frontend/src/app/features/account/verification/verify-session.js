// Баталгаажих хүртэл зөвхөн нийтийн төлөвийг шалгана. Нэвтрэх эрхийг сервер олгоно.
export function watchSession(panel, challenge, onVerified) {
  const { sessionId, shortcode, text } = challenge;
  // Хөтчийн цаг серверийнхээс зөрж болох тул серверийн expiresAt-тай харьцуулахгүй,
  // код ирсэн мөчөөс 5 минут тоолно. Бодит хугацааг Verify.mn-ийн EXPIRED төлөв шийднэ.
  const expiresAt = Date.now() + 300000;
  const controller = new AbortController();
  const status = panel.querySelector("small");
  const link = panel.querySelector("a");
  const canvas = panel.querySelector("canvas");
  const retry = panel.querySelector("button");
  retry.hidden = true;
  panel.querySelector("strong").textContent = text;
  link.href = "sms:" + shortcode + "?body=" + encodeURIComponent(text);
  link.hidden = false;
  canvas.hidden = true;
  if (matchMedia("(pointer:fine)").matches) {
    import("qrcode")
      .then(({ default: QR }) =>
        QR.toCanvas(canvas, "SMSTO:" + shortcode + ":" + text, {
          width: 148,
          margin: 2,
        }),
      )
      .then(() => {
        if (!controller.signal.aborted) canvas.hidden = false;
      })
      .catch(() => {});
  }
  let timer;
  const stop = () => {
    controller.abort();
    clearTimeout(timer);
    clearInterval(clock);
  };
  const expire = () => {
    stop();
    link.hidden = canvas.hidden = true;
    retry.hidden = false;
    status.textContent = "Кодын хугацаа дууслаа.";
  };
  const tick = () => {
    const left = Math.ceil((expiresAt - Date.now()) / 1000);
    if (left <= 0) return expire();
    status.textContent =
      "Баталгаажуулалт хүлээж байна · " +
      Math.floor(left / 60) +
      ":" +
      String(left % 60).padStart(2, "0");
  };
  const clock = setInterval(tick, 1000);
  const poll = async () => {
    if (controller.signal.aborted) return;
    try {
      const result = await fetch(
        "https://api.verify.mn/sessions/" + encodeURIComponent(sessionId),
        {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
          cache: "no-store",
          referrerPolicy: "no-referrer",
        },
      );
      const data = await result.json();
      if (controller.signal.aborted) return;
      if (result.ok && data.sessionId === sessionId) {
        if (data.sessionStatus === "EXPIRED") return expire();
        if (data.sessionStatus === "VERIFIED") {
          stop();
          status.textContent = "";
          link.hidden = canvas.hidden = true;
          onVerified();
          return;
        }
      }
    } catch {
      if (controller.signal.aborted) return;
    }
    timer = setTimeout(poll, 3000);
  };
  tick();
  timer = setTimeout(poll, 3000);
  return stop;
}
