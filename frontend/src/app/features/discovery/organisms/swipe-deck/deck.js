import { createSwipeCard } from "../../molecules/swipe-card/swipe-card.js";
import { direction } from "../../gesture.js";
import { searchIcon } from "../../../../shared/atoms/icons/search-icons.js";

import { icon } from "../../atoms/icons/swipe-icons.js";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export class DiscoveryDeck extends HTMLElement {
  seen = new Set();
  history = [];
  greeted = new Set();
  generation = 0;

  connectedCallback() {
    if (this.firstElementChild) return;
    this.innerHTML = `
      <div class="dd-top"><a class="dd-back" href="#rooms" aria-label="Буцах" title="Буцах">${icon("pass")}</a><div class="dd-tabs" role="group" aria-label="Хайх төрөл">
        <button type="button" data-act="rooms" aria-label="Өрөө" title="Өрөө">${searchIcon("rooms")}</button>
        <button type="button" data-act="roommates" aria-label="Өрөөний хамтрагч" title="Өрөөний хамтрагч">${searchIcon("roommates")}</button>
      </div>
      </div><div class="dd-stage"></div>
      <div class="dd-actions">
        <button data-act="pass" aria-label="Алгасах">${icon("pass")}</button>
        <button data-act="undo" aria-label="Алгассан картыг буцаах">${icon("undo")}</button>
        <button data-act="like" aria-label="Hi мессеж илгээх">${icon("like")}</button>
      </div>
      <div class="dd-status" role="status"></div>
      <button data-act="chat" hidden>Чат нээх</button>`;
    this.stage = this.querySelector(".dd-stage");
    this.status = this.querySelector(".dd-status");
    this.onclick = e => {
      const action = e.target.closest("button")?.dataset.act;
      if (!action || this.busy) return;
      if (action === "pass" || action === "like") void this.decide(action);
      if (action === "undo") void this.undo();
      if (action === "rooms" || action === "roommates") this.changeKind(action);
      if (action === "publish-room") this.publishRoom();
      if (action === "info") this.details();
      if (action === "chat" && this.threadId) this.chat(this.threadId);
      if (action === "more") this.more();
      if (action === "retry") this.retry();
      if (action === "again") {
        for (const item of this.items) this.seen.delete(item.id);
        this.history = this.history.filter(x => x.kind !== this.kind);
        this.draw();
      }
    };
    this.onkeydown = e => {
      if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        void this.decide(e.key === "ArrowLeft" ? "pass" : "like");
      }
    };
  }

  disconnectedCallback() { this.reset(); }
  reset() {
    this.generation++;
    this.drag = null;
    this.busy = false;
    this.key = null;
  }

  update(data) {
    if (this.account !== data.account) {
      this.reset();
      this.seen.clear();
      this.history = [];
      this.greeted.clear();
      this.threadId = null;
    }
    if (this.kind !== data.kind || this.hidden !== !data.active) this.reset();
    Object.assign(this, data);
    this.hidden = !data.active;
    if (!this.hidden && !this.busy) this.draw();
  }

  draw() {
    const needsRoom = this.kind === "roommates" && !this.hasPublishedRoom;
    const candidates = needsRoom ? [] : this.items.filter(item => !this.seen.has(item.id) && !this.greeted.has(item.id));
    const key = JSON.stringify([this.kind, needsRoom, this.account, candidates.slice(0, 2), this.loading, this.hasMore, this.failed]);
    this.querySelector('[data-act="chat"]').hidden = !this.threadId;
    this.querySelectorAll(".dd-tabs button").forEach(b =>
      b.setAttribute("aria-pressed", b.dataset.act === this.kind));
    this.querySelector(".dd-actions").hidden = needsRoom;
    this.querySelectorAll(".dd-actions button").forEach(b => {
      b.disabled = b.dataset.act === "undo"
        ? !this.history.some(x => x.kind === this.kind)
        : !candidates.length;
    });
    if (this.key === key) return;
    this.key = key;
    this.drag = null;
    this.stage.replaceChildren();
    this.current = candidates[0];
    this.status.textContent = "";
    this.querySelector(".dd-back").href = "#" + this.kind;
    if (needsRoom) {
      const prompt = document.createElement("div");
      prompt.className = "dd-empty dd-room-required";
      prompt.innerHTML = `<span class="dd-room-symbol">${searchIcon("rooms")}</span><h2>Өрөөний зар нэмэх</h2><p>Хамтрагч хайхын тулд эхлээд санал болгох өрөөгөө нийтлээрэй.</p><button type="button" data-act="publish-room">Өрөөний зар нэмэх</button>`;
      this.stage.append(prompt);
      this.status.textContent = "";
      return;
    }
    if (!this.current) {
      const empty = document.createElement("div");
      empty.className = "dd-empty";
      empty.textContent = this.loading ? "Уншиж байна…" : this.failed ? "Заруудыг ачаалж чадсангүй." :
        this.items.length ? "Бүх сонголтыг үзлээ" : "Тохирох зар олдсонгүй";
      if (!this.loading) {
        const button = document.createElement("button");
        button.dataset.act = this.failed ? "retry" : this.hasMore ? "more" : "again";
        button.textContent = this.failed ? "Дахин оролдох" : this.hasMore ? "Цааш үзэх" : "Дахин үзэх";
        if (this.failed || this.hasMore || this.items.some(x => this.seen.has(x.id))) empty.append(button);
        else {
          const link = document.createElement("a");
          link.href = "#" + this.kind;
          link.textContent = "Хайлтаа өөрчлөх";
          empty.append(link);
        }
      }
      this.stage.append(empty);
      return;
    }
    if (candidates[1]) this.stage.append(createSwipeCard(candidates[1], true));
    this.card = createSwipeCard(this.current, false);
    this.stage.append(this.card);
    this.bindDrag(this.card);
  }


  bindDrag(card) {
    card.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0 || this.busy || e.target.closest("button")) return;
      card.getAnimations().forEach(a => a.cancel());
      this.drag = { id: e.pointerId, start: e.clientX, time: e.timeStamp };
      card.setPointerCapture(e.pointerId);
    };
    card.onpointermove = e => {
      if (this.drag?.id !== e.pointerId) return;
      const dx = e.clientX - this.drag.start;
      card.style.transform = `translateX(${dx}px) rotate(${reduced() ? 0 : dx / 17}deg)`;
      const badge = card.querySelector(".dd-badge");
      badge.style.opacity = Math.min(1, Math.abs(dx) / 75);
      badge.dataset.side = dx > 0 ? "right" : "left";
      badge.textContent = dx > 0 ? "Hi илгээх" : "Алгасах";
    };
    card.onpointerup = e => {
      if (this.drag?.id !== e.pointerId) return;
      const dx = e.clientX - this.drag.start;
      const sign = direction(dx, card.offsetWidth, e.timeStamp - this.drag.time);
      this.drag = null;
      if (sign) void this.decide(sign > 0 ? "like" : "pass");
      else {
        this.restore(card);
        if (Math.abs(dx) < 5) this.details();
      }
    };
    card.onlostpointercapture = card.onpointercancel = () => {
      if (this.drag) this.restore(card);
      this.drag = null;
    };
  }

  restore(card) {
    const transform = card.style.transform || "none";
    card.style.transform = "";
    card.querySelector(".dd-badge").style.opacity = 0;
    if (!reduced()) card.animate([{ transform }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1.2)" });
  }

  async decide(action) {
    if (this.busy || !this.current || this.drag) return;
    const item = this.current, card = this.card, generation = this.generation;
    const like = action === "like";
    if (like && !this.account) {
      this.restore(card);
      this.login();
      return;
    }
    this.busy = true;
    const sign = like ? 1 : -1;
    const motion = card.animate([
      { transform: card.style.transform || "none", opacity: 1 },
      { transform: reduced() ? "none" : `translateX(${sign * 145}%) rotate(${sign * 24}deg)`, opacity: 0 },
    ], { duration: reduced() ? 0 : 290, easing: "ease-in", fill: "forwards" });
    try {
      const [result] = await Promise.all([like ? this.like(item) : {}, motion.finished]);
      if (generation !== this.generation) return;
      if (like) {
        this.greeted.add(item.id);
        this.threadId = result.chatId;
      } else {
        this.seen.add(item.id);
        this.history.push(item);
      }
      this.draw();
      if (like) {
        const note = result.created ? "“Hi” илгээгдлээ" : "Өмнө нь “Hi” илгээсэн байна";
        this.status.textContent = note;
      }
    } catch (error) {
      if (generation !== this.generation) return;
      motion.cancel();
      this.restore(card);
      if (error.code === "DISCOVERY_ROOM_REQUIRED") {
        this.hasPublishedRoom = false;
        this.draw();
      }
      this.status.textContent = error.message;
      if (error.code === "VERIFICATION_INCOMPLETE") location.hash = "security";
    } finally {
      if (generation === this.generation) this.busy = false;
    }
  }

  undo() {
    const index = this.history.findLastIndex(item => item.kind === this.kind);
    if (index < 0 || this.busy) return;
    const [item] = this.history.splice(index, 1);
    this.seen.delete(item.id);
    this.draw();
    if (this.current && !reduced()) this.card.animate([
      { transform: "translateX(-80%) rotate(-12deg)" }, { transform: "none" },
    ], { duration: 260, easing: "ease-out" });
  }

  details() {
    if (this.current && !this.busy) location.hash = "listing/" + this.current.id;
  }

}
customElements.define("hamtry-discovery", DiscoveryDeck);
