"""Browser regression with isolated storage and intercepted API responses.

Run against a built, non-mock storefront:
  python scripts/shopify-cart-actions-smoke.py --base-url http://localhost:3099
No customer, merchant, checkout or real cart mutations are made.
"""
import argparse
import copy
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:3099')
parser.add_argument('--screenshots', default='test-results/cart-actions')
args = parser.parse_args()
base = args.base_url.rstrip('/')
shots = Path(args.screenshots)
shots.mkdir(parents=True, exist_ok=True)

product = {
    'id': 'gid://shopify/Product/1', 'slug': 'cart-test-gloves', 'title': 'Cart Test Gloves',
    'image': '', 'images': [], 'price': 20, 'currency': 'USD', 'available': True,
    'description': '', 'subtitle': '', 'features': [], 'specGroups': [], 'videos': [],
    'colors': [{'id': 'Black', 'name': 'Black'}, {'id': 'Blue', 'name': 'Blue'}],
    'sizes': [{'id': 'M', 'label': 'M'}, {'id': 'L', 'label': 'L'}],
    'variants': [
        {'skuId': 'gid://shopify/ProductVariant/1', 'title': 'Black / M', 'colorId': 'Black', 'sizeId': 'M', 'price': 20, 'available': True},
        {'skuId': 'gid://shopify/ProductVariant/2', 'title': 'Black / L', 'colorId': 'Black', 'sizeId': 'L', 'price': 25, 'available': True},
        {'skuId': 'gid://shopify/ProductVariant/3', 'title': 'Blue / M', 'colorId': 'Blue', 'sizeId': 'M', 'price': 25, 'available': False},
    ],
}
original = {
    'id': 'gid://shopify/CartLine/1', 'productId': product['id'], 'skuId': product['variants'][0]['skuId'],
    'title': product['title'], 'quantity': 2, 'price': 20, 'image': '', 'variant': 'Black / M',
    'color': 'Black', 'size': 'M', 'currency': 'USD', 'lineTotal': 40,
}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        for name, width, height, locale in [('desktop', 1440, 1000, ''), ('mobile', 390, 844, ''), ('mobile-ja', 390, 844, '/ja')]:
            cart = {'id': 'gid://shopify/Cart/test?key=test', 'items': [copy.deepcopy(original)], 'currency': 'USD', 'subtotal': 40, 'itemsSubtotal': 40, 'total': 40, 'discountCodes': [], 'discounts': []}
            state = {'fail_update': True, 'fail_remove': True, 'updates': 0, 'removes': 0}
            context = browser.new_context(viewport={'width': width, 'height': height})
            context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session', 'true'); if (!sessionStorage.getItem('cart_actions_seeded')) { localStorage.setItem('ozero_cart_v1', " + json.dumps(json.dumps({'cartId': cart['id'], 'items': cart['items']})) + "); sessionStorage.setItem('cart_actions_seeded', 'true') }")

            def route_api(route):
                path = urlparse(route.request.url).path
                if path == '/api/shopify/auth/session':
                    route.fulfill(json={'user': None})
                elif path == '/api/shopify/cart':
                    body = route.request.post_data_json
                    operation = body['operation']
                    if operation == 'update':
                        state['updates'] += 1
                        assert body['quantity'] == 2
                        if state['fail_update']:
                            state['fail_update'] = False
                            route.fulfill(status=503, json={'statusMessage': 'Test update failure'})
                            return
                        variant = next(v for v in product['variants'] if v['skuId'] == body['variantId'])
                        cart['items'] = [{**original, 'skuId': variant['skuId'], 'variant': variant['title'], 'color': variant['colorId'], 'size': variant['sizeId'], 'price': variant['price'], 'lineTotal': variant['price'] * 2}]
                        cart.update(total=50, subtotal=50, itemsSubtotal=50)
                    if operation == 'remove':
                        state['removes'] += 1
                        if state['fail_remove']:
                            state['fail_remove'] = False
                            route.fulfill(status=503, json={'statusMessage': 'Test removal failure'})
                            return
                        cart['items'] = []
                        cart.update(total=0, subtotal=0, itemsSubtotal=0)
                    route.fulfill(json={'cart': cart})
                elif path == '/api/shopify/catalog':
                    query = parse_qs(urlparse(route.request.url).query)
                    if query.get('operation') == ['product']:
                        assert query.get('productId') == [product['id']]
                        route.fulfill(json={'product': product})
                    else:
                        route.fulfill(json={'products': [], 'pageInfo': {'hasNextPage': False}})
                elif path == '/api/shopify/wishlist/products':
                    route.fulfill(json={'products': [product], 'unavailableIds': []})
                else:
                    route.fulfill(json={})

            context.route('**/api/**', route_api)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base + locale + '/cart', wait_until='networkidle')
            edit = page.get_by_role('button', name='Edit Cart Test Gloves', exact=True)
            expect(edit).to_be_enabled()
            # Inspect the rendered controls before exercising the interaction.
            assert page.get_by_role('button', name='Save Cart Test Gloves for later').count() == 1
            edit.click()
            dialog = page.get_by_role('dialog')
            expect(dialog).to_be_visible()
            expect(dialog.get_by_role('button', name='M', exact=True)).to_have_attribute('aria-pressed', 'true')
            confirm = dialog.locator('[data-test="confirm-variant"]')
            expect(confirm).to_be_disabled()
            dialog.get_by_role('button', name='Blue (sold out)', exact=True).click()
            expect(confirm).to_be_disabled()
            dialog.get_by_role('button', name='Black', exact=True).click()
            dialog.get_by_role('button', name='L', exact=True).click()
            expect(confirm).to_be_enabled()
            page.screenshot(path=str(shots / f'{name}-editor.png'), full_page=True)
            confirm.click()
            expect(dialog.get_by_role('alert')).to_be_visible()
            assert cart['items'][0]['skuId'] == original['skuId']
            retry = '再試行' if locale else 'Try again'
            dialog.get_by_role('button', name=retry, exact=True).click()
            expect(dialog.get_by_role('button', name='M', exact=True)).to_have_attribute('aria-pressed', 'true')
            dialog.get_by_role('button', name='L', exact=True).click()
            confirm.click()
            expect(dialog).not_to_be_visible()
            assert cart['items'][0]['quantity'] == 2 and cart['total'] == 50
            # A reload must preserve the server-confirmed replacement.
            page.reload(wait_until='networkidle')
            expect(edit).to_be_enabled()
            edit.click()
            expect(dialog.get_by_role('button', name='L', exact=True)).to_have_attribute('aria-pressed', 'true')
            dialog.locator('[data-test="cancel-variant"]').click()
            expect(dialog).not_to_be_visible()
            save = page.get_by_role('button', name='Save Cart Test Gloves for later', exact=True)
            save.click()
            expect(page.get_by_role('alert').filter(has_text='お気に入りに保存しましたが' if locale else 'Saved to your Wishlist, but')).to_be_visible()
            expect(save).to_be_visible()
            expect(edit).to_be_visible()
            assert len(cart['items']) == 1
            assert json.loads(page.evaluate("localStorage.getItem('ozero_guest_wishlist_v1')")) == [product['id']]
            page.reload(wait_until='networkidle')
            expect(save).to_be_enabled()
            save.click()
            expect(save).to_have_count(0)
            view = page.get_by_role('link', name='お気に入りを見る' if locale else 'View Wishlist', exact=True)
            expect(view).to_be_visible()
            expect(page.get_by_role('button', name='チェックアウト' if locale else 'CHECKOUT', exact=True)).to_have_count(0)
            assert not cart['items']
            page.screenshot(path=str(shots / f'{name}-saved.png'), full_page=True)
            view.click()
            expect(page).to_have_url(base + locale + '/account/favorites')
            expect(page.get_by_role('link', name='View Cart Test Gloves', exact=True)).to_be_visible()
            assert state['updates'] == 2 and state['removes'] == 2, state
            assert not errors, errors
            print(f'PASS {name}: selection, sold out, update failure/retry, quantity/price, reload, cancel, save/remove failure/retry, Wishlist')
            context.close()
    finally:
        browser.close()
