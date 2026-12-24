from os import getenv
from playwright.sync_api import expect
base = getenv("APP_URL", "http://localhost:3000").rstrip("/")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 p.set_default_timeout(2400)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if 'Content Security Policy' in m.text else None)
 p.goto(base+'')
 p.wait_for_function('document.querySelector("#scale")?.textContent.length>0')
 p.screenshot(path='phone.png')
 dev=p.context.new_cdp_session(p)
 def touch(state,*points,first=0):
  dev.send('Input.dispatchTouchEvent',{'type':'touch'+state,'touchPoints':[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points,first)]})
  p.wait_for_timeout(60)
 def view():
  # Detect the solid green body of the pin, independent of the map implementation.
  return p.evaluate('''() => {
    const c=document.querySelector("canvas"), width=c.width
    const pixels=c.getContext("2d").getImageData(0,0,width,c.height).data
    let x=0,y=0,n=0
    const green = i => pixels[i]===0 && pixels[i+1]===136 && pixels[i+2]===103
    for(let i=0;i<pixels.length;i+=4){
      if(!green(i)) continue
      // Ignore thin green lines and station outlines.
      if(green(i-8)&&green(i+8)&&green(i-width*8)&&green(i+width*8)){
        x+=i/4%width;y+=Math.floor(i/4/width);n++
      }
    }
    const scale=document.querySelector('#scale')
    const km=parseFloat(scale.textContent)*(scale.textContent.includes('km')?1:.001)
    return [x/n,y/n,parseFloat(scale.style.width)/km,+document.querySelector('#slider').value]
  }''')
 x,y,z,r=view()
 touch('Start',(120,235))
 touch('Start',(120,235),(270,235))
 touch('Move',(70,245),(320,245))
 print(view())
 assert abs(view()[2]/z-250/150)<.02 and view()[3]==r
 touch('End',(70,245))
 x,y,z,r=view()
 touch('Move',(340,270),first=1)
 assert abs(view()[0]-x-20)<1 and abs(view()[1]-y-25)<1
 touch('End')
 assert not p.locator('dialog').is_visible()
 x,y,z,r=view()
 touch('Start',(100,300))
 touch('Move',(140,350))
 touch('End')
 assert abs(view()[0]-x-40)<2 and abs(view()[1]-y-50)<2
 p.tap('#center')
 x,y,z,r=view()
 rect=p.locator('canvas').bounding_box()
 x,y=rect['width']/2,rect['height']/2
 touch('Start',(x+r*z,y+48))
 touch('Move',(x+r*z-65,y+48))
 touch('End')
 assert view()[3]<r
 touch('Start',(190,820))
 touch('Move',(190,700))
 touch('End')
 assert p.locator('#list').is_visible()
 p.screenshot(path='open.png')
 p.tap('#sheet')
 p.tap('#expand')
 assert p.locator('canvas').bounding_box()['height']==844
 p.screenshot(path='wide.png')
 p.tap('#expand')
 p.tap('#pairTab')
 p.tap('#destination')
 p.fill('#destination','東京')
 p.tap('.suggest:visible button')
 expect(p.locator('#destination')).to_have_value('東京駅')
 p.screenshot(path='pair.png')
 print('touch ok')
 assert not errors, errors
