const icons={
 expand:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
 shrink:'<path d="M9 4v5H4m11-5v5h5m0 6h-5v5M9 20v-5H4"/>',
 train:'<rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 11h14M9 19l-2 3m8-3 2 3M9 15h.1m5.9 0h.1M10 6h4"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.4 2.7Q12 12 12 14M12 17h.01"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="5" cy="12" r="3"/><path d="m8 11 7-4.5M8 13l7 4.5"/>',
 radius:'<circle cx="12" cy="12" r="9.5" stroke-dasharray="3 3"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="m12 12 6-6"/>',
 route:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M8 6h9a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h9"/>',
 x:'<path d="m5 5 14 14M5 19 19 5"/>', arrow:'<path d="m9 6 6 6-6 6"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
 swap:'<path d="M7 20V4l-4 4m4-4 4 4m6-4v16l-4-4m4 4 4-4"/>',
 layers:'<path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)))
$('#help').ariaLabel='使い方'
$('#share').ariaLabel='条件を共有'
const params=new URLSearchParams(location.hash.slice(1))
let originStation=stations.get(params.get('from'))||stations.get('新宿')
let destinationStation=stations.get(params.get('to'))||null
if(destinationStation===originStation)destinationStation=null
let pairMode=params.get('mode')==='pair'
const slider=$('#slider'),dialog=$('dialog')
slider.value=params.get('km')||5
let radiusKm=+slider.value
$('#starts').checked=params.get('starts')==='1'
const badge='<span class="badge">始発あり</span>'
const note='<p>始発情報は参考です。曜日・時間帯や方面によって異なるため、最新の時刻表をご確認ください。</p>'
const lineText=l=>'<span><i style="background:'+l.color+'"></i>'+l.name+'</span>'
function row(s,d){
 const n=s.lines.length>1&&(s.lines[0].name.length+s.lines[1].name.length<=13||!d)?2:1
 return '<button class="station" data-station="'+s.name+'"><div><strong>'+s.name+'</strong>'+(s.starts.length?badge:'')+'<div class="lines">'+s.lines.slice(0,n).map(lineText).join('')+(s.lines.length>n?'+'+(s.lines.length-n):'')+'</div></div>'+(d?'<div class="distance">'+d.toFixed(1)+' <span>km</span></div>':'')+icon('arrow')+'</button>'
}
function syncFields(){
 $('#origin').value=originStation.name+'駅'
 $('#destination').value=destinationStation?destinationStation.name+'駅':''
 $('#swap').disabled=!destinationStation
}
function results(){
 const near=[...stations.values()].filter(s=>s!==originStation&&(!$('#starts').checked||s.starts.length)).map(s=>[s,distance(s,originStation)]).filter(([,d])=>d<=radiusKm).sort((a,b)=>a[1]-b[1])
 $('#count').textContent=near.length+'駅'
 $('#sheet span').textContent='範囲内の駅　'+near.length+'駅'
 $('#list').innerHTML=near.map(([s,d])=>row(s,d)).join('')||'<div class="empty">該当する登録駅がありません。<br>半径を広げるか、条件を変更してください。</div>'
 $('#list').scrollTop=0
}
function render(autoFit=true){
 syncFields()
 $('#radius').hidden=$('#results').hidden=pairMode
 $('#pair').hidden=$('#destinationField').hidden=!pairMode
 for(const [id,on] of [['#pairTab',pairMode],['#rangeTab',!pairMode]]){
  $(id).classList.toggle('active',on)
  $(id).setAttribute('aria-pressed',on)
 }
 if(pairMode){
  $('#sheet span').textContent=destinationStation?'直線距離　'+distance(originStation,destinationStation).toFixed(2)+' km':'到着駅を選択'
  $('#pair').innerHTML=(destinationStation?'<div class="summary">直線距離<b>'+distance(originStation,destinationStation).toFixed(2)+' km</b></div>':'<div class="summary">到着駅を選んでください</div>')+row(originStation)+(destinationStation?row(destinationStation):'')+'<p>駅の概算座標から求めた直線距離です。実際の鉄道の営業キロとは異なります。</p>'
 }else{
  slider.value=radiusKm
  slider.style.setProperty('--fill',((radiusKm-.5)/19.5)*100+'%')
  $('#km').textContent=radiusKm
  for(const b of $('#presets').children)b.classList.toggle('active',+b.value===radiusKm)
  results()
 }
 if(autoFit)fit();else draw()
}
for(const k of [1,3,5,10,15]){
 const b=document.createElement('button')
 b.textContent=k+' km';b.value=k;b.onclick=()=>{radiusKm=k;render()}
 $('#presets').append(b)
}
slider.oninput=()=>{radiusKm=+slider.value;render()}
$('#starts').onchange=()=>{results();draw()}
$('#rangeTab').onclick=()=>{pairMode=false;render()}
$('#pairTab').onclick=()=>{pairMode=true;render()}
$('#swap').onclick=()=>{[originStation,destinationStation]=[destinationStation,originStation];render()}
let timeout
function toast(t){
 clearTimeout(timeout);$('#toast').textContent=t;$('#toast').hidden=false
 timeout=setTimeout(()=>$('#toast').hidden=true,2500)
}
function choose(s,to=false){
 setSheet(false)
 if(to&&s===originStation){toast('起点駅と異なる駅を選んでください');return}
 if(to)destinationStation=s
 else{
  if(s===destinationStation)destinationStation=null
  originStation=s
 }
 render()
}
const normalize=t=>t.trim().replace(/駅$/,'').replace(/[ケヶ]/g,'が').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
function setupInput(input,to){
 const menu=input.parentElement.nextElementSibling
 let matches,index
 function highlight(){
  Array.from(menu.children).forEach((b,i)=>b.classList.toggle('focus',i===index))
  menu.children[index]?.scrollIntoView({block:'nearest'})
 }
 function search(){
  const q=normalize(input.value)
  matches=[...stations.values()].filter(s=>(!to||s!==originStation)&&(normalize(s.name).includes(q)||s.kana.includes(q))).sort((a,b)=>Number(normalize(b.name)===q)-Number(normalize(a.name)===q)).slice(0,60)
  index=0;menu.hidden=false
  menu.innerHTML=matches.map(s=>'<button tabindex="-1">'+icon('train')+s.name+'駅</button>').join('')||'<div class="empty">登録駅が見つかりません</div>'
  Array.from(menu.querySelectorAll('button')).forEach((b,i)=>b.onclick=()=>select(matches[i]))
  menu.scrollTop=0
 }
 function select(s){input.blur();choose(s,to)}
 input.onfocus=()=>{input.select();search()}
 input.oninput=search
 menu.onmousedown=e=>e.preventDefault()
 input.onblur=()=>{menu.hidden=true;syncFields()}
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape')input.blur()
  if(!matches.length)return
  if(e.key==='Enter')select(matches[index])
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();index=(index+(e.key==='ArrowUp'?-1:1)+matches.length)%matches.length;highlight()
  }
 }
 input.nextElementSibling.onclick=()=>{
  if(to){destinationStation=null;render()}
  input.value='';input.focus();search()
 }
}
setupInput($('#origin'),false);setupInput($('#destination'),true)
function modal(html){$('article').innerHTML=html;dialog.showModal()}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function detail(s){
 modal('<h2>'+s.name+'駅'+(s.starts.length?badge:'')+'</h2><p>'+(s===originStation?'現在の起点駅':originStation.name+'駅から直線 '+distance(originStation,s).toFixed(2)+' km')+'</p>'+s.lines.map(l=>'<div class="info"><div class="lines">'+lineText(l)+'</div>'+(s.starts.includes(l)?badge:'<small-text>未確認</small-text>')+'</div>').join('')+note+'<button class="primary" id="use">この駅を起点にする</button>'+(s!==originStation?'<button class="secondary" id="measure">この駅までの距離を測る</button>':''))
 $('#use').onclick=()=>{dialog.close();pairMode=false;choose(s)}
 if($('#measure'))$('#measure').onclick=()=>{dialog.close();pairMode=true;choose(s,true)}
}
$('aside').onclick=e=>{
 const b=e.target.closest('[data-station]')
 if(b)detail(stations.get(b.dataset.station))
}
$('#help').onclick=()=>modal('<h2>使い方</h2><b>範囲検索</b><p>起点駅を漢字・かなで検索し、半径を選びます。地図は指1本で移動、2本で拡大・縮小できます。円の右端の丸を左右に動かすと半径が変わります。左上のボタンで地図を全画面にできます。スマホでは下の駅数をタップすると一覧が開きます。駅名を押すと路線と始発情報を確認できます。</p><b>駅間距離</b><p>起点駅と到着駅を選ぶと直線距離が表示されます。地図上の駅からも到着駅を選べます。</p><b>収録範囲と精度</b><p>首都圏の一部 '+stations.size+' 駅の試作版です。駅の座標は概算で、路線・停車駅は抜粋です。地形・線路は概略です。道路案内には使用できません。</p><p>「始発あり」は当駅から運行を始める列車があると想定したサンプルです。未確認の駅は「始発駅のみ」から除外しています。</p>'+note)
$('#share').onclick=()=>{
 const hash=new URLSearchParams({from:originStation.name,km:radiusKm,mode:pairMode?'pair':'range',to:destinationStation?.name||'',starts:+$('#starts').checked})
 const url=location.href.split('#')[0]+'#'+hash
 modal('<h2>条件を共有</h2><p>同じアプリにアクセスできる方に検索条件を共有できます。</p><input readonly aria-label="共有リンク"><button class="primary">リンクをコピー</button>')
 const input=$('article input')
 input.value=url
 $('article button').onclick=async()=>{
  input.select()
  try{await navigator.clipboard.writeText(url)}catch{
   if(!document.execCommand('copy')){$('article p').textContent='リンクを選択してコピーしてください。';return}
  }
  dialog.close();toast('リンクをコピーしました')
 }
}
$('#layers').onclick=()=>$('#options').hidden=!$('#options').hidden
$('#options').onchange=draw
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#layers,#options'))$('#options').hidden=true})
$('#center').onclick=fit
function zoomAt(x,y,factor){
 const next=Math.max(3,Math.min(950,zoom*factor))
 cx=x+(cx-x)*next/zoom;cy=y+(cy-y)*next/zoom;zoom=next;draw()
}
function zoomCenter(k){zoomAt(W/2,H/2,k)}
$('#plus').onclick=()=>zoomCenter(1.4)
$('#minus').onclick=()=>zoomCenter(1/1.4)
canvas.onwheel=e=>{e.preventDefault();zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*.0015))}
const hit=(x,y)=>targets.find(t=>Math.abs(t.x-x)<=t.w+4&&Math.abs(t.y-y)<=t.h+4)
const handle=(x,y)=>!pairMode&&Math.hypot(x-cx-radiusKm*zoom,y-cy)<22
const pointers=new Map()
let drag
function pinch(){
 const [a,b]=pointers.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
}
canvas.onpointerdown=e=>{
 if(pointers.size>=2||e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 const x=e.offsetX,y=e.offsetY
 pointers.set(e.pointerId,{x,y})
 drag={x,y,cx,cy,handle:handle(x,y),moved:pointers.size>1}
}
canvas.onpointermove=e=>{
 const x=e.offsetX,y=e.offsetY
 if(!pointers.has(e.pointerId)){
  if(!pointers.size)canvas.style.cursor=handle(x,y)?'ew-resize':hit(x,y)?'pointer':'grab'
  return
 }
 const prev=pointers.size===2&&pinch()
 pointers.set(e.pointerId,{x,y})
 if(prev){
  const next=pinch()
  cx+=next.x-prev.x;cy+=next.y-prev.y
  zoomAt(next.x,next.y,prev.d>0?next.d/prev.d:1)
  return
 }
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(dx,dy)<5&&!drag.moved)return
 drag.moved=true
 if(drag.handle){
  const km=Math.round((x-cx)*2/zoom)/2
  if(km===radiusKm)return
  radiusKm=Math.min(20,Math.max(.5,km))
  render(false)
 }else{cx=drag.cx+dx;cy=drag.cy+dy;canvas.style.cursor='grabbing';draw()}
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(!pointers.delete(e.pointerId))return
 if(pointers.size){
  drag={...pointers.values().next().value,cx,cy,moved:true}
  return
 }
 const t=hit(e.offsetX,e.offsetY)
 if(e.type==='pointerup'&&!drag.moved&&!drag.handle&&t){
  if(pairMode&&t.s!==originStation)choose(t.s,true);else detail(t.s)
 }
 canvas.style.cursor='grab'
}
const main=$('main'),sheet=$('#sheet')
function setSheet(open){
 $('aside').classList.toggle('open',open)
 sheet.setAttribute('aria-expanded',open)
}
let startY,swiped
sheet.onpointerdown=e=>{startY=e.clientY;swiped=false}
sheet.onpointerup=e=>{
 const dy=e.clientY-startY
 swiped=Math.abs(dy)>25
 if(swiped)setSheet(dy<0)
}
sheet.onclick=e=>{
 if(!swiped||!e.detail)setSheet(!$('aside').classList.contains('open'))
}
$('#expand').onclick=()=>{
 const full=main.classList.toggle('full')
 $('#expand').setAttribute('aria-pressed',full)
 $('#expand').ariaLabel=full?'検索に戻る':'地図を広げる'
 $('#expand').innerHTML=icon(full?'shrink':'expand')
 fit()
}
window.onresize=fit
render()
$('#notice').insertAdjacentHTML('afterbegin',icon('help'))
$('#notice').onclick=$('#help').onclick
window.addEventListener('hashchange',()=>location.reload())
