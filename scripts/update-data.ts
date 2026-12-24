import { createHash } from 'node:crypto'
import { writeFile, rename } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'

const mlit = 'https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip'
const odpt = 'https://api-public.odpt.org/api/v4/odpt:'
const routes = {
  Arakawa: '荒川線',
  Asakusa: '1号線浅草線',
  Mita: '6号線三田線',
  NipporiToneri: '日暮里・舎人ライナー',
  Oedo: '12号線大江戸線',
  Shinjuku: '10号線新宿線',
}

async function download(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(75_000) })
  if (!response.ok) throw new Error(url + ' returned HTTP ' + response.status)
  return response
}

type Point = [number, number]
type Feature = {
  properties: {
    N02_005g: string
    N02_005c: string
    N02_004: string
    N02_003: string
    N02_005: string
  }
  geometry: { type: string; coordinates: Point[] }
}
type Lookup = Map<string, { id: string; index: number }>

// Weight each platform segment by its length in local coordinates.
export function midpoint(points: Point[]): Point {
  const scale = Math.cos((points[0][1] * Math.PI) / 180)
  let lon = 0,
    lat = 0,
    length = 0
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [x2, y2] = points[i]
    const weight = Math.hypot((x2 - x) * scale, y2 - y)
    lon += ((x + x2) / 2) * weight
    lat += ((y + y2) / 2) * weight
    length += weight
  }
  return length ? [lon / length, lat / length] : points[0]
}

function mean(points: Point[]): Point {
  const average = (i: number) =>
    Number((points.reduce((sum, p) => sum + p[i], 0) / points.length).toFixed(6))
  return [average(0), average(1)]
}

async function readStations() {
  const archive = await (await download(mlit)).bytes()
  if (
    createHash('sha256').update(archive).digest('hex') !==
    'aaf76af133b2e771e538fabc4646d2e443dc1d5a67b221382a28d744e706cc9f'
  ) {
    throw new Error('N02-25 archive changed, verify the new release before importing')
  }
  const file = 'N02-25_GML/UTF-8/N02-25_Station.geojson'
  const zip = unzipSync(archive, { filter: (entry) => entry.name === file })
  const { features }: { features: Feature[] } = JSON.parse(strFromU8(zip[file]))
  const groups = new Map<
    string,
    { name: string; parts: Map<string, Point[]>; lines: Set<number> }
  >()
  const lines: [string, string][] = []
  const lineIds = new Map<string, number>()
  const lookup: Lookup = new Map()
  for (const { properties: p, geometry } of features) {
    const { N02_005g: id, N02_005c: code, N02_004: operator, N02_003: line, N02_005: name } = p
    const group = groups.get(id) ?? {
      name,
      parts: new Map<string, Point[]>(),
      lines: new Set<number>(),
    }
    if (group.name !== name || geometry.type !== 'LineString')
      throw new Error('Invalid station ' + id)
    const key = operator + ':' + line
    if (!lineIds.has(key)) lineIds.set(key, lines.push([operator, line]) - 1)
    const index = lineIds.get(key)!
    const part = code + ':' + index
    const points = group.parts.get(part) ?? []
    points.push(midpoint(geometry.coordinates))
    group.parts.set(part, points)
    group.lines.add(index)
    groups.set(id, group)
    if (operator === '東京都') {
      const station = line + ':' + name
      const previous = lookup.get(station)
      if (previous && (previous.id !== id || previous.index !== index))
        throw new Error('Ambiguous station ' + station)
      lookup.set(station, { id, index })
    }
  }
  const stations = Array.from(groups, ([id, group]) => {
    const [lon, lat] = mean(Array.from(group.parts.values(), mean))
    return { id, name: group.name, lon, lat, lines: [...group.lines].sort((a, b) => a - b) }
  }).sort((a, b) => Number(a.id) - Number(b.id))
  return { stations, lines, lookup }
}

type Railway = {
  'owl:sameAs': string
  'odpt:stationOrder': { 'odpt:station': string; 'odpt:stationTitle': { ja: string } }[]
}
export type Train = {
  'owl:sameAs': string
  'odpt:operator': string
  'odpt:railway': string
  'odpt:calendar': string
  'odpt:originStation'?: string[]
  'odpt:previousTrainTimetable'?: string[]
  'odpt:trainTimetableObject': { 'odpt:departureStation'?: string; 'odpt:departureTime'?: string }[]
}
type Totals = { weekday: number; morning: number; saturday: number; holiday: number }
export function departures(
  trains: Train[],
  route: string,
  calendar: string,
  counts: Map<string, Totals>,
) {
  // A full ODPT page may be truncated. Never publish a partial timetable.
  if (
    !trains.length ||
    trains.length >= 1000 ||
    new Set(trains.map((t) => t['owl:sameAs'])).size !== trains.length
  ) {
    throw new Error('Invalid timetable size or duplicates for ' + route + ' ' + calendar)
  }
  for (const train of trains) {
    if (
      !train['owl:sameAs'] ||
      train['odpt:operator'] !== 'odpt.Operator:Toei' ||
      train['odpt:railway'] !== route ||
      train['odpt:calendar'] !== 'odpt.Calendar:' + calendar
    )
      throw new Error('Unexpected train ' + train['owl:sameAs'])
    const { 'odpt:departureStation': station, 'odpt:departureTime': time } =
      train['odpt:trainTimetableObject'][0]
    // Through trains may first appear here while originating on another line.
    if (
      !station ||
      !time ||
      !train['odpt:originStation']?.includes(station) ||
      train['odpt:previousTrainTimetable']?.length
    )
      continue
    const totals = counts.get(station)
    if (!totals) throw new Error('Unknown departure station ' + station)
    if (calendar === 'Weekday') {
      totals.weekday++
      if (time >= '07:00' && time < '09:00') totals.morning++
    }
    if (calendar === 'Saturday' || calendar === 'SaturdayHoliday') totals.saturday++
    if (calendar === 'Holiday' || calendar === 'SaturdayHoliday') totals.holiday++
  }
}

async function readServices(lookup: Lookup) {
  const railways: Railway[] = await (await download(odpt + 'Railway')).json()
  const services: Record<string, Record<number, Totals>> = {}
  for (const [key, line] of Object.entries(routes)) {
    const route = 'odpt.Railway:Toei.' + key
    const order = railways.find((r) => r['owl:sameAs'] === route)?.['odpt:stationOrder']
    if (!order?.length) throw new Error('Missing route ' + route)
    const counts = new Map(
      order.map((s) => [s['odpt:station'], { weekday: 0, morning: 0, saturday: 0, holiday: 0 }]),
    )
    const calendars =
      key === 'Arakawa' ? ['Weekday', 'Saturday', 'Holiday'] : ['Weekday', 'SaturdayHoliday']
    for (const calendar of calendars) {
      const url =
        odpt + 'TrainTimetable?odpt:railway=' + route + '&odpt:calendar=odpt.Calendar:' + calendar
      const trains: Train[] = await (await download(url)).json()
      departures(trains, route, calendar, counts)
    }
    for (const stop of order) {
      const station = line + ':' + stop['odpt:stationTitle'].ja
      const match = lookup.get(station)
      if (!match) throw new Error('Unmatched Toei station ' + station)
      const { id, index } = match
      services[id] ??= {}
      services[id][index] = counts.get(stop['odpt:station'])!
    }
    console.log(line, counts.size)
  }
  if (
    Object.values(services).reduce((sum, row) => sum + Object.keys(row).length, 0) !== lookup.size
  )
    throw new Error('Unmatched Toei stations')
  return services
}

if (import.meta.main) {
  const { stations, lines, lookup } = await readStations()
  const services = await readServices(lookup)
  const updated = new Date().toISOString().slice(0, 10)
  const data = JSON.stringify({ updated, lines, services, stations }).replaceAll(
    '{"id":',
    '\n{"id":',
  )
  const target = new URL('../src/rail.json', import.meta.url)
  const temp = new URL('./rail.json.tmp', target)
  await writeFile(temp, data + '\n')
  await rename(temp, target)
  console.log(stations.length, 'station groups,', Object.keys(services).length, 'with Toei service')
}
