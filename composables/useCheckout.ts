import type {
  CheckoutAddress,
  CheckoutContact,
  CheckoutOrderDraft,
  CheckoutPaymentProvider,
  CheckoutShippingMethod,
  CheckoutStep,
} from '~~/types/checkout'
import type { PaymentSession } from '~~/types/payment'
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

export function useCheckout() {
  const route = useRoute()
  const cartStore = useCartStore()
  const { currency } = useCurrency()
  const notify = useNotify()

  const currentStep = ref<CheckoutStep>(isCheckoutStep(route.query.step) ? route.query.step : 'contact')
  const contact = reactive<CheckoutContact>(defaultContact())
  const address = reactive<CheckoutAddress>(defaultAddress())
  const shippingMethods = ref<CheckoutShippingMethod[]>([])
  const selectedShippingMethodId = ref('standard')
  const paymentProvider = ref<CheckoutPaymentProvider | null>('stripe')
  const orderDraft = ref<CheckoutOrderDraft | null>(null)
  const expressSession = ref<PaymentSession | null>(null)
  const expressLoading = ref<CheckoutPaymentProvider | null>(null)
  const submitting = ref(false)
  const errors = ref<CheckoutErrors>({
    contact: {},
    address: {},
    payment: {},
  })

  const selectedShippingMethod = computed(() =>
    shippingMethods.value.find(method => method.id === selectedShippingMethodId.value) ?? null,
  )

  const summary = computed(() => {
    const subtotal = cartStore.subtotal
    const discount = calculateCartDiscountTotal(cartStore.items, 0)
    const shipping = selectedShippingMethod.value?.price ?? 0
    const tax = 0
    return {
      subtotal,
      discount,
      shipping,
      tax,
      total: calculateCheckoutTotal({ subtotal, discount, shipping, tax }),
      currency: cartStore.items[0]?.currency ?? currency.value,
    }
  })

  const sdkStatus = computed(() => {
    const config = useRuntimeConfig()
    return getPaymentSdkConfig(config.public)
  })

  async function loadShippingMethods() {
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
      return Object.keys(errors.value.address).length === 0 && Boolean(selectedShippingMethodId.value)
    }

    if (currentStep.value === 'payment') {
      errors.value.payment = paymentProvider.value ? {} : { provider: 'Select a payment method.' }
      return Object.keys(errors.value.payment).length === 0
    }

    return true
  }

  async function goToNextStep(): Promise<boolean> {
    if (!validateCurrentStep()) return false
    const index = CHECKOUT_STEPS.findIndex(step => step.id === currentStep.value)
    const nextStep = CHECKOUT_STEPS[Math.min(index + 1, CHECKOUT_STEPS.length - 1)]?.id ?? 'review'
    setStep(nextStep)
    return true
  }

  function goToPreviousStep() {
    const index = CHECKOUT_STEPS.findIndex(step => step.id === currentStep.value)
    const previousStep = CHECKOUT_STEPS[Math.max(index - 1, 0)]?.id ?? 'contact'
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

  return {
    steps: CHECKOUT_STEPS,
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
    errors,
    summary,
    sdkStatus,
    loadShippingMethods,
    selectShippingMethod,
    selectPaymentProvider,
    setStep,
    goToNextStep,
    goToPreviousStep,
    startExpressCheckout,
    placeOrder,
  }
}
