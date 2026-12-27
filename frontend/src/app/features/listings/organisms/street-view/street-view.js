import { streetViewEmbedUrl, streetViewUrl } from "../../../../shared/geo/location.js";
import "./street-view.css";

export function mountStreetView(root, trigger, point) {
  const embed = streetViewEmbedUrl(point, import.meta.env?.VITE_GOOGLE_MAPS_EMBED_API_KEY);
  const fallback = streetViewUrl(point);
  if (!fallback) return;

  const dialog = document.createElement("dialog");
  dialog.className = "street-view-dialog";
  dialog.setAttribute("aria-label", "Орчныг 360° үзэх");
  dialog.innerHTML = `
    <div class="street-view-header">
      <h3>Орчныг 360° үзэх</h3>
      <button type="button" class="street-view-close" aria-label="Хаах" autofocus>✕</button>
    </div>
    <div class="street-view-viewport"></div>
    <footer class="street-view-footer">
      <p>Ойр орчмын зураг Google Street View-ийн хамрах хүрээнээс хамаарна.</p>
      <a target="_blank" rel="noopener noreferrer">Google Maps дээр үзэх ↗</a>
    </footer>`;
  const viewport = dialog.querySelector(".street-view-viewport");
  dialog.querySelector("a").href = fallback;
  dialog.querySelector(".street-view-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    viewport.replaceChildren();
  });
  trigger.addEventListener("click", () => {
    if (dialog.open) return;
    viewport.replaceChildren();
    if (embed) {
      // Load Google only after the visitor explicitly opens the panorama.
      const iframe = document.createElement("iframe");
      iframe.title = "Google Street View – Орчны 360° зураг";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      iframe.src = embed;
      viewport.append(iframe);
    } else {
      const message = document.createElement("p");
      message.className = "street-view-unavailable";
      message.textContent = "360° зураг одоогоор апп дотор үзэх боломжгүй байна. Google Maps дээр нээж үзээрэй.";
      viewport.append(message);
    }
    dialog.showModal();
  });
  root.append(dialog);
}
