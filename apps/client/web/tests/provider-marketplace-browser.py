"""Real browser smoke, read-only, against an explicitly supplied isolated local development session.
No production account, no offer submission and no generated screenshots.
"""
import os, sys, json
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
base=os.environ.get('TABIBI_BASE_URL','http://127.0.0.1:3000').rstrip('/')
state=os.environ.get('TABIBI_PROVIDER_STATE')
if urlparse(base).hostname not in ('localhost','127.0.0.1'): raise SystemExit('Only a local isolated development app is allowed')
if not state: raise SystemExit('BLOCKED: TABIBI_PROVIDER_STATE for a dedicated approved provider is required')
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE') or None,args=['--no-sandbox'])
    for lang in ('ar','en'):
        for name,width,height in [('desktop',1440,900),('tablet',800,1024),('mobile',390,844)]:
            context=browser.new_context(storage_state=state,viewport={'width':width,'height':height});page=context.new_page();errors=[]
            page.on('pageerror',lambda e:errors.append('pageerror'))
            page.on('console',lambda m:errors.append('localization/hydration console error') if m.type in ('warning','error') and any(x in m.text.lower() for x in ('missing_message','hydration','formatting_error','encountered a script tag')) else None)
            status='PASSED';reason=''
            try:
                response=page.goto(base+('/en' if lang=='en' else '')+'/provider/requests',wait_until='domcontentloaded',timeout=15000)
                assert response and response.ok and '/provider/requests' in page.url
                assert page.locator('html').get_attribute('dir')==('rtl' if lang=='ar' else 'ltr')
                root=page.get_by_test_id('provider-marketplace');root.wait_for(timeout=15000)
                # Real fixture requests are required for the detail test, never mocked.
                card=root.locator('article').first;card.wait_for(timeout=15000);card.get_by_role('button').first.click()
                dialog=page.get_by_role('dialog');dialog.wait_for();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
                page.keyboard.press('Escape');dialog.wait_for(state='hidden');root.get_by_role('tab').nth(1).click();root.get_by_role('tabpanel').wait_for();assert not errors
            except Exception as e:
                status='BLOCKED' if any(x in str(e) for x in ('ERR_BLOCKED_BY_ADMINISTRATOR','ERR_CONNECTION_REFUSED')) else 'FAILED';reason=type(e).__name__
            results.append({'locale':lang,'viewport':name,'status':status,'reason':reason});context.close()
    browser.close()
print(json.dumps(results,ensure_ascii=False,indent=2));sys.exit(0 if all(x['status']=='PASSED' for x in results) else 1)
