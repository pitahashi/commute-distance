import { stations, lines, type Station, type Position } from './stations'
import { icons } from './Icon'
import { distance, rad, type Search } from './search'

type Point = [number, number]
type Rect = { x: number; y: number; w: number; h: number }
type Target = Rect & { s: Station }
export type Layers = { rails: boolean; names: boolean; places: boolean }

export function createMap(
  canvas: HTMLCanvasElement,
  scaleLabel: HTMLDivElement,
  onStation: (station: Station) => void,
  onRadius: (km: number) => void,
) {
  const ctx = canvas.getContext('2d')!
  let options: Layers
  let originStation: Station,
    destinationStation: Station | null,
    pairMode: boolean,
    starts: boolean,
    radiusKm: number
  // Azimuthal equidistant projection, centred on the reference station.
  function xy(p: Position): Point {
    const a = originStation.lat * rad,
      b = p.lat * rad,
      l = (p.lon - originStation.lon) * rad
    const bearing = Math.atan2(
      Math.sin(l) * Math.cos(b),
      Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(l),
    )
    const d = distance(originStation, p) * zoom
    return [cx + d * Math.sin(bearing), cy - d * Math.cos(bearing)]
  }
  let W: number,
    H: number,
    cx: number,
    cy: number,
    zoom: number,
    targets: Target[] = []
  function fit() {
    const rect = canvas.getBoundingClientRect(),
      ratio = Math.min(devicePixelRatio, 3)
    W = rect.width
    H = rect.height
    canvas.width = W * ratio
    canvas.height = H * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    cx = W / 2
    cy = H / 2
    zoom = Math.min(460, (Math.min(W, H) * 0.43) / radiusKm)
    if (pairMode) {
      if (destinationStation) {
        zoom = 1
        const [x, y] = xy(destinationStation)
        zoom = Math.min(
          300,
          Math.max(80, W - 165) / Math.max(0.1, Math.abs(x - cx)),
          Math.max(72, H - 150) / Math.max(0.1, Math.abs(y - cy)),
        )
        cx -= ((x - cx) * zoom) / 2
        cy -= ((y - cy) * zoom) / 2
      } else zoom = Math.min(W, H) / 11
    }
    draw()
  }
  function path(points: Point[], color: string, size: number, dash: number[] = [], fill = false) {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...p)
    if (fill) {
      ctx.fillStyle = color
      ctx.fill()
    } else {
      ctx.setLineDash(dash)
      ctx.strokeStyle = color
      ctx.lineWidth = size
      ctx.stroke()
      ctx.setLineDash([])
    }
  }
  function dot(x: number, y: number, r: number, fill: string, border: string, width = 1) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    bold = 600,
    halo = 3,
  ) {
    ctx.font = bold + ' ' + size + 'px Arial,sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    if (halo) {
      ctx.strokeStyle = '#ffffffef'
      ctx.lineWidth = halo
      ctx.strokeText(text, x, y)
    }
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
    shadow = false,
  ) {
    ctx.save()
    if (shadow) {
      ctx.shadowColor = '#162e3833'
      ctx.shadowBlur = 7
      ctx.shadowOffsetY = 2
    }
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - h / 2, w, h, r)
    ctx.fill()
    ctx.restore()
  }
  function geo(str: string) {
    return str
      .split(' ')
      .map((p) =>
        xy({ lon: 139 + Number(p.slice(0, 3)) / 1000, lat: 35 + Number(p.slice(3)) / 1000 }),
      )
  }
  const parks = [
    '698681 703681 703673 697670 693672 694675 697677',
    '693674 699670 696667 690669',
    '706687 712687 713684 710682 704684',
    '688692 691692 691688 688688',
    '713681 718680 719675 715674 711678',
    '720681 727684 730682 728677 724675 719678',
    '748687 753690 761688 762682 759678 754677 750680 749684',
    '748693 754692 753688 750687 748690',
    '754675 758674 756671 752672',
    '746705 751706 751703 747703',
    '733716 736713 732711 729714',
    '772720 778717 776711 770710 769713',
    '755712 762715 762708 758707',
    '744736 748734 745731 742732',
    '723724 729726 729720 724719',
    '687734 695735 692730 688730',
    '658710 664710 665707 660707',
    '689652 693649 689646 686649',
    '645693 652694 651690 645689',
    '663681 664678 661677 657679',
    '717634 721638 723636 722632',
    '751658 756658 756654 752654',
    '765660 762657 759660 760664',
    '727669 731669 729666 726665',
    '633710 637706 634704 629705',
    '668723 673724 673720 669719',
  ]
  const rivers = [
    '759801 743772 734770 727764 720763 718757 724752 716748 708746 699746 690742 685744 679751 670755 666764 653768 654775 646786 635794 630800',
    '808770 806747 814737 840720 842698 847684 842663 834650',
    '560693 605691 631696 642692 658686 667688 676694 681698 681707 689711 698713 707711 711709 715708 720709 727708 734710 740706 746702 752701 761703 765701 770705 772712 774724 780735 790744 797752',
    '615685 633681 649683 653681 660681 668685 676686 681693 682697',
    '804728 795722 790716 795710 793703 788696 787689 790681 785674 776669 770663 763658',
    '788697 797698 803696 812699 818696 834698',
    '752694 757692 762689 762682 757677 752678 748681 747686 750688 754690 752694',
    '723681 730683 735691 742696 746701 757703 764701 772699 788696',
    '611655 637657 657651 670651 684649 697645 704640 710632 726626 729620 740619',
    '503690 548639 598614 624610 650587 688580 716554 752543',
  ]
  function background() {
    ctx.fillStyle = '#f6f6f1'
    ctx.fillRect(0, 0, W, H)
    for (const p of parks) path(geo(p), '#d9e7cb', 0, [], true)
    path(
      geo(
        '756657 766659 781649 797659 811655 818662 829654 853663 909633 984603 940417 654429 696487 735570 744612 745641 755642',
      ),
      '#b1d7e9',
      0,
      [],
      true,
    )
    rivers.forEach((s, i) =>
      path(
        geo(s),
        '#b1d7e9',
        Math.max(1, zoom * [0.26, 0.45, 0.048, 0.035, 0.22, 0.07, 0.06, 0.047, 0.052, 0.32][i]),
      ),
    )
    if (options.rails) {
      for (const l of lines) {
        const p = l.points.map(xy)
        if (l.surface) {
          path(p, '#94a4aa', 3.1)
          path(p, '#fff', 1.35, [6, 5])
        } else path(p, l.color + '80', 1.9)
      }
    }
  }
  const green = '#008867'
  // The second map-pin path is its outline. Replace the centre dot with the train.
  const pin = new Path2D(icons.pin[1])
  const train = new Path2D(icons.train.join(' '))
  function marker(x: number, y: number, s: Station, color: string) {
    const sign = y < 72 ? -1 : 1
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, sign)
    ctx.shadowColor = '#1c363344'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 3
    ctx.scale(2.6, 2.6)
    ctx.translate(-12, -21.5)
    ctx.fillStyle = color
    ctx.fill(pin)
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 1
    ctx.stroke(pin)
    ctx.translate(12, 11)
    ctx.scale(0.48, sign * 0.48)
    ctx.translate(-12, -12)
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke(train)
    ctx.restore()
    const title = s.name + '駅'
    label(title, x, y + sign * 16, 17, color, 700, 5)
    targets.unshift({ x, y: y - sign * 29, w: 25, h: 32, s })
  }
  function draw() {
    targets = []
    background()
    const r = zoom * radiusKm,
      rects: Rect[] = [],
      end = pairMode && destinationStation ? xy(destinationStation) : null
    function reserve(x: number, y: number, w: number, h: number, force = false) {
      if (
        !force &&
        rects.some((a) => Math.abs(x - a.x) < (w + a.w) / 2 && Math.abs(y - a.y) < (h + a.h) / 2)
      )
        return false
      rects.push({ x, y, w, h })
      return true
    }
    for (const [x, y] of end ? [[cx, cy], end] : [[cx, cy]]) reserve(x, y, 78, 95, true)
    if (!pairMode) {
      dot(cx, cy, r, 'rgba(0,163,118,.09)', green, 2.6)
      path(
        [
          [cx, cy],
          [cx + r, cy],
        ],
        green,
        1.8,
        [6, 5],
      )
      reserve(cx + r * 0.57, cy, 76, 44, true)
      reserve(cx + r, cy, 40, 40, true)
    } else if (end && destinationStation) {
      path([[cx, cy], end], 'white', 6)
      path([[cx, cy], end], green, 3, [8, 5])
      reserve((cx + end[0]) / 2, (cy + end[1]) / 2, 90, 48, true)
    }
    const hubs =
      '新宿 渋谷 池袋 中野 東京 上野 品川 高田馬場 吉祥寺 練馬 下北沢 飯田橋 目黒 赤羽 荻窪 秋葉原 横浜 大宮 立川 北千住 三軒茶屋 六本木 新橋'.split(
        ' ',
      )
    const priority =
      '原宿 代々木 大久保 新大久保 中野坂上 明大前 四ツ谷 恵比寿 表参道 九段下 早稲田 東中野 笹塚 高円寺 青山一丁目 西新宿 東新宿 市ケ谷 目白 初台 代々木上原 信濃町'.split(
        ' ',
      )
    const rank = (s: Station) =>
      hubs.includes(s.name) ? 3 : priority.includes(s.name) ? 2 : s.lines.length > 1 ? 1 : 0
    const points = [...stations.values()]
      .filter((s) => s !== originStation && (!pairMode || s !== destinationStation))
      .sort((a, b) => rank(b) - rank(a))
    for (const s of points) {
      const [x, y] = xy(s),
        lvl = rank(s)
      if (x < -30 || x > W + 30 || y < -15 || y > H + 15 || zoom < [38, 25, 18, 0][lvl]) continue
      const inside =
        !pairMode && distance(s, originStation) <= radiusKm && (!starts || s.starts.length)
      const size = lvl === 3 ? 16 : lvl === 2 ? 14 : 12
      const w = s.name.length * size
      let pos: Point | undefined
      if (rects.some((a) => Math.abs(x - a.x) < a.w / 2 + 3 && Math.abs(y - a.y) < a.h / 2 + 3))
        continue
      if (options.names && zoom >= [68, 42, 29, 0][lvl]) {
        for (const [dx, dy] of [
          [0, -15],
          [0, 15],
          [w / 2 + 10, 0],
          [-w / 2 - 10, 0],
        ]) {
          if (reserve(x + dx, y + dy, w + 13, size + 10)) {
            pos = [x + dx, y + dy]
            break
          }
        }
      }
      if (!reserve(x, y, 18, 18, !!pos)) continue
      dot(x, y, lvl === 3 ? 5 : 3.7, 'white', inside ? green : '#788694', inside ? 2.2 : 1.6)
      targets.push({ x, y, w: 9, h: 9, s })
      if (pos) {
        label(s.name, ...pos, size, inside ? '#203e3c' : '#4c5867', lvl >= 2 ? 700 : 500, 4)
        targets.push({ x: pos[0], y: pos[1], w: w / 2, h: 9, s })
      }
    }
    if (options.places) {
      for (const s of [
        '中野区 676709',
        '新宿区 717702',
        '渋谷区 688664',
        '豊島区 718725',
        '千代田区 755684',
        '文京区 750716',
        '港区 739652',
        '杉並区 635695',
        '目黒区 693633',
        '台東区 783710',
        '中央区 779673',
        '世田谷区 647645',
        '練馬区 652742',
        '品川区 729609',
        '北区 733753',
      ]) {
        let [name, p] = s.split(' ')
        const [x, y] = geo(p)[0],
          size = Math.min(20, zoom * 0.28)
        if (zoom > 34 && reserve(x, y, name.length * size, size))
          label(name, x, y, size, '#899493', 600, 3)
      }
      if (zoom >= 58)
        for (const s of [
          '代々木公園 694670',
          '明治神宮 699676',
          '新宿御苑 710685',
          '皇居 755681',
          '上野公園 774715',
          '赤坂御用地 725680',
        ]) {
          let [name, p] = s.split(' ')
          const [x, y] = geo(p)[0]
          if (reserve(x, y, name.length * 11, 11)) label(name, x, y, 11, '#55845d', 500, 2)
        }
    }
    if (!pairMode) {
      dot(cx + r, cy, 9, 'white', green, 2.5)
      box(cx + r * 0.57, cy, 68, 30, 15, 'white', true)
      label(radiusKm + ' km', cx + r * 0.57, cy, 15, green, 700, 0)
    } else if (end && destinationStation) {
      marker(...end, destinationStation, '#db662d')
      const x = (cx + end[0]) / 2,
        y = (cy + end[1]) / 2
      box(x, y, 90, 32, 16, 'white', true)
      label(distance(originStation, destinationStation).toFixed(2) + ' km', x, y, 15, green)
    }
    marker(cx, cy, originStation, green)
    const scale = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find((d) => d * zoom >= 50) || 20
    scaleLabel.style.width = zoom * scale + 'px'
    scaleLabel.textContent = scale < 1 ? scale * 1000 + ' m' : scale + ' km'
  }
  function zoomAt(x: number, y: number, factor: number) {
    const next = Math.max(3, Math.min(950, zoom * factor))
    cx = x + ((cx - x) * next) / zoom
    cy = y + ((cy - y) * next) / zoom
    zoom = next
    draw()
  }
  function zoomCenter(k: number) {
    zoomAt(W / 2, H / 2, k)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015))
  }
  const hit = (x: number, y: number) =>
    targets.find((t) => Math.abs(t.x - x) <= t.w + 4 && Math.abs(t.y - y) <= t.h + 4)
  const handle = (x: number, y: number) =>
    !pairMode && Math.hypot(x - cx - radiusKm * zoom, y - cy) < 22
  const pointers = new Map<number, { x: number; y: number }>()
  let drag: { x: number; y: number; cx: number; cy: number; handle?: boolean; moved: boolean }
  function pinch() {
    const [a, b] = pointers.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  canvas.onpointerdown = (e) => {
    if (pointers.size >= 2 || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    const x = e.offsetX,
      y = e.offsetY
    pointers.set(e.pointerId, { x, y })
    drag = { x, y, cx, cy, handle: handle(x, y), moved: pointers.size > 1 }
  }
  canvas.onpointermove = (e) => {
    const x = e.offsetX,
      y = e.offsetY
    if (!pointers.has(e.pointerId)) {
      if (!pointers.size)
        canvas.style.cursor = handle(x, y) ? 'ew-resize' : hit(x, y) ? 'pointer' : 'grab'
      return
    }
    const prev = pointers.size === 2 && pinch()
    pointers.set(e.pointerId, { x, y })
    if (prev) {
      const next = pinch()
      cx += next.x - prev.x
      cy += next.y - prev.y
      zoomAt(next.x, next.y, prev.d > 0 ? next.d / prev.d : 1)
      return
    }
    const dx = x - drag.x,
      dy = y - drag.y
    if (Math.hypot(dx, dy) < 5 && !drag.moved) return
    drag.moved = true
    if (drag.handle) {
      const km = Math.round(((x - cx) * 2) / zoom) / 2
      if (km === radiusKm) return
      radiusKm = Math.min(20, Math.max(0.5, km))
      onRadius(radiusKm)
      draw()
    } else {
      cx = drag.cx + dx
      cy = drag.cy + dy
      canvas.style.cursor = 'grabbing'
      draw()
    }
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => {
        if (!pointers.delete(e.pointerId)) return
        if (pointers.size) {
          drag = { ...pointers.values().next().value!, cx, cy, moved: true }
          return
        }
        const t = hit(e.offsetX, e.offsetY)
        if (e.type === 'pointerup' && !drag.moved && !drag.handle && t) {
          onStation(t.s)
        }
        canvas.style.cursor = 'grab'
      }

  const observer = new ResizeObserver(fit)
  observer.observe(canvas)
  return {
    fit,
    zoomCenter,
    update(state: Search, layers: Layers) {
      const changed =
        originStation !== state.origin ||
        destinationStation !== state.destination ||
        pairMode !== state.pair ||
        radiusKm !== state.radius
      originStation = state.origin
      destinationStation = state.destination
      pairMode = state.pair
      radiusKm = state.radius
      starts = state.starts
      options = layers
      if (changed) fit()
      else draw()
    },
    destroy() {
      observer.disconnect()
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onwheel =
          null
    },
  }
}
