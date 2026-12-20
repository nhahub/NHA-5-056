"""Guarded browser acceptance. Never logs URLs, cookies, evidence or QR secrets.
Default: isolated browser capability check, not the application. --live: real
patient pages, separately authenticated contexts and disposable fixture data.
--live defaults to same-device capture; --live --qr exercises QR pairing on a
trusted local HTTPS alias mapped to loopback.
"""
import argparse
import base64
import contextlib
import http.server
import json
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]


def check(ok, label):
    if not ok:
        raise AssertionError(label)
    print(f'PASS: {label}', flush=True)


def origin(value, *, same_device=False, qr=False):
    u = urlsplit(value)
    loopback = u.hostname in ('localhost', '127.0.0.1', '::1')
    valid = (u.scheme == 'https' and u.hostname == 'tabibi.test') if qr else (loopback and (u.scheme == 'https' or (same_device and u.scheme == 'http')))
    if (not valid or u.username or u.password or u.path not in ('', '/') or u.query or u.fragment):
        raise ValueError('Live browser requires a local loopback origin; QR mode requires trusted HTTPS tabibi.test mapped to loopback')
    return value.rstrip('/')


def local_state(name):
    raw = os.environ.get(name)
    if not raw or not Path(raw).is_file():
        raise ValueError(f'Missing disposable state: {name}')
    p = Path(raw).resolve()
    if p.is_relative_to(ROOT):
        raise ValueError('Store browser authentication states outside the source tree')
    return str(p)


def probe(browser):
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = b'<!doctype html><meta charset="utf-8"><video muted playsinline></video>'
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_):
            pass

    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        ctx = browser.new_context(permissions=['camera'])
        try:
            page = ctx.new_page()
            page.goto(f'http://127.0.0.1:{server.server_port}/', timeout=15000)
            result = page.evaluate('''async () => {
                const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
                try {
                  const v = document.querySelector('video'); v.srcObject = stream; await v.play();
                  const c = document.createElement('canvas'); c.width=v.videoWidth; c.height=v.videoHeight;
                  c.getContext('2d').drawImage(v,0,0); const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));
                  return {secure:isSecureContext,width:c.width,height:c.height,type:blob?.type,size:blob?.size};
                } finally {stream.getTracks().forEach(t=>t.stop());}
            }''')
            check(result['secure'], 'Chromium secure context on loopback')
            check(result['width'] >= 320 and result['height'] >= 320, 'synthetic camera stream dimensions')
            check(result['type'] == 'image/jpeg' and result['size'] > 0, 'canvas JPEG capture')
        finally:
            ctx.close()
            server.shutdown()
            thread.join(timeout=5)


def live(browser, base, states, locale):
    # Restrict all requests to the selected local web origin. This avoids real-site
    # redirects and external analytics; the pilot backend itself must be isolated.
    prefix = '/en' if locale == 'en' else ''
    endpoint = base + '/api/v1/patient/verification/capture'
    messages = json.loads((ROOT / f'apps/client/web/src/messages/{locale}/patient.json').read_text(encoding='utf-8'))['verification']
    t, a = messages['capture'], messages['actions']
    def local_route(route):
        u = urlsplit(route.request.url)
        if u.scheme in ('data', 'blob') or f'{u.scheme}://{u.netloc}' == base:
            route.continue_()
        else:
            route.abort()
    contexts = []
    try:
        for state, mobile in zip(states, (False, True, True)):
            ctx = browser.new_context(storage_state=state, permissions=['camera'],
                                      viewport={'width':390,'height':844} if mobile else {'width':1440,'height':900},
                                      is_mobile=mobile, has_touch=mobile, service_workers="block")
            contexts.append(ctx)
            ctx.route('**/*', local_route)
        desktop, phone, foreign = [c.new_page() for c in contexts]
        desktop.goto(base + prefix + '/patient/verification', wait_until='domcontentloaded', timeout=30000)
        desktop.get_by_role('button', name=a['resumeVerification'], exact=True).click(timeout=20000)
        # Fixture already contains synthetic front/back evidence; no real ID upload.
        for _ in range(2):
            desktop.get_by_role('button', name=a['next'], exact=True).click(timeout=10000)
        generate = desktop.get_by_role('button', name=t['generate'], exact=True)
        check(generate.is_enabled(), 'QR generation available on HTTPS')
        with desktop.expect_response(lambda r: r.url == endpoint+'/sessions' and r.request.method == 'POST', timeout=20000) as pending:
            generate.click()
        issued = pending.value
        check(issued.status == 201, 'real capture session issued')
        payload = issued.json()['data']
        cid, secret = payload['captureId'], payload['secret']
        if not re.fullmatch(r'[0-9a-f]{32}', cid) or not re.fullmatch(r'[A-Za-z0-9_-]{43}', secret):
            raise AssertionError('capture credential format')
        qr = desktop.get_by_role('img', name=t['qrAlt'], exact=True)
        qr.wait_for(state='visible')
        # Decode the actual rendered QR to ensure the browser emitted the right link.
        import cv2
        import numpy as np
        src = qr.get_attribute('src') or ''
        if not src.startswith('data:image/png;base64,'):
            raise AssertionError('QR is not locally generated PNG')
        image = cv2.imdecode(np.frombuffer(base64.b64decode(src.split(',',1)[1]), dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
        decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(image)
        expected = base + prefix + '/patient/verification/camera#' + cid + '.' + secret
        check(decoded == expected, 'rendered QR matches issued same-origin link')
        with foreign.expect_response(lambda r: r.url == endpoint+'/inspect' and r.request.method == 'POST', timeout=30000) as denied:
            foreign.goto(expected, wait_until='domcontentloaded', timeout=30000)
        check(denied.value.status == 409, 'foreign authenticated account rejected by capture API')
        foreign.get_by_text(t['invalid'], exact=True).wait_for(timeout=20000)
        check(foreign.get_by_role('button', name=t['open'], exact=True).count() == 0, 'other account cannot open QR')
        phone.goto(expected, wait_until='domcontentloaded', timeout=30000)
        phone.get_by_text(t['consent'], exact=True).wait_for(timeout=20000)
        check(not urlsplit(phone.url).fragment, 'QR credentials removed from browser location')
        open_camera = phone.get_by_role('button', name=t['open'], exact=True)
        check(not open_camera.is_enabled(), 'camera consent required')
        phone.get_by_role('checkbox', name=t['consent'], exact=True).check()
        open_camera.click()
        phone.get_by_role('button', name=t['take'], exact=True).click(timeout=20000)
        phone.get_by_role('img', name=t['preview'], exact=True).wait_for()
        phone.get_by_role('button', name=t['retake'], exact=True).click()
        phone.get_by_role('button', name=t['take'], exact=True).click(timeout=20000)
        phone.get_by_role('img', name=t['preview'], exact=True).wait_for()
        with phone.expect_response(lambda r:r.url == endpoint+'/upload' and r.request.method == 'POST', timeout=90000) as uploaded:
            phone.get_by_role('button', name=t['send'], exact=True).click()
        check(uploaded.value.status == 201, 'real backend accepted synthetic camera capture')
        phone.get_by_text(t['done'], exact=True).wait_for(timeout=20000)
        desktop.get_by_text(t['received'], exact=True).wait_for(timeout=25000)
        check(desktop.get_by_role('button', name=a['next'], exact=True).is_enabled(), 'desktop synchronized without reload')
        phone.goto(expected, wait_until='domcontentloaded', timeout=30000)
        phone.get_by_text(t['invalid'], exact=True).wait_for(timeout=20000)
        check(phone.get_by_role('button', name=t['open'], exact=True).count() == 0, 'consumed QR cannot be reused')
        print('Scope: camera flow only; no final application submission or real identity verification.', flush=True)
    finally:
        for context in reversed(contexts):
            with contextlib.suppress(Exception):
                context.close()



def live_same_device(browser, base, states, locale):
    prefix = '/en' if locale == 'en' else ''
    endpoint = base + '/api/v1/patient/verification/capture'
    messages = json.loads((ROOT / f'apps/client/web/src/messages/{locale}/patient.json').read_text(encoding='utf-8'))['verification']
    t, a = messages['capture'], messages['actions']
    def local_route(route):
        u = urlsplit(route.request.url)
        if u.scheme in ('data', 'blob') or f'{u.scheme}://{u.netloc}' == base:
            route.continue_()
        else:
            route.abort()
    contexts = []
    try:
        for state in states:
            ctx = browser.new_context(storage_state=state, permissions=['camera'], viewport={'width':1440,'height':900}, service_workers='block')
            contexts.append(ctx)
            ctx.route('**/*', local_route)
        desktop, foreign = [c.new_page() for c in contexts]
        desktop.goto(base + prefix + '/patient/verification', wait_until='domcontentloaded', timeout=30000)
        desktop.get_by_role('button', name=a['resumeVerification'], exact=True).click(timeout=20000)
        # Fixture includes both front/back ID evidence and no previously captured selfie.
        for _ in range(2):
            desktop.get_by_role('button', name=a['next'], exact=True).click(timeout=10000)
        start = desktop.get_by_role('button', name=t['useCamera'], exact=True)
        start.wait_for(timeout=20000)
        check(start.is_enabled(), 'desktop same-device camera available without staff assistance')
        check(not desktop.get_by_role('button', name=t['generate'], exact=True).is_enabled(), 'loopback QR disabled')
        original_url = desktop.url
        with desktop.expect_response(lambda r: r.url == endpoint+'/sessions' and r.request.method == 'POST', timeout=20000) as pending:
            start.click()
        issued = pending.value
        check(issued.status == 201, 'real capture session issued for current device')
        payload = issued.json()['data']
        cid, secret = payload['captureId'], payload['secret']
        if not re.fullmatch(r'[0-9a-f]{32}', cid) or not re.fullmatch(r'[A-Za-z0-9_-]{43}', secret):
            raise AssertionError('capture credential format')
        desktop.get_by_text(t['consent'], exact=True).wait_for(timeout=20000)
        check(desktop.url == original_url and not urlsplit(desktop.url).fragment, 'inline capture preserves verification page and does not add capability to URL')
        foreign_url = base + prefix + '/patient/verification/camera#' + cid + '.' + secret
        with foreign.expect_response(lambda r: r.url == endpoint+'/inspect' and r.request.method == 'POST', timeout=30000) as denied:
            foreign.goto(foreign_url, wait_until='domcontentloaded', timeout=30000)
        check(denied.value.status == 409, 'foreign account cannot reuse direct capture capability')
        open_camera = desktop.get_by_role('button', name=t['open'], exact=True)
        check(not open_camera.is_enabled(), 'consent is required')
        desktop.get_by_role('checkbox', name=t['consent'], exact=True).check()
        open_camera.click()
        desktop.get_by_role('button', name=t['take'], exact=True).click(timeout=20000)
        desktop.get_by_role('img', name=t['preview'], exact=True).wait_for(timeout=20000)
        check(desktop.locator('video').evaluate('(v) => v.srcObject === null'), 'camera stream detached after capture')
        desktop.get_by_role('button', name=t['retake'], exact=True).click()
        desktop.get_by_role('button', name=t['take'], exact=True).click(timeout=20000)
        desktop.get_by_role('img', name=t['preview'], exact=True).wait_for(timeout=20000)
        with desktop.expect_response(lambda r:r.url == endpoint+'/upload' and r.request.method == 'POST', timeout=90000) as uploaded:
            desktop.get_by_role('button', name=t['send'], exact=True).click()
        check(uploaded.value.status == 201, 'real backend accepted current-device synthetic selfie')
        desktop.get_by_text(t['received'], exact=True).wait_for(timeout=25000)
        check(desktop.url == original_url, 'completed without page navigation')
        check(desktop.get_by_role('button', name=a['next'], exact=True).is_enabled(), 'verified document ID allows next step')
        foreign.goto(foreign_url, wait_until='domcontentloaded', timeout=30000)
        foreign.get_by_text(t['invalid'], exact=True).wait_for(timeout=20000)
        print('Scope: current-device camera workflow using disposable synthetic evidence; no final submission or real identity verification.', flush=True)
    finally:
        for context in reversed(contexts):
            with contextlib.suppress(Exception):
                context.close()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    parser.add_argument('--qr', action='store_true', help='Run cross-context QR acceptance with trusted local HTTPS tabibi.test')
    parser.add_argument('--locale', choices=['en','ar'], default='en')
    args=parser.parse_args()
    if args.qr and not args.live:
        parser.error('--qr requires --live')
    if args.live:
        try:
            if os.getenv('TABIBI_LIVE_BROWSER_TEST') != 'disposable-patient-fixture':
                raise ValueError('Explicit disposable fixture opt-in required')
            base=origin(os.environ.get('TABIBI_TEST_WEB_ORIGIN',''), same_device=not args.qr, qr=args.qr)
            names=('TABIBI_DESKTOP_STATE','TABIBI_PHONE_STATE','TABIBI_FOREIGN_STATE') if args.qr else ('TABIBI_DESKTOP_STATE','TABIBI_FOREIGN_STATE')
            states=[local_state(x) for x in names]
            if len(set(states)) != len(names):
                raise ValueError('Supply separate browser state files')
        except ValueError as exc:
            print(f'BLOCKED: {exc}')
            return 2
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE') or None,
                                       args=['--use-fake-device-for-media-stream'] + (['--host-resolver-rules=MAP tabibi.test 127.0.0.1'] if args.qr else []))
            try:
                if args.live and args.qr: live(browser, base, states, args.locale)
                elif args.live: live_same_device(browser, base, states, args.locale)
                else: probe(browser)
            finally: browser.close()
        return 0
    except Exception as exc:
        # Playwright errors can contain URLs and request data. Never dump them.
        print(f'FAILED or BLOCKED: {type(exc).__name__}; inspect the last passed check in the isolated environment.')
        return 1

if __name__=='__main__': sys.exit(main())
