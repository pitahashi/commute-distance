import { useState, useRef, useEffect, useMemo, type CSSProperties } from 'react'
import { stations, type Station } from './stations'
import { distance, parseSearch, shareLink, type Search } from './search'
import { Icon } from './Icon'
import { MapView } from './MapView'
import { StationField } from './StationField'

const badge = <span className="badge">始発あり</span>
const note = (
  <p>始発情報は参考です。曜日・時間帯や方面によって異なるため、最新の時刻表をご確認ください。</p>
)

function LineName({ line }: { line: Station['lines'][number] }) {
  return (
    <span>
      <i style={{ background: line.color }} />
      {line.name}
    </span>
  )
}
function StationRow({
  station: s,
  km,
  show,
}: {
  station: Station
  km?: number
  show: (s: Station) => void
}) {
  const n =
    s.lines.length > 1 &&
    (s.lines[0].name.length + s.lines[1].name.length <= 13 || km === undefined)
      ? 2
      : 1
  return (
    <button className="station" data-station={s.name} onClick={() => show(s)}>
      <div>
        <strong>{s.name}</strong>
        {s.starts.length > 0 && badge}
        <div className="lines">
          {s.lines.slice(0, n).map((line) => (
            <LineName key={line.name} line={line} />
          ))}
          {s.lines.length > n && '+' + (s.lines.length - n)}
        </div>
      </div>
      {km !== undefined && (
        <div className="distance">
          {km.toFixed(1)} <span>km</span>
        </div>
      )}
      <Icon name="arrow" />
    </button>
  )
}
function Help() {
  return (
    <>
      <h2>使い方</h2>
      <b>範囲検索</b>
      <p>
        起点駅を漢字・かなで検索し、半径を選びます。地図は指1本で移動、2本で拡大・縮小できます。円の右端の丸を左右に動かすと半径が変わります。左上のボタンで地図を全画面にできます。スマホでは下の駅数をタップすると一覧が開きます。駅名を押すと路線と始発情報を確認できます。
      </p>
      <b>駅間距離</b>
      <p>起点駅と到着駅を選ぶと直線距離が表示されます。地図上の駅からも到着駅を選べます。</p>
      <b>収録範囲と精度</b>
      <p>
        首都圏の一部 {stations.size}{' '}
        駅の試作版です。駅の座標は概算で、路線・停車駅は抜粋です。地形・線路は概略です。道路案内には使用できません。
      </p>
      <p>
        「始発あり」は当駅から運行を始める列車があると想定したサンプルです。未確認の駅は「始発駅のみ」から除外しています。
      </p>
      {note}
    </>
  )
}

function Share({ state }: { state: Search }) {
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')
  const url = shareLink(state)
  async function copy() {
    input.current?.select()
    try {
      await navigator.clipboard.writeText(url)
      setStatus('コピーしました')
    } catch {
      setStatus('リンクを選択してコピーしてください。')
    }
  }
  return (
    <>
      <h2>条件を共有</h2>
      <p>
        {url.startsWith('#')
          ? '同じHTMLのアドレスの末尾に検索条件を貼り付けてください。'
          : 'リンクを受け取った方に、選んだ駅と検索条件が伝わります。'}
      </p>
      <input ref={input} readOnly aria-label="共有リンク" value={url} />
      <button className="primary" onClick={copy}>
        リンクをコピー
      </button>
      <p role="status">{status}</p>
    </>
  )
}

export default function Commute() {
  const [state, setState] = useState<Search>(() => parseSearch())
  const { origin, destination, pair, radius, starts } = state
  const [full, setFull] = useState(false)
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState<'help' | 'share' | Station | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const swipe = useRef({ start: 0, moved: false })
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function restore() {
      setState(parseSearch(location.hash))
      dialog.current?.close()
      setOpen(false)
    }
    restore()
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
  }, [modal])
  const near = useMemo(
    () =>
      [...stations.values()]
        .filter((s) => s !== origin && (!starts || s.starts.length))
        .map((station) => ({ station, km: distance(station, origin) }))
        .filter(({ km }) => km <= radius)
        .sort((a, b) => a.km - b.km),
    [origin, starts, radius],
  )
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [near])
  const km = destination ? distance(origin, destination).toFixed(2) + ' km' : ''
  function update(changes: Partial<Search>) {
    setState((current) => ({ ...current, ...changes }))
  }
  function select(station: Station, to = false, mode = pair) {
    dialog.current?.close()
    setOpen(false)
    if (to) update({ destination: station, pair: mode })
    else
      update({
        origin: station,
        pair: mode,
        destination: station === destination ? null : destination,
      })
  }
  const setRadius = (radius: number) => update({ radius })
  const help = () => setModal('help')

  return (
    <>
      <header>
        <div id="logo">
          <Icon name="train" />
        </div>
        <h1>通勤ディスタンス</h1>
        <button id="help" aria-label="使い方" onClick={help}>
          <Icon name="help" />
          <span>使い方</span>
        </button>
        <button id="share" aria-label="条件を共有" onClick={() => setModal('share')}>
          <Icon name="share" />
          <span>条件を共有</span>
        </button>
      </header>
      <main className={full ? 'full' : ''}>
        <MapView
          state={state}
          select={(s) => (pair && s !== origin ? select(s, true) : setModal(s))}
          setRadius={setRadius}
          full={full}
          expand={() => setFull(!full)}
        />
        <aside className={open ? 'open' : ''}>
          <nav>
            <button
              id="rangeTab"
              className={!pair ? 'active' : ''}
              aria-pressed={!pair}
              onClick={() => update({ pair: false })}
            >
              <Icon name="radius" />
              範囲検索
            </button>
            <button
              id="pairTab"
              className={pair ? 'active' : ''}
              aria-pressed={pair}
              onClick={() => update({ pair: true })}
            >
              <Icon name="route" />
              駅間距離
            </button>
          </nav>
          <div id="form">
            <StationField station={origin} select={(s) => select(s)} />
            {pair ? (
              <StationField
                station={destination}
                select={(s) => select(s, true)}
                destination={{
                  exclude: origin,
                  clear: () => update({ destination: null }),
                  swap: () => destination && update({ origin: destination, destination: origin }),
                }}
              />
            ) : (
              <div id="radius">
                <div className="row">
                  <label htmlFor="slider">半径</label>
                  <div>
                    <b id="km">{radius}</b> km
                  </div>
                </div>
                <input
                  type="range"
                  min=".5"
                  max="20"
                  step=".5"
                  value={radius}
                  id="slider"
                  onChange={(e) => setRadius(e.target.valueAsNumber)}
                  style={{ '--fill': ((radius - 0.5) / 19.5) * 100 + '%' } as CSSProperties}
                />
                <div id="presets">
                  {[1, 3, 5, 10, 15].map((k) => (
                    <button
                      key={k}
                      className={k === radius ? 'active' : ''}
                      onClick={() => setRadius(k)}
                    >
                      {k} km
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            id="sheet"
            aria-expanded={open}
            onPointerDown={(e) => {
              swipe.current = { start: e.clientY, moved: false }
            }}
            onPointerUp={(e) => {
              const dy = e.clientY - swipe.current.start
              if (Math.abs(dy) > 25) {
                swipe.current.moved = true
                setOpen(dy < 0)
              }
            }}
            onClick={(e) => {
              if (!swipe.current.moved || !e.detail) setOpen(!open)
            }}
          >
            <span>
              {pair
                ? km
                  ? '直線距離　' + km
                  : '到着駅を選択'
                : '範囲内の駅　' + near.length + '駅'}
            </span>
            <i>
              <Icon name="arrow" />
            </i>
          </button>
          {pair ? (
            <div id="pair">
              <div className="summary">
                {destination ? (
                  <>
                    直線距離<b>{km}</b>
                  </>
                ) : (
                  '到着駅を選んでください'
                )}
              </div>
              <StationRow station={origin} show={setModal} />
              {destination && <StationRow station={destination} show={setModal} />}
              <p>駅の概算座標から求めた直線距離です。実際の鉄道の営業キロとは異なります。</p>
            </div>
          ) : (
            <div id="results">
              <div className="row">
                <h2>
                  範囲内の駅 <span id="count">{near.length}駅</span>
                </h2>
                <label className="switch">
                  始発駅のみ
                  <input
                    type="checkbox"
                    id="starts"
                    checked={starts}
                    onChange={(e) => update({ starts: e.target.checked })}
                  />
                  <i />
                </label>
              </div>
              <div id="list" ref={list}>
                {near.length ? (
                  near.map((r) => <StationRow key={r.station.name} {...r} show={setModal} />)
                ) : (
                  <div className="empty">
                    該当する登録駅がありません。
                    <br />
                    半径を広げるか、条件を変更してください。
                  </div>
                )}
              </div>
            </div>
          )}
          <button id="notice" onClick={help}>
            <Icon name="help" />
            駅・路線・始発情報はサンプルです
          </button>
        </aside>
      </main>
      <dialog
        ref={dialog}
        onClose={() => setModal(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <button id="close" aria-label="閉じる" onClick={() => dialog.current?.close()}>
          <Icon name="x" />
        </button>
        <article>
          {modal === 'help' ? (
            <Help />
          ) : modal === 'share' ? (
            <Share state={state} />
          ) : (
            modal && (
              <>
                <h2>
                  {modal.name}駅{modal.starts.length > 0 && badge}
                </h2>
                <p>
                  {modal === origin
                    ? '現在の起点駅'
                    : origin.name + '駅から直線 ' + distance(origin, modal).toFixed(2) + ' km'}
                </p>
                {modal.lines.map((line) => (
                  <div className="info" key={line.name}>
                    <div className="lines">
                      <LineName line={line} />
                    </div>
                    {modal.starts.includes(line) ? badge : <span className="unknown">未確認</span>}
                  </div>
                ))}
                {note}
                <button className="primary" id="use" onClick={() => select(modal, false, false)}>
                  この駅を起点にする
                </button>
                {modal !== origin && (
                  <button
                    className="secondary"
                    id="measure"
                    onClick={() => select(modal, true, true)}
                  >
                    この駅までの距離を測る
                  </button>
                )}
              </>
            )
          )}
        </article>
      </dialog>
    </>
  )
}
