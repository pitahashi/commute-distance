import { LngLat } from 'maplibre-gl'
import type { Polygon } from 'geojson'

// Offshore display limits, not administrative borders. Each row is latitude, west, east.
// Keep the Ryukyus and Ogasawara visible while masking neighboring land across the straits.
const limits = [
  [20, 134, 154.5],
  [23.5, 122.5, 154.5],
  [25.5, 122.5, 154.5],
  [29, 127.5, 151],
  [32, 127.5, 147],
  [33.7, 128, 146],
  [34.85, 129.2, 146],
  [35.2, 130.8, 146],
  [37, 132, 146],
  [40, 135, 146],
  [43, 137, 146.5],
  [44.5, 138, 148.5],
  [45.85, 139.5, 149.5],
]

const coast = [
  ...limits.map(([lat, west]) => [west, lat]),
  ...limits.map(([lat, , east]) => [east, lat]).reverse(),
]
export const outsideJapan: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [-180, -85],
      [180, -85],
      [180, 85],
      [-180, 85],
      [-180, -85],
    ],
    [...coast, coast[0]],
  ],
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

// A rectangular maxBounds crops long station pairs on tall phones or wide screens.
// Limit the center instead, narrowing the available pan range at national scale.
export function japanCamera(width: number, height: number) {
  // At zoom 0 all stations span under 26 x 35 px. Reserve the pair's pin padding.
  const scale = Math.min(width / 48, height / 48, (width - 140) / 26, (height - 160) / 35)
  const minZoom = Math.log2(Math.max(2, scale))
  return (center: LngLat, requested: number) => {
    const zoom = clamp(requested, minZoom, 18)
    const travel = Math.min(1, (zoom - minZoom) / 1.5)
    const lat = clamp(center.lat, 36.5 - 12.5 * travel, 36.5 + 9.2 * travel)
    const i = limits.findIndex(([north]) => north >= lat)
    const [south, w1, e1] = limits[i - 1]
    const [north, w2, e2] = limits[i]
    const f = (lat - south) / (north - south)
    const west = w1 + f * (w2 - w1)
    const east = e1 + f * (e2 - e1)
    const lng = clamp(center.lng, 137 + (west - 137) * travel, 137 + (east - 137) * travel)
    return { center: new LngLat(lng, lat), zoom }
  }
}
