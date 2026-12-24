import assert from 'node:assert/strict'
import test from 'node:test'
import { LngLat } from 'maplibre-gl'
import { japanCamera } from '../src/japan.ts'
import { isRail, mapStyle } from '../src/mapStyle.ts'
import { departures, midpoint, type Train } from './update-data.ts'
import rail from '../src/rail.json' with { type: 'json' }
import readings from '../src/readings.json' with { type: 'json' }

test('national station groups and Toei service coverage', () => {
  const stations = new Map(rail.stations.map((s) => [s.id, s]))
  assert.equal(stations.size, rail.stations.length)
  assert.equal(stations.size, 9046)
  assert.equal(Object.keys(rail.services).length, 141)
  assert.equal(stations.get('003700')?.name, '新宿')
  assert.equal(stations.get('003766')?.name, '東京')
  assert.equal(stations.get('003785')?.name, '東京')
  for (const { id, lat, lon, lines } of stations.values()) {
    assert.match(id, /^\d{6}$/)
    assert.ok(lat > 24 && lat < 46 && lon > 122 && lon < 146)
    assert.ok(lines.length && lines.every((i) => rail.lines[i]))
  }
  for (const [code, services] of Object.entries(rail.services)) {
    for (const [index, counts] of Object.entries(services)) {
      assert.ok(stations.get(code)?.lines.includes(Number(index)))
      assert.equal(rail.lines[Number(index)][0], '東京都')
      assert.ok(counts.morning <= counts.weekday)
    }
  }
  for (const code of Object.keys(readings)) assert.ok(stations.has(code))
})

const route = 'odpt.Railway:Toei.Shinjuku'
function train(id: string, time: string, origin = 'a', previous?: string[]): Train {
  return {
    'owl:sameAs': id,
    'odpt:railway': route,
    'odpt:operator': 'odpt.Operator:Toei',
    'odpt:calendar': 'odpt.Calendar:Weekday',
    'odpt:originStation': [origin],
    'odpt:previousTrainTimetable': previous,
    'odpt:trainTimetableObject': [{ 'odpt:departureTime': time, 'odpt:departureStation': 'a' }],
  }
}

test('origin, continuation, weekday morning boundaries and weekend service', () => {
  const trips = [
    train('1', '07:00'),
    train('2', '08:59'),
    train('3', '09:00'),
    train('4', '07:20', 'elsewhere'),
    train('5', '08:30', 'a', ['other']),
  ]
  const counts = new Map([['a', { weekday: 0, morning: 0, saturday: 0, holiday: 0 }]])
  departures(trips, route, 'Weekday', counts)
  assert.deepEqual(counts.get('a'), { weekday: 3, morning: 2, saturday: 0, holiday: 0 })
  for (const t of trips) t['odpt:calendar'] = 'odpt.Calendar:SaturdayHoliday'
  departures(trips, route, 'SaturdayHoliday', counts)
  assert.deepEqual(counts.get('a'), { weekday: 3, morning: 2, saturday: 3, holiday: 3 })
})

test('reject missing, truncated, duplicate and mismatched timetable responses', () => {
  const trip = train('a', '07:30')
  for (const trips of [
    [],
    Array.from({ length: 1000 }, (_, i) => train(String(i), '07:30')),
    [trip, trip],
  ]) {
    assert.throws(() => departures(trips, route, 'Weekday', new Map()), /Invalid timetable/)
  }
  assert.throws(() => departures([trip], route, 'Holiday', new Map()), /Unexpected train/)
  assert.throws(() => departures([trip], route, 'Weekday', new Map()), /Unknown departure/)
})

test('platform center accounts for uneven spacing', () => {
  const [lon, lat] = midpoint([
    [130, 35],
    [131, 35],
    [134, 35],
  ])
  assert.ok(Math.abs(lon - 132) < 1e-10 && Math.abs(lat - 35) < 1e-10)
})

test('the Japan view covers every station and limits panning and zooming out', () => {
  const constrain = japanCamera(390, 606)
  for (const { lon, lat, name } of rail.stations) {
    const point = new LngLat(lon, lat)
    assert.deepEqual(constrain(point, 12).center, point, name)
  }
  for (const point of [new LngLat(129.07, 35.18), new LngLat(121.56, 25), new LngLat(142, 47)]) {
    assert.notDeepEqual(constrain(point, 12).center, point)
  }
  const overview = constrain(new LngLat(0, 0), 0)
  assert.ok(overview.zoom > 3)
  assert.deepEqual(overview, constrain(new LngLat(170, 70), -1))
})

test('station map keeps flat buildings, quiet streets and tracks above roads', () => {
  const layer = (id: string, source: string) => ({ id, source: 'openmaptiles', 'source-layer': source })
  const line = (id: string) => ({ ...layer(id, 'transportation'), type: 'line' as const })
  const symbol = (id: string, source: string) => ({
    ...layer(id, source),
    type: 'symbol' as const,
    layout: { 'text-field': '{name}' },
  })
  const { layers } = mapStyle({
    version: 8,
    sources: {},
    layers: [
      { ...layer('building-3d', 'building'), type: 'fill-extrusion' },
      symbol('poi_r20', 'poi'),
      symbol('airport', 'aerodrome_label'),
      line('tunnel_transit_rail'),
      line('road_major_rail_hatching'),
      line('road_service_track'),
      line('bridge_path_pedestrian'),
      line('road_minor_casing'),
      line('road_minor'),
      line('bridge_major_rail'),
      { ...layer('building', 'building'), type: 'fill', maxzoom: 14 },
      symbol('label_city', 'place'),
    ],
  })
  assert.deepEqual(layers.map((l) => l.id), [
    'road_minor',
    'building',
    'tunnel_transit_rail',
    'bridge_major_rail',
    'label_city',
  ])
  assert.equal(layers[0].minzoom, 14)
  assert.equal(layers[1].maxzoom, undefined)
  assert.equal(layers.filter(isRail).length, 2)
})
