"""Browser-only shipping regression. Intercepts APIs; makes no real cart mutations.

Start a non-mock storefront in the desired shipping mode, then run:
  python scripts/cart-shipping-browser-smoke.py --mode dynamic --base-url http://localhost:3108
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:3108')
parser.add_argument('--mode', choices=['fixed', 'dynamic'], required=True)
args = parser.parse_args()
shots = Path('test-results/cart-shipping')
shots.mkdir(parents=True, exist_ok=True)
item = {'id': 'gid://shopify/CartLine/1', 'productId': 'gid://shopify/Product/1', 'skuId': 'gid://shopify/ProductVariant/1', 'title': 'Shipping Test Gloves', 'quantity': 1, 'price': 60, 'lineSubtotal': 60, 'lineTotal': 52, 'image': '', 'variant': 'Black / M', 'currency': 'USD'}
cart = {'id': 'gid://shopify/Cart/test?key=browser-only', 'items': [item], 'currency': 'USD', 'buyerCountryCode': 'US', 'costCurrencyCodes': ['USD'], 'subtotal': 52, 'itemsSubtotal': 60, 'total': 52, 'discountTotal': 8, 'discountCodes': [], 'discounts': [{'source': 'automatic', 'target': 'items', 'amount': 8}]}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        for width in [1440, 390]:
            context = browser.new_context(viewport={'width': width, 'height': 1000})
            context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session','true');localStorage.setItem('ozero_cart_v1'," + json.dumps(json.dumps({'cartId': cart['id'], 'items': cart['items']})) + ");")
            state = {'quotes': 0, 'fail': False}
            def api(route):
                path = urlparse(route.request.url).path
                if path == '/api/shopify/auth/session':
                    route.fulfill(json={'user': None, 'sessionKey': None})
                elif path == '/api/shopify/cart':
                    route.fulfill(json={'cart': cart})
                elif path == '/api/shopify/shipping':
                    state['quotes'] += 1
                    body = route.request.post_data_json
                    assert body['address']['zip'] in ['10012', '10013']
                    if state['fail']:
                        route.fulfill(status=502, json={'statusCode': 502, 'statusMessage': 'Temporary test failure'})
                    else:
                        route.fulfill(json={'cart': cart, 'estimate': {'status': 'ready', 'source': 'shopify', 'amountCents': 1200, 'currency': 'USD', 'isFrom': True, 'groups': [{'id': 'g1', 'options': [{'handle': 'standard', 'title': 'Standard delivery', 'amountCents': 1200}, {'handle': 'express', 'title': 'Express delivery', 'amountCents': 2000}]}]}})
                elif path == '/api/shopify/catalog':
                    route.fulfill(json={'products': [], 'collections': []})
                else:
                    route.fulfill(json={})
            context.route('**/api/**', api)
            page = context.new_page()
            page.goto(args.base_url.rstrip('/') + '/cart')
            page.wait_for_load_state('networkidle')
            expect(page.get_by_text('Shipping Test Gloves', exact=True)).to_be_visible()
            # Inspect rendered controls before interacting.
            assert page.get_by_role('heading', name='Summary').count() == 1
            summary = page.locator('aside').filter(has=page.get_by_role('heading', name='Summary'))
            checkout = summary.get_by_role('button', name='CHECKOUT', exact=True)
            expect(checkout).to_be_enabled()
            if args.mode == 'fixed':
                expect(page.get_by_text('Estimate shipping', exact=True)).to_have_count(0)
                expect(summary).to_contain_text('$10.00')
                expect(summary).to_contain_text('$62.00')
                assert state['quotes'] == 0
            else:
                expect(summary).to_contain_text('Subtotal after discounts')
                expect(summary).to_contain_text('$52.00')
                page.get_by_text('Estimate shipping', exact=True).click()
                page.get_by_label('Street address', exact=True).fill('131 Greene Street')
                page.get_by_label('City', exact=True).fill('New York')
                page.get_by_label('State or province code', exact=True).fill('NY')
                page.get_by_label('ZIP or postal code', exact=True).fill('10012')
                page.get_by_role('button', name='Check delivery options', exact=True).click()
                expect(summary).to_contain_text('$64.00')
                expect(page.get_by_text('Standard delivery', exact=True)).to_be_visible()
                page.get_by_label('ZIP or postal code', exact=True).fill('10013')
                expect(summary).not_to_contain_text('$64.00')
                state['fail'] = True
                page.get_by_role('button', name='Check delivery options', exact=True).click()
                expect(page.get_by_text('We couldn’t estimate shipping right now. Shipping will be confirmed at checkout.', exact=True)).to_be_visible()
                expect(checkout).to_be_enabled()
                assert state['quotes'] == 2
            assert page.locator('[role="progressbar"]').count() == 0
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(shots / f'{args.mode}-{width}.png'), full_page=True)
            print(f'PASS {args.mode} {width}px: amounts, state, checkout, no progress, no horizontal overflow')
            context.close()
    finally:
        browser.close()
