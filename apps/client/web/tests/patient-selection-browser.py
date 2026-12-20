"""Read-only Feature 08 browser acceptance. Supply local dev server + dedicated patient state + owned request with offers."""
import os, sys, json
from urllib.parse import urlparse
base=os.environ.get('TABIBI_BASE_URL','http://127.0.0.1:3000').rstrip('/')
state=os.environ.get('TABIBI_PATIENT_STATE'); request=os.environ.get('TABIBI_TEST_REQUEST_ID')
if urlparse(base).hostname not in ('localhost','127.0.0.1'): raise SystemExit('Only an isolated local development app is allowed')
if not state or not request: raise SystemExit('BLOCKED: TABIBI_PATIENT_STATE and TABIBI_TEST_REQUEST_ID required')
import re
if not re.fullmatch(r'[0-9a-fA-F]{24}',request): raise SystemExit('Invalid test request ID')
from playwright.sync_api import sync_playwright
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
    for lang in ('ar','en'):
        for name,width,height in [('desktop',1440,900),('tablet',800,1024),('mobile',390,844)]:
            context=browser.new_context(storage_state=state,viewport={'width':width,'height':height});page=context.new_page();errors=[]
            page.on('pageerror',lambda e:errors.append('pageerror'))
            page.on('console',lambda m:errors.append('localization/hydration console error') if m.type in ('warning','error') and any(x in m.text.lower() for x in ('missing_message','hydration','formatting_error','encountered a script tag')) else None)
            result={'locale':lang,'viewport':name,'status':'PASSED'}
            try:
                url=base+('/en' if lang=='en' else '')+'/patient/requests/'+request
                response=page.goto(url,wait_until='domcontentloaded',timeout=15000)
                assert response and response.ok and '/patient/requests/' in page.url
                assert page.locator('html').get_attribute('dir')==('rtl' if lang=='ar' else 'ltr')
                root=page.get_by_test_id('patient-offers');root.wait_for(timeout=15000)
                cards=root.locator('article');cards.first.wait_for(timeout=15000)
                if cards.count()>=2:
                    cards.nth(0).get_by_role('checkbox').check();cards.nth(1).get_by_role('checkbox').check()
                cards.first.get_by_role('button').first.click();dialog=page.get_by_role('dialog');dialog.wait_for()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
                page.keyboard.press('Escape');dialog.wait_for(state='hidden');assert not errors
                page.reload(wait_until='domcontentloaded');root.wait_for(timeout=15000);assert not errors
            except Exception as e:
                result['status']='BLOCKED' if any(x in str(e) for x in ('ERR_BLOCKED_BY_ADMINISTRATOR','ERR_CONNECTION_REFUSED')) else 'FAILED';result['reason']=type(e).__name__
            results.append(result);context.close()
    browser.close()
print(json.dumps(results,ensure_ascii=False,indent=2));sys.exit(0 if all(x['status']=='PASSED' for x in results) else 1)
