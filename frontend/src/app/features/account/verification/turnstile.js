let script;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!script)
    script = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      tag.async = true;
      tag.onload = () =>
        window.turnstile.ready(() => resolve(window.turnstile));
      tag.onerror = () => {
        tag.remove();
        script = undefined;
        reject(new Error("Шалгалт ачаалагдсангүй."));
      };
      document.head.append(tag);
    });
  return script;
}

export function signupChallenge(container) {
  let id,
    key,
    generation = 0;
  return {
    configure(siteKey) {
      key = siteKey;
    },
    async show(visible) {
      const revision = ++generation;
      container.hidden = !visible || !key;
      if (container.hidden) {
        if (id != null) window.turnstile.remove(id);
        id = undefined;
        return;
      }
      if (id != null) return;
      const api = await loadTurnstile();
      if (revision !== generation || !container.isConnected) return;
      id = api.render(container, {
        sitekey: key,
        "response-field": false,
        size: "flexible",
      });
    },
    headers() {
      if (!key) return undefined;
      const token = id != null && window.turnstile.getResponse(id);
      if (!token) throw new Error("Хамгаалалтын шалгалтыг дуусгана уу.");
      return { "X-Captcha-Response": token };
    },
    reset() {
      if (id != null) window.turnstile.reset(id);
    },
  };
}
