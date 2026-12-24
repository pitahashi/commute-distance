import { useLayoutEffect, useRef, useState } from 'react'
import { suggestions, type Station } from './stations'
import { Icon } from './Icon'

const labels = { origin: '起点駅', destination: '到着駅' }
export type Field = keyof typeof labels

type Props = {
  station: Station | null
  open: () => void
  destination?: { swap: () => void; clear: () => void }
}

export function StationField({ station, open, destination }: Props) {
  const id = destination ? 'destination' : 'origin'
  return (
    <div className="field" id={destination ? 'destinationField' : undefined}>
      <label htmlFor={id}>{labels[id]}</label>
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
        <button
          id={id}
          aria-haspopup="dialog"
          aria-label={labels[id] + 'を選択' + (station ? '、' + station.label : '')}
          onClick={open}
        >
          <Icon name={destination ? 'pin' : 'train'} />
          {station ? <span>{station.label}</span> : <span className="placeholder">駅名で検索</span>}
        </button>
        {destination && station && (
          <button className="clear" aria-label="到着駅をクリア" onClick={destination.clear}>
            <Icon name="x" />
          </button>
        )}
      </div>
    </div>
  )
}

type PickerProps = {
  field: Field
  exclude?: Station
  select: (s: Station) => void
}

export function StationPicker({ field, exclude, select }: PickerProps) {
  const input = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const matches = suggestions(query, exclude)

  // A mobile keyboard can shrink the visual viewport without changing CSS viewport units.
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    const dialog = input.current?.closest('dialog')
    if (!viewport || !dialog) return
    const resize = () => dialog.style.setProperty('--available', viewport.height + 'px')
    resize()
    viewport.addEventListener('resize', resize)
    return () => {
      viewport.removeEventListener('resize', resize)
      dialog.style.removeProperty('--available')
    }
  }, [])

  function edit(text: string) {
    setQuery(text)
    setIndex(0)
    if (menu.current) menu.current.scrollTop = 0
  }

  return (
    <div className="picker">
      <h2 id="dialog-title">{labels[field]}を選択</h2>
      <div className="search-box">
        <Icon name="search" />
        <input
          ref={input}
          role="combobox"
          aria-label="駅名"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="stations"
          aria-activedescendant={matches.length ? 'option-' + index : undefined}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={60}
          placeholder="駅名を入力"
          value={query}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.keyCode === 229 || !matches.length) return
            if (e.key === 'Enter') select(matches[index])
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              const next = (index + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
              setIndex(next)
              menu.current?.children[next]?.scrollIntoView({ block: 'nearest' })
            }
          }}
        />
        {query && (
          <button
            className="clear"
            aria-label="検索をクリア"
            onClick={() => {
              edit('')
              input.current?.focus()
            }}
          >
            <Icon name="x" />
          </button>
        )}
      </div>
      <div id="stations" ref={menu} role="listbox" aria-label="駅の候補">
        {matches.map((s, i) => (
          <button
            id={'option-' + i}
            key={s.id}
            role="option"
            aria-selected={i === index}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => select(s)}
          >
            <Icon name="train" />
            <span>
              {s.label}
              <small>
                {s.lines[0].operator} · {s.lines[0].name}
                {s.lines.length > 1 && ' ほか' + (s.lines.length - 1) + '路線'}
              </small>
            </span>
          </button>
        ))}
      </div>
      {!matches.length && (
        <div role="status" className="empty">
          駅が見つかりません
        </div>
      )}
    </div>
  )
}
