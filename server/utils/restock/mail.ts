import { createHash } from 'node:crypto'
import { $fetch, type $Fetch } from 'ofetch'
import { createPlunkMailClient } from '../account-mail/transport'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { RestockMail, RestockMessage, SubscriptionRecord } from './contracts'

const emailPattern = /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
const copy = {
  en: { subject: 'Back in stock', intro: 'The item you requested is back in stock.', product: 'View product', manage: 'Manage stock reminders', note: 'Availability can change. This reminder does not reserve an item.' },
  ja: { subject: '再入荷のお知らせ', intro: 'ご希望の商品が再入荷しました。', product: '商品を見る', manage: '再入荷通知を管理', note: '在庫状況は変動します。この通知は商品の確保を保証するものではありません。' },
  ko: { subject: '재입고 알림', intro: '요청하신 상품이 재입고되었습니다.', product: '상품 보기', manage: '재입고 알림 관리', note: '재고는 변경될 수 있습니다. 이 알림은 상품 예약을 보장하지 않습니다.' },
}

/** This ID also fits Resend's tag value alphabet and never contains account identifiers. */
export function restockDeliveryId(subscription: Pick<SubscriptionRecord, 'id' | 'generation'>): string {
  return `restock-delivery-${createHash('sha256').update(`${subscription.id}\0${subscription.generation}`).digest('hex')}`
}

export function buildRestockMessage(subscription: SubscriptionRecord, email: string, siteUrl: string): RestockMessage {
  const invalid = () => new CustomerAuthError(400, 'Invalid restock email message.')
  if (!emailPattern.test(email)) throw invalid()
  let product: URL
  let manage: URL
  try {
    const site = new URL(siteUrl)
    if (site.protocol !== 'https:' || site.username || site.password) throw invalid()
    product = new URL(subscription.productUrl, site)
    if (product.origin !== site.origin || product.username || product.password) throw invalid()
    const prefix = subscription.locale === 'en' ? '' : `/${subscription.locale}`
    product.pathname = `${prefix}${product.pathname.replace(/^\/(?:en|ja|ko)(?=\/)/, '')}`
    product.searchParams.set('variant', subscription.variantId)
    product.hash = ''
    manage = new URL(`${prefix}/account/restock`, site)
  } catch { throw invalid() }
  const words = copy[subscription.locale]
  const title = `${subscription.title} — ${subscription.variantTitle}`.replace(/[\r\n]+/g, ' ')
  let image = ''
  try {
    const url = new URL(subscription.image)
    if (url.protocol === 'https:' && url.hostname === 'cdn.shopify.com' && !url.username && !url.password && !url.port) {
      image = `<p><img src="${escapeHtml(url.href)}" alt="${escapeHtml(title)}" width="320" style="max-width:100%;height:auto"></p>`
    }
  } catch { /* Missing or unsupported product imagery is optional. */ }
  return {
    to: email,
    subject: `${words.subject}: ${title}`,
    text: `${words.intro}\n\n${title}\n${words.product}: ${product.href}\n\n${words.note}\n${words.manage}: ${manage.href}`,
    html: `<p>${words.intro}</p>${image}<p>${escapeHtml(title)}</p><p><a href="${escapeHtml(product.href)}">${words.product}</a></p><p>${words.note}</p><p><a href="${escapeHtml(manage.href)}">${words.manage}</a></p>`,
    idempotencyKey: restockDeliveryId(subscription),
  }
}

/** Dedicated provider adapter; account verification and contact mail are unaffected. */
export function createRestockMail(config: { provider?: string; apiUrl?: string; apiKey: string; from: string }, fetcher: $Fetch = $fetch): RestockMail {
  if (!config.apiKey || !config.from || /[\r\n]/.test(config.apiKey + config.from)) throw new CustomerAuthError(503, 'Restock email delivery is not configured.')
  const provider = config.provider || 'resend'
  let plunk: ReturnType<typeof createPlunkMailClient> | undefined
  if (provider === 'plunk') {
    try { plunk = createPlunkMailClient({ apiUrl: config.apiUrl || '', apiKey: config.apiKey, from: config.from }, fetcher) }
    catch { throw new CustomerAuthError(503, 'Restock email delivery is not configured.') }
  } else if (provider !== 'resend') throw new CustomerAuthError(503, 'Restock email delivery is not configured.')
  return {
    from: config.from,
    async send(message, deliveryId) {
      if (!emailPattern.test(message.to) || /[\r\n]/.test(message.subject + (message.from ?? config.from))
        || !/^[a-zA-Z0-9_-]{1,256}$/.test(deliveryId) || !message.idempotencyKey || message.idempotencyKey.length > 256) {
        throw new CustomerAuthError(400, 'Invalid restock email message.')
      }
      try {
        if (plunk) return { id: await plunk.send(message, message.from ?? config.from) }
        const result = await fetcher<{ id?: string }>('https://api.resend.com/emails', {
          method: 'POST', retry: 0, timeout: 10_000, redirect: 'error',
          headers: { Authorization: `Bearer ${config.apiKey}`, 'Idempotency-Key': message.idempotencyKey },
          body: { from: message.from ?? config.from, to: [message.to], subject: message.subject, text: message.text, html: message.html, tags: [{ name: 'restock_delivery', value: deliveryId }] },
        })
        if (typeof result?.id !== 'string' || !result.id) throw new Error('Missing receipt')
        return { id: result.id }
      } catch { throw new CustomerAuthError(502, 'Restock email delivery could not be confirmed.') }
    },
  }
}
