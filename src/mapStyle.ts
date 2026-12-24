import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'

export const water = '#c7e2f2'

// Liberty separates tracks and roads into surface, bridge and tunnel layers.
export function isRail(layer: LayerSpecification) {
  return (
    layer.type === 'line' &&
    layer['source-layer'] === 'transportation' &&
    layer.id.endsWith('_rail')
  )
}

function keepLayer(layer: LayerSpecification) {
  if (layer.type === 'fill-extrusion') return false
  if (layer.type === 'symbol') {
    // Keep geographic names and major roads, without POIs, airport names or traffic icons.
    return (
      layer['source-layer'] === 'place' ||
      layer['source-layer'] === 'water_name' ||
      layer['source-layer'] === 'waterway' ||
      layer.id === 'highway-name-major'
    )
  }
  if (layer.type === 'line' && layer['source-layer'] === 'transportation') {
    return !/_(casing|hatching|service_track|path_pedestrian)$/.test(layer.id)
  }
  return layer.id !== 'road_area_pattern'
}

export function mapStyle(style: StyleSpecification) {
  delete style.glyphs
  const base: LayerSpecification[] = []
  const rails: LayerSpecification[] = []
  const labels: LayerSpecification[] = []
  for (const layer of style.layers) {
    if (!keepLayer(layer)) continue
    if (layer.type === 'fill' && layer.id === 'water' && layer.paint)
      layer.paint['fill-color'] = water
    if (layer.type === 'fill' && layer['source-layer'] === 'building') {
      // Liberty normally replaces these footprints with extrusions at zoom 14.
      layer.minzoom = 16
      delete layer.maxzoom
      layer.paint = { 'fill-color': '#dce0df', 'fill-opacity': 0.55 }
    }
    if (layer.type === 'line' && layer['source-layer'] === 'transportation') {
      if (isRail(layer)) {
        layer.paint = {
          'line-color': layer.id.startsWith('tunnel_') ? '#56758e' : '#284962',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.7, 11, 1.8, 14, 2.3, 18, 2.8],
        }
        rails.push(layer)
        continue
      }
      if (/_(minor|street)$/.test(layer.id)) {
        layer.minzoom = 14
        layer.paint = {
          'line-color': '#d4d9da',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.6, 18, 2],
        }
      } else {
        layer.paint = {
          ...layer.paint,
          'line-color': layer.id.includes('motorway') ? '#e6be8d' : '#e9d8b9',
          'line-opacity': 0.8,
        }
      }
    }
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      layer.layout['text-font'] = ['system-ui']
      delete layer.layout['icon-image']
      if (layer['source-layer'] === 'water_name') layer.minzoom = Math.max(8, layer.minzoom ?? 0)
      if (layer.id === 'highway-name-major') layer.minzoom = 15
      if (layer['source-layer'] === 'place') {
        layer.paint = { ...layer.paint, 'text-color': '#657380' }
      }
      if (JSON.stringify(layer.layout['text-field']).includes('name:nonlatin')) {
        layer.layout['text-field'] = [
          'coalesce',
          ['get', 'name:ja'],
          ['get', 'name'],
          ['get', 'name:latin'],
        ]
      }
      labels.push(layer)
      continue
    }
    base.push(layer)
  }
  // Roads and buildings must not obscure tracks. Station labels are added last by the app.
  style.layers = [...base, ...rails, ...labels]
  return style
}
