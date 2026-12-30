import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as app:
 b=app.chromium.launch(headless=True)
 p=b.new_page(viewport={'width':384,'height':864},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(Path('demo-customer.html').resolve().as_uri())
 session=p.context.new_cdp_session(p)
 def swipe(x,y,dx,dy):
  for i in range(11):
   session.send('Input.dispatchTouchEvent',{'type':'touchStart' if not i else 'touchMove','touchPoints':[{'x':x+dx*i/10,'y':y+dy*i/10}]})
   p.wait_for_timeout(23)
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  p.wait_for_timeout(400)
 def check():
  assert p.evaluate("""!document.querySelector('#flight') && [...document.querySelectorAll('main>section,main>aside,main>footer')].every(e=>getComputedStyle(e).filter==='none'&&getComputedStyle(e).opacity==='1')""")
  return p.evaluate('scrollY')
 swipe(188,704,0,-420)
 assert check()>200
 p.evaluate("document.querySelector('#catalogue').scrollIntoView({behavior:'instant'})")
 y=check()
 swipe(317,420,-235,0)
 print(y,check(),p.evaluate("document.querySelector('.rail').scrollLeft"))
 assert abs(check()-y)<3 and p.evaluate("document.querySelector('.rail').scrollLeft")>100
 swipe(180,549,0,-305)
 assert check()>y
 for n in range(3):
  p.set_viewport_size({'width':384,'height':804 if n%2 else 864})
  swipe(188,710,0,-400)
  print(check())
 for n in range(12):
  if check()==0:break
  before=check()
  swipe(188,160,0,410)
  print(check())
  assert check()<before
 assert check()==0
 print('swipes OK',errors)
 assert not errors
 b.close()
