"""Guest-only browser smoke test. Requires a running storefront and Python Playwright.

No Shopify customer is created and no Admin mutation is made. Browser storage is disposable.
Run: python scripts/shopify-wishlist-smoke.py --base-url http://localhost:3099
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs, urlencode
from playwright.sync_api import sync_playwright, expect, TimeoutError as PlaywrightTimeout

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:3099')
args = parser.parse_args()
base = args.base_url.rstrip('/')

def settle(page):
    try:
        page.wait_for_load_state('networkidle', timeout=10000)
    except PlaywrightTimeout:
        # Third-party assets can keep network activity open after hydration.
        # Every interaction below also asserts its actual visible/enabled UI state.
        print('Network remains active; checking wishlist controls directly.')

def visit(page, url):
    page.goto(url, wait_until='domcontentloaded')
    settle(page)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        for viewport in [{'width': 1440, 'height': 1000}, {'width': 390, 'height': 844}]:
            context = browser.new_context(viewport=viewport)
            context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session', 'true')")
            page = context.new_page()
            page.set_default_navigation_timeout(90000)
            page.set_default_timeout(15000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            catalog = context.request.get(base + '/api/shopify/catalog?operation=products&first=1&country=US&language=EN')
            assert catalog.ok, f'Catalog HTTP {catalog.status}'
            product = catalog.json()['products'][0]
            visit(page, base + '/product/' + product['slug'])
            button = page.get_by_role('button', name='Save', exact=True)
            expect(button).to_be_visible()
            expect(button).to_be_enabled()
            button.click()
            expect(page.get_by_role('button', name='Saved', exact=True)).to_have_attribute('aria-pressed', 'true')
            assert json.loads(page.evaluate("localStorage.getItem('ozero_guest_wishlist_v1')")) == [product['id']]
            page.reload(wait_until='domcontentloaded')
            settle(page)
            expect(page.get_by_role('button', name='Saved', exact=True)).to_have_attribute('aria-pressed', 'true')
            visit(page, base + '/account/favorites')
            expect(page.get_by_role('heading', name='Saved Items', exact=True)).to_be_visible()
            expect(page.get_by_role('link', name='View ' + product['title'], exact=True)).to_be_visible()
            login_href = page.get_by_role('link', name='Sign in to sync favorites').get_attribute('href')
            assert urlparse(login_href).path == '/login'
            assert parse_qs(urlparse(login_href).query)['redirect'] == ['/account/favorites']
            page.get_by_role('button', name='Remove', exact=True).click()
            expect(page.get_by_text('No saved items yet', exact=True)).to_be_visible()
            visit(page, base + '/product/' + product['slug'])
            expect(page.get_by_role('button', name='Save', exact=True)).to_have_attribute('aria-pressed', 'false')
            # Exercise the real UI and client request, but intercept authentication:
            # real Shopify email verification needs the deployed HTTPS callback.
            attempts = []
            email_address = 'shopper+saved@example.com'
            destination = 'https://shopify.com/authentication/test/oauth/authorize?' + urlencode({'login_hint': email_address})
            def start_login(route):
                assert route.request.method == 'POST'
                attempts.append(route.request.post_data_json)
                if len(attempts) == 1:
                    route.fulfill(status=503, json={'statusMessage': 'Temporarily unavailable'})
                else:
                    route.fulfill(json={'url': destination})
            page.route('**/api/shopify/auth/login', start_login)
            page.route('https://shopify.com/authentication/test/**', lambda route: route.fulfill(body='Mock Shopify authorization handoff'))
            for entry in ['/login', '/register', '/forgot-password']:
                visit(page, base + entry)
                expect(page.locator('input[type="email"]')).to_be_visible()
                expect(page.locator('input[type="password"]')).to_have_count(0)
                expect(page.get_by_role('button', name='Continue', exact=True)).to_be_visible()
            visit(page, base + '/ja/login?redirect=%2Fja%2Faccount%2Ffavorites')
            field = page.locator('input[type="email"]')
            button = page.get_by_role('button', name='続ける', exact=True)
            button.click()
            assert not attempts, 'Empty email must not submit'
            field.fill('invalid-email')
            button.click()
            assert not attempts, 'Invalid email must not submit'
            field.fill(email_address)
            screenshot_dir = Path('temp/wishlist-smoke')
            screenshot_dir.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(screenshot_dir / f"email-{viewport['width']}.png"), full_page=True)
            button.click()
            expect(page.get_by_role('alert')).to_be_visible()
            expect(field).to_have_value(email_address)
            expect(button).to_be_enabled()
            button.click()
            page.wait_for_url(destination)
            assert attempts == [{'email': email_address, 'redirect': '/ja/account/favorites'}] * 2
            assert not errors, '\n'.join(errors)
            print(f"PASS {viewport['width']}px: guest save, refresh, list, remove; email validation, retry and mocked OAuth handoff; no browser errors")
            context.close()
    finally:
        browser.close()
