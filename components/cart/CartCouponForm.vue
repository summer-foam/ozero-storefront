<template>
  <section class="border-t border-neutral-200">
    <button
      type="button"
      data-test="promo-toggle"
      class="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium text-neutral-950"
      :aria-expanded="expanded"
      :aria-controls="panelId"
      @click="expanded = !expanded"
    >
      <span>{{ $t('commerce.cart.promo.add') }}</span>
      <UIcon
        name="i-lucide-chevron-down"
        class="size-4 shrink-0 transition-transform duration-200"
        :class="expanded ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </button>

    <div v-if="expanded" :id="panelId" data-test="promo-panel" class="pb-4">
      <form class="grid grid-cols-[minmax(0,1fr)_auto] gap-2" @submit.prevent="applyCode">
        <UInput
          :model-value="couponCode"
          size="lg"
          class="min-w-0 [&_input]:text-base"
          :placeholder="$t('commerce.cart.promo.enterCode')"
          :aria-label="$t('commerce.cart.promo.label')"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          :disabled="unavailable"
          @update:model-value="updateCode"
        />
        <UButton
          type="submit"
          color="neutral"
          size="lg"
          class="min-h-11 shrink-0 px-5"
          :loading="loading"
          :disabled="unavailable || !couponCode.trim()"
        >
          {{ $t('commerce.cart.promo.apply') }}
        </UButton>
      </form>

      <p
        v-if="error"
        :id="errorId"
        role="alert"
        aria-live="polite"
        class="mt-3 text-sm text-red-600"
      >
        {{ error }}
      </p>
    </div>

    <ul v-if="discountCodes.length" class="space-y-2 pb-4 text-sm">
      <li
        v-for="discountCode in discountCodes"
        :key="discountCode.code"
        class="flex items-center justify-between gap-3"
        :class="discountCode.applicable ? 'text-green-700' : 'text-amber-700'"
      >
        <span>
          {{ $t(discountCode.applicable ? 'commerce.cart.promo.applied' : 'commerce.cart.promo.notApplicable', { code: discountCode.code }) }}
        </span>
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          size="xs"
          data-test="promo-remove"
          :aria-label="$t('commerce.cart.promo.remove', { code: discountCode.code })"
          :disabled="unavailable"
          @click="removeCode(discountCode.code)"
        >
          {{ $t('commerce.cart.promo.remove', { code: discountCode.code }) }}
        </UButton>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { CartDiscountCode } from '~~/types/cart'

const props = defineProps<{
  couponCode: string
  discountCodes: CartDiscountCode[]
  error: string
  loading: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:coupon-code': [value: string]
  apply: []
  remove: [code: string]
}>()

const errorId = useId()
const panelId = useId()
const expanded = ref(Boolean(props.error || props.couponCode.trim()))
const applicableCodeCount = computed(
  () => props.discountCodes.filter(discountCode => discountCode.applicable).length,
)
const unavailable = computed(() => props.loading || props.disabled)

watch(
  () => props.error,
  (error) => {
    if (error) expanded.value = true
  },
)

watch(applicableCodeCount, (currentCount, previousCount) => {
  if (currentCount > previousCount && !props.error) expanded.value = false
})

function updateCode(value: string | number) {
  if (unavailable.value) return
  emit('update:coupon-code', String(value))
}

function applyCode() {
  if (unavailable.value) return
  emit('apply')
}

function removeCode(code: string) {
  if (unavailable.value) return
  emit('remove', code)
}
</script>
