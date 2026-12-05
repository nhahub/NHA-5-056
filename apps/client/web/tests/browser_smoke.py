"""Actual-app read-only smoke tests. Requires Python Playwright and a running development app/API.
Use dedicated non-production test accounts; provide storage states, IDs, and opt in to screenshots.
Never writes bookings or uses production credentials. Exit nonzero on failure or blocked coverage.
"""
import json, os, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv('TABIBI_BASE_URL', 'http://localhost:3000').rstrip('/')
output = Path(os.getenv('TABIBI_TEST_OUTPUT', 'documentation/runtime-evidence'))
output.mkdir(parents=True, exist_ok=True)
results = []
related = re.compile(r'MISSING_MESSAGE|Encountered a script tag|hydration|FORMATTING_ERROR|INVALID_MESSAGE', re.I)
roles = {
    'public': [('services','/services'),('service-details','/services/'+os.getenv('TABIBI_SERVICE_ID',''))],
    'patient': [('home','/'),('dashboard','/patient/dashboard'),('profile','/patient/profile'),('verification','/patient/verification'),('requests','/patient/requests'),('bookings','/patient/bookings'),('notifications','/patient/notifications')],
    'provider': [('dashboard','/provider'),('profile','/provider/profile'),('services','/provider/services'),('applications','/provider/applications'),('bookings','/provider/visits'),('requests','/provider/requests'),('notifications','/provider/notifications')],
}
for role, var, prefix in [('patient','TABIBI_BOOKING_ID','/patient/bookings/'),('provider','TABIBI_PROVIDER_BOOKING_ID','/provider/visits/'),('provider','TABIBI_APPLICATION_ID','/provider/applications/')]:
    roles[role].append((var.lower(),prefix+os.getenv(var,'')))

def record(role, locale, name, status, detail=''):
    item = dict(role=role, locale=locale, test=name, status=status, detail=detail)
    results.append(item); print(json.dumps(item, ensure_ascii=False))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None, args=['--no-sandbox'])
    probe = browser.new_page()
    try:
        probe.goto(base+'/services', wait_until='domcontentloaded', timeout=15000)
    except Exception as e:
        record('public','ar','initial connection','BLOCKED',str(e).splitlines()[0]); browser.close()
        (output/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)); sys.exit(2)
    probe.close()
    for role, routes in roles.items():
        state = os.getenv(f'TABIBI_{role.upper()}_STATE') if role != 'public' else None
        for locale in ['ar','en']:
            if role != 'public' and not state:
                for name,_ in routes: record(role,locale,name,'BLOCKED','Missing dedicated development storage state')
                continue
            context = browser.new_context(storage_state=state or None, color_scheme='dark', viewport={'width':1440,'height':900})
            page = context.new_page(); errors=[]
            page.on('console', lambda msg: errors.append(msg.text) if msg.type in ('warning','error') and related.search(msg.text) else None)
            page.on('pageerror', lambda error: errors.append(str(error)))
            for name, route in routes:
                if route.endswith('/') and name != 'home':
                    record(role,locale,name,'BLOCKED','Supply real development resource ID'); continue
                errors.clear(); url=base+('/en' if locale=='en' else '')+route
                try:
                    response=page.goto(url,wait_until='domcontentloaded',timeout=30000)
                    page.wait_for_timeout(1500)
                    assert response and response.status < 400, f'HTTP {response.status if response else None}'
                    assert not re.search(r'/auth(?:/|$)',page.url), 'Redirected to authentication'
                    assert page.locator('html').get_attribute('lang') == locale, 'Wrong language'
                    assert page.locator('html').get_attribute('dir') == ('rtl' if locale=='ar' else 'ltr'), 'Wrong direction'
                    assert not errors, '; '.join(errors)
                    if os.getenv('TABIBI_CAPTURE_SCREENSHOTS')=='1':
                        page.screenshot(path=str(output/f'{role}-{locale}-{name}.png'),full_page=True)
                    record(role,locale,name,'PASSED','Route, language, direction and related console checks; not a full data/workflow test')
                    if name=='verification':
                        back=page.get_by_role('button',name=re.compile('Back to profile|العودة|رجوع',re.I))
                        back.click(); page.wait_for_url('**/patient/profile'); assert not errors
                        record(role,locale,'back-to-profile','PASSED')
                except Exception as e:
                    record(role,locale,name,'FAILED',str(e).splitlines()[0])
            # Test persisted settings on a real route, before app hydration when possible.
            for selected in ['light','dark','system']:
                errors.clear()
                try:
                    page.evaluate('(value) => localStorage.setItem("tabibi-theme", value)',selected)
                    page.reload(wait_until='domcontentloaded'); page.wait_for_timeout(500)
                    expected='dark' if selected=='system' else selected
                    assert page.locator('html').get_attribute('data-theme')==expected
                    assert page.evaluate('localStorage.getItem("tabibi-theme")')==selected
                    assert not errors, '; '.join(errors)
                    record(role,locale,'refresh-theme-'+selected,'PASSED')
                except Exception as e: record(role,locale,'refresh-theme-'+selected,'FAILED',str(e).splitlines()[0])
            context.close()
    browser.close()
(output/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
sys.exit(0 if all(r['status']=='PASSED' for r in results) else 1)
