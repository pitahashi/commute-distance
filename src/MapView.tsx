import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Icon } from './Icon'
import { createMap, type Layers } from './map'
import type { Search } from './search'
import type { Station } from './stations'

type Props = {
  state: Search
  select: (s: Station) => void
  setRadius: (km: number) => void
  full: boolean
  expand: () => void
}

export function MapView({ state, select, setRadius, full, expand }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scale = useRef<HTMLDivElement>(null)
  const map = useRef<ReturnType<typeof createMap> | null>(null)
  const [layers, setLayers] = useState<Layers>({ rails: true, names: true, places: true })
  const [open, setOpen] = useState(false)
  const onStation = useEffectEvent(select)
  const onRadius = useEffectEvent(setRadius)
  useEffect(() => {
    const view = createMap(canvas.current!, scale.current!, onStation, onRadius)
    map.current = view
    return () => {
      view.destroy()
      map.current = null
    }
  }, [])
  useEffect(() => {
    map.current?.update(state, layers)
  }, [state, layers])
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest('#layers,#options')) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <section id="map" aria-label="駅の概略地図">
      <canvas ref={canvas} aria-label="通勤範囲と駅の位置" />
      <button
        id="expand"
        aria-pressed={full}
        aria-label={full ? '検索に戻る' : '地図を広げる'}
        onClick={expand}
      >
        <Icon name={full ? 'shrink' : 'expand'} />
      </button>
      <button id="layers" aria-expanded={open} aria-label="地図表示" onClick={() => setOpen(!open)}>
        <Icon name="layers" />
      </button>
      <div id="options" hidden={!open}>
        {(
          [
            ['rails', '鉄道路線'],
            ['names', '駅名'],
            ['places', '地名・公園名'],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              id={key}
              checked={layers[key]}
              onChange={(e) => setLayers({ ...layers, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
      <div id="tools">
        <button id="center" aria-label="検索範囲に戻る" onClick={() => map.current?.fit()}>
          <Icon name="target" />
        </button>
        <div>
          <button id="plus" aria-label="拡大" onClick={() => map.current?.zoomCenter(1.4)}>
            <Icon name="plus" />
          </button>
          <button id="minus" aria-label="縮小" onClick={() => map.current?.zoomCenter(1 / 1.4)}>
            <Icon name="minus" />
          </button>
        </div>
      </div>
      <div id="scale" ref={scale} />
      <small>首都圏概略図・サンプル</small>
    </section>
  )
}
