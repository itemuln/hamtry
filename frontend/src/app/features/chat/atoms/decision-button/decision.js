export function decisionButton(approve, label, run) {
  const button = document.createElement("button");
  button.type = "button";
  button.className =
    "chat-consent-icon " + (approve ? "is-approve" : "is-decline");
  button.setAttribute("aria-label", label);
  button.title = label;
  const path = approve ? "m5 12 4 4L19 6" : "m6 6 12 12M18 6 6 18";
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  button.addEventListener("click", run);
  return button;
}
