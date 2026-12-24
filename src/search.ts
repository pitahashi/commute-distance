import { stations, type Station, type Position } from './stations'

export type Search = {
  origin: Station
  destination: Station | null
  radius: number
  pair: boolean
  starts: boolean
}
export function parseSearch(hash = ''): Search {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const origin = stations.get(params.get('from') ?? '') ?? stations.get('新宿')!
  const pair = params.get('mode') === 'pair'
  const destination = stations.get(params.get('to') ?? '')
  const km = Number(params.get('km'))
  return {
    origin,
    pair,
    destination: pair && destination && destination !== origin ? destination : null,
    radius: km >= 0.5 && km <= 20 ? Math.round(km * 2) / 2 : 5,
    starts: params.get('starts') === '1',
  }
}

export function shareLink({ origin, destination, pair, radius, starts }: Search) {
  const hash = new URLSearchParams({
    from: origin.name,
    km: String(radius),
    mode: pair ? 'pair' : 'range',
    to: pair ? (destination?.name ?? '') : '',
    starts: String(+starts),
  })
  return (location.protocol === 'file:' ? '' : location.origin + location.pathname) + '#' + hash
}

export const rad = Math.PI / 180
export function distance(a: Position, b: Position) {
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h))
}
