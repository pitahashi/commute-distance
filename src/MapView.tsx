import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Icon } from './Icon'
import type { createMap, Layers } from './map'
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
  const container = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState('')
  const [attempt, retry] = useState(0)
  const map = useRef<ReturnType<typeof createMap> | null>(null)
  const [layers, setLayers] = useState<Layers>({ rails: true, names: true, places: true })
  const [open, setOpen] = useState(false)
  const onStation = useEffectEvent(select)
  const onRadius = useEffectEvent(setRadius)
  const initialize = useEffectEvent((create: typeof createMap) => {
    map.current = create(container.current!, state, layers, onStation, onRadius, setProblem)
  })
  useEffect(() => {
    let cancelled = false
    import('./map')
      .then(({ createMap }) => {
        if (!cancelled) initialize(createMap)
      })
      .catch((error) => {
        if (cancelled) return
        console.error(error)
        setProblem('地図を表示できません。通信環境とWebGLの設定をご確認ください。')
      })
    return () => {
      cancelled = true
      map.current?.destroy()
      map.current = null
      container.current?.replaceChildren()
    }
  }, [attempt])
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
    <section id="map" aria-label="駅と通勤範囲の地図">
      <div id="basemap" ref={container} />
      {problem && (
        <div role="status" className="map-error">
          {problem}
          <button
            onClick={() => {
              setProblem('')
              retry((n) => n + 1)
            }}
          >
            再読み込み
          </button>
        </div>
      )}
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
            ['names', '駅名・駅の点'],
            ['places', '地名・施設名'],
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
          <button id="plus" aria-label="拡大" onClick={() => map.current?.zoomCenter(1)}>
            <Icon name="plus" />
          </button>
          <button id="minus" aria-label="縮小" onClick={() => map.current?.zoomCenter(-1)}>
            <Icon name="minus" />
          </button>
        </div>
      </div>
    </section>
  )
}
