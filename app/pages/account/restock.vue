<template>
  <AccountLayout
    :title="$t('commerce.restock.accountTitle')"
    :description="$t('commerce.restock.accountDescription')"
  >
    <p v-if="!restock.loading && !restock.error && !restock.enabled" class="text-sm text-neutral-600">
      {{ $t('commerce.restock.emptyDescription') }}
    </p>
    <div v-else-if="!restock.loading && !restock.error && !restock.session.user" class="border border-neutral-200 p-8 text-center">
      <p class="text-sm text-neutral-600">{{ $t('account.portal.signIn') }}</p>
      <UButton class="mt-4" color="neutral" :to="loginUrl">{{ $t('account.auth.signIn') }}</UButton>
    </div>
    <RestockSubscriptions
      v-else
      :subscriptions="restock.subscriptions"
      :loading="restock.loading"
      :busy="restock.busy"
      :error="restock.error"
      @cancel="restock.cancel"
      @retry="restock.initialize({ loadSubscriptions: true })"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const restock = useRestock()
const localePath = useLocalePath()
const { t } = useI18n()
const loginUrl = computed(() => localePath({ path: '/login', query: { redirect: localePath('/account/restock') } }))
onMounted(() => { void restock.initialize({ loadSubscriptions: true }) })
useSeoMeta({
  title: () => t('commerce.restock.accountTitle'),
  description: () => t('commerce.restock.accountDescription'),
  robots: 'noindex,nofollow',
})
</script>
