export function toListing(item, user) {
  if (item.remote) return item;
  return {
    ...item,
    kind: "rooms",
    image: item.cover || "",
    imageAlt: item.cover ? "Таны байрны эхний өрөөний зураг" : "",
    area: item.area || "",
    size: item.size || "",
    available: item.available?.replaceAll("-", ".") || "Тохиролцоно",
    owner: user?.name || "Та",
    traits: item.traits || [],
    pets: item.conditionCodes?.includes("pet_friendly") || false,
  };
}
