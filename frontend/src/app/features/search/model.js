// Browser-оос хамааралгүй хайлтын дүрэм. Тест нь зөвхөн бодит filter/route behavior шалгана.
export const initialFilters = {
  district: "all",
  maxPrice: 0,
  query: "",
  pets: false,
  conditions: [],
};
export function findListings(items, filters, kind, saved = null) {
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
  const labels = {
    "Тамхи татдаггүй": "non_smoking", "Амьтан зөвшөөрнө": "pet_friendly",
    Тавилгатай: "furnished", "Wi-Fi": "wifi", Цэвэрч: "tidy", "Гэрээс ажилладаг": "work_from_home",
  };
  const query = new URLSearchParams({ kind, limit: route.page === "map" ? "100" : "24" });
  if (kind !== "roommates" && filter.district !== "all") query.set("district", filter.district);
  if (filter.maxPrice) query.set("maxPrice", filter.maxPrice);
  if (filter.query) query.set("q", filter.query);
  const conditions = [...new Set([...filter.conditions, ...(filter.pets ? ["Амьтан зөвшөөрнө"] : [])])]
    .map(label => labels[label]).filter(Boolean).sort();
  if (conditions.length) query.set("conditions", conditions.join(","));
  return query.toString();
}
