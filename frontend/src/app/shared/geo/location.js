// MapLibre-ийн Mercator зурагт тохирох [уртраг, өргөрөг]. Хоосон input-ийг 0 гэж үзэхгүй.
export const validLocation = (point) =>
  Array.isArray(point) &&
  point.length === 2 &&
  point.every(Number.isFinite) &&
  Math.abs(point[0]) <= 180 &&
  Math.abs(point[1]) <= 85;

// Public listing coordinates are [longitude, latitude]; Google Maps expects latitude, longitude.
export function streetViewUrl(point) {
  if (!validLocation(point)) return null;
  const url = new URL("https://www.google.com/maps/@");
  url.search = new URLSearchParams({
    api: "1",
    map_action: "pano",
    viewpoint: [point[1], point[0]].join(","),
  }).toString();
  return url.href;
}
