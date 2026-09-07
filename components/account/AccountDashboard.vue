<template>
  <div class="space-y-8">
    <div class="grid gap-4 md:grid-cols-3">
      <section class="flex min-w-0 flex-col border border-neutral-200 bg-white p-5">
        <div class="min-w-0">
          <p class="text-sm text-neutral-500">{{ $t('account.profile.signedInAs') }}</p>
          <p class="mt-2 truncate text-lg font-semibold text-neutral-950">
            {{ profile.displayName || profile.email || 'OZERO customer' }}
          </p>
          <p class="mt-1 truncate text-sm text-neutral-500">{{ profile.email || 'No email on file' }}</p>
        </div>

        <div class="mt-4">
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-log-out"
            :loading="loggingOut"
            @click="handleLogout"
          >
            {{ $t('copy.logout_11l94wb') }}
          </UButton>
        </div>
      </section>

      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">{{ $t('account.profile.memberDays') }}</p>
        <p class="mt-2 text-3xl font-semibold text-neutral-950">{{ home.days }}</p>
      </section>

      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">{{ $t('account.profile.totalOrders') }}</p>
        <p class="mt-2 text-3xl font-semibold text-neutral-950">{{ profile.totalOrders }}</p>
      </section>
    </div>

    <section class="space-y-4">
      <div class="flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('account.profile.recentOrders') }}</h2>
        <UButton :to="localePath('/account/orders')" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
          {{ $t('copy.viewAll_kmabij') }}
        </UButton>
      </div>

      <div v-if="recentOrders.length" class="divide-y divide-neutral-200 border border-neutral-200 bg-white">
        <NuxtLinkLocale
          v-for="order in recentOrders"
          :key="order.orderNumber"
          :to="`/orders/{orderNumber}`"
          class="grid gap-3 p-4 transition-colors hover:bg-neutral-50 sm:grid-cols-[1fr_auto] sm:items-center"
        >
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold text-neutral-950">{{ $t('copy.order_6wrg3b') }} {{ order.orderNumber }}</p>
            <p class="mt-1 text-sm text-neutral-500">
              {{ formatDate(order.createdAt) }} · {{ order.totalQuantity }} {{ $t('copy.item_186edwm') }}{{ order.totalQuantity === 1 ? '' : 's' }}
            </p>
          </div>
          <div class="flex items-center gap-3 sm:justify-end">
            <span class="text-sm text-neutral-500">{{ order.status || statusLabel(order.statusCode) }}</span>
            <span class="text-sm font-semibold text-neutral-950">{{ format(order.total, order.currency) }}</span>
          </div>
        </NuxtLinkLocale>
      </div>

      <EmptyState
        v-else
        icon="i-lucide-package-open"
        :title="$t('copy.noRecentOrders_1kau27q')"
        description="Orders you place will appear here for quick tracking."
        class="border border-neutral-200"
      >
        <template #action>
          <UButton color="neutral" :to="localePath('/')">{{ $t('common.actions.continueShopping') }}</UButton>
        </template>
      </EmptyState>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold text-neutral-950">{{ $t('copy.savedItems_1b37hbk') }}</h2>
        <UButton :to="localePath('/account/favorites')" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
          {{ $t('copy.viewSaved_jmd78z') }}
        </UButton>
      </div>

      <div v-if="home.savedProducts.length" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <ProductCard
          v-for="product in home.savedProducts.slice(0, 4)"
          :key="product.id || product.slug"
          :product="product"
        />
      </div>

      <EmptyState
        v-else
        icon="i-lucide-heart"
        :title="$t('copy.noSavedItemsYet_ad8ts7')"
        description="Save products to compare them later."
        class="border border-neutral-200"
      >
        <template #action>
          <UButton color="neutral" :to="localePath('/')">{{ $t('copy.browseProducts_mpfep9') }}</UButton>
        </template>
      </EmptyState>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { AccountHome, AccountProfile } from '~~/types/account'
import type { OrderSummary } from '~~/types/order'
const localePath = useLocalePath()

const props = defineProps<{
  home: AccountHome
  profile: AccountProfile
}>()

const { format } = useCurrency()
const { d, t } = useI18n()
const { logout } = useAuth()
const loggingOut = ref(false)

const recentOrders = computed<OrderSummary[]>(() => props.home.orderGroups.flatMap(group => group.orders).slice(0, 5))

async function handleLogout() {
  if (loggingOut.value) return

  loggingOut.value = true
  try {
    await logout()
  }
  finally {
    loggingOut.value = false
  }
}

function formatDate(value: string) {
  if (!value) return t('account.profile.dateUnavailable')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return d(date, 'short')
}

function statusLabel(statusCode: number) {
  if (!statusCode) return t('account.profile.processing')
  return t('account.profile.statusCode', { code: statusCode })
}
</script>
