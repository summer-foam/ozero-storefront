import { describe, expect, it } from 'vitest'
import {
  matchesShopifyWebhookShop,
  normalizeShopifyWebhookShopDomain,
  resolveShopifyWebhookShopDomains,
} from '../../../server/utils/shopify/webhook-shop'

describe('Shopify webhook shop domain resolution', () => {
  it('normalizes valid myshopify domains and rejects non-myshopify or malformed hosts', () => {
    expect(normalizeShopifyWebhookShopDomain('  GV1J1N-CF.myshopify.com  ')).toBe('gv1j1n-cf.myshopify.com')
    expect(normalizeShopifyWebhookShopDomain('ozero.com')).toBe('')
    expect(normalizeShopifyWebhookShopDomain('https://gv1j1n-cf.myshopify.com')).toBe('')
    expect(normalizeShopifyWebhookShopDomain('bad..myshopify.com')).toBe('')
    expect(normalizeShopifyWebhookShopDomain('')).toBe('')
  })

  it('collects canonical webhook override, tracking webhook override, and storeDomain alias without duplicates', () => {
    expect(resolveShopifyWebhookShopDomains({
      shopify: {
        storeDomain: 'ozero-store.myshopify.com',
        webhookShopDomain: 'gv1j1n-cf.myshopify.com',
      },
      seventeenTrack: {
        syncWebhookShopDomain: 'gv1j1n-cf.myshopify.com',
      },
    })).toEqual(['gv1j1n-cf.myshopify.com', 'ozero-store.myshopify.com'])

    expect(resolveShopifyWebhookShopDomains({
      shopify: {
        storeDomain: 'ozero-store.myshopify.com',
      },
      seventeenTrack: {
        syncWebhookShopDomain: 'gv1j1n-cf.myshopify.com',
      },
    })).toEqual(['gv1j1n-cf.myshopify.com', 'ozero-store.myshopify.com'])
  })

  it('matches case-insensitively against explicit allowlist and rejects unrelated shops', () => {
    const allowed = ['gv1j1n-cf.myshopify.com', 'ozero-store.myshopify.com']
    expect(matchesShopifyWebhookShop('gv1j1n-cf.myshopify.com', allowed)).toBe(true)
    expect(matchesShopifyWebhookShop('GV1J1N-CF.myshopify.com', allowed)).toBe(true)
    expect(matchesShopifyWebhookShop('ozero-store.myshopify.com', allowed)).toBe(true)
    expect(matchesShopifyWebhookShop('evil-store.myshopify.com', allowed)).toBe(false)
    expect(matchesShopifyWebhookShop('ozero.com', allowed)).toBe(false)
    expect(matchesShopifyWebhookShop('', allowed)).toBe(false)
    expect(matchesShopifyWebhookShop('gv1j1n-cf.myshopify.com', [])).toBe(false)
  })
})
