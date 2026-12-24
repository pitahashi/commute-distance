import { useState, useRef } from 'react'
import { stations, type Station } from './stations'
import { Icon } from './Icon'

const normalize = (t: string) =>
  t
    .trim()
    .replace(/駅$/, '')
    .replace(/[ケヶ]/g, 'が')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))

type Props = {
  station: Station | null
  select: (station: Station) => void
  destination?: { exclude: Station; swap: () => void; clear: () => void }
}

export function StationField({ station, select, destination }: Props) {
  const id = destination ? 'destination' : 'origin'
  const label = destination ? '到着駅' : '起点駅'
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const q = normalize(query ?? '')
  const matches =
    query === null
      ? []
      : [...stations.values()]
          .filter(
            (s) =>
              s !== destination?.exclude && (normalize(s.name).includes(q) || s.kana.includes(q)),
          )
          .sort((a, b) => Number(normalize(b.name) === q) - Number(normalize(a.name) === q))
          .slice(0, 60)
  function edit(text: string) {
    setQuery(text)
    setIndex(0)
    if (menu.current) menu.current.scrollTop = 0
  }
  function choose(s: Station) {
    input.current?.blur()
    select(s)
  }
  return (
    <div className="field" id={destination ? 'destinationField' : undefined}>
      <label htmlFor={id}>{label}</label>
      {destination && (
        <button
          id="swap"
          disabled={!station}
          onClick={destination.swap}
          aria-label="駅を入れ替える"
        >
          <Icon name="swap" />
        </button>
      )}
      <div className="entry">
        <i>
          <Icon name={destination ? 'pin' : 'train'} />
        </i>
        <input
          ref={input}
          id={id}
          autoComplete="off"
          maxLength={60}
          placeholder={destination ? '駅名を入力、または地図から選択' : '駅名を入力'}
          value={query ?? (station ? station.name + '駅' : '')}
          onFocus={(e) => {
            e.target.select()
            edit(e.target.value)
          }}
          onChange={(e) => edit(e.target.value)}
          onBlur={() => setQuery(null)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') input.current?.blur()
            if (!matches.length) return
            if (e.key === 'Enter') choose(matches[index])
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              const next =
                (index + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
              setIndex(next)
              menu.current?.children[next]?.scrollIntoView({ block: 'nearest' })
            }
          }}
        />
        <button
          aria-label={label + 'をクリア'}
          onClick={() => {
            destination?.clear()
            input.current?.focus()
            edit('')
          }}
        >
          <Icon name="x" />
        </button>
      </div>
      <div
        ref={menu}
        className="suggest"
        hidden={query === null}
        onMouseDown={(e) => e.preventDefault()}
      >
        {matches.length ? (
          matches.map((s, i) => (
            <button
              key={s.name}
              tabIndex={-1}
              className={i === index ? 'focus' : ''}
              onClick={() => choose(s)}
            >
              <Icon name="train" />
              {s.name}駅
            </button>
          ))
        ) : (
          <div className="empty">登録駅が見つかりません</div>
        )}
      </div>
    </div>
  )
}
