// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCheckout } from '../../../composables/useCheckout'
import { useAuthStore } from '../../../stores/auth'
import { useCartStore } from '../../../stores/cart'
import { getAccountAddresses } from '../../../services/api/member'
import { prepareShopifyCheckout } from '../../../services/shopify/checkout'
import type { CartItem } from '../../../types/cart'
import type { AccountAddress } from '../../../types/account'

vi.mock('../../../services/api/member', () => ({
  getAccountAddresses: vi.fn(),
}))

vi.mock('../../../services/shopify/checkout', () => ({
  prepareShopifyCheckout: vi.fn(),
}))

const runtimeConfig = vi.hoisted(() => ({
  public: { useMock: true, defaultCurrency: 'USD', stripePublishableKey: '', paypalClientId: '' },
  app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' },
}))

mockNuxtImport('useRuntimeConfig', () => () => runtimeConfig)

const item: CartItem = {
  id: 'line-1',
  productId: 'product-1',
  skuId: 'sku-1',
  title: 'OZERO Glove',
  quantity: 1,
  price: 128,
  image: '/glove.jpg',
  variant: 'Black / M',
  currency: 'USD',
}

describe('useCheckout', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.mocked(getAccountAddresses).mockReset()
    runtimeConfig.public.useMock = true
    vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({
      provider: 'paypal',
      mode: 'express',
      paymentId: 'PAYPAL-MOCK',
      status: 'created',
      mock: true,
    }))
  })

  it('gates steps until required data is complete', async () => {
    const checkout = useCheckout()

    expect(checkout.currentStep.value).toBe('contact')
    expect(await checkout.goToNextStep()).toBe(false)
    expect(checkout.errors.value.contact.email).toBe('Enter your email address.')

    checkout.contact.email = 'shopper@example.com'
    expect(await checkout.goToNextStep()).toBe(true)
    expect(checkout.currentStep.value).toBe('shipping')
  })

  it('prefills the logged-in user email from the auth store', () => {
    const authStore = useAuthStore()
    authStore.setSession({
      token: 'token-1',
      user: {
        id: 'user-1',
        email: 'member@example.com',
        contact: 'Member Shopper',
        tel: '',
        company: '',
        country: 'United States',
      },
    })

    const checkout = useCheckout()

    expect(checkout.contact.email).toBe('member@example.com')
  })

  it('prefills the first default member address for logged-in users', async () => {
    const authStore = useAuthStore()
    authStore.setSession({
      token: 'token-1',
      user: {
        id: 'user-1',
        email: 'member@example.com',
        contact: 'Member Shopper',
        tel: '',
        company: '',
        country: 'United States',
      },
    })
    vi.mocked(getAccountAddresses).mockResolvedValue([
      accountAddress({
        id: 'address-1',
        firstName: 'Backup',
        isDefault: false,
      }),
      accountAddress({
        id: 'address-2',
        firstName: 'Alex',
        lastName: 'Taylor',
        address: '120 Main St',
        address2: 'Apt 4',
        city: 'Denver',
        state: 'CO',
        zipCode: '80202',
        phone: '555-0100',
        isDefault: true,
      }),
    ])

    const checkout = useCheckout()
    await checkout.prefillAccountCheckout()

    expect(getAccountAddresses).toHaveBeenCalledWith(0)
    expect(checkout.address).toMatchObject({
      country: 'United States',
      firstName: 'Alex',
      lastName: 'Taylor',
      address1: '120 Main St',
      address2: 'Apt 4',
      city: 'Denver',
      state: 'CO',
      zipCode: '80202',
      phone: '555-0100',
    })
  })

  it('keeps guest checkout empty and does not request account addresses', () => {
    const checkout = useCheckout()

    expect(checkout.contact).toMatchObject({
      email: '',
      acceptsMarketing: false,
    })
    expect(checkout.address).toMatchObject({
      country: 'United States',
      firstName: '',
      lastName: '',
      address1: '',
      address2: '',
      city: '',
      state: '',
      zipCode: '',
      phone: '',
    })
    expect(getAccountAddresses).not.toHaveBeenCalled()
  })

  it('keeps checkout usable when member address loading fails', async () => {
    const authStore = useAuthStore()
    authStore.setSession({
      token: 'token-1',
      user: {
        id: 'user-1',
        email: 'member@example.com',
        contact: 'Member Shopper',
        tel: '',
        company: '',
        country: 'United States',
      },
    })
    vi.mocked(getAccountAddresses).mockRejectedValue(new Error('address service unavailable'))

    const checkout = useCheckout()

    await expect(checkout.prefillAccountCheckout()).resolves.toBeUndefined()
    expect(checkout.contact.email).toBe('member@example.com')
    expect(checkout.address.address1).toBe('')
  })

  it('updates totals when a shipping method is selected', async () => {
    const store = useCartStore()
    store.addItem(item)
    const checkout = useCheckout()

    await checkout.loadShippingMethods()
    checkout.selectShippingMethod('express')

    expect(checkout.selectedShippingMethod.value?.price).toBe(20)
    expect(checkout.summary.value).toMatchObject({
      subtotal: 128,
      shipping: 20,
      tax: 0,
      total: 148,
    })
  })

  it('starts express checkout through the local payment route', async () => {
    const store = useCartStore()
    store.addItem(item)
    const checkout = useCheckout()

    checkout.contact.email = 'shopper@example.com'
    const session = await checkout.startExpressCheckout('paypal')

    expect(session).toMatchObject({
      provider: 'paypal',
      paymentId: 'PAYPAL-MOCK',
    })
    expect(checkout.expressSession.value).toMatchObject({ provider: 'paypal' })
  })

  it('uses a three-step Shopify bridge and prepares the cart for hosted checkout', async () => {
    runtimeConfig.public.useMock = false
    const store = useCartStore()
    store.replaceFromShopify(cart)
    vi.mocked(prepareShopifyCheckout).mockResolvedValue({
      checkoutUrl: cart.checkoutUrl!,
      cartId: cart.id!,
      cart,
    })

    const checkout = useCheckout()
    checkout.contact.email = 'shopper@example.com'
    Object.assign(checkout.address, address)

    expect(checkout.isShopifyBridge).toBe(true)
    expect(checkout.steps.map(step => step.id)).toEqual(['contact', 'shipping', 'review'])

    const result = await checkout.prepareShopifyCheckout()

    expect(prepareShopifyCheckout).toHaveBeenCalledWith({
      cartId: cart.id,
      email: 'shopper@example.com',
      address,
    }, { countryCode: 'US' })
    expect(result).toMatchObject({ checkoutUrl: cart.checkoutUrl, cartId: cart.id })
  })

  it('does not request the legacy Tarbo address service in Shopify bridge mode', async () => {
    runtimeConfig.public.useMock = false
    const authStore = useAuthStore()
    authStore.setSession({
      token: 'token-1',
      user: {
        id: 'user-1',
        email: 'member@example.com',
        contact: 'Member Shopper',
        tel: '',
        company: '',
        country: 'United States',
      },
    })

    const checkout = useCheckout()
    await checkout.prefillAccountCheckout()

    expect(getAccountAddresses).not.toHaveBeenCalled()
    expect(checkout.contact.email).toBe('member@example.com')
  })
})

const cart = {
  id: 'gid://shopify/Cart/1',
  checkoutUrl: 'https://shopify.test/checkouts/1',
  items: [item],
  currency: 'USD',
  subtotal: 128,
  total: 128,
}

const address = {
  country: 'United States',
  firstName: 'Alex',
  lastName: 'Taylor',
  address1: '120 Main St',
  address2: 'Apt 4',
  city: 'Denver',
  state: 'CO',
  zipCode: '80202',
  phone: '+14155550100',
}

function accountAddress(overrides: Partial<AccountAddress> = {}): AccountAddress {
  return {
    id: 'address-1',
    customerId: 'user-1',
    countryRegion: 'United States',
    firstName: 'Default',
    lastName: 'Shopper',
    address: '10 Market St',
    address2: '',
    city: 'San Francisco',
    state: 'CA',
    zipCode: '94105',
    phone: '555-0199',
    isDefault: false,
    type: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}
