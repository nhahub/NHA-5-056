"""Opt-in E2E against local Client web + isolated development booking. No production host allowed."""
import os, re, sys, uuid
from urllib.parse import urlparse
if os.environ.get('CHAT_TEST_ALLOW_MUTATION') != '1':
    print('SKIPPED: explicit isolated development fixture authorization required'); sys.exit(77)
from playwright.sync_api import sync_playwright, expect
base=os.environ['CHAT_TEST_WEB_URL'].rstrip('/')
assert urlparse(base).hostname in ('localhost','127.0.0.1'), 'Only loopback development hosts allowed'
booking=os.environ['CHAT_TEST_BOOKING_ID']; assert re.fullmatch(r'[a-fA-F0-9]{24}',booking)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    try:
        contexts=[browser.new_context(storage_state=os.environ[f'CHAT_TEST_{r}_STATE']) for r in ('PATIENT','PROVIDER')]
        pages=[c.new_page() for c in contexts];errors=[]
        for page in pages:
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'MISSING_MESSAGE' in msg.text else None)
        for page,role in zip(pages,('patient','provider')):
            page.goto(f'{base}/en/{role}/messages/booking/{booking}');expect(page.get_by_role('heading',name='Messages',exact=True)).to_be_visible(timeout=20000);expect(page.get_by_label('Write a message')).to_be_visible(timeout=20000)
        marker='E2E '+uuid.uuid4().hex
        pages[0].bring_to_front();pages[0].get_by_label('Write a message').fill(marker);pages[0].get_by_role('button',name='Send',exact=True).click()
        pages[1].bring_to_front();expect(pages[1].get_by_role('log').get_by_text(marker,exact=True)).to_be_visible(timeout=30000)
        reply='Reply '+uuid.uuid4().hex;pages[1].get_by_label('Write a message').fill(reply);pages[1].get_by_role('button',name='Send',exact=True).click()
        pages[0].bring_to_front();expect(pages[0].get_by_role('log').get_by_text(reply,exact=True)).to_be_visible(timeout=30000)
        pages[0].reload();expect(pages[0].get_by_role('log').get_by_text(reply,exact=True)).to_be_visible(timeout=20000)
        pages[0].goto(f'{base}/patient/messages/booking/{booking}');expect(pages[0].get_by_role('heading',name='الرسائل',exact=True)).to_be_visible(timeout=20000);expect(pages[0].get_by_role('log').get_by_text(marker,exact=True)).to_be_visible();assert pages[0].locator('html').get_attribute('dir')=='rtl'
        assert not errors, errors
        print('PASS: two authenticated browser contexts, messages, refresh, Arabic rendering; terminal lifecycle covered separately by HTTP integration.')
    finally: browser.close()
