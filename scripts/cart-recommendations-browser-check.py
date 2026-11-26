"""Responsive cart recommendation regression with intercepted APIs.

Run against a local non-mock storefront:
  python scripts/cart-recommendations-browser-check.py --base-url http://127.0.0.1:3109

The check creates only isolated browser storage and never reaches Shopify.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright


parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://127.0.0.1:3099')
parser.add_argument('--screenshots', default='test-results/cart-recommendations')
args = parser.parse_args()
base = args.base_url.rstrip('/')
shots = Path(args.screenshots)
shots.mkdir(parents=True, exist_ok=True)

cart_item = {
    'id': 'gid://shopify/CartLine/1',
    'productId': 'gid://shopify/Product/1',
    'skuId': 'gid://shopify/ProductVariant/1',
    'title': 'Cart Test Gloves',
    'quantity': 1,
    'price': 20,
    'image': '',
    'variant': 'Black / M',
    'color': 'Black',
    'size': 'M',
    'currency': 'USD',
    'lineTotal': 20,
}
cart = {
    'id': 'gid://shopify/Cart/123?key=browser-only',
    'items': [cart_item],
    'currency': 'USD',
    'buyerCountryCode': 'US',
    'costCurrencyCodes': ['USD'],
    'subtotal': 20,
    'itemsSubtotal': 20,
    'total': 20,
    'discountCodes': [],
    'discounts': [],
}
recommendation_titles = [
    'OZERO Mens Running & Cycling Gloves, Lightweight Fleece-Lined Touchscreen Winter Gloves',
    'OZERO Womens Winter Scarf Set with Touchscreen Gloves and Fleece-Lined Knit Beanie, 3-Piece',
    'OZERO Bamboo Knee Compression Sleeves',
    'OZERO Kids 3-Piece Scarf, Hat & Stretch Gloves Set, Fleece-Lined Pom-Pom Beanie, Ages 3-8',
]
recommendations = [
    {
        'id': f'gid://shopify/Product/{index}',
        'slug': f'cart-recommendation-{index}',
        'title': title,
        'image': '',
        'price': 20 + index,
        'currency': 'USD',
        'available': True,
    }
    for index, title in enumerate(recommendation_titles, start=2)
]


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        for name, width, height in [('mobile', 390, 844), ('desktop', 1440, 1000)]:
            context = browser.new_context(viewport={'width': width, 'height': height})
            context.add_init_script(
                "sessionStorage.setItem('newsletter_popup_seen_session', 'true');"
                "localStorage.setItem('ozero_cart_v1', "
                + json.dumps(json.dumps({'cartId': cart['id'], 'items': cart['items']}))
                + ");"
            )

            def route_api(route):
                parsed = urlparse(route.request.url)
                if parsed.path == '/api/shopify/auth/session':
                    route.fulfill(json={'user': None})
                elif parsed.path == '/api/shopify/cart':
                    route.fulfill(json={'cart': cart})
                elif parsed.path == '/api/shopify/catalog':
                    assert parse_qs(parsed.query).get('operation') == ['products']
                    route.fulfill(json={
                        'products': recommendations,
                        'totalCount': len(recommendations),
                        'pageInfo': {'hasNextPage': False, 'endCursor': None},
                    })
                else:
                    route.fulfill(json={})

            context.route(base + '/api/**', route_api)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base + '/cart', wait_until='networkidle')

            heading = page.get_by_role('heading', name='Recommended additions', exact=True)
            expect(heading).to_be_visible(timeout=30000)
            checkout = page.get_by_role('button', name='CHECKOUT', exact=True)
            expect(checkout).to_be_visible()
            section = heading.locator('xpath=ancestor::section[1]')
            track = section.locator('xpath=./div[2]')
            cards = track.locator('xpath=./div')
            expect(cards).to_have_count(4)

            metrics = track.evaluate(
                "el => ({ display: getComputedStyle(el).display, overflowX: getComputedStyle(el).overflowX, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth })"
            )
            first = cards.nth(0).bounding_box()
            second = cards.nth(1).bounding_box()
            assert first and second
            add_buttons = track.locator('xpath=./div/button')
            expect(add_buttons).to_have_count(4)
            button_boxes = [add_buttons.nth(i).bounding_box() for i in range(4)]
            assert all(button_boxes), button_boxes
            for box in button_boxes[1:]:
                assert abs(box['y'] - button_boxes[0]['y']) < 1, button_boxes
                assert abs((box['y'] + box['height']) - (button_boxes[0]['y'] + button_boxes[0]['height'])) < 1, button_boxes

            if name == 'mobile':
                promo_toggle = page.get_by_role('button', name='Add a promo code', exact=True)
                expect(promo_toggle).to_be_visible()
                assert checkout.bounding_box()['y'] < heading.bounding_box()['y']
                expect(promo_toggle).to_have_attribute('aria-expanded', 'false')
                promo_toggle.click()
                expect(promo_toggle).to_have_attribute('aria-expanded', 'true')
                promo_input = page.get_by_role('textbox', name='Promo code', exact=True)
                expect(promo_input).to_be_visible()
                apply_button = page.get_by_role('button', name='Apply', exact=True)
                expect(apply_button).to_be_visible()
                input_box = promo_input.bounding_box()
                apply_box = apply_button.bounding_box()
                assert input_box and apply_box
                assert input_box['x'] >= 0 and apply_box['x'] + apply_box['width'] <= width
                assert metrics['display'] == 'flex', metrics
                assert metrics['overflowX'] == 'auto', metrics
                assert metrics['scrollWidth'] > metrics['clientWidth'], metrics
                assert width * 0.68 <= first['width'] <= width * 0.76, first
                assert first['x'] < second['x'] < width, (first, second)
                assert cards.nth(0).evaluate("el => getComputedStyle(el).scrollSnapAlign") == 'start'
                assert cards.nth(0).evaluate("el => getComputedStyle(el).flexShrink") == '0'
                track.evaluate("el => el.scrollTo({ left: el.clientWidth, behavior: 'instant' })")
                page.wait_for_timeout(100)
                assert track.evaluate('el => el.scrollLeft') > 0
                track.evaluate("el => el.scrollTo({ left: 0, behavior: 'instant' })")
            else:
                assert metrics['display'] == 'grid', metrics
                assert metrics['scrollWidth'] == metrics['clientWidth'], metrics
                assert abs(first['y'] - second['y']) < 1, (first, second)

            page.screenshot(path=str(shots / f'{name}.png'), full_page=True)
            assert not errors, errors
            print(f'PASS {name}: four recommendations use the expected responsive layout')
            context.close()
    finally:
        browser.close()
