import { onCleanup } from "@hamtry/library";
import { searchIcon } from "../../../../shared/atoms/icons/search-icons.js";
import "./selfie-verification.css";
import { facePose, createPoseSequence, TURN_HINT } from "../../verification/selfie-tracking.js";

const face = `<svg viewBox="0 0 120 160" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M30 60c0-44 60-44 60 0v25c0 44-60 44-60 0Z"/><path d="M43 68h5m24 0h5M60 75v14m-12 9q12 8 24 0M20 147q8-29 27-30m26 0q19 1 27 30"/></svg>`;
export function setupVerification(root, listen, onPassed) {
  const dialog = document.createElement("hamtry-dialog");
  dialog.className = "selfie-dialog";
  dialog.setAttribute("heading", "Нүүрний баталгаажуулалт");
  dialog.innerHTML = `<div class="selfie-flow">
    <div class="selfie-viewport">
      <video autoplay muted playsinline aria-label="Камерын шууд дүрс" hidden></video>
      <div class="selfie-guide" aria-hidden="true">${face}</div>
    </div>
    <div class="selfie-status">
      ${searchIcon("verified")}
      <h3 role="status" aria-atomic="true"></h3>
    </div>
    <p class="selfie-privacy">Шалгалтад 3 зураг сервер рүү илгээнэ. Зургийг дискэнд хадгалахгүй.</p>
    <div class="selfie-actions"><hamtry-button data-selfie-next></hamtry-button><hamtry-button variant="ghost" data-selfie-demo>Камергүй demo</hamtry-button></div>
  </div>`;
  root.append(dialog);
  const flow = dialog.querySelector(".selfie-flow");
  const next = dialog.querySelector("[data-selfie-next]"),
    demo = dialog.querySelector("[data-selfie-demo]");
  const video = dialog.querySelector("video"),
    viewport = dialog.querySelector(".selfie-viewport");
  const guide = dialog.querySelector(".selfie-guide"),
    privacy = dialog.querySelector(".selfie-privacy");
  const status = dialog.querySelector("[role=status]");
  let stage = "intro",
    step = 0,
    stream,
    request = 0,
    timer,
    cameraDemo = false;
  let detector,
    frames = [],
    session,
    controller,
    lastFrame = -1,
    expiresAt = 0;
  let hintCandidate, hintSince, hintAnimation;
  const steps = [
    "Нүүрээ хүрээнд байрлуулаарай",
    TURN_HINT,
    "Камер руу эгц хараарай",
  ];

  function showHint(message) {
    if (status.textContent === message) return;
    status.textContent = message;
    hintAnimation?.cancel();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      hintAnimation = status.animate(
        [
          { opacity: 0.45, transform: "translateY(3px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
  }
  function stop() {
    request++;
    clearTimeout(timer);
    controller?.abort();
    controller = undefined;
    detector?.close();
    detector = undefined;
    frames = [];
    session = undefined;
    lastFrame = -1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    video.srcObject = null;
    video.hidden = true;
    delete guide.dataset.position;
  }
  function render(error = "") {
    const [message, action] = {
      intro: ["Нүүрээ хүрээнд байрлуулаарай", "Камер нээх"],
      loading: ["Ачааллаж байна…", "Түр хүлээнэ үү"],
      permission: ["Камер ашиглахыг зөвшөөрнө үү", "Түр хүлээнэ үү"],
      capture: [steps[step], step === 2 ? "Demo-г дуусгах" : "Дараагийн алхам"],
      processing: ["Шалгаж байна…", "Түр хүлээнэ үү"],
      complete: [cameraDemo ? "Demo дууслаа" : "Баталгаажлаа", "Дуусгах"],
      error: [error, "Дахин оролдох"],
    }[stage];
    flow.dataset.stage = stage;
    flow.toggleAttribute(
      "data-loading",
      stage === "loading" || stage === "processing",
    );
    guide.toggleAttribute("data-turn-left", stage === "capture" && step === 1);
    flow.toggleAttribute(
      "data-camera",
      Boolean(stream) && ["loading", "capture"].includes(stage),
    );
    flow.toggleAttribute("data-passed", stage === "complete" && !cameraDemo);
    viewport.hidden = ["processing", "complete", "error"].includes(stage);
    guide.querySelector("svg").toggleAttribute("hidden", Boolean(stream));
    privacy.hidden = stage !== "intro";
    next.textContent = action;
    next.toggleAttribute(
      "disabled",
      ["permission", "loading", "processing"].includes(stage),
    );
    next.hidden =
      (stage === "capture" && !cameraDemo) || stage === "processing";
    demo.hidden = stage !== "intro";
    hintCandidate = undefined;
    showHint(message);
    if (stage === "complete") next.focus();
  }
  async function startCamera() {
    stop();
    const id = request;
    stage = "permission";
    render();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unavailable");
      const incoming = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
      });
      if (id !== request || !dialog.open) {
        incoming.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = incoming;
      video.srcObject = stream;
      await video.play();
      if (id !== request) return;
      video.hidden = false;
      stream.getVideoTracks()[0].addEventListener(
        "ended",
        () => {
          if (id !== request) return;
          stop();
          stage = "error";
          render("Камерын холболт тасарлаа. Камераа шалгаад дахин оролдоорой.");
        },
        { once: true },
      );
      cameraDemo = false;
      step = 0;
      stage = "loading";
      render();
      controller = new AbortController();
      const created = await api("/sessions", {}, controller.signal);
      if (id !== request) return;
      session = created.session_id;
      expiresAt = performance.now() + (created.expires_in || 180) * 1000;
      const { createDetector } = await import("../../verification/selfie-detector.js");
      if (id !== request) return;
      const loaded = await createDetector({ signal: controller.signal });
      if (id !== request) {
        loaded.close();
        return;
      }
      detector = loaded;
      stage = "capture";
      render();
      track(createPoseSequence(), id);
    } catch (error) {
      if (id !== request) return;
      if (stage === "loading")
        error.userMessage ||=
          "Нүүр илрүүлэх загвар ачаалсангүй. Хуудсаа шинэчлээд дахин оролдоорой.";
      stop();
      stage = "error";
      render(
        error.userMessage ||
          (error.name === "NotAllowedError" ?
            "Камерын зөвшөөрөл хаалттай байна. Хөтчийн тохиргооноос зөвшөөрөөд дахин оролдоорой."
          : "Камер ашиглах боломжгүй байна. Камераа шалгаад дахин оролдоорой."),
      );
    }
  }
  async function api(path, body, signal) {
    try {
      const response = await fetch(`/api/liveness${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
      });
      const data = await response.json();
      if (!response.ok)
        throw Object.assign(new Error("api"), {
          userMessage:
            data.detail?.message ||
            data.error?.message ||
            "Шалгах үйлчилгээ ажиллахгүй байна. Дахин оролдоорой.",
        });
      return data;
    } catch (error) {
      if (error.name === "AbortError") throw error;
      error.userMessage ||=
        "Шалгах үйлчилгээтэй холбогдсонгүй. Дахин оролдоорой.";
      throw error;
    }
  }
  function capture() {
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      720 / Math.max(video.videoWidth, video.videoHeight),
    );
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  }
  async function track(sequence, id) {
    if (id !== request || stage !== "capture") return;
    if (performance.now() > expiresAt) {
      stop();
      stage = "error";
      render("Шалгалтын хугацаа дууслаа. Дахин эхлүүлээрэй.");
      return;
    }
    try {
      if (video.readyState >= 2 && video.currentTime !== lastFrame) {
        lastFrame = video.currentTime;
        const result = await detector.detectForVideo(video, performance.now());
        if (id !== request || stage !== "capture") return;
        const pose = facePose(
          result.faceLandmarks,
          { width: video.videoWidth, height: video.videoHeight },
          viewport.getBoundingClientRect(),
        );
        const state = sequence.update(pose, performance.now());
        guide.dataset.position =
          pose.outside ? "outside"
          : pose.valid ? "inside"
          : "waiting";
        const now = performance.now();
        if (hintCandidate !== state.hint) {
          hintCandidate = state.hint;
          hintSince = now;
        } else if (now - hintSince >= 180) {
          showHint(state.hint);
        }
        if (state.advanced) {
          frames.push(capture());
          if (state.complete) {
            void finish();
            return;
          }
          step = state.step;
          render();
        }
      }
      // Bound inference to ~8 fps instead of processing every camera frame.
      timer = setTimeout(() => track(sequence, id), 120);
    } catch {
      if (id !== request) return;
      stop();
      stage = "error";
      render("Нүүр илрүүлэлт тасарлаа. Камераа дахин нээгээд оролдоорой.");
    }
  }
  async function finish() {
    const payload = { session_id: session, frames };
    stop();
    stage = "processing";
    render();
    const id = request;
    if (cameraDemo) {
      timer = setTimeout(() => {
        stage = "complete";
        render();
      }, 700);
      return;
    }
    controller = new AbortController();
    try {
      const result = await api("/verify", payload, controller.signal);
      if (id !== request) return;
      if (result.status !== "passed")
        throw Object.assign(new Error("failed"), {
          userMessage: "Шалгалт амжилтгүй. Дахин оролдоорой.",
        });
      stage = "complete";
      render();
      onPassed();
    } catch (error) {
      if (id !== request) return;
      stage = "error";
      render(error.userMessage || "Шалгалт тасарлаа. Дахин оролдоорой.");
    }
  }
  const open = () => {
    stop();
    cameraDemo = false;
    stage = "intro";
    step = 0;
    render();
    dialog.showModal();
  };
  const close = () => {
    stop();
    dialog.close();
  };
  listen(demo, "click", () => {
    stop();
    cameraDemo = true;
    step = 0;
    stage = "capture";
    render();
  });
  listen(next, "click", () => {
    if (stage === "intro" || stage === "error") {
      void startCamera();
      return;
    }
    if (stage === "complete") {
      close();
      return;
    }
    if (stage !== "capture" || !cameraDemo) return;
    // Camera-free preview never submits images or grants verification.
    if (step < 2) {
      step++;
      render();
      return;
    }
    void finish();
  });
  listen(dialog, "hamtry-dialog-close", stop);
  listen(window, "hashchange", close);
  listen(document, "visibilitychange", () => {
    if (document.hidden && dialog.open) {
      stop();
      stage = "intro";
      step = 0;
      render();
    }
  });
  onCleanup(() => {
    close();
    dialog.remove();
  });
  return { open, close };
}
