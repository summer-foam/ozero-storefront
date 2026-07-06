import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { OrderDetail } from '~~/types/order'
import { confirmOrderReceipt, continueOrderPayment, getOrderDetail } from '~~/services/api/order'

export type OrderDetailContext = 'account' | 'standalone'
export type OrderDetailAction = 'continue-payment' | 'confirm-receipt' | ''

export interface UseOrderDetailOptions {
  orderNumber: MaybeRefOrGetter<string | undefined>
  email?: MaybeRefOrGetter<string | undefined>
  context?: OrderDetailContext
}

function actionErrorMessage(error: unknown, fallback: string): string {
  const candidate = error as { statusMessage?: string, message?: string }
  return candidate?.statusMessage || candidate?.message || fallback
}

function completedOrder(order: OrderDetail): OrderDetail {
  return {
    ...order,
    status: 'Completed',
    statusCode: 3,
    statusKind: 'completed',
    actions: {
      canContinuePayment: false,
      canConfirmReceipt: false,
      canRequestAfterSales: true,
    },
  }
}

export function useOrderDetail(options: UseOrderDetailOptions) {
  const context = options.context ?? 'standalone'
  const order = ref<OrderDetail | null>(null)
  const pending = ref(false)
  const error = ref('')
  const actionLoading = ref<OrderDetailAction>('')
  const notify = useNotify()
  const currentOrderNumber = computed(() => String(toValue(options.orderNumber) ?? '').trim())
  const currentEmail = computed(() => String(toValue(options.email) ?? '').trim())

  const afterSalesTo = computed(() => ({
    path: '/contact',
    hash: '#contact-form',
    query: {
      topic: 'after-sales',
      order: currentOrderNumber.value,
    },
  }))

  async function load() {
    const orderNumber = currentOrderNumber.value
    const email = currentEmail.value || undefined

    if (!orderNumber) {
      error.value = 'Order number is required.'
      order.value = null
      return
    }

    pending.value = true
    error.value = ''

    try {
      if (context === 'account') {
        const account = useAccount()
        order.value = await account.loadOrderDetail(orderNumber, { email })
      }
      else {
        order.value = await getOrderDetail({
          orderNumber,
          email,
        })
      }
    }
    catch (loadError) {
      order.value = null
      error.value = actionErrorMessage(loadError, 'We could not load this order right now. Please try again.')
    }
    finally {
      pending.value = false
    }
  }

  async function continuePayment() {
    if (!order.value || actionLoading.value) return

    actionLoading.value = 'continue-payment'
    try {
      const result = await continueOrderPayment({
        orderNumber: order.value.orderNumber,
        email: order.value.email || currentEmail.value || undefined,
      })
      await navigateTo(result.redirectTo, { external: result.redirectTo.startsWith('http') })
    }
    catch (paymentError) {
      notify.error('Could not continue payment', {
        description: actionErrorMessage(paymentError, 'Please try again or contact customer care with your order number.'),
      })
    }
    finally {
      actionLoading.value = ''
    }
  }

  async function confirmReceipt() {
    if (!order.value || actionLoading.value) return

    actionLoading.value = 'confirm-receipt'
    try {
      const result = await confirmOrderReceipt({ orderNumber: order.value.orderNumber })
      order.value = completedOrder(order.value)
      notify.success('Order marked as received', {
        description: result.message,
      })
    }
    catch (receiptError) {
      notify.error('Could not confirm receipt', {
        description: actionErrorMessage(receiptError, 'Please try again or contact customer care with your order number.'),
      })
    }
    finally {
      actionLoading.value = ''
    }
  }

  return {
    order,
    pending,
    error,
    actionLoading,
    afterSalesTo,
    load,
    refresh: load,
    continuePayment,
    confirmReceipt,
  }
}
