<template>
  <AccountLayout
    :title="$t('account.nav.savedItems')"
    description="Keep favorite OZERO products in one place for later."
  >
    <UAlert
      v-if="apiError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="$t('copy.savedItemsUnavailable_18u4s0q')"
      :description="apiError"
    />

    <AccountSavedItems
      v-if="savedItems"
      :result="savedItems"
      @remove="removeSavedItem"
    />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      :title="$t('copy.loadingSavedItems_1uxvytc')"
      description="Your saved products are being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const account = useAccount()
const storefront = useStorefrontMarket()
const apiError = ref('')

useSeoMeta({
  title: 'Saved Items',
  description: 'Your saved OZERO products, all in one place.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const {
  data: savedItems,
  error,
  refresh,
} = await useAsyncData(
  () => storefront.cacheKey('account-saved-items'),
  () => account.loadSavedItems({ pageIndex: 1, pageSize: 12 }),
  { watch: [storefront.market] },
)

watchEffect(() => {
  apiError.value = error.value ? 'We could not load your saved items right now. Please try again.' : ''
})

async function removeSavedItem(targetId: string, type: number) {
  apiError.value = ''
  try {
    await account.toggleSavedItem(targetId, type)
    await refresh()
  }
  catch (err) {
    apiError.value = err instanceof Error && err.message
      ? err.message
      : 'We could not update this saved item. Please try again.'
  }
}
</script>
