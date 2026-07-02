<template>
  <AccountLayout
    title="Saved Items"
    description="Keep favorite OZERO products in one place for later."
  >
    <UAlert
      v-if="apiError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Saved items unavailable"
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
      title="Loading saved items"
      description="Your saved products are being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const account = useAccount()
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
} = await useAsyncData('account-saved-items', () => account.loadSavedItems({ pageIndex: 1, pageSize: 12 }))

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
