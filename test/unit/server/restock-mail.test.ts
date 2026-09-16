import { describe, expect, it, vi } from 'vitest'
import type { $Fetch } from 'ofetch'
import { buildRestockMessage, createRestockMail } from '../../../server/utils/restock/mail'
import type { SubscriptionRecord } from '../../../server/utils/restock/contracts'

const subscription: SubscriptionRecord = { kind: 'subscription', id: 'restock-1', generation: 'generation-1', customerId: 'gid://shopify/Customer/1', variantId: 'gid://shopify/ProductVariant/1', productId: 'gid://shopify/Product/1', inventoryItemId: 'gid://shopify/InventoryItem/1', title: '<Gloves>', variantTitle: 'Black / M', image: '', productUrl: '/product/gloves', country: 'JP', locale: 'ja', status: 'waiting', createdAt: 1, expiresAt: 2 }
describe('restock mail', () => {
  it('reuses Korean copy and keeps product and account reminder links in Korean', () => {
    const message = buildRestockMessage({ ...subscription, country: 'KR', locale: 'ko' }, 'member@example.com', 'https://ozero.example')
    expect(message.subject).toContain('재입고')
    expect(message.text).toContain('https://ozero.example/ko/product/gloves?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F1')
    expect(message.text).toContain('https://ozero.example/ko/account/restock')
  })
  it('escapes product content, localizes and links matching variant and account reminders', () => {
    const message = buildRestockMessage(subscription, 'member@example.com', 'https://ozero.example')
    expect(message.subject).toContain('再入荷')
    expect(message.html).toContain('&lt;Gloves&gt;')
    expect(message.html).not.toContain('<Gloves>')
    expect(message.text).toContain('https://ozero.example/ja/product/gloves?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F1')
    expect(message.text).toContain('https://ozero.example/ja/account/restock')
    expect(buildRestockMessage({ ...subscription, generation: 'generation-2' }, 'member@example.com', 'https://ozero.example').idempotencyKey).not.toBe(message.idempotencyKey)
  })
  it('rejects external product URLs and invalid recipients', () => {
    expect(() => buildRestockMessage({ ...subscription, productUrl: 'https://evil.example' }, 'member@example.com', 'https://ozero.example')).toThrow()
    expect(() => buildRestockMessage(subscription, 'bad\r\nrecipient@example.com', 'https://ozero.example')).toThrow()
  })
  it('renders only HTTPS Shopify CDN product images with escaped alt text', () => {
    const good = buildRestockMessage({ ...subscription, image: 'https://cdn.shopify.com/s/files/gloves.jpg?width=320&height=320' }, 'member@example.com', 'https://ozero.example')
    expect(good.html).toContain('<img src="https://cdn.shopify.com/s/files/gloves.jpg?width=320&amp;height=320"')
    expect(good.html).toContain('alt="&lt;Gloves&gt;')
    for (const image of ['http://cdn.shopify.com/gloves.jpg', 'https://evil.example/gloves.jpg', 'javascript:alert(1)']) {
      expect(buildRestockMessage({ ...subscription, image }, 'member@example.com', 'https://ozero.example').html).not.toContain('<img')
    }
  })
  it('sends through Plunk with immutable sender, idempotency and provider ID correlation', async () => {
    const fetcher = vi.fn(async () => ({ success: true, data: { emails: [{ email: 'plunk-email-1' }] } }))
    const mail = createRestockMail({ provider: 'plunk', apiUrl: 'https://mail-api.ozero.cc', apiKey: 'sk_secret', from: 'OZERO <new@ozero.cc>' }, fetcher as unknown as $Fetch)
    const message = { ...buildRestockMessage(subscription, 'member@example.com', 'https://ozero.example'), from: 'OZERO <original@example.com>' }
    expect(await mail.send(message, 'restock-delivery-1')).toEqual({ id: 'plunk-email-1' })
    expect(fetcher).toHaveBeenCalledWith('https://mail-api.ozero.cc/v1/send', expect.objectContaining({
      retry: 0, timeout: 10_000, redirect: 'error',
      headers: { Authorization: 'Bearer sk_secret', 'Idempotency-Key': message.idempotencyKey },
      body: expect.objectContaining({ from: { name: 'OZERO', email: 'original@example.com' }, to: 'member@example.com', body: expect.any(String) }),
    }))
  })
  it('redacts provider failures and rejects missing receipt IDs', async () => {
    const message = buildRestockMessage(subscription, 'member@example.com', 'https://ozero.example')
    for (const fetcher of [vi.fn(async () => { throw new Error('secret response') }), vi.fn(async () => ({}))]) {
      const mail = createRestockMail({ provider: 'plunk', apiUrl: 'https://mail-api.ozero.cc', apiKey: 'sk_secret', from: 'OZERO <restock@ozero.cc>' }, fetcher as unknown as $Fetch)
      await expect(mail.send(message, 'restock-delivery-1')).rejects.toMatchObject({ statusCode: 502, message: 'Restock email delivery could not be confirmed.' })
    }
  })
})
