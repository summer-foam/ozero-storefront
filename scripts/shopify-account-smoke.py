"""Isolated browser acceptance: all customer requests are intercepted; no live writes.
Run against a dev server: python scripts/shopify-account-smoke.py --base-url http://localhost:4173
"""
import argparse, json, time
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect, TimeoutError as PlaywrightTimeout
parser = argparse.ArgumentParser()
parser.add_argument('--base-url', default='http://localhost:4173')
base = parser.parse_args().base_url.rstrip('/')
artifact = Path('.data/account-browser'); artifact.mkdir(parents=True, exist_ok=True)
gid = lambda kind: 'gid://shopify/' + kind + '/1'
profile = dict(id=gid('Customer'), email='buyer@example.com', firstName='Jane', lastName='Doe', nickname='JD', birthday='1990-05-20', gender='female', acceptsMarketing=False)
address = dict(id=gid('CustomerAddress'), firstName='Jane', lastName='Doe',company='',address1='10 Snow Street',address2='',city='Denver',provinceCode='CO',countryCode='US',zip='80201',phone='',isDefault=True)
actions = ['cancel','change_address','return','refund','exchange','confirm_receipt']
order = dict(id=gid('Order'),number='#1001',createdAt='2026-09-01T10:00:00Z',currency='USD',paymentStatus='PAID',fulfillmentStatus='FULFILLED',total=40,cancelledAt=None,paymentUrl=None,shippingAddress=address,
 lines=[dict(id=gid('LineItem'),title='Winter gloves',variantTitle='Small',quantity=2,refundableQuantity=2,price=20,image='',productId=gid('Product'),variantId=gid('ProductVariant'))],
 fulfillments=[dict(id=gid('Fulfillment'),status='SUCCESS',createdAt='2026-09-02T10:00:00Z',estimatedDeliveryAt=None,tracking=[dict(company='DHL',number='TRACK123',url='https://example.com/track')],lines=[dict(lineItemId=gid('LineItem'),quantity=2)],receivedAt=None)],
 returns=[],refunds=[],requests=[],actions={a:dict(eligible=True,mode='declaration' if a=='confirm_receipt' else 'review',reason='Merchant review required.') for a in actions})
def settle(page):
 try: page.wait_for_load_state('networkidle',timeout=10000)
 except PlaywrightTimeout: pass
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 try:
  for locale,width in [('en',1440),('en',390),('ja',390)]:
   context=browser.new_context(viewport=dict(width=width,height=1000))
   context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session','true')")
   writes=[]; saved=dict(profile); addresses=[dict(address)]; requests=[]; failed_once=[False]
   def api(route):
    path=unquote(urlparse(route.request.url).path); method=route.request.method
    if path=='/api/shopify/auth/session': return route.fulfill(json=dict(user=dict(id=gid('Customer'),email=saved['email']),sessionKey='test-binding'))
    if path.startswith('/api/shopify/wishlist'): return route.fulfill(json=dict(productIds=[],products=[],unavailableIds=[]))
    if not path.startswith('/api/shopify/account/'): return route.continue_()
    assert route.request.headers.get('x-ozero-session')=='test-binding'
    data=route.request.post_data_json if route.request.post_data else {}
    if method!='GET': writes.append((path,data))
    if path.endswith('/profile'):
     if method=='PATCH': saved.update(data)
     return route.fulfill(json=saved)
    if path.endswith('/email/start'): return route.fulfill(json=dict(requestId='challenge1',expiresAt=int(time.time()*1000)+600000,resendAt=int(time.time()*1000)+60000))
    if path.endswith('/email/verify'): return route.fulfill(json=dict(ok=True,requiresLogin=True))
    if '/addresses' in path:
     if method=='GET': return route.fulfill(json=addresses)
     if method=='PATCH':
      assert 'id' not in data
      addresses[0].update(data)
     return route.fulfill(json=dict(ok=True))
    if path.endswith('/variant-options'): return route.fulfill(json={gid('Product'):[dict(id='gid://shopify/ProductVariant/2',title='Medium',available=True)]})
    if path.endswith('/actions'):
     req=dict(id=data['requestId'],orderId=gid('Order'),action=data['action'],status='pending',payload=data,createdAt='2026-09-10T00:00:00Z',updatedAt='2026-09-10T00:00:00Z')
     requests.append(req);return route.fulfill(json=req)
    if path.endswith('/requests'): return route.fulfill(json=requests)
    if path.endswith('/orders'): return route.fulfill(json=dict(orders=[order],pageInfo=dict(hasNextPage=False,endCursor=None)))
    if '/orders/' in path: return route.fulfill(json={**order,'requests':requests})
    raise AssertionError(path)
   context.route('**/api/shopify/**',api)
   page=context.new_page();page.set_default_timeout(20000);page.set_default_navigation_timeout(90000)
   errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
   prefix='/ja' if locale=='ja' else ''
   page.goto(base+prefix+'/account/settings',wait_until='domcontentloaded');settle(page)
   expect(page.locator('#customer-nickname')).to_be_visible()
   assert page.locator('input[type=password]').count()==0
   page.locator('#customer-nickname').fill('Mountain friend')
   page.locator('[data-test=profile-form] button[type=submit]').click()
   expect(page.locator('#customer-nickname')).to_have_value('Mountain friend')
   page.wait_for_function("document.querySelector('[data-test=profile-form] button').disabled === false")
   assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')
   page.screenshot(path=str(artifact/f'profile-{locale}-{width}.png'),full_page=True)
   # Open another account section through client routing.
   page.locator(f'nav a[href="{prefix}/account/address-book"]').click();settle(page)
   page.locator('article button').first.click()
   page.locator('#saved-address-address1').fill('12 Snow Street')
   page.locator('.address-form button[type=submit]').click()
   expect(page.get_by_text('12 Snow Street',exact=False)).to_be_visible()
   page.locator(f'nav a[href="{prefix}/account/orders"]').click();settle(page)
   link=page.locator('a[href*="/account/orders/gid"]');expect(link).to_have_count(1)
   assert '%2F' in link.get_attribute('href')
   link.click();settle(page)
   expect(page.get_by_text('Winter gloves',exact=True).first).to_be_visible()
   page.locator('[data-action=exchange]').click()
   expect(page.locator('[data-test=exchange-variant] option').last).to_have_text('Medium')
   page.locator('[data-test=line-quantity]').fill('1')
   page.locator('[data-test=exchange-variant]').select_option('gid://shopify/ProductVariant/2')
   page.locator('[data-test=order-action-form] button[type=submit]').click()
   expect(page.locator('[data-action=exchange]')).to_be_disabled()
   assert requests[-1]['payload']['lines'][0]['exchangeVariantId']=='gid://shopify/ProductVariant/2'
   page.screenshot(path=str(artifact/f'order-{locale}-{width}.png'),full_page=True)
   page.locator(f'nav a[href="{prefix}/account/settings"]').click();settle(page)
   page.locator('#customer-new-email').fill('new@example.com')
   page.locator('#customer-new-email').locator('xpath=ancestor::form').locator('button[type=submit]').click()
   page.locator('#customer-old-code').fill('123456');page.locator('#customer-new-code').fill('654321')
   page.locator('[data-test=email-verify] button[type=submit]').click()
   page.wait_for_url('**/login?**')
   assert 'changed=email' in page.url
   assert not errors, errors
   context.close()
   print(f'PASS {locale} {width}px: profile, address edit, encoded order link, exchange, dual-code email redirect; {len(writes)} intercepted writes')
  # Empty, failed and expired-session states use the same real page orchestration.
  context=browser.new_context();page=context.new_page();state={'fail':True,'signed':True}
  context.add_init_script("sessionStorage.setItem('newsletter_popup_seen_session','true')")
  def states(route):
   path=urlparse(route.request.url).path
   if path=='/api/shopify/auth/session': return route.fulfill(json=dict(user=dict(id=gid('Customer'),email='buyer@example.com') if state['signed'] else None,sessionKey='test-binding' if state['signed'] else None))
   if path.endswith('/profile'):
    if state['fail']: return route.fulfill(status=503,json=dict(statusMessage='Temporarily unavailable'))
    return route.fulfill(json=profile)
   if path.endswith('/orders'): return route.fulfill(json=dict(orders=[],pageInfo=dict(hasNextPage=False,endCursor=None)))
   if 'wishlist' in path:return route.fulfill(json=dict(productIds=[],products=[],unavailableIds=[]))
   return route.continue_()
  context.route('**/api/shopify/**',states)
  page.goto(base+'/account/settings');settle(page)
  expect(page.get_by_role('button',name='Try again',exact=True)).to_be_visible()
  state['fail']=False;page.get_by_role('button',name='Try again',exact=True).click()
  expect(page.locator('#customer-nickname')).to_be_visible()
  page.locator('nav a[href="/account/orders"]').click();settle(page)
  expect(page.get_by_text('Your orders will appear here after your first purchase.',exact=True)).to_be_visible()
  page.locator('nav a[href="/account/settings"]').click();settle(page)
  state['signed']=False;page.evaluate("window.dispatchEvent(new Event('focus'))")
  expect(page.locator('#customer-nickname')).to_have_count(0)
  expect(page.get_by_role('link',name='Sign in to view your account',exact=True)).to_be_visible()
  context.close();print('PASS retry, empty orders, expired-session data clearing')
  context=browser.new_context();page=context.new_page()
  response=page.goto(base+'/shopify/account-requests',wait_until='domcontentloaded');settle(page)
  assert response and 'frame-ancestors' in response.headers.get('content-security-policy','')
  assert not page.locator('[data-test=merchant-approve]').count()
  assert context.request.get(base+'/api/shopify/merchant/requests').status==401
  context.close();print('PASS merchant unauthenticated boundary and frame policy')
 finally: browser.close()
