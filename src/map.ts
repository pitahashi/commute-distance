import {
  LngLatBounds,
  Map,
  Marker,
  ScaleControl,
  setWorkerUrl,
  getVersion,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl'
import type { FeatureCollection, Feature, LineString, Polygon, Point } from 'geojson'
import { stations, type Station } from './stations'
import { icons } from './Icon'
import { japanCamera, outsideJapan } from './japan'
import { distance, rad, earthKm, type Search } from './search'

export type Layers = { rails: boolean; names: boolean; places: boolean }
type Coordinate = [number, number]
const point = (s: Station): Coordinate => [s.lon, s.lat]
const green = '#008867'
const water = '#c7e2f2'

// Sample a spherical circle in geographic coordinates before Mercator projection.
function boundary(s: Station, km: number, bearing: number): Coordinate {
  const a = s.lat * rad,
    d = km / earthKm
  const b = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(bearing))
  const dl = Math.atan2(
    Math.sin(bearing) * Math.sin(d) * Math.cos(a),
    Math.cos(d) - Math.sin(a) * Math.sin(b),
  )
  return [s.lon + dl / rad, b / rad]
}

function stationData(): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: Array.from(stations.values(), (s) => ({
      type: 'Feature',
      id: Number(s.id),
      geometry: { type: 'Point', coordinates: point(s) },
      properties: { code: s.id, name: s.name, rank: -s.lines.length },
    })),
  }
}

function localize(style: StyleSpecification) {
  style['font-faces'] = {
    'Zen Kaku Gothic New': '/zen-kaku-gothic-new-400.woff2',
    'Zen Kaku Gothic New Bold': '/zen-kaku-gothic-new-700.woff2',
  }
  // Hide highway shields and duplicate transit labels on the Liberty basemap.
  style.layers = style.layers.filter(
    (layer) => !layer.id.includes('shield') && layer.id !== 'poi_transit',
  )
  for (const layer of style.layers) {
    if (layer.type === 'fill' && layer.id === 'water' && layer.paint)
      layer.paint['fill-color'] = water
    if (layer.type === 'line' && layer['source-layer'] === 'transportation' && layer.paint) {
      if (layer.id.endsWith('_rail')) {
        layer.paint['line-color'] = '#657787'
        layer.paint['line-width'] = ['interpolate', ['linear'], ['zoom'], 9, 0.7, 13, 1.8, 18, 3]
        if (layer.id.startsWith('tunnel')) layer.paint['line-dasharray'] = [3, 2]
      } else if (!layer.id.includes('rail') && layer.paint['line-opacity'] === undefined) {
        layer.paint['line-opacity'] = ['interpolate', ['linear'], ['zoom'], 12, 0.45, 15, 1]
      }
    }
    if (layer.type !== 'symbol' || !layer.layout?.['text-field']) continue
    layer.layout['text-font'] = ['Zen Kaku Gothic New']
    // Liberty also marks cities and towns with circles at low zoom.
    if (layer['source-layer'] === 'water_name') layer.minzoom = Math.max(8, layer.minzoom ?? 0)
    if (layer.id.startsWith('label_')) delete layer.layout['icon-image']
    if (JSON.stringify(layer.layout['text-field']).includes('name:nonlatin')) {
      layer.layout['text-field'] = [
        'coalesce',
        ['get', 'name:ja'],
        ['get', 'name'],
        ['get', 'name:latin'],
      ]
    }
  }
  return style
}

function stationPin(className: string, select: () => void) {
  const element = document.createElement('button')
  element.className = 'station-pin ' + className
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', icons.pin[1])
  const train = path.cloneNode() as SVGPathElement
  train.setAttribute('d', icons.train.join(' '))
  train.setAttribute('transform', 'translate(6 5) scale(.5)')
  svg.append(path, train)
  element.append(svg, document.createElement('span'))
  element.onclick = (e) => {
    e.stopPropagation()
    select()
  }
  return new Marker({ element, anchor: 'bottom' })
}

export function createMap(
  container: HTMLDivElement,
  initial: Search,
  initialLayers: Layers,
  onStation: (station: Station) => void,
  onRadius: (km: number) => void,
  report: (message: string) => void,
) {
  setWorkerUrl('/maplibre-gl-worker.mjs?v=' + getVersion())
  let state = initial,
    layers = initialLayers,
    ready = false
  const map = new Map({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    transformStyle: (_previous, style) => localize(style),
    center: point(state.origin),
    zoom: 12,
    transformConstrain: japanCamera(container.clientWidth, container.clientHeight),
    minZoom: 1,
    maxZoom: 18,
    dragRotate: false,
    touchPitch: false,
    maxPitch: 0,
    renderWorldCopies: false,
    attributionControl: { compact: false },
    locale: { 'Map.Title': '通勤範囲と駅の位置' },
  })
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  map.addControl(new ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left')
  const origin = stationPin('origin-pin', () => onStation(state.origin))
  const destination = stationPin('destination-pin', () => {
    if (state.destination) onStation(state.destination)
  })
  const label = document.createElement('div')
  label.className = 'map-distance'
  const caption = new Marker({ element: label })
  const knob = document.createElement('div')
  knob.className = 'radius-handle'
  knob.setAttribute('aria-label', '半径を調整')
  const handle = new Marker({ element: knob, draggable: true })
  let dragging = false
  handle.on('dragstart', () => {
    dragging = true
  })
  handle.on('drag', () => {
    const p = handle.getLngLat()
    const km = distance(state.origin, { lat: p.lat, lon: p.lng })
    const radius = Math.min(20, Math.max(0.5, Math.round(km * 2) / 2))
    if (radius !== state.radius) onRadius(radius)
  })
  handle.on('dragend', () => {
    dragging = false
    spaceMarkers()
    handle.setLngLat(boundary(state.origin, state.radius, Math.PI / 2))
  })

  function fit() {
    const { origin: s, destination: d, pair, radius } = state
    if (pair && d) {
      // Passing a westbound trip as ordered corners would cross the antimeridian.
      const bounds = new LngLatBounds().extend(point(s)).extend(point(d))
      map.fitBounds(bounds, {
        padding: { left: 70, right: 70, top: 90, bottom: 70 },
        maxZoom: 16,
        duration: 0,
      })
    } else {
      const km = pair ? 5 : radius
      const margin = Math.max(26, Math.min(container.clientWidth, container.clientHeight) * 0.075)
      map.fitBounds(
        [
          [boundary(s, km, -Math.PI / 2)[0], boundary(s, km, Math.PI)[1]],
          [boundary(s, km, Math.PI / 2)[0], boundary(s, km, 0)[1]],
        ],
        { padding: margin, duration: 0 },
      )
    }
  }

  function placePin(pin: Marker, station: Station) {
    pin.getElement().querySelector('span')!.textContent = station.label
    pin.setLngLat(point(station))
    if (!pin.getElement().isConnected) pin.addTo(map)
  }

  // Keep the nationwide GeoJSON source static while dragging the radius.
  let active = new Set<number>()
  let hidden = ''
  function highlight() {
    const { origin, destination, pair, radius, starts } = state
    const end = pair ? (destination?.id ?? '') : ''
    if (hidden !== origin.id + end) {
      hidden = origin.id + end
      for (const layer of ['station-dots', 'station-names']) {
        map.setFilter(layer, [
          'all',
          ['!=', ['get', 'code'], origin.id],
          ['!=', ['get', 'code'], end],
        ])
      }
    }
    const next = new Set<number>()
    if (!pair)
      for (const station of stations.values()) {
        if (
          station === origin ||
          (starts && !station.hasStarts) ||
          Math.abs(station.lat - origin.lat) > radius / 110 ||
          distance(station, origin) > radius
        )
          continue
        const id = Number(station.id)
        next.add(id)
        if (!active.has(id)) map.setFeatureState({ source: 'stations', id }, { active: true })
      }
    for (const id of active)
      if (!next.has(id)) map.removeFeatureState({ source: 'stations', id }, 'active')
    active = next
  }

  function spaceMarkers() {
    if (state.pair) {
      label.hidden = false
      return
    }
    const center = map.project(point(state.origin))
    const edge = map.project(boundary(state.origin, state.radius, Math.PI / 2))
    const pixels = center.dist(edge)
    knob.hidden = !dragging && pixels < 50
    label.hidden = pixels < 125
  }
  map.on('zoom', spaceMarkers)

  function draw() {
    const { origin: s, destination: d, pair, radius } = state
    const features: Feature<LineString | Polygon>[] = []
    const center = point(s)
    placePin(origin, s)
    if (pair && d) placePin(destination, d)
    else destination.remove()
    if (!pair) {
      const ring = Array.from({ length: 128 }, (_, i) => boundary(s, radius, (i * Math.PI) / 64))
      ring.push(ring[0])
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [ring] },
      })
      if (!dragging) {
        handle.setLngLat(ring[32])
        if (!knob.isConnected) handle.addTo(map)
      }
    } else handle.remove()
    if (!pair || d) {
      const end = pair && d ? point(d) : boundary(s, radius, Math.PI / 2)
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [center, end] },
      })
      label.textContent = (pair && d ? distance(s, d).toFixed(2) : radius) + ' km'
      caption.setLngLat([(s.lon + end[0]) / 2, (s.lat + end[1]) / 2])
      if (!label.isConnected) caption.addTo(map)
    } else caption.remove()
    spaceMarkers()
    if (ready) {
      void map.getSource<GeoJSONSource>('range')!.setData({ type: 'FeatureCollection', features })
      highlight()
    }
  }

  const railIds: string[] = [],
    placeIds: string[] = []
  function visibility() {
    for (const id of railIds)
      map.setLayoutProperty(id, 'visibility', layers.rails ? 'visible' : 'none')
    for (const id of placeIds)
      map.setLayoutProperty(id, 'visibility', layers.places ? 'visible' : 'none')
    for (const id of ['station-names', 'station-dots'])
      map.setLayoutProperty(id, 'visibility', layers.names ? 'visible' : 'none')
  }
  map.on('error', (e) => {
    console.error('MapLibre:', e.error.message)
    report('地図の一部を読み込めませんでした。')
  })
  map.once('style.load', () => {
    for (const layer of map.getStyle().layers) {
      if (layer.id.includes('rail')) railIds.push(layer.id)
      if (layer.type === 'symbol') placeIds.push(layer.id)
    }
    // Cover the basemap only. Distance lines and search results stay above the mask.
    map.addSource('outside-japan', {
      type: 'geojson',
      data: { type: 'Feature', properties: {}, geometry: outsideJapan },
      tolerance: 0,
    })
    map.addLayer({
      id: 'outside-japan',
      type: 'fill',
      source: 'outside-japan',
      paint: { 'fill-color': water, 'fill-antialias': false },
    })
    map.addSource('range', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
      tolerance: 0,
    })
    map.addLayer({
      id: 'range-fill',
      source: 'range',
      type: 'fill',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': green, 'fill-opacity': 0.11 },
    })
    map.addLayer({
      id: 'range-edge',
      source: 'range',
      type: 'line',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'line-color': green, 'line-width': 2.5 },
    })
    map.addLayer({
      id: 'distance-line',
      source: 'range',
      type: 'line',
      filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': green, 'line-width': 2.5, 'line-dasharray': [3, 2] },
    })
    map.addSource('stations', { type: 'geojson', data: stationData() })
    map.addLayer({
      id: 'station-dots',
      type: 'circle',
      source: 'stations',
      minzoom: 14,
      paint: {
        'circle-stroke-color': 'white',
        'circle-radius': 3.5,
        'circle-stroke-width': 1,
        'circle-color': ['case', ['boolean', ['feature-state', 'active'], false], green, '#657787'],
      },
    })
    map.addLayer({
      id: 'station-names',
      type: 'symbol',
      source: 'stations',
      minzoom: 11,
      layout: {
        'text-field': ['get', 'name'],
        'symbol-sort-key': ['get', 'rank'],
        'text-font': ['Zen Kaku Gothic New Bold'],
        'text-padding': 12,
        'text-anchor': 'bottom',
        'text-offset': ['step', ['zoom'], ['literal', [0, 0.5]], 14, ['literal', [0, -0.55]]],
        'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 13, 14, 16, 16],
      },
      paint: {
        'text-color': [
          'case',
          ['boolean', ['feature-state', 'active'], false],
          '#064e3b',
          '#394b5f',
        ],
        'text-halo-color': 'white',
        'text-halo-width': 2,
      },
    })
    ready = true
    visibility()
    draw()
  })
  map.on('click', (e) => {
    if (!ready) return
    const { x, y } = e.point
    const hits = map.queryRenderedFeatures(
      [
        [x - 6, y - 6],
        [x + 6, y + 6],
      ],
      { layers: ['station-dots', 'station-names'] },
    )
    const station = stations.get(hits[0]?.properties.code)
    if (station) onStation(station)
  })
  map.on('resize', () => {
    map.setTransformConstrain(japanCamera(container.clientWidth, container.clientHeight))
    fit()
  })
  fit()
  draw()
  return {
    fit,
    zoomCenter: (step: number) => map.zoomTo(map.getZoom() + step, { duration: 180 }),
    update(next: Search, nextLayers: Layers) {
      const refit =
        state.origin !== next.origin ||
        state.destination !== next.destination ||
        state.pair !== next.pair ||
        (!dragging && state.radius !== next.radius)
      const changed = state !== next
      state = next
      if (layers !== nextLayers) {
        layers = nextLayers
        if (ready) visibility()
      }
      if (refit) fit()
      if (changed) draw()
    },
    destroy() {
      map.remove()
    },
  }
}
