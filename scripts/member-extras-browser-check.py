"""Local UI regression with intercepted member APIs; never submits real reviews."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:4181')
args = parser.parse_args()
artifacts = Path('test-results/member-extras')
artifacts.mkdir(parents=True, exist_ok=True)
product_id = 'gid://shopify/Product/1'
order_id = 'gid://shopify/Order/1'
line_id = 'gid://shopify/LineItem/1'
session = {'user': {'id': 'gid://shopify/Customer/1', 'email': 'browser-fixture@example.invalid'}, 'sessionKey': 'fixture-session'}
history = [
    {'productId': product_id, 'visitedAt': 1789344000000, 'product': {'id': product_id, 'slug': 'winter-gloves', 'title': 'Winter Gloves', 'image': '', 'price': 29, 'currency': 'USD', 'available': True}},
    {'productId': 'gid://shopify/Product/2', 'visitedAt': 1789257600000, 'product': None},
]
reviews = [
    {'id': 'review-1', 'productId': product_id, 'productTitle': 'Winter Gloves', 'productHandle': '', 'rating': 5, 'title': 'Warm and comfortable', 'body': 'Comfortable on a cold morning.', 'createdAt': '2026-09-14T10:00:00Z', 'status': 'published'},
    {'id': 'review-2', 'productId': product_id, 'productTitle': 'Winter Gloves', 'productHandle': '', 'rating': 4, 'title': 'Good fit', 'body': 'The medium size fits well.', 'createdAt': '2026-09-13T10:00:00Z', 'status': 'unpublished'},
]
state = {'signedIn': True, 'historyFail': False, 'reviewFail': False, 'posts': []}

def intercept(route):
    path = urlparse(route.request.url).path
    def respond(value, status=200):
        route.fulfill(status=status, content_type='application/json', body=json.dumps(value))
    if path == '/api/shopify/auth/session':
        return respond(session if state['signedIn'] else {'user': None, 'sessionKey': None})
    if path == '/api/shopify/wishlist':
        return respond({'productIds': []})
    if path == '/api/shopify/account/history':
        if route.request.method == 'POST':
            body = route.request.post_data_json
            assert route.request.headers.get('x-ozero-session') == session['sessionKey']
            assert body['action'] in ['remove', 'clear']
            if body['action'] == 'clear':
                history.clear()
            else:
                history[:] = [item for item in history if item['productId'] != body['productId']]
            return respond({'ok': True})
        if state['historyFail']:
            return respond({'statusMessage': 'History temporarily unavailable.'}, 502)
        return respond({'items': history})
    if path == '/api/shopify/account/orders':
        return respond({'orders': [{'id': order_id, 'number': '#1001', 'paymentStatus': 'PAID', 'cancelledAt': None}], 'pageInfo': {'hasNextPage': False, 'endCursor': None}})
    if path == '/api/shopify/account/reviews/eligible':
        return respond({'orderId': order_id, 'orderNumber': '#1001', 'products': [{'lineItemId': line_id, 'productId': product_id, 'title': 'Winter Gloves', 'variantTitle': 'Black / M', 'image': ''}]})
    if path == '/api/shopify/account/reviews':
        if route.request.method == 'POST':
            body = route.request.post_data_json
            assert set(body) == {'orderId', 'lineItemId', 'requestId', 'rating', 'title', 'body'}
            assert body['orderId'] == order_id and body['lineItemId'] == line_id
            assert route.request.headers.get('x-ozero-session') == session['sessionKey']
            state['posts'].append(body)
            return respond({'requestId': body['requestId'], 'outcome': 'accepted'})
        if state['reviewFail']:
            return respond({'statusMessage': 'Reviews temporarily unavailable.'}, 502)
        return respond({'reviews': reviews, 'pageInfo': {'page': 1, 'perPage': 20, 'hasNextPage': False}})
    # Do not allow incidental writes during this UI-only verification.
    if route.request.method not in ['GET', 'HEAD']:
        return respond({'ok': True})
    route.continue_()

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    context.add_init_script("localStorage.setItem('newsletter_popup_subscribed', 'true')")
    context.route('**/api/**', intercept)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(args.base + '/account/history', wait_until='networkidle')
    expect(page.get_by_role('heading', name='Recently viewed', exact=True)).to_be_visible()
    expect(page.locator('[data-test="remove-history"]')).to_have_count(2)
    page.screenshot(path=str(artifacts / 'history-desktop.png'), full_page=True)
    page.locator('[data-test="remove-history"]').last.click()
    expect(page.locator('[data-test="remove-history"]')).to_have_count(1)
    page.locator('[data-test="clear-history"]').click()
    page.locator('[data-test="confirm-clear-history"]').click()
    expect(page.locator('[data-test="history-empty"]')).to_be_visible()
    state['historyFail'] = True
    page.reload(wait_until='networkidle')
    expect(page.get_by_role('alert').filter(has_text='History temporarily unavailable.')).to_be_visible()
    state['historyFail'] = False
    page.get_by_role('button', name='Try again', exact=True).click()
    expect(page.locator('[data-test="history-empty"]')).to_be_visible()
    print('PASS history display, unavailable removal, clear, failure and retry', flush=True)

    page.goto(args.base + '/account/reviews', wait_until='networkidle')
    expect(page.get_by_role('heading', name='My reviews', exact=True)).to_be_visible()
    expect(page.get_by_text('Not published', exact=True)).to_be_visible()
    page.get_by_label('Choose an order', exact=True).select_option(order_id)
    page.get_by_label('Choose a product', exact=True).select_option(line_id)
    page.get_by_label('Title (optional)', exact=True).fill('Warm on winter walks')
    page.get_by_label('Your review', exact=True).fill('A comfortable fit and warm fingers.')
    page.get_by_role('button', name='Refresh my reviews', exact=True).click()
    expect(page.get_by_label('Your review', exact=True)).to_have_value('A comfortable fit and warm fingers.')
    page.screenshot(path=str(artifacts / 'reviews-desktop.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Mobile horizontal overflow'
    page.screenshot(path=str(artifacts / 'reviews-mobile.png'), full_page=True)
    page.get_by_role('button', name='Submit review', exact=True).click()
    expect(page.get_by_role('status').filter(has_text='Your review was received.')).to_be_visible()
    assert len(state['posts']) == 1
    print('PASS review status, purchase selection, draft-preserving refresh, one submission and mobile layout', flush=True)

    page.goto(args.base + '/ja/account/reviews', wait_until='networkidle')
    expect(page.get_by_role('heading', name='マイレビュー', exact=True)).to_be_visible()
    expect(page.get_by_text('未公開', exact=True)).to_be_visible()
    page.screenshot(path=str(artifacts / 'reviews-ja-mobile.png'), full_page=True)
    state['signedIn'] = False
    page.goto(args.base + '/account/history', wait_until='networkidle')
    expect(page.get_by_role('link', name='Sign in', exact=True)).to_be_visible()
    assert 'browser-fixture' not in page.locator('body').inner_text()
    print('PASS Japanese member UI and signed-out history state', flush=True)
    browser.close()
    assert not errors, errors
