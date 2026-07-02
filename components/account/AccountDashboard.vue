<template>
  <div class="space-y-8">
    <div class="grid gap-4 md:grid-cols-3">
      <section class="flex min-w-0 flex-col border border-neutral-200 bg-white p-5">
        <div class="min-w-0">
          <p class="text-sm text-neutral-500">Signed in as</p>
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
            Logout
          </UButton>
        </div>
      </section>

      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">Member days</p>
        <p class="mt-2 text-3xl font-semibold text-neutral-950">{{ home.days }}</p>
      </section>

      <section class="border border-neutral-200 bg-white p-5">
        <p class="text-sm text-neutral-500">Total orders</p>
        <p class="mt-2 text-3xl font-semibold text-neutral-950">{{ profile.totalOrders }}</p>
      </section>
    </div>

    <section class="space-y-4">
      <div class="flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold text-neutral-950">Recent orders</h2>
        <UButton to="/account/orders" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
          View all
        </UButton>
      </div>

      <div v-if="recentOrders.length" class="divide-y divide-neutral-200 border border-neutral-200 bg-white">
        <NuxtLink
          v-for="order in recentOrders"
          :key="order.orderNumber"
          :to="`/account/orders/${order.orderNumber}`"
          class="grid gap-3 p-4 transition-colors hover:bg-neutral-50 sm:grid-cols-[1fr_auto] sm:items-center"
        >
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold text-neutral-950">Order {{ order.orderNumber }}</p>
            <p class="mt-1 text-sm text-neutral-500">
              {{ formatDate(order.createdAt) }} · {{ order.totalQuantity }} item{{ order.totalQuantity === 1 ? '' : 's' }}
            </p>
          </div>
          <div class="flex items-center gap-3 sm:justify-end">
            <span class="text-sm text-neutral-500">{{ order.status || statusLabel(order.statusCode) }}</span>
            <span class="text-sm font-semibold text-neutral-950">{{ format(order.total, order.currency) }}</span>
          </div>
        </NuxtLink>
      </div>

      <EmptyState
        v-else
        icon="i-lucide-package-open"
        title="No recent orders"
        description="Orders you place will appear here for quick tracking."
        class="border border-neutral-200"
      >
        <template #action>
          <UButton color="neutral" to="/">Continue shopping</UButton>
        </template>
      </EmptyState>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between gap-4">
        <h2 class="text-lg font-semibold text-neutral-950">Saved items</h2>
        <UButton to="/account/favorites" variant="ghost" color="neutral" trailing-icon="i-lucide-arrow-right">
          View saved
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
        title="No saved items yet"
        description="Save products to compare them later."
        class="border border-neutral-200"
      >
        <template #action>
          <UButton color="neutral" to="/">Browse products</UButton>
        </template>
      </EmptyState>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { AccountHome, AccountProfile } from '~~/types/account'
import type { OrderSummary } from '~~/types/order'

const props = defineProps<{
  home: AccountHome
  profile: AccountProfile
}>()

const { format } = useCurrency()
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
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

function statusLabel(statusCode: number) {
  if (!statusCode) return 'Processing'
  return `Status ${statusCode}`
}
</script>
