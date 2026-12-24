import type { Station, Position } from './stations'

export type Search = {
  origin: Station
  destination: Station | null
  radius: number
  pair: boolean
  starts: boolean
}

export const earthKm = 6371.0088
export const rad = Math.PI / 180
export function distance(a: Position, b: Position) {
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2
  return 2 * earthKm * Math.asin(Math.sqrt(h))
}
