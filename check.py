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
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1440,'height':900})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if 'Content Security Policy' in m.text or 'MapLibre:' in m.text else None)
 with p.expect_response(lambda response: response.ok and response.url.startswith('https://tiles.openfreemap.org/planet/') and '.pbf' in response.url):
  p.goto(base+'/?ref=example')
 expect(p.locator('.maplibregl-ctrl-attrib')).to_contain_text('OpenStreetMap')
 expect(p.locator('.map-error')).to_have_count(0)
 p.wait_for_selector('.radius-handle')
 assert p.locator('#logo svg path').count()>0
 p.click('#share')
 assert 'ref=example' not in p.input_value('article input')
 p.click('#close')
 expect(p.locator('#count')).to_have_text('100駅')
 p.screenshot(path='screen.png')
 p.set_viewport_size({'width':390,'height':844})
 p.wait_for_timeout(200)
 p.screenshot(path='mobile.png')
 p.set_default_timeout(12000)
 for w,h in [(390,844),(1366,768),(320,568)]:
  p.set_viewport_size({'width':w,'height':h})
  p.reload()
  p.wait_for_selector('.radius-handle')
  if w<741:p.click('#sheet')
  p.locator('#presets button').first.click()
  expect(p.locator('#slider')).to_have_value('1')
  assert p.locator('#list button').count()>0
  assert all(float(d.split()[0]) <= 1 for d in p.locator('#list .distance').all_text_contents())
  p.locator('.switch').click()
  assert p.locator('#list button:not(:has(.badge))').count()==0
  p.locator('#list button').first.click()
  expect(p.locator('dialog h2')).to_contain_text('都庁前')
  expect(p.locator('dialog')).to_contain_text('平日')
  expect(p.locator('dialog')).to_contain_text('大江戸線')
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
  expect(p.locator('.destination-pin')).to_be_visible()
  expect(p.locator('.map-distance')).to_have_text(d)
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
 rect=p.locator('.radius-handle').bounding_box()
 x=rect['x']+rect['width']/2
 y=rect['y']+rect['height']/2
 p.mouse.move(x,y)
 p.mouse.down()
 p.mouse.move(x-80,y,steps=4)
 p.mouse.up()
 expect(p.locator('#slider')).not_to_have_value('5')
 assert float(p.input_value('#slider'))<5
 p.click('#center')
 p.click('.origin-pin')
 expect(p.locator('dialog h2')).to_contain_text('新宿駅')
 p.click('#close')
 p.goto(base+'/#from=unknown&km=Infinity&mode=pair&to=unknown')
 expect(p.locator('#origin')).to_have_value('新宿駅')
 expect(p.locator('#destination')).to_have_value('')
 p.click('#rangeTab')
 expect(p.locator('#slider')).to_have_value('5')
 p.goto(base+'/#from=新宿&mode=pair&to=東京')
 expect(p.locator('#destination')).to_have_value('東京駅')
 expect(p.locator('.summary b')).to_have_text('6.12 km')
 p.fill('#destination','東京')
 p.locator('.suggest:visible button').filter(has_text='京葉線').first.click()
 p.click('#share')
 url=p.input_value('article input')
 assert 'to=003785' in url
 p.click('#close')
 p.goto(url)
 expect(p.locator('#pair')).to_contain_text('京葉線')
 p.fill('#origin','大阪')
 p.press('#origin','Enter')
 expect(p.locator('#origin')).to_have_value('大阪駅')
 p.click('.origin-pin')
 expect(p.locator('dialog')).to_contain_text('未確認')
 p.click('#close')
 p.click('#rangeTab')
 p.click('.switch')
 expect(p.locator('#list')).to_contain_text('東京都交通局')
 print('nationwide search, service coverage, homonyms, legacy links and drag ok')
 assert not errors, errors
