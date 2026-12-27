import { text } from "../../shared/dom.js";
import { listen, onCleanup, required, untrack, useEffect } from "@hamtry/library";
import { request } from "../../shared/http/client.js";

export function setupCatalog(root, toast) {
  const { state } = root;
  let active = true, searchRevision = 0;
  onCleanup(() => { active = false; });
  const catalogError = required(".catalog-error", root);
  let searchRequest, failedCursor;
  onCleanup(() => searchRequest?.abort());
  listen(required("button", catalogError), "click", () => {
    if (!state.backend.get()) {
      location.reload();
      return;
    }
    void fetchCatalog(failedCursor);
  });
  const fetchCatalog = async (cursor = null) => {
    const revision = ++searchRevision,
      filter = state.filters.get(),
      route = state.route.get();
    const kind = ["rooms", "roommates"].includes(route.page)
      ? route.page
      : state.kind.get();
    const labels = {
      "Тамхи татдаггүй": "non_smoking",
      "Амьтан зөвшөөрнө": "pet_friendly",
      Тавилгатай: "furnished",
      "Wi-Fi": "wifi",
      Цэвэрч: "tidy",
      "Гэрээс ажилладаг": "work_from_home",
    };
    searchRequest?.abort();
    searchRequest = new AbortController();
    catalogError.hidden = true;
    const query = new URLSearchParams({
      kind,
      limit: route.page === "map" ? "100" : "24",
    });
    if (kind !== "roommates" && filter.district !== "all")
      query.set("district", filter.district);
    if (filter.maxPrice) query.set("maxPrice", filter.maxPrice);
    if (filter.query) query.set("q", filter.query);
    if (filter.conditions.length)
      query.set(
        "conditions",
        filter.conditions.map((label) => labels[label]).join(","),
      );
    if (cursor) query.set("cursor", cursor);
    state.loading.set(true);
    try {
      const result = await request(`/api/v1/listings?${query}`, {
        signal: searchRequest.signal,
      });
      if (!active || revision !== searchRevision) return;
      state.catalog.set(
        cursor
          ? [...(state.catalog.get() || []), ...result.data]
          : result.data,
      );
      state.nextCursor.set(result.pagination.nextCursor);
    } catch (error) {
      if (
        active &&
        revision === searchRevision &&
        error.name !== "AbortError"
      ) {
        failedCursor = cursor;
        text(catalogError, "p", error.message);
        catalogError.hidden = false;
      }
    } finally {
      if (active && revision === searchRevision && !searchRequest.signal.aborted) state.loading.set(false);
    }
  };
  useEffect(() => {
    if (!state.backend.get()) return;
    const route = state.route.get();
    if (!["rooms", "roommates", "map", "list", "discover"].includes(route.page)) {
      state.loading.set(false);
      return;
    }
    state.filters.get();
    state.kind.get();
    // Эхний хүсэлт болон шүүлтүүрийн саатлын хооронд хоосон төлөв бүү харуул.
    state.loading.set(true);
    const timer = setTimeout(() => void fetchCatalog(),
      untrack(() => state.catalog.get()) ? 80 : 0,
    );
    onCleanup(() => {
      clearTimeout(timer);
      searchRequest?.abort();
    });
  });
  useEffect(() => {
    const route = state.route.get();
    if (!state.backend.get() || route.page !== "detail") return;
    const account = state.user.get()?.id;
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    const { signal } = controller;
    void request(`/api/v1/listings/${encodeURIComponent(route.id)}`, { signal })
      .catch(async (error) => {
        if (error.status !== 404) throw error;
        const { data } = await request("/api/v1/me/listings", { signal }).catch((privateError) => {
          throw privateError.status === 401 ? error : privateError;
        });
        const owned = data.find((item) => item.id === route.id);
        if (!owned) throw error;
        return { data: owned };
      })
      .then((result) => {
        if (!active || signal.aborted || state.user.get()?.id !== account) return;
        state.detailError.set(null);
        state.detail.set(result.data);
        const viewer = state.user.get();
        if (
          viewer &&
          viewer.id !== result.data.ownerId &&
          result.data.kind === "rooms" &&
          result.data.status === "published"
        )
          void request(
            `/api/v1/listings/${encodeURIComponent(route.id)}/views`,
            { method: "POST", signal: controller.signal },
          ).catch(() => {});
        if (result.data.kind === "roommates") {
          if (root.previousPage === "rooms") root.previousPage = "roommates";
          state.kind.set("roommates");
        }
      })
      .catch((error) => {
        if (active && !controller.signal.aborted)
          state.detailError.set(route.id);
        if (active && error.status !== 404 && error.name !== "AbortError")
          toast(error.message);
      });
  });
  listen(required(".load-more", root), "click", () => {
    if (!state.loading.get()) void fetchCatalog(state.nextCursor.get());
  });
  useEffect(() => {
    required(".load-more", root).hidden = !state.nextCursor.get();
    required(".load-more", root).disabled = state.loading.get();
  });
  return { catalogError, fetchCatalog };
}
