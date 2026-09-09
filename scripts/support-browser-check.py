"""Read-only support-page browser check, including responsive layout and real APIs."""
import argparse
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

sys.stdout.reconfigure(encoding='utf-8')
parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://localhost:3001')
args = parser.parse_args()
output = Path(__file__).resolve().parents[1] / 'tmp' / 'support-content'
output.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    pages = ['about', 'faq', 'policies/shipping', 'policies/returns', 'policies/privacy', 'policies/terms']
    for path in pages:
        response = page.goto(args.base + '/' + path, wait_until='networkidle', timeout=60000)
        assert response.status == 200, (path, response.status)
        expect(page.locator('main h1')).to_be_visible()
        api = page.request.get(args.base + '/api/shopify/support?page=' + path.split('/')[-1] + '&locale=en')
        assert api.ok, (path, api.status)
        payload = api.json()
        if 'policy' in payload and payload['policy']:
            expect(page.locator('.policy-prose')).to_be_visible()
            for heading in payload['policy']['contents']:
                expect(page.locator('#' + heading['slug'])).to_have_count(1)
                expect(page.locator('a[href="#' + heading['slug'] + '"]')).to_have_count(1)
            assert page.locator('.policy-prose [style]').count() == 0, 'Unexpected Shopify inline styles'
        elif not payload.get('categories') and not any(payload.get('about', {}).values()):
            assert 'Content is being updated' in page.locator('main.bg-white').inner_text(), path
        page.screenshot(path=str(output / (path.replace('/', '-') + '-desktop.png')), full_page=True)
        print('PASS desktop', path, flush=True)
        page.set_viewport_size({'width': 390, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Horizontal overflow: ' + path
        page.screenshot(path=str(output / (path.replace('/', '-') + '-mobile.png')), full_page=True)
        page.set_viewport_size({'width': 1440, 'height': 1000})
    page.goto(args.base + '/ja/faq', wait_until='networkidle', timeout=60000)
    japanese = page.request.get(args.base + '/api/shopify/support?page=faq&locale=ja').json()
    if japanese.get('categories'):
        for category in japanese['categories']:
            expect(page.locator('a[href="#' + category['slug'] + '"]')).to_be_visible()
    else:
        assert 'ただいま内容を更新中です' in page.locator('main.bg-white').inner_text()
    assert page.locator('link[rel="canonical"]').get_attribute('href').endswith('/ja/faq')
    print('PASS Japanese content/empty state and canonical', flush=True)

    # Exercise client navigation (without a document reload) through policy composables.
    page.goto(args.base + '/policies/terms', wait_until='networkidle')
    for target, title in [('privacy', 'Privacy Policy'), ('returns', 'Returns & Refunds'), ('shipping', 'Shipping Policy')]:
        current = page.request.get(args.base + '/api/shopify/support?page=' + target + '&locale=en').json()
        title = (current.get('policy') or {}).get('title') or title
        page.locator('a[href="/policies/' + target + '"]').first.click()
        expect(page.locator('main h1')).to_have_text(title)
        page.wait_for_function('(suffix) => document.querySelector("link[rel=canonical]")?.href.endsWith(suffix)', arg='/policies/' + target)
        assert page.locator('title').count() == 1
    print('PASS policy client navigation and canonical updates', flush=True)

    # Browser-only fixtures: no content is created in Shopify. The Nuxt app still
    # renders its real components and performs its real page-level requests.
    fixture_page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    fixture_page.on('pageerror', lambda error: errors.append(str(error)))
    section = {
        'title': 'Made for everyday movement', 'eyebrow': 'Our story', 'body': 'From material choice to everyday use.',
        'secondaryBody': 'Designed around real hands.', 'image': {'url': '/generated/about-hero-winter-gloves.png', 'alt': 'Winter gloves'},
        'button': {'label': 'Explore gloves', 'url': '/'}, 'secondaryButton': {'label': 'Read the blog', 'url': '/blog'},
        'items': [{'id': 'daily', 'title': 'Daily durability', 'body': 'Made for repeated use.', 'value': 'Daily', 'kicker': '01', 'icon': 'i-lucide-shield-check'}],
    }
    faq = {'categories': [{'slug': 'orders', 'title': 'Order support', 'description': 'Help with your purchase.', 'items': [{'id': 'track', 'question': 'Where is my parcel?', 'answer': 'Use the tracking link in your email.'}]}]}
    fail_faq = {'enabled': True}

    def fixture(route):
        from urllib.parse import parse_qs, urlparse
        key = parse_qs(urlparse(route.request.url).query).get('page', [''])[0]
        if key == 'about':
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'about': {key: section for key in ['hero', 'mission', 'craft', 'values', 'process', 'cta']}}))
        elif key == 'faq':
            route.fulfill(status=503 if fail_faq['enabled'] else 200, content_type='application/json', body=json.dumps({'message': 'Test outage'} if fail_faq['enabled'] else faq))
        else:
            route.continue_()

    fixture_page.route('**/api/shopify/support?**', fixture)
    fixture_page.goto(args.base + '/policies/terms', wait_until='networkidle')
    fixture_page.locator('a[href="/about"]').first.click()
    expect(fixture_page.locator('main h1')).to_have_text(section['title'])
    expect(fixture_page.locator('main.bg-white > section')).to_have_count(6)
    expect(fixture_page.locator('main.bg-white img')).to_have_count(2)
    fixture_page.screenshot(path=str(output / 'about-populated-desktop.png'), full_page=True)
    fixture_page.set_viewport_size({'width': 390, 'height': 844})
    assert fixture_page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    fixture_page.screenshot(path=str(output / 'about-populated-mobile.png'), full_page=True)
    fixture_page.locator('a[href="/faq"]').first.click()
    expect(fixture_page.get_by_role('button', name='Try again', exact=True)).to_be_visible(timeout=30000)
    fail_faq['enabled'] = False
    fixture_page.get_by_role('button', name='Try again', exact=True).click()
    expect(fixture_page.locator('a[href="#orders"]')).to_be_visible()
    fixture_page.get_by_role('button', name='Where is my parcel?', exact=True).click()
    expect(fixture_page.get_by_text('Use the tracking link in your email.', exact=True)).to_be_visible()
    fixture_page.screenshot(path=str(output / 'faq-populated-mobile.png'), full_page=True)
    print('PASS populated About layout and FAQ outage/retry/accordion using isolated browser fixtures', flush=True)
    assert not errors, errors
    print('PASS no browser runtime errors', flush=True)
    browser.close()
