// Missing basemap imagery makes the map unusable; a single label/icon failure does not.
export function optionalMapError(event) {
  const message = String(event?.error?.message || event?.message || '')
  return !event?.sourceId && /glyph|sprite|style.?image|fontstack/i.test(message)
}

export function hasUsableBase(map) {
  if (!map?.getSource('protomaps')) return false
  try {
    // An idle source may still have failed tiles. Check actual decoded vector features.
    return ['roads', 'buildings', 'landuse', 'places'].some(sourceLayer =>
      map.querySourceFeatures('protomaps', { sourceLayer }).length > 0)
  } catch {
    return false
  }
}
