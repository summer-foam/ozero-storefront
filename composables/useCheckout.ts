import type {
  CheckoutAddress,
  CheckoutContact,
  CheckoutOrderDraft,
  CheckoutPaymentProvider,
  CheckoutShippingMethod,
  CheckoutStep,
} from '~~/types/checkout'
import type { AccountAddress } from '~~/types/account'
import type { PaymentSession } from '~~/types/payment'
import type { ShopifyCheckoutResult } from '~~/services/shopify/checkout'
import { getAccountAddresses } from '~~/services/api/member'
import { prepareShopifyCheckout as prepareHostedCheckout } from '~~/services/shopify/checkout'
import { calculateCartDiscountTotal } from '~~/utils/cart'
import {
  CHECKOUT_STEPS,
  calculateCheckoutTotal,
  getFirstIncompleteCheckoutStep,
  validateCheckoutAddress,
  validateCheckoutContact,
} from '~~/utils/checkout'

type CheckoutErrors = {
  contact: ReturnType<typeof validateCheckoutContact>
  address: ReturnType<typeof validateCheckoutAddress>
  payment: { provider?: string }
}

function isCheckoutStep(value: unknown): value is CheckoutStep {
  return CHECKOUT_STEPS.some(step => step.id === value)
}

function defaultContact(): CheckoutContact {
  return {
    email: '',
    acceptsMarketing: false,
  }
}

function defaultAddress(): CheckoutAddress {
  return {
    country: 'United States',
    firstName: '',
    lastName: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
  }
}

function mapAccountAddressToCheckoutAddress(accountAddress: AccountAddress): CheckoutAddress {
  return {
    country: accountAddress.countryRegion || 'United States',
    firstName: accountAddress.firstName,
    lastName: accountAddress.lastName,
    address1: accountAddress.address,
    address2: accountAddress.address2,
    city: accountAddress.city,
    state: accountAddress.state,
    zipCode: accountAddress.zipCode,
    phone: accountAddress.phone,
  }
}

function isCheckoutAddressUntouched(address: CheckoutAddress): boolean {
  const emptyAddress = defaultAddress()
  return (Object.keys(emptyAddress) as Array<keyof CheckoutAddress>)
    .every(key => address[key] === emptyAddress[key])
}

export function useCheckout() {
  const route = useRoute()
  const cartStore = useCartStore()
  const authStore = useAuthStore()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const isShopifyBridge = !useMock
  const { currency } = useCurrency()
  const notify = useNotify()

  const steps = isShopifyBridge
    ? CHECKOUT_STEPS.filter(step => step.id !== 'payment')
    : CHECKOUT_STEPS
  const currentStep = ref<CheckoutStep>(
    isCheckoutStep(route.query.step) && steps.some(step => step.id === route.query.step)
      ? route.query.step
      : 'contact',
  )
  const contact = reactive<CheckoutContact>({
    ...defaultContact(),
    email: authStore.currentUser?.email ?? '',
  })
  const address = reactive<CheckoutAddress>(defaultAddress())
  const shippingMethods = ref<CheckoutShippingMethod[]>([])
  const selectedShippingMethodId = ref('standard')
  const paymentProvider = ref<CheckoutPaymentProvider | null>('stripe')
  const orderDraft = ref<CheckoutOrderDraft | null>(null)
  const expressSession = ref<PaymentSession | null>(null)
  const expressLoading = ref<CheckoutPaymentProvider | null>(null)
  const submitting = ref(false)
  const checkoutError = ref('')
  const errors = ref<CheckoutErrors>({
    contact: {},
    address: {},
    payment: {},
  })
  let accountAddressPrefillAttempted = false

  const selectedShippingMethod = computed(() =>
    shippingMethods.value.find(method => method.id === selectedShippingMethodId.value) ?? null,
  )

  const summary = computed(() => {
    const subtotal = cartStore.subtotal
    const discount = isShopifyBridge ? 0 : calculateCartDiscountTotal(cartStore.items, 0)
    const shipping = isShopifyBridge ? 0 : selectedShippingMethod.value?.price ?? 0
    const tax = isShopifyBridge ? cartStore.taxTotal ?? 0 : 0
    const total = isShopifyBridge && cartStore.total != null
      ? cartStore.total
      : calculateCheckoutTotal({ subtotal, discount, shipping, tax })
    return {
      subtotal,
      discount,
      shipping,
      tax,
      total,
      currency: cartStore.items[0]?.currency ?? currency.value,
    }
  })

  const sdkStatus = computed(() => {
    const config = useRuntimeConfig()
    return getPaymentSdkConfig(config.public)
  })

  function prefillAccountEmail() {
    const email = authStore.currentUser?.email
    if (email && !contact.email) {
      contact.email = email
    }
  }

  async function prefillAccountCheckout() {
    prefillAccountEmail()

    if (isShopifyBridge || !authStore.isAuthenticated || accountAddressPrefillAttempted) return

    accountAddressPrefillAttempted = true

    try {
      const accountAddresses = await getAccountAddresses(0)
      const accountAddress = accountAddresses.find(item => item.isDefault) ?? accountAddresses[0]
      if (!accountAddress || !isCheckoutAddressUntouched(address)) return

      Object.assign(address, mapAccountAddressToCheckoutAddress(accountAddress))
    } catch {
      // Account address prefill is optional; checkout must remain available.
    }
  }

  async function loadShippingMethods() {
    void prefillAccountCheckout()
    if (isShopifyBridge) {
      shippingMethods.value = []
      selectedShippingMethodId.value = ''
      return
    }
    shippingMethods.value = await getCheckoutShippingMethods()
    if (!shippingMethods.value.some(method => method.id === selectedShippingMethodId.value)) {
      selectedShippingMethodId.value = shippingMethods.value[0]?.id ?? ''
    }
  }

  function selectShippingMethod(id: string) {
    selectedShippingMethodId.value = id
  }

  function selectPaymentProvider(provider: CheckoutPaymentProvider) {
    paymentProvider.value = provider
    errors.value.payment = {}
  }

  function setStep(step: CheckoutStep) {
    currentStep.value = step
    navigateTo({ query: { ...route.query, step } }, { replace: true })
  }

  function validateCurrentStep(): boolean {
    if (currentStep.value === 'contact') {
      errors.value.contact = validateCheckoutContact(contact)
      return Object.keys(errors.value.contact).length === 0
    }

    if (currentStep.value === 'shipping') {
      errors.value.address = validateCheckoutAddress(address)
      return Object.keys(errors.value.address).length === 0 && (isShopifyBridge || Boolean(selectedShippingMethodId.value))
    }

    if (currentStep.value === 'payment') {
      errors.value.payment = paymentProvider.value ? {} : { provider: 'Select a payment method.' }
      return Object.keys(errors.value.payment).length === 0
    }

    return true
  }

  async function goToNextStep(): Promise<boolean> {
    if (!validateCurrentStep()) return false
    const index = steps.findIndex(step => step.id === currentStep.value)
    const nextStep = steps[Math.min(index + 1, steps.length - 1)]?.id ?? 'review'
    setStep(nextStep)
    return true
  }

  function goToPreviousStep() {
    const index = steps.findIndex(step => step.id === currentStep.value)
    const previousStep = steps[Math.max(index - 1, 0)]?.id ?? 'contact'
    setStep(previousStep)
  }

  async function startExpressCheckout(provider: CheckoutPaymentProvider): Promise<PaymentSession | null> {
    if (!cartStore.items.length) {
      notify.warning('Your cart is empty', { description: 'Add an item before checkout.' })
      return null
    }

    expressLoading.value = provider
    try {
      const session = await createExpressPayment({
        provider,
        email: contact.email,
        amount: summary.value.total,
        currency: summary.value.currency,
        products: cartStore.items.map(item => ({
          productId: item.productId,
          skuId: item.skuId,
          quantity: item.quantity,
        })),
      }) as PaymentSession
      expressSession.value = session
      paymentProvider.value = provider
      notify.info(`${provider === 'paypal' ? 'PayPal' : 'Stripe'} express checkout is ready`, {
        description: session.mock ? 'Mock payment session created for this phase.' : undefined,
      })
      return session
    } finally {
      expressLoading.value = null
    }
  }

  async function placeOrder(): Promise<CheckoutOrderDraft | null> {
    const firstIncomplete = getFirstIncompleteCheckoutStep({
      contact,
      address,
      shippingMethodId: selectedShippingMethodId.value,
      paymentProvider: paymentProvider.value,
    })
    if (firstIncomplete !== 'review') {
      setStep(firstIncomplete)
      validateCurrentStep()
      return null
    }

    submitting.value = true
    try {
      const response = await createCheckoutOrder({
        email: contact.email,
        provider: paymentProvider.value,
        address,
        shippingMethod: selectedShippingMethod.value,
        items: cartStore.items,
        total: summary.value.total,
        currency: summary.value.currency,
      }) as { order: CheckoutOrderDraft }
      orderDraft.value = response.order
      notify.success('Order draft created', {
        description: response.order.mock ? 'Mock checkout is ready for gateway integration.' : undefined,
      })
      return response.order
    } finally {
      submitting.value = false
    }
  }

  async function prepareShopifyCheckout(): Promise<ShopifyCheckoutResult | null> {
    if (!isShopifyBridge) return null

    checkoutError.value = ''
    submitting.value = true
    try {
      if (!cartStore.cartId) throw new Error('Your Shopify cart is empty or has expired.')
      const result = await prepareHostedCheckout({
        cartId: cartStore.cartId,
        email: contact.email,
        address,
      }, {
        countryCode: useStorefrontMarket().countryCode.value,
      })
      cartStore.replaceFromShopify(result.cart)
      return result
    } catch (error) {
      checkoutError.value = error instanceof Error
        ? error.message
        : 'We could not prepare Shopify checkout. Please review your cart and try again.'
      return null
    } finally {
      submitting.value = false
    }
  }

  return {
    steps,
    isShopifyBridge,
    currentStep,
    contact,
    address,
    shippingMethods,
    selectedShippingMethodId,
    selectedShippingMethod,
    paymentProvider,
    orderDraft,
    expressSession,
    expressLoading,
    submitting,
    checkoutError,
    errors,
    summary,
    sdkStatus,
    prefillAccountCheckout,
    loadShippingMethods,
    selectShippingMethod,
    selectPaymentProvider,
    setStep,
    goToNextStep,
    goToPreviousStep,
    startExpressCheckout,
    placeOrder,
    prepareShopifyCheckout,
  }
}
