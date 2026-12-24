import rail from './rail.json'
import readings from './readings.json'

export type Position = { lat: number; lon: number }
type Service = { weekday: number; morning: number; saturday: number; holiday: number }
type Line = { operator: string; name: string; color: string; service?: Service }
export type Station = Position & {
  id: string
  name: string
  label: string
  kana: string
  lines: Line[]
  hasStarts: boolean
}

export const timetableUpdated = rail.updated
const services: Record<string, Record<string, Service>> = rail.services
const aliases: Record<string, string[]> = readings
const companies: Record<string, string> = {
  東京都: '都営',
  東京地下鉄: '東京メトロ',
  東日本旅客鉄道: 'JR東日本',
  東海旅客鉄道: 'JR東海',
  西日本旅客鉄道: 'JR西日本',
  北海道旅客鉄道: 'JR北海道',
  九州旅客鉄道: 'JR九州',
  四国旅客鉄道: 'JR四国',
}
const colors: Record<string, string> = {
  浅草線: '#ff535f',
  三田線: '#0067b0',
  大江戸線: '#cf3366',
  新宿線: '#88a226',
  山手線: '#7caf32',
  中央線: '#ef7020',
  丸ノ内線: '#e60012',
  銀座線: '#f39700',
}
const lines = rail.lines.map(([company, route]) => {
  const operator = companies[company] ?? company
  const name = route.replace(/^\d+号線(?=.+線$)/, '')
  return { operator, name, color: colors[name] ?? '#647d91' }
})

export const stations = new Map<string, Station>()
const legacy = new Map<string, Station>()
for (const row of rail.stations) {
  const routes = row.lines.map((index) => ({ ...lines[index], service: services[row.id]?.[index] }))
  const [alias, kana] = aliases[row.id] ?? []
  const station: Station = {
    ...row,
    label: row.name.endsWith('駅') ? row.name : row.name + '駅',
    kana: kana ?? '',
    lines: routes,
    hasStarts: routes.some(({ service: s }) => s && s.weekday + s.saturday + s.holiday > 0),
  }
  stations.set(row.id, station)
  if (alias) legacy.set(alias, station)
}
// Links created before the nationwide dataset used the station name alone.
export function findStation(key: string) {
  return stations.get(key) ?? legacy.get(key)
}
function normalize(text: string) {
  return text
    .normalize('NFKC')
    .trim()
    .replace(/駅$/, '')
    .replace(/[ケヶ]/g, 'が')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
}
const searchIndex = Array.from(stations.values(), (station) => ({
  station,
  name: normalize(station.name),
})).sort((a, b) => b.station.lines.length - a.station.lines.length)
export function suggestions(query: string, exclude?: Station) {
  const q = normalize(query)
  const exact: Station[] = [],
    prefix: Station[] = [],
    partial: Station[] = []
  for (const { station, name } of searchIndex) {
    if (station === exclude) continue
    const kana = station.kana
    if (q && (name === q || kana === q)) exact.push(station)
    else if (name.startsWith(q) || kana.startsWith(q)) prefix.push(station)
    else if (name.includes(q) || kana.includes(q)) partial.push(station)
  }
  return [...exact, ...prefix, ...partial].slice(0, 60)
}
