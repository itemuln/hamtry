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
