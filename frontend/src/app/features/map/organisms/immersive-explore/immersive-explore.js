import {
  HamtryElement,
  createMotion,
  listen,
  onCleanup,
  required,
  signal,
  useEffect,
} from "@hamtry/library";
import { readPhoto } from "../../../listings/media/media-store.js";
import { money } from "../../../../shared/format/money.js";
import { validLocation } from "../../../../shared/geo/location.js";
import { createAppState } from "../../../../state/store.js";
import { createListingBuildings } from "../apartment-map/listing-buildings.js";
import { createMapTheme } from "../apartment-map/map-theme.js";
import { createServicePois } from "../apartment-map/map-services.js";
import css from "../../immersive-explore.css?inline";
import { hasUsableBase, optionalMapError } from "./map-health.js";
const sheet = new CSSStyleSheet();
sheet.replaceSync(css);

// Онцлогийн эможи (map-renderer.js-тэй ижил жагсаалт; MapLibre-г эрт ачаалахгүйн тулд энд тусад нь).
const TRAIT_EMOJI = [
  ["Амьтан", "🐾"],
  ["Тавилга", "🛋️"],
  ["Wi-Fi", "📶"],
  ["Тамхи", "🚭"],
  ["Цэвэрч", "✨"],
];
const emojiFor = (value) =>
  TRAIT_EMOJI.find(([key]) => String(value).includes(key))?.[1] ?? "";

// ImmersiveMap-ийн globe → хот → marker урсгалын веб хувилбар. Swift/Metal код импортлохгүй.
export class HamtryImmersiveExplore extends HamtryElement {
  app = createAppState();
  entries = signal(null);
  selection = signal("");
  get listings() {
    return this.entries.get();
  }
  set listings(value) {
    this.entries.set(value || []);
  }
  get selectedId() {
    return this.selection.get();
  }
  set selectedId(value) {
    this.selection.set(value || "");
  }
  render() {
    this.root.adoptedStyleSheets = [sheet];
    this.root.innerHTML = `<div class="immersive-shell">
      <header><a class="brand" href="/">hamtry.</a><nav aria-label="Үндсэн цэс"><a href="/#rooms">Өрөөнүүд</a><a href="/#roommates">Хамтрагчид</a></nav></header>
      <main><aside class="explore-panel"><h1>Улаанбаатарт<br>гэрээ олоорой.</h1><p>Дүүргээр нь судалж, сарын түрээс болон байрны орчныг газрын зураг дээрээс харьцуулаарай.</p>

        <section class="market-summary" aria-label="Зарын тойм"><strong class="market-total">—</strong><span>байршилтай зар</span><small>Улаанбаатар · сарын түрээс</small></section>
        <h2>Газрын зурагт харагдаж буй зар <span class="count"></span></h2><div class="map-rooms" role="group" aria-label="Байрны зар сонгох"></div>
        <p class="reference">ImmersiveMap-ийн зарчимд тулгуурласан веб хувилбар. <a href="https://github.com/artembobkin/ImmersiveMap" target="_blank" rel="noopener noreferrer">Эх төсөл ↗</a></p>
      </aside><section class="map-stage" aria-label="Улаанбаатарын интерактив үл хөдлөх хөрөнгийн газрын зураг"><div class="map-canvas"></div><div class="map-toolbar"><div class="map-modes" role="group" aria-label="Газрын зургийн харагдац"><button type="button" data-mode="city" aria-pressed="true">3D хот</button><button type="button" data-mode="flat" aria-pressed="false">Дагуул</button></div><span class="map-place">Улаанбаатар, Монгол</span></div><p class="building-legend"><span aria-hidden="true"></span>Зартай барилга <small>Барилга сонгож зар үзнэ үү</small></p><p class="map-status" role="status">Газрын зураг ачаалж байна…</p><div class="map-buddy"><p class="buddy-bubble" role="status" aria-live="polite"></p><button class="buddy-button" type="button" aria-label="Хам: зөвлөгөө сонсох"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="16" cy="18" r="8" fill="#e9a96b"/><circle cx="48" cy="18" r="8" fill="#e9a96b"/><circle cx="16" cy="18" r="4" fill="#f4a6a6"/><circle cx="48" cy="18" r="4" fill="#f4a6a6"/><ellipse cx="32" cy="38" rx="26" ry="22" fill="#f2c58b"/><ellipse cx="32" cy="47" rx="16" ry="11" fill="#fff3df"/><circle cx="14" cy="43" r="4.5" fill="#f4a6a6" opacity=".7"/><circle cx="50" cy="43" r="4.5" fill="#f4a6a6" opacity=".7"/><g class="buddy-eyes" fill="#2a1f2d"><circle cx="23" cy="34" r="3"/><circle cx="41" cy="34" r="3"/></g><ellipse cx="32" cy="41" rx="3" ry="2.2" fill="#d9777f"/><path d="M27.5 45.5q4.5 4 9 0" stroke="#2a1f2d" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg></button></div><div class="room-preview" role="region" aria-label="Сонгосон байрны зар" hidden><button class="close-preview" type="button" aria-label="Дэлгэрэнгүй хаах"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><article class="map-property"><img class="room-image" alt=""><div class="property-copy"><h2></h2><p class="room-meta"></p><strong class="room-price"></strong><div class="room-facts"></div><p class="room-description"></p><div class="room-owner"></div></div></article></div></section></main></div>`;
  }
  setup() {
    const $ = (selector) => required(selector, this.root);
    const motion = createMotion();
    let items = [];
    const status = $(".map-status"),
      container = $(".map-canvas"),
      rooms = $(".map-rooms");
    let active = true,
      mapScene,
      buildings,
      mapTheme,
      servicePois,
      selected,
      itemKey = "",
      mode = "city",
      loaded = false,
      previewClosing = false,
      pendingFocus = "";
    let photoRevision = 0,
      photoUrl;
    const releasePhoto = () => {
      photoRevision++;
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = undefined;
    };
    onCleanup(releasePhoto);
    const reduced = () =>
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Reconnect үед хуучин marker DOM болон canvas-ийг үлдээхгүй.
    container.replaceChildren();
    rooms.replaceChildren();
    $(".room-preview").hidden = true;
    status.hidden = false;
    status.textContent = "Газрын зураг ачаалж байна…";
    $(".count").textContent = `(${items.length})`;
    $(".market-total").textContent = new Intl.NumberFormat("mn-MN").format(
      items.length,
    );
    // "Хам" хамстер: булангаас богино үг хэлж, зар сонгох/горим солих үед хариу үзүүлнэ. Хугацаа нь onCleanup-д цэвэрлэгдэнэ.
    const buddy = $(".buddy-button"),
      bubble = $(".buddy-bubble");
    const tips = [
      "Барилга дээр дарахад зар нээгдэнэ.",
      "Хулганы баруун товчийг дарж чирвэл газрын зураг эргэнэ.",
      "Ctrl эсвэл ⌘ дарж байгаад гүйлгэвэл томорно.",
      "Цэнхэр барилга бол зартай байр шүү.",
      '"Дагуул" горимд жинхэнэ орчныг харж болно.',
    ];
    let bubbleTimer,
      tipIndex = 0;
    const choose = (list) => list[Math.floor(Math.random() * list.length)];
    const say = (text, duration = 5200) => {
      clearTimeout(bubbleTimer);
      bubble.textContent = text;
      bubble.dataset.show = "true";
      motion.play(
        buddy,
        { transform: ["translateY(0)", "translateY(-.6rem)", "translateY(0)"] },
        { duration: 460 },
      );
      bubbleTimer = setTimeout(() => {
        delete bubble.dataset.show;
      }, duration);
    };
    onCleanup(() => clearTimeout(bubbleTimer));
    const react = (item) => {
      const lines = [
        "Хөөх, сонирхолтой байр байна!",
        "Нарийвчилсан мэдээллийг доороос нь үзээрэй.",
        "Сайн сонголт шиг харагдаж байна!",
      ];
      if (item.district)
        lines.push(`${item.district}-д сайхан байр байна даа.`);
      if (item.price <= 600000) lines.push("Төсөвт ээлтэй сонголт шиг байна!");
      say(choose(lines));
    };
    listen(buddy, "click", () => say(tips[tipIndex++ % tips.length], 6000));
    const select = (id) => {
      const item = items.find((item) => item.id === id);
      if (!item) return;
      const reveal =
        $(".room-preview").hidden || selected !== id || previewClosing;
      previewClosing = false;
      selected = id;
      this.selectedId = id;
      for (const node of rooms.children)
        node.setAttribute("aria-pressed", String(node.dataset.id === id));
      $(".room-preview").hidden = false;
      {
        const card = $(".map-property");
        card.querySelector("h2").textContent = item.title;
        card.querySelector(".room-meta").textContent = [
          item.district,
          item.area,
        ]
          .filter(Boolean)
          .join(" · ");
        card.querySelector(".room-price").textContent =
          `${money(item.price)} / сар`;
        card.querySelector(".room-description").textContent =
          item.description || "";
        const image = card.querySelector(".room-image");
        image.hidden = !item.image;
        if (item.image) image.src = item.mapImage || item.image;
        else image.removeAttribute("src");
        image.alt = item.imageAlt || item.title;
        releasePhoto();
        const revision = photoRevision,
          photoId = item.rooms?.[0]?.photos?.[0]?.id;
        if (photoId && !item.remote)
          void readPhoto(photoId, "map")
            .then((blob) => {
              if (!active || revision !== photoRevision || !blob) return;
              photoUrl = URL.createObjectURL(blob);
              image.src = photoUrl;
              image.hidden = false;
            })
            .catch(() => {
              /* Thumbnail нь зураг хадгалалтаас олдохгүй үед хэвээр үлдэнэ. */
            });
        const facts = card.querySelector(".room-facts");
        facts.replaceChildren();
        for (const value of [
          item.size,
          item.available,
          ...(item.traits || []),
        ].filter(Boolean)) {
          const chip = document.createElement("span");
          const emoji = emojiFor(value);
          chip.textContent = emoji ? `${emoji} ${value}` : value;
          facts.append(chip);
        }
        card.querySelector(".room-owner").textContent = item.owner || "";
      }
      if (reveal) react(item);
      if (reveal)
        motion.play(
          $(".room-preview"),
          { opacity: [0.35, 1], transform: ["translateY(10px)", "none"] },
          { duration: 380 },
        );
      mapScene?.update(items, id);
      buildings?.update(items, id);
      if (loaded) {
        setMode(mode, false);
        mapScene.map.flyTo({
          center: item.location,
          zoom: 16.2,
          pitch: mode === "flat" ? 0 : 58,
          bearing: mode === "flat" ? 0 : -20,
          duration: reduced() ? 0 : 1200,
        });
      }
    };
    listen(rooms, "click", (event) => {
      const button = event.target.closest("[data-id]");
      if (button) select(button.dataset.id);
    });
    useEffect(() => {
      items = (this.listings ?? this.app.catalog.get() ?? []).filter((item) =>
        validLocation(item.location),
      );
      $(".count").textContent = `(${items.length})`;
      $(".market-total").textContent = new Intl.NumberFormat("mn-MN").format(
        items.length,
      );
      rooms.replaceChildren();
      for (const item of items) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.id = item.id;
        button.setAttribute("aria-pressed", String(item.id === selected));
        const title = document.createElement("strong");
        title.textContent = item.title;
        const meta = document.createElement("span");
        meta.textContent = `${item.district} · ${money(item.price)} / сар`;
        button.append(title, meta);
        rooms.append(button);
      }
      if (!items.length)
        rooms.textContent =
          "Байршилтай зар алга. Хайлтын нөхцөлөө өөрчилж үзээрэй.";
      if (!items.some((item) => item.id === selected)) {
        selected = undefined;
        $(".room-preview").hidden = true;
      }
      mapScene?.update(items, selected);
      buildings?.update(items, selected);
      const nextKey = items
        .map((item) => `${item.id}:${item.location.join(",")}`)
        .join("|");
      if (loaded && this.hasAttribute("embedded") && itemKey !== nextKey)
        mapScene.fit(items);
      itemKey = nextKey;
    });
    useEffect(() => {
      selected = this.selectedId;
      mapScene?.update(items, selected);
      buildings?.update(items, selected);
    });
    const setMode = (next, move = true) => {
      mode = next;
      for (const button of this.root.querySelectorAll("[data-mode]"))
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.mode === mode),
        );
      $(".building-legend").hidden = mode !== "city";
      if (!loaded) return;
      const map = mapScene.map;
      buildings?.setMode(mode === "city");
      map.resize();
      map.stop();
      map.setProjection({ type: "mercator" });
      if (move)
        map.flyTo({
          center: [106.917, 47.918],
          zoom: 15.5,
          pitch: mode === "city" ? 58 : 0,
          bearing: mode === "city" ? -20 : 0,
          duration: reduced() ? 0 : 1200,
        });
      map.setLayoutProperty(
        "hamtry-satellite",
        "visibility",
        mode === "flat" ? "visible" : "none",
      );
      mapTheme?.setSatellite(mode === "flat");
      map.setLayoutProperty(
        "buildings",
        "visibility",
        mode === "city" ? "visible" : "none",
      );
    };
    setMode("city", false);
    for (const button of this.root.querySelectorAll("[data-mode]"))
      listen(button, "click", () => {
        setMode(button.dataset.mode);
        say(
          button.dataset.mode === "flat"
            ? "Дагуулын зургаар жинхэнэ орчныг харж байна."
            : "3D хот руу буцлаа!",
          3800,
        );
      });
    this.focusListing = (id) => {
      pendingFocus = id;
      if (loaded) select(id);
    };
    onCleanup(() => {
      this.focusListing = undefined;
    });
    this.fit = (entries) => {
      if (loaded) {
        setMode(mode, false);
        mapScene.fit(entries);
      }
    };
    onCleanup(() => {
      this.fit = undefined;
    });
    const closePreview = () => {
      const preview = $(".room-preview");
      if (preview.hidden || previewClosing) return;
      previewClosing = true;
      photoRevision++;
      motion.play(
        preview,
        { opacity: [1, 0], transform: ["none", "translateY(6px)"] },
        {
          duration: 200,
          onComplete: () => {
            previewClosing = false;
            preview.hidden = true;
            releasePhoto();
            container.querySelector(`[data-id="${selected}"]`)?.focus();
          },
        },
      );
    };
    listen($(".close-preview"), "click", closePreview);
    listen(this.root, "keydown", (event) => {
      if (event.key === "Escape" && !$(".room-preview").hidden) closePreview();
    });
    const observer = new ResizeObserver(() => mapScene?.resize());
    observer.observe(container);
    let timer, errorTimer, satelliteTimer, loadRevision = 0;
    const clearLoadTimers = () => {
      clearTimeout(timer);
      clearTimeout(errorTimer);
    };
    const hideStatus = () => {
      clearLoadTimers();
      status.hidden = true;
    };
    const showStatus = (message, retry = false) => {
      status.hidden = false;
      status.textContent = message;
      if (retry) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.mapRetry = "";
        button.textContent = "Дахин ачаалах";
        status.append(button);
      }
    };
    const disposeMap = () => {
      loadRevision++;
      clearLoadTimers();
      clearTimeout(satelliteTimer);
      buildings?.dispose();
      buildings = undefined;
      servicePois?.dispose();
      servicePois = undefined;
      mapTheme?.dispose();
      mapTheme = undefined;
      mapScene?.dispose();
      mapScene = undefined;
      loaded = false;
    };
    onCleanup(() => {
      active = false;
      observer.disconnect();
      disposeMap();
    });
    const load = async () => {
      const revision = ++loadRevision;
      const current = () => active && revision === loadRevision;
      showStatus("Газрын зураг ачаалж байна…");
      timer = setTimeout(() => {
        if (current() && !loaded)
          showStatus("Газрын зураг удаан ачаалж байна. Зарын жагсаалтыг ашиглаж болно.", true);
      }, 12000);
      try {
        const { createApartmentMap, mapCss } = await import(
          "../apartment-map/map-renderer.js"
        );
        if (!current()) return;
        const mapSheet = new CSSStyleSheet();
        mapSheet.replaceSync(mapCss);
        this.root.adoptedStyleSheets = [mapSheet, sheet];
        mapScene = createApartmentMap(container, {
          style: "protomaps",
          zoom: 15.5,
          pitch: 58,
          bearing: -20,
          onSelect: select,
          onLocation() {},
          onReady: () => {
            if (!current()) return;
            const map = mapScene.map;
            // Газрын нэр, POI дүрсийг эрт харуулж, налуу камерт шошго барилгын ард далд орохгүй (дэлгэцэнд налуу бус) байлгана.
            for (const layer of map.getStyle().layers) {
              if (
                layer.type !== "symbol" ||
                !/^(pois|places_|address_label)/.test(layer.id)
              )
                continue;
              if (layer.id === "pois") map.setLayerZoomRange(layer.id, 14, 24);
              map.setLayoutProperty(
                layer.id,
                "text-pitch-alignment",
                "viewport",
              );
              if (layer.id === "pois")
                map.setLayoutProperty(
                  layer.id,
                  "icon-pitch-alignment",
                  "viewport",
                );
            }
            // 2D барилга зөвхөн алс харагдацад; ойрхон үед Hamtry-ийн 3D барилгын давхарга (listing-buildings) зурна.
            map.setLayerZoomRange("buildings", 0, 14);
            // Дагуулын зураг зөвхөн 2D горимд харагдана.
            map.addSource("hamtry-satellite", {
              type: "raster",
              tiles: [
                "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
              ],
              tileSize: 256,
              maxzoom: 19,
              attribution:
                'Imagery © <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community',
            });
            map.addLayer(
              {
                id: "hamtry-satellite",
                type: "raster",
                source: "hamtry-satellite",
                layout: { visibility: "none" },
                paint: { "raster-saturation": 0, "raster-fade-duration": 0 },
              },
              "roads_tunnels_other_casing",
            );
            // Цайвар/харанхуй өнгө, 3D шошго, гэрэл: горим солигдоход өөрөө шинэчлэгдэнэ.
            mapTheme = createMapTheme(map);
            // Эмнэлэг, эмийн сан, банк, шатахуун станцын тэмдэг: шошго, барилгын дээр харагдана.
            servicePois = createServicePois(map);
            buildings = createListingBuildings(map, this.root, select, {
              onLift: (id, meters) => mapScene?.setLift(id, meters),
            });
            buildings.update(items, selected);
            loaded = true;
            clearTimeout(timer);
            if (hasUsableBase(map)) hideStatus();
            else {
              timer = setTimeout(() => {
                if (!current()) return;
                if (hasUsableBase(map)) hideStatus();
                else showStatus("Газрын зураг ачаалагдсангүй. Зарын жагсаалтыг ашиглаж болно.", true);
              }, 3500);
            }
            // Successful content/idle events clear a transient warning; a failed
            // glyph or sprite request must not cover a usable basemap.
            const recover = () => {
              if (current() && loaded && hasUsableBase(map)) hideStatus();
            };
            map.on("idle", recover);
            map.on("sourcedata", (event) => {
              if (event.sourceId === "protomaps" && event.isSourceLoaded) recover();
              if (event.sourceId === "hamtry-satellite" && event.sourceDataType === "content" && event.isSourceLoaded)
                clearTimeout(satelliteTimer);
            });
            if (!selected)
              setTimeout(() => {
                if (current() && !selected)
                  say(
                    "Сайн уу, би Хам! Цэнхэр барилга дээр дарж зар үзээрэй.",
                    7000,
                  );
              }, 900);
            mapScene.update(items, selected);
            setMode(mode);
            if (pendingFocus) select(pendingFocus);
          },
          onError: (event) => {
            if (!current() || optionalMapError(event)) return;
            // Let map tile retries finish instead of showing a permanent error
            // for every cancelled, missing or delayed request.
            if (!loaded) return; // the initial load deadline handles startup
            if (mode === "flat" && event.sourceId === "hamtry-satellite") {
              clearTimeout(satelliteTimer);
              satelliteTimer = setTimeout(() => {
                if (!current() || !loaded || mode !== "flat") return;
                setMode("city", false);
                mapScene.map.easeTo({ pitch: 58, duration: reduced() ? 0 : 400 });
              }, 2500);
              return;
            }
            clearTimeout(errorTimer);
            errorTimer = setTimeout(() => {
              if (!current() || !loaded || !mapScene) return;
              if (!hasUsableBase(mapScene.map))
                showStatus("Газрын зургийн хэсэг ачаалагдсангүй. Зарын жагсаалтыг ашиглаж болно.", true);
            }, 2500);
          },
        });
        mapScene.update(items, selected);
      } catch {
        if (!current()) return;
        disposeMap();
        started = false;
        if (active)
          showStatus("Газрын зураг ачаалсангүй. Зарын жагсаалтыг ашиглаж болно.", true);
      }
    };
    let started = false;
    const start = () => {
      if (!active || started) return;
      started = true;
      const loading = load();
      const revision = loadRevision;
      void loading.finally(() => {
        if (revision === loadRevision && !mapScene) started = false;
      });
    };
    listen(status, "click", (event) => {
      if (!event.target.closest("[data-map-retry]")) return;
      pendingFocus = selected || pendingFocus;
      disposeMap();
      started = false;
      start();
    });
    const visibility = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      start();
      mapScene?.resize();
      if (loaded && !selected && items.length) mapScene.fit(items);
      if (mapScene) visibility.disconnect();
    });
    visibility.observe(this);
    let idle, fallback;
    const warm = () => {
      if (window.requestIdleCallback)
        idle = window.requestIdleCallback(start, { timeout: 2500 });
      else fallback = setTimeout(start, 600);
    };
    if (this.hasAttribute("embedded") && !navigator.connection?.saveData) {
      if (document.readyState === "complete") warm();
      else window.addEventListener("load", warm, { once: true });
    }
    onCleanup(() => {
      window.removeEventListener("load", warm);
      if (idle != null) window.cancelIdleCallback(idle);
      clearTimeout(fallback);
      visibility.disconnect();
    });
  }
}
