import { text } from "../../shared/dom.js";
import { listen, onCleanup, required, untrack, useEffect } from "@hamtry/library";
import { catalogQuery } from "../search/model.js";
import { request } from "../../shared/http/client.js";

export function setupCatalog(root, toast) {
  const { state } = root;
  let active = true, searchRevision = 0;
  const filtersFor = route => route.page === "map" ? state.mapFilters.get() : state.filters.get();
  const snapshots = new Map();
  const invalidateCatalog = () => { snapshots.clear(); searchRevision++; searchRequest?.abort(); state.loading.set(false); };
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
    const revision = ++searchRevision;
    const key = catalogQuery(state.route.get(), filtersFor(state.route.get()), state.kind.get());
    const query = new URLSearchParams(key);
    searchRequest?.abort();
    searchRequest = new AbortController();
    const signal = searchRequest.signal;
    catalogError.hidden = true;
    if (cursor) query.set("cursor", cursor);
    state.loading.set(true);
    try {
      const result = await request(`/api/v1/listings?${query}`, {
        signal,
      });
      if (!active || signal.aborted || revision !== searchRevision) return;
      const items = cursor && state.catalogKey.get() === key
        ? [...(state.catalog.get() || []), ...result.data] : result.data;
      const next = result.pagination.nextCursor;
      state.catalog.set(items);
      state.catalogKey.set(key);
      state.nextCursor.set(next);
      snapshots.delete(key);
      snapshots.set(key, { items, next, expires: Date.now() + 60000 });
      if (snapshots.size > 12) snapshots.delete(snapshots.keys().next().value);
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
      if (active && revision === searchRevision && !signal.aborted) state.loading.set(false);
    }
  };
  useEffect(() => {
    searchRevision++;
    searchRequest?.abort();
    if (!state.backend.get()) return;
    const route = state.route.get();
    if (!["rooms", "roommates", "map", "list", "discover"].includes(route.page)) {
      state.loading.set(false);
      return;
    }
    const key = catalogQuery(route, filtersFor(route), state.kind.get());
    const cached = snapshots.get(key);
    failedCursor = null;
    catalogError.hidden = true;
    if (cached && cached.expires > Date.now()) {
      state.catalog.set(cached.items);
      state.catalogKey.set(key);
      state.nextCursor.set(cached.next);
      state.loading.set(false);
      return;
    }
    // Never display a previous query's partial result as the new query.
    state.nextCursor.set(null);
    state.loading.set(true);
    const timer = setTimeout(() => void fetchCatalog(),
      untrack(() => state.catalog.get()) ? 80 : 0,
    );
    onCleanup(() => {
      clearTimeout(timer);
      searchRevision++;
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
  return { catalogError, fetchCatalog, invalidateCatalog };
}
