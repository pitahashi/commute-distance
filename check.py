from os import getenv
from pathlib import Path
import json
from playwright.sync_api import expect, sync_playwright

manifest = json.loads(Path('.next/server/server-reference-manifest.json').read_text())
assert not manifest['node'] and not manifest['edge'], 'Unexpected Server Actions'
for root in ['out', '.arkor']:
 for path in Path(root).rglob('*'):
  if path.is_file() and manifest.get('encryptionKey'):
   assert manifest['encryptionKey'].encode() not in path.read_bytes(), path
base = getenv("APP_URL", "http://localhost:3000").rstrip("/")
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport={'width':1440,'height':900})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if 'Content Security Policy' in m.text else None)
 p.goto(base+'/?ref=example')
 p.wait_for_function('document.querySelector("#scale")?.textContent.length>0')
 assert p.locator('#logo svg path').count()>0
 p.click('#share')
 assert 'ref=example' not in p.input_value('article input')
 p.click('#close')
 expect(p.locator('#count')).to_have_text('94駅')
 p.screenshot(path='screen.png')
 p.set_viewport_size({'width':390,'height':844})
 p.wait_for_timeout(200)
 p.screenshot(path='mobile.png')
 p.set_default_timeout(3000)
 for w,h in [(390,844),(1366,768),(320,568)]:
  p.set_viewport_size({'width':w,'height':h})
  p.reload()
  p.wait_for_function('document.querySelector("#scale")?.textContent.length>0')
  if w<741:p.click('#sheet')
  p.locator('#presets button').first.click()
  expect(p.locator('#slider')).to_have_value('1')
  assert p.locator('#list button').count()>0
  assert all(float(d.split()[0]) <= 1 for d in p.locator('#list .distance').all_text_contents())
  p.locator('.switch').click()
  assert p.locator('#list button:not(:has(.badge))').count()==0
  p.locator('#list button').first.click()
  p.locator('#measure').click()
  assert p.locator('#destination').is_visible()
  p.locator('#destination').fill('とうきょう')
  p.locator('#destination').press('Enter')
  assert p.locator('#destination').input_value()=='東京駅'
  d=p.locator('.summary b').text_content()
  assert 6<float(d.split()[0])<6.2,d
  p.locator('#swap').click()
  assert p.locator('.summary b').text_content()==d
  p.locator('#share').click()
  url=p.locator('article input').input_value()
  p.locator('#close').click()
  p.goto('about:blank')
  p.goto(url)
  expect(p.locator('#origin')).to_have_value('東京駅')
  assert p.locator('.summary b').text_content()==d
  p.screenshot(path='pair'+str(w)+'.png')
  p.locator('#rangeTab').click()
  p.click('#share')
  assert 'to=&' in p.input_value('article input')
  p.click('#close')
  p.locator('#origin').fill('シブヤ')
  p.locator('.suggest:visible button').first.click()
  assert p.locator('#origin').input_value()=='渋谷駅'
  p.locator('#layers').click()
  p.locator('#rails').click()
  p.locator('#plus').click()
  p.locator('#center').click()
  print('ok',w,d)
  p.goto(base+'/')
 p.set_viewport_size({'width':1280,'height':800})
 p.reload()
 p.wait_for_timeout(150)
 rect=p.locator('canvas').bounding_box()
 cx=rect['x']+rect['width']/2
 cy=rect['y']+rect['height']/2
 radius=min(rect['width'],rect['height'])*.43
 p.mouse.move(cx+radius,cy)
 p.mouse.down()
 p.mouse.move(cx+radius-80,cy,steps=4)
 p.mouse.up()
 assert float(p.input_value('#slider'))<5
 p.click('#center')
 p.mouse.click(cx,cy-28)
 expect(p.locator('dialog h2')).to_contain_text('新宿駅')
 p.click('#close')
 p.goto(base+'/#from=unknown&km=Infinity&mode=pair&to=unknown')
 expect(p.locator('#origin')).to_have_value('新宿駅')
 expect(p.locator('#destination')).to_have_value('')
 p.click('#rangeTab')
 expect(p.locator('#slider')).to_have_value('5')
 print('drag, station detail, invalid link ok')
 p.goto("about:blank")
 p.set_content(open('commute-distance.html').read())
 expect(p.locator('#count')).to_have_text('94駅')
 p.click('#pairTab')
 expect(p.locator('#destination')).to_be_visible()
 print('standalone HTML ok')
 assert not errors, errors
