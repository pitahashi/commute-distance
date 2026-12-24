const $=q=>document.querySelector(q)
const canvas=$('canvas'),ctx=canvas.getContext('2d')
const rad=Math.PI/180, earth=6371.0088
function distance(a,b){
 const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2
 return 2*earth*Math.asin(Math.sqrt(h))
}
// Azimuthal equidistant projection, centred on the reference station.
function xy(p){
 const a=originStation.lat*rad,b=p.lat*rad,l=(p.lon-originStation.lon)*rad
 const bearing=Math.atan2(Math.sin(l)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(l))
 const d=distance(originStation,p)*zoom
 return [cx+d*Math.sin(bearing),cy-d*Math.cos(bearing)]
}
let W,H,cx,cy,zoom,targets=[]
function fit(){
 const rect=canvas.getBoundingClientRect(),ratio=devicePixelRatio
 W=rect.width;H=rect.height
 canvas.width=W*ratio;canvas.height=H*ratio
 ctx.setTransform(ratio,0,0,ratio,0,0)
 cx=W/2;cy=H/2
 zoom=Math.min(460,Math.min(W,H)*.43/radiusKm)
 if(pairMode){
  if(destinationStation){
   zoom=1
   const [x,y]=xy(destinationStation)
   zoom=Math.min(300,Math.max(80,W-165)/Math.max(.1,Math.abs(x-cx)),Math.max(72,H-150)/Math.max(.1,Math.abs(y-cy)))
   cx-=(x-cx)*zoom/2;cy-=(y-cy)*zoom/2
  }else zoom=Math.min(W,H)/11
 }
 draw()
}
function path(points,color,size,dash=[],fill=false){
 ctx.beginPath()
 for(const p of points)ctx.lineTo(...p)
 if(fill){ctx.fillStyle=color;ctx.fill()}
 else{ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();ctx.setLineDash([])}
}
function dot(x,y,r,fill,border,width=1){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
 ctx.fillStyle=fill;ctx.fill()
 if(border){ctx.strokeStyle=border;ctx.lineWidth=width;ctx.stroke()}
}
function label(text,x,y,size,color,bold=600,halo=3){
 ctx.font=bold+' '+size+'px Arial,sans-serif'
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
 if(halo){ctx.strokeStyle='#ffffffef';ctx.lineWidth=halo;ctx.strokeText(text,x,y)}
 ctx.fillStyle=color;ctx.fillText(text,x,y)
}
function box(x,y,w,h,r,color,shadow=false){
 ctx.save()
 if(shadow){ctx.shadowColor='#162e3833';ctx.shadowBlur=7;ctx.shadowOffsetY=2}
 ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,r);ctx.fill();ctx.restore()
}
function geo(str){
 return str.split(' ').map(p=>xy({lon:139+Number(p.slice(0,3))/1000,lat:35+Number(p.slice(3))/1000}))
}
const parks=[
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
 '668723 673724 673720 669719'
]
const rivers=[
'759801 743772 734770 727764 720763 718757 724752 716748 708746 699746 690742 685744 679751 670755 666764 653768 654775 646786 635794 630800',
'808770 806747 814737 840720 842698 847684 842663 834650',
'560693 605691 631696 642692 658686 667688 676694 681698 681707 689711 698713 707711 711709 715708 720709 727708 734710 740706 746702 752701 761703 765701 770705 772712 774724 780735 790744 797752',
'615685 633681 649683 653681 660681 668685 676686 681693 682697',
'804728 795722 790716 795710 793703 788696 787689 790681 785674 776669 770663 763658',
'788697 797698 803696 812699 818696 834698',
'752694 757692 762689 762682 757677 752678 748681 747686 750688 754690 752694',
'723681 730683 735691 742696 746701 757703 764701 772699 788696',
'611655 637657 657651 670651 684649 697645 704640 710632 726626 729620 740619',
'503690 548639 598614 624610 650587 688580 716554 752543'
]
function background(){
 ctx.fillStyle='#f6f6f1'
 ctx.fillRect(0,0,W,H)
 for(const p of parks)path(geo(p),'#d9e7cb',0,[],true)
 path(geo('756657 766659 781649 797659 811655 818662 829654 853663 909633 984603 940417 654429 696487 735570 744612 745641 755642'),'#b1d7e9',0,[],true)
 rivers.forEach((s,i)=>path(geo(s),'#b1d7e9',Math.max(1,zoom*[.26,.45,.048,.035,.22,.07,.06,.047,.052,.32][i])))
 if($('#rails').checked){
  for(const l of lines){
   const p=l.points.map(xy)
   if(l.surface){
    path(p,'#94a4aa',3.1)
    path(p,'#fff',1.35,[6,5])
   }else path(p,l.color+'80',1.9)
  }
 }

}
const green='#008867'
const train=new Path2D('M-6 -6 Q-6 -9 0 -9 Q6 -9 6 -6 V3 Q6 6 3 6 H-3 Q-6 6 -6 3 Z M-6 -1 H6 M-3 6 L-5 9 M3 6 L5 9 M-3 2.5 h.2 M3 2.5 h.2')
function marker(x,y,s,color){
 const sign=y<72?-1:1
 ctx.save();ctx.translate(x,y);ctx.scale(1,sign)
 ctx.shadowColor='#1c363344';ctx.shadowBlur=7;ctx.shadowOffsetY=3
 ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-4,-5,-21,-19,-21,-32);ctx.arc(0,-32,21,Math.PI,2*Math.PI);ctx.bezierCurveTo(21,-19,4,-5,0,0)
 ctx.fillStyle=color;ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='white';ctx.lineWidth=2.5;ctx.stroke()
 ctx.translate(0,-32);ctx.scale(1.18,sign*1.18);ctx.lineWidth=1.65;ctx.lineCap='round';ctx.stroke(train);ctx.restore()
 const title=s.name+'駅'
 label(title,x,y+sign*16,17,color,700,5)
 targets.unshift({x,y:y-sign*29,w:25,h:32,s})
}
function draw(){
 targets=[]
 background()
 const r=zoom*radiusKm,rects=[],end=pairMode&&destinationStation?xy(destinationStation):null
 function reserve(x,y,w,h,force=false){
  if(!force&&rects.some(a=>Math.abs(x-a.x)<(w+a.w)/2&&Math.abs(y-a.y)<(h+a.h)/2))return false
  rects.push({x,y,w,h});return true
 }
 for(const [x,y] of end?[[cx,cy],end]:[[cx,cy]])reserve(x,y,78,95,true)
 if(!pairMode){
  dot(cx,cy,r,'rgba(0,163,118,.09)',green,2.6)
  path([[cx,cy],[cx+r,cy]],green,1.8,[6,5])
  reserve(cx+r*.57,cy,76,44,true)
  reserve(cx+r,cy,40,40,true)
 }else if(end){
  path([[cx,cy],end],'white',6)
  path([[cx,cy],end],green,3,[8,5])
  reserve((cx+end[0])/2,(cy+end[1])/2,90,48,true)
 }
 const hubs='新宿 渋谷 池袋 中野 東京 上野 品川 高田馬場 吉祥寺 練馬 下北沢 飯田橋 目黒 赤羽 荻窪 秋葉原 横浜 大宮 立川 北千住 三軒茶屋 六本木 新橋'.split(' ')
 const priority='原宿 代々木 大久保 新大久保 中野坂上 明大前 四ツ谷 恵比寿 表参道 九段下 早稲田 東中野 笹塚 高円寺 青山一丁目 西新宿 東新宿 市ケ谷 目白 初台 代々木上原 信濃町'.split(' ')
 const rank=s=>hubs.includes(s.name)?3:priority.includes(s.name)?2:s.lines.length>1?1:0
 const points=[...stations.values()].filter(s=>s!==originStation&&(!pairMode||s!==destinationStation)).sort((a,b)=>rank(b)-rank(a))
 for(const s of points){
  const [x,y]=xy(s),lvl=rank(s)
  if(x<-30||x>W+30||y<-15||y>H+15||zoom<[38,25,18,0][lvl])continue
  const inside=!pairMode&&distance(s,originStation)<=radiusKm&&(!$('#starts').checked||s.starts.length)
  const size=lvl===3?16:lvl===2?14:12
  const w=s.name.length*size
  let pos
  if(rects.some(a=>Math.abs(x-a.x)<a.w/2+3&&Math.abs(y-a.y)<a.h/2+3))continue
  if($('#names').checked&&zoom>=[68,42,29,0][lvl]){
   for(const [dx,dy] of [[0,-15],[0,15],[w/2+10,0],[-w/2-10,0]]){
    if(reserve(x+dx,y+dy,w+13,size+10)){pos=[x+dx,y+dy];break}
   }
  }
  if(!reserve(x,y,18,18,!!pos))continue
  dot(x,y,lvl===3?5:3.7,'white',inside?green:'#788694',inside?2.2:1.6)
  targets.push({x,y,w:9,h:9,s})
  if(pos){
   label(s.name,...pos,size,inside?'#203e3c':'#4c5867',lvl>=2?700:500,4)
   targets.push({x:pos[0],y:pos[1],w:w/2,h:9,s})
  }
 }
 if($('#places').checked){
  for(const s of ['中野区 676709','新宿区 717702','渋谷区 688664','豊島区 718725','千代田区 755684','文京区 750716','港区 739652','杉並区 635695','目黒区 693633','台東区 783710','中央区 779673','世田谷区 647645','練馬区 652742','品川区 729609','北区 733753']){
   let [name,p]=s.split(' ')
   const [x,y]=geo(p)[0],size=Math.min(20,zoom*.28)
   if(zoom>34&&reserve(x,y,name.length*size,size))label(name,x,y,size,'#899493',600,3)
  }
  if(zoom>=58)for(const s of ['代々木公園 694670','明治神宮 699676','新宿御苑 710685','皇居 755681','上野公園 774715','赤坂御用地 725680']){
   let [name,p]=s.split(' ')
   const [x,y]=geo(p)[0]
   if(reserve(x,y,name.length*11,11))label(name,x,y,11,'#55845d',500,2)
  }
 }
 if(!pairMode){
  dot(cx+r,cy,9,'white',green,2.5)
  box(cx+r*.57,cy,68,30,15,'white',true)
  label(radiusKm+' km',cx+r*.57,cy,15,green,700,0)
 }else if(end){
  marker(...end,destinationStation,'#db662d')
  const x=(cx+end[0])/2,y=(cy+end[1])/2
  box(x,y,90,32,16,'white',true);label(distance(originStation,destinationStation).toFixed(2)+' km',x,y,15,green)
 }
 marker(cx,cy,originStation,green)
 const scale=[.1,.2,.5,1,2,5,10,20].find(d=>d*zoom>=50)||20
 $('#scale').style.width=zoom*scale+'px'
 $('#scale').textContent=scale<1?scale*1000+' m':scale+' km'
}
