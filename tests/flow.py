import sys, os
from playwright.sync_api import sync_playwright
from openpyxl import load_workbook
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(ignore_https_errors=True)
 p.set_default_timeout(2400)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e)))
 p.on('dialog',lambda d:(print(d.message),d.accept()))
 p.goto((sys.argv[1] if len(sys.argv)>1 else 'http://localhost:9378/')+'practice/',timeout=30000)
 def click(s): p.locator(s).first.click()
 def fx(k):click('[data-fx="'+k+'"]')
 def menu(t):click('nav[data-v="'+t+'"]')
 def login(n):
  p.fill('#name',n);p.fill('#pass','1234');click('#login button')
  p.locator('.practice').wait_for()
 login('가상교사')
 menu('새 요청 만들기')
 click('[value="설문 조사"]')
 click('[value="kids"]')
 fx('allKids');fx('staffNone')
 click('label:has(input[name=staffId]):has-text("가상교사")')
 p.fill('#fxTitle','점심 메뉴');p.fill('#fxDue','2099-12-31')
 p.fill('.fx-label','메뉴')
 for i,v in enumerate(['돈가스','식사 안 함']):p.locator('.fx-option').nth(i).fill(v)
 p.locator('[name=exclude]').last.check()
 p.set_viewport_size(dict(width=375,height=812))
 assert p.evaluate('document.documentElement.scrollWidth')==375
 p.set_viewport_size(dict(width=1366,height=850))
 fx('write')
 fx('result')
 assert '주문 수량' in p.inner_text('body')
 menu('받은 요청')
 fx('answer')
 click('.fx-person input[value="식사 안 함"]')
 fx('send')
 fx('answer')
 fx('class')
 click('.fx details summary')
 p.select_option('#batch0','돈가스')
 fx('batch')
 assert '3/3' in p.inner_text('[data-fx=class]')
 menu('보낸 요청');fx('result')
 print(p.inner_text('#fxDetail')[:240])
 assert p.locator('#fxDetail tr').nth(3).locator('td').last.inner_text()=='3'
 with p.expect_download() as ev:fx('stats')
 wb=load_workbook(ev.value.path().open('rb'))
 assert len(wb.sheetnames)==4
 with p.expect_download() as ev:fx('excel')
 wb=load_workbook(ev.value.path().open('rb'))
 assert len(wb.sheetnames)==7
 fx('manage');fx('close');fx('close');fx('delete')
 p.get_by_text('휴지통',exact=True).click()
 fx('restore');fx('manage');fx('copy')
 assert p.input_value('#fxDue')==''
 assert not errors
 print('PASS')
 for kind in ['일반 파일','연수 이수증']:
  menu('새 요청 만들기')
  click('input[value="'+kind+'"]')
  p.fill('#fxTitle',kind);p.fill('#fxDue','2099-12-31')
  fx('write');menu('받은 요청');fx('answer')
  if kind=='일반 파일':
   p.set_input_files('#fxUpload',[dict(name=n,mimeType='text/plain',buffer=n.encode()) for n in ['a.txt','b.txt']])
   fx('send')
  else:
   fx('newCert')
   p.locator('#fxNumber').wait_for()
   fx('backCert');fx('none')
  menu('보낸 요청');fx('result')
  assert ('a.txt' if kind=='일반 파일' else '미이수') in p.inner_text('body')
 assert not errors
 print('Files and training PASS')
 menu('새 요청 만들기')
 click('input[value="연수 이수증"]')
 click('[name=autoCheck]')
 p.fill('#fxKeys','안전교육, 안전연수')
 p.fill('#fxStart','2024-01-01');p.fill('#fxEnd','2026-12-31')
 p.fill('#fxTitle','안전교육 자동 인정');p.fill('#fxDue','2099-12-31')
 fx('write');fx('result')
 assert '일치 이력 없음' in p.inner_text('body')
 p.evaluate("""async()=>{await api('cert',{title:'학교 안전 교육',number:'TEST-25',date:'2025-03-02',tags:[],hours:'15시간',file:{name:'example.pdf',data:btoa('test-auto')}});await refresh()}""")
 assert 'TEST-25' in p.inner_text('body')
 menu('받은 요청');fx('answer')
 assert '자동으로 인정' in p.inner_text('body')
 assert not errors
 print('Automatic recognition PASS')
 assert p.evaluate('certificateFields(["이수 번호：", "제 경남교연–2025–12345 호"]).number')=='경남교연-2025-12345'
 menu('내 연수 이력')
 p.evaluate("()=>{year='2025';render()}")
 assert p.locator('[data-fx=certNumber]').count()==1
 fx('certDelete')
 p.wait_for_function('!D.own.some(c=>c.number==="TEST-25")')
 assert not errors
 print('Certificate controls PASS')
 if len(sys.argv)==1:
  data=p.evaluate('D')
  p.route("https://script.google.com/**",lambda route:route.abort())
  for path in ['', 'admin.html']:
   p.goto('http://localhost:9378/'+path)
   p.wait_for_timeout(300)
   p.evaluate('d=>{api=async()=>d;D=d;page="홈";render()}',data)
   menu("자료함")
   p.locator('#fxSearch').wait_for()
   menu("새 요청 만들기")
   p.locator('#fxTitle').wait_for()
   p.evaluate('()=>{delete D.flow;render()}')
   assert p.locator('#fxTitle').count()==0
  assert not errors
  print('Both portals PASS')
