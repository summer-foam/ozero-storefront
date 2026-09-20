"""Local analytics smoke test. All APIs and external assets are intercepted.

Run against a built storefront, never a production host:
  python scripts/analytics-browser-check.py --base-url http://localhost:3099 --mode disabled
  python scripts/analytics-browser-check.py --base-url http://localhost:3099 --mode stub

Stub mode needs test analytics runtime config and synthetic public privacy config.
It verifies application integration, NOT Google reception or cross-domain cookies.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:3099')
parser.add_argument('--mode', choices=['disabled', 'stub'], default='disabled')
args = parser.parse_args()
base = args.base_url.rstrip('/')
assert urlparse(base).hostname in ['localhost', '127.0.0.1'], 'Local test servers only'
app = 'document.querySelector("#__nuxt").__vue_app__.$nuxt'
product = {
    'id': 'gid://shopify/Product/10', 'slug': 'analytics-test-gloves', 'title': 'Analytics Test Gloves',
    'image': '', 'price': 19.95, 'currency': 'USD', 'available': True,
}
privacy_script = """
window.__ozeroTestConsent = {analytics:false, marketing:false, saleOfData:false};
window.Shopify = { customerPrivacy: {
 analyticsProcessingAllowed: () => window.__ozeroTestConsent.analytics,
 marketingAllowed: () => window.__ozeroTestConsent.marketing,
 currentVisitorConsent: () => ({analytics: window.__ozeroTestConsent.analytics ? "yes" : "no", marketing: window.__ozeroTestConsent.marketing ? "yes" : "no", preferences: "no", sale_of_data: window.__ozeroTestConsent.saleOfData ? "yes" : "no"}),
 setTrackingConsent: (consent, callback) => { Object.assign(window.__ozeroTestConsent, consent); document.dispatchEvent(new Event("visitorConsentCollected")); callback(); },
 saleOfDataAllowed: () => window.__ozeroTestConsent.saleOfData
}};
"""

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        context = browser.new_context(viewport={'width': 1280, 'height': 900})
        context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session', 'true')")
        gtm_requests = []
        blocked_external = []
        errors = []

        def intercept(route):
            request = route.request
            parsed = urlparse(request.url)
            if parsed.hostname not in ['localhost', '127.0.0.1']:
                if parsed.path.endswith('/consent-tracking-api/v0.1/consent-tracking-api.js'):
                    route.fulfill(content_type='text/javascript', body=privacy_script)
                elif parsed.hostname == 'www.googletagmanager.com' and parsed.path == '/gtm.js':
                    gtm_requests.append('gtm.js')
                    route.fulfill(content_type='text/javascript', body='window.google_tag_manager = {};')
                else:
                    blocked_external.append(parsed.hostname)
                    route.abort()
                return
            if parsed.path.startswith('/api/'):
                if parsed.path.endswith('/auth/session'):
                    route.fulfill(json={'user': None})
                elif parsed.path.endswith('/cart'):
                    route.fulfill(json={'cart': None})
                elif parsed.path.endswith('/catalog'):
                    route.fulfill(json={'products': [product], 'totalCount': 1, 'pageInfo': {'hasNextPage': False, 'endCursor': None}})
                else:
                    route.fulfill(json={})
                return
            route.continue_()

        context.route('**/*', intercept)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base + '/about', wait_until='networkidle', timeout=60000)
        page.wait_for_function(f'Boolean({app}?.$analytics?.getState().context.pageLocation)', timeout=30000)
        # Inspect the live footer before selecting its control.
        assert 'Cookie settings' in page.locator('footer button').all_text_contents()
        expect(page.get_by_role('button', name='Cookie settings', exact=True)).to_be_enabled()

        if args.mode == 'disabled':
            assert page.evaluate(f'{app}.$analytics.getState().enabled') is False
            page.get_by_role('button', name='Cookie settings', exact=True).click()
            expect(page.get_by_role('alert').filter(has_text='Unable to open cookie settings')).to_be_visible()
            assert not gtm_requests
            assert page.evaluate('(window.dataLayer || []).filter(e => e.event?.startsWith("ozero_")).length') == 0
        else:
            page.wait_for_function(f'{app}.$analytics.getState().permissions.ready')
            assert page.evaluate(f'{app}.$analytics.getState().enabled') is True
            assert not gtm_requests
            page.evaluate(f'{app}.$analytics.track({{name:"newsletter_popup_success",payload:{{email:"private@example.com"}}}})')
            page.evaluate('window.__ozeroTestConsent.analytics=true; document.dispatchEvent(new Event("visitorConsentCollected"))')
            page.wait_for_function('(window.dataLayer || []).some(e => e.event === "ozero_page_view")')
            assert len(gtm_requests) == 1
            control = page.evaluate('(window.dataLayer || []).map(e => e.event).filter(Boolean)')
            assert control.index('ozero_consent_update') < control.index('ozero_analytics_ready') < control.index('ozero_page_view')
            assert 'ozero_ads_ready' not in control
            assert 'ozero_newsletter_popup_success' not in control

            def navigate(path):
                page.evaluate(f'path => {app}.$router.push(path)', path)
                page.wait_for_load_state('networkidle')
                page.wait_for_function(f'{app}.$analytics.getState().context.pageLocation !== ""')

            navigate('/search/gloves')
            navigate('/search/gloves?page=2')
            pages_before_hash = page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length')
            navigate('/search/gloves?page=2#details')
            assert page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length') == pages_before_hash
            locations = page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").map(e => e.ozero_params.page_location)')
            assert base + '/search?page=2' in locations, locations
            before_private = page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length')
            navigate('/account/favorites?token=private-test')
            assert page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length') == before_private
            assert page.evaluate(f'{app}.$analytics.getState().context.pageLocation') == base + '/private'
            navigate('/about')
            page.evaluate('window.__ozeroTestConsent.analytics=false; document.dispatchEvent(new Event("visitorConsentCollected"))')
            count = page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length')
            navigate('/contact?email=private-test')
            assert page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_page_view").length') == count
            latest = page.evaluate('(window.dataLayer || []).filter(e => e.event === "ozero_consent_update").at(-1).ozero_consent')
            assert latest['analytics_storage'] == 'denied'
            data = page.evaluate('JSON.stringify(window.dataLayer || [])')
            assert 'private-test' not in data and 'private@example.com' not in data
            assert len(gtm_requests) == 1

        assert not errors, errors
        result = {'mode': args.mode, 'passed': True, 'gtm_stub_requests': len(gtm_requests), 'page_errors': errors,
                  'note': 'External requests intercepted; this does not verify Google reception.'}
        Path('test-results/analytics').mkdir(parents=True, exist_ok=True)
        Path(f'test-results/analytics/{args.mode}.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(json.dumps(result))
        context.close()
    finally:
        browser.close()
