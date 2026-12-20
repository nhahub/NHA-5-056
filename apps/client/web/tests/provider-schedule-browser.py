"""Read-only real-browser checks. Use only a dedicated local test app and provider storage state.
No mock data, mutation, production accounts, or automatic screenshot capture.
"""
import os, sys, json
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from pathlib import Path
base=os.getenv('TABIBI_BASE_URL','http://localhost:3000').rstrip('/')
state=os.getenv('TABIBI_PROVIDER_STATE')
assert urlparse(base).hostname in ('localhost','127.0.0.1'), 'Only a local development app is allowed'
if not state:
    print('BLOCKED: TABIBI_PROVIDER_STATE (dedicated development provider storage state) is required.');sys.exit(2)
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
    for locale in ['ar','en']:
        for name,size in [('desktop',{'width':1440,'height':900}),('tablet',{'width':800,'height':1024}),('mobile',{'width':390,'height':844})]:
            context=browser.new_context(storage_state=state,viewport=size)
            page=context.new_page(); errors=[]
            page.on('pageerror',lambda e:errors.append('pageerror'))
            page.on('console',lambda m:errors.append('related console error') if m.type in ('warning','error') and any(s in m.text.lower() for s in ['missing_message','hydration','encountered a script tag','formatting_error']) else None)
            status='PASSED';reason=''
            try:
                response=page.goto(base+('/en' if locale=='en' else '')+'/provider/schedule',wait_until='domcontentloaded',timeout=15000)
                assert response and response.ok and '/provider/schedule' in page.url
                assert page.locator('html').get_attribute('dir')==('rtl' if locale=='ar' else 'ltr')
                grid=page.get_by_test_id('schedule-grid');grid.wait_for(timeout=20000)
                tiles=grid.locator('[data-schedule-date]');assert tiles.count()==30
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')
                tile=tiles.first;tile.click();drawer=page.get_by_test_id('schedule-drawer');drawer.wait_for()
                for tab in drawer.get_by_role('tab').all():
                    tab.click()
                    details=drawer.locator('[data-schedule-kind] button')
                    if details.count():
                        details.first.click();drawer.get_by_test_id('schedule-back').wait_for();drawer.get_by_test_id('schedule-back').click()
                page.keyboard.press('Escape');drawer.wait_for(state='hidden');assert tile.evaluate('(el)=>document.activeElement===el')
                page.get_by_test_id('schedule-filter').select_option('confirmed');assert tiles.count()==30
                assert not errors
                if os.getenv('TABIBI_CAPTURE_SCREENSHOTS')=='1':
                    out=Path(os.getenv('TABIBI_TEST_OUTPUT','documentation/schedule-runtime'));out.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(out/f'{locale}-{name}.png'),full_page=True)
            except Exception as e:
                status='BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(e) or 'ERR_CONNECTION_REFUSED' in str(e) else 'FAILED';reason=type(e).__name__
            results.append({'locale':locale,'viewport':name,'status':status,'reason':reason});context.close()
    browser.close()
print(json.dumps(results,ensure_ascii=False,indent=2));sys.exit(0 if all(r['status']=='PASSED' for r in results) else 1)
