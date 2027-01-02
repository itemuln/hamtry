import { conditionsFor, conditionOptions } from './options.js'
// Browser-оос хамааралгүй хайлтын дүрэм. Тест нь зөвхөн бодит filter/route behavior шалгана.
export const initialFilters = {
  district: "all",
  maxPrice: 0,
  query: "",
  pets: false,
  conditions: [],
};
export function filtersForKind(filters, kind) {
  if (!kind) return filters
  const valid = conditionsFor(kind).map(([label]) => label)
  return { ...filters, pets: kind === 'rooms' && filters.pets,
    conditions: [...new Set(filters.conditions || [])].filter(label => valid.includes(label)) }
}

export function findListings(items, filters, kind, saved = null) {
  filters = filtersForKind(filters, kind)
  const words = filters.query
    .trim()
    .toLocaleLowerCase("mn")
    .split(/\s+/)
    .filter(Boolean);
  return items.filter(
    (item) =>
      (!kind || item.kind === kind) &&
      (!saved || saved.includes(item.id)) &&
      (filters.district === "all" || item.district === filters.district) &&
      (!filters.maxPrice || item.price <= filters.maxPrice) &&
      (!filters.pets || item.pets) &&
      (filters.conditions || []).every((condition) =>
        condition === "Амьтан зөвшөөрнө" ?
          item.pets
        : item.traits.includes(condition),
      ) &&
      words.every((word) =>
        `${item.title} ${item.district} ${item.area} ${item.traits.join(" ")}`
          .toLocaleLowerCase("mn")
          .includes(word),
      ),
  );
}

// The server query identifies which catalog snapshot can be shown.
export function catalogQuery(route, filter, fallbackKind) {
  const kind = ["map", "list"].includes(route.page) ? "rooms" : ["rooms", "roommates"].includes(route.page) ? route.page : fallbackKind;
  filter = filtersForKind(filter, kind)
  const labels = Object.fromEntries(conditionOptions.map(([label, , code]) => [label, code]))
  const query = new URLSearchParams({ kind, limit: route.page === "map" ? "100" : "24" });
  if (kind !== "roommates" && filter.district !== "all") query.set("district", filter.district);
  if (filter.maxPrice) query.set("maxPrice", filter.maxPrice);
  if (filter.query) query.set("q", filter.query);
  const conditions = [...new Set([...filter.conditions, ...(filter.pets ? ["Амьтан зөвшөөрнө"] : [])])]
    .map(label => labels[label]).filter(Boolean).sort();
  if (conditions.length) query.set("conditions", conditions.join(","));
  return query.toString();
}
