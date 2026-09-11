<template>
  <AccountLayout
    :title="$t('account.nav.savedItems')"
    :description="$t('commerce.wishlist.description')"
  >
    <template v-if="useMock">
      <UAlert v-if="mockError" color="error" variant="soft" :title="$t('copy.savedItemsUnavailable_18u4s0q')" />
      <AccountSavedItems v-if="mockSavedItems" :result="mockSavedItems" @remove="removeMockSavedItem" />
    </template>
    <template v-else>
    <div class="flex flex-wrap items-center justify-between gap-4">
      <p class="text-sm text-neutral-600">{{ $t(saved.store.authenticated ? 'commerce.wishlist.accountSaved' : 'commerce.wishlist.guestSaved') }}</p>
      <div class="flex flex-wrap items-center gap-4">
        <template v-if="saved.store.authenticated">
          <!-- Server redirect endpoint, intentionally absent from the page router and sitemap. -->
          <!-- eslint-disable-next-line link-checker/valid-route, link-checker/valid-sitemap-link -->
          <a :href="localePath('/account/settings')" class="text-sm underline">{{ $t('commerce.wishlist.manageAccount') }}</a>
          <form method="post" action="/api/shopify/auth/logout">
            <button type="submit" class="text-sm underline">{{ $t('commerce.wishlist.signOut') }}</button>
          </form>
        </template>
        <UButton v-else :to="loginUrl" color="neutral">{{ $t('commerce.wishlist.signInToSync') }}</UButton>
      </div>
    </div>
    <div v-if="saved.errorMessage.value" role="alert" class="space-y-2 border border-red-200 p-4">
      <p class="text-sm text-red-700">{{ saved.errorMessage.value }}</p>
      <UButton :loading="saved.store.busy" color="neutral" variant="outline" @click="saved.store.initialize(true)">{{ $t('commerce.wishlist.retry') }}</UButton>
    </div>
    <div v-if="saved.loadError.value" role="alert" class="space-y-2">
      <p class="text-sm text-red-700">{{ $t('commerce.wishlist.loadError') }}</p>
      <UButton color="neutral" variant="outline" @click="saved.reload">{{ $t('commerce.wishlist.retry') }}</UButton>
    </div>
    <p v-if="saved.loading.value || saved.store.busy || (!saved.store.ready && !saved.store.error)" role="status" class="text-sm text-neutral-600">{{ $t('commerce.wishlist.loading') }}</p>
    <template v-if="saved.store.ready && !saved.loading.value && !saved.loadError.value">
      <p class="text-sm text-neutral-600">{{ $t('commerce.wishlist.count', { count: saved.store.savedIds.length }) }}</p>
      <p v-if="saved.store.authenticated && saved.store.pendingGuestIds.length" class="text-sm text-neutral-600">{{ $t('commerce.wishlist.pendingSync') }}</p>
      <UButton v-if="saved.store.authenticated && saved.store.pendingGuestIds.length && !saved.store.error" :loading="saved.store.busy" color="neutral" variant="outline" @click="saved.store.initialize(true)">{{ $t('commerce.wishlist.retry') }}</UButton>
      <div v-if="saved.products.value.products.length" class="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="product in visibleProducts" :key="product.id" class="space-y-3">
          <ProductCard :product="product" />
          <UButton block variant="outline" color="neutral" size="sm" icon="i-lucide-heart-off" :disabled="saved.store.busy" @click="void saved.store.setSaved(product.id, false)">{{ $t('commerce.wishlist.remove') }}</UButton>
        </div>
      </div>
      <UButton v-if="visibleProducts.length < saved.products.value.products.length" color="neutral" variant="outline" @click="showMore">{{ $t('commerce.wishlist.loadMore') }}</UButton>
      <div v-for="id in saved.products.value.unavailableIds" :key="id" class="flex items-center justify-between gap-4 border border-neutral-200 p-4">
        <p class="text-sm text-neutral-600">{{ $t('commerce.wishlist.unavailable') }}</p>
        <UButton :disabled="saved.store.busy" color="neutral" variant="outline" @click="void saved.store.setSaved(id, false)">{{ $t('commerce.wishlist.remove') }}</UButton>
      </div>
      <EmptyState v-if="!saved.store.savedIds.length" icon="i-lucide-heart" :title="$t('copy.noSavedItemsYet_ad8ts7')" :description="$t('commerce.wishlist.description')" class="border border-neutral-200">
        <template #action><UButton color="neutral" :to="localePath('/')">{{ $t('copy.browseProducts_mpfep9') }}</UButton></template>
      </EmptyState>
    </template>
    </template>
  </AccountLayout>
</template>

<script setup lang="ts">
const saved = useSavedProducts()
const useMock = useRuntimeConfig().public.useMock
const mockAccount = useMock ? useAccount() : null
const mockError = ref(false)
const { data: mockSavedItems, refresh: refreshMockSavedItems } = await useAsyncData('mock-account-saved-items', async () => {
  if (!mockAccount) return null
  if (!await mockAccount.ensureAccountSession()) return null
  try { return await mockAccount.loadSavedItems({ pageIndex: 1, pageSize: 12 }) }
  catch { mockError.value = true; return null }
})
async function removeMockSavedItem(targetId: string, type: number) {
  mockError.value = false
  try { await mockAccount?.toggleSavedItem(targetId, type); await refreshMockSavedItems() }
  catch { mockError.value = true }
}
const localePath = useLocalePath()
const visibleCount = ref(12)
function showMore() { visibleCount.value += 12 }
const visibleProducts = computed(() => saved.products.value.products.slice(0, visibleCount.value))
const loginUrl = computed(() => localePath({ path: '/login', query: { redirect: localePath('/account/favorites') } }))

useSeoMeta({
  title: 'Saved Items',
  description: 'Your saved OZERO products, all in one place.',
  robots: 'noindex,nofollow',
})

</script>
