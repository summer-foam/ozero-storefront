<template>
  <AccountLayout
    title="Dashboard"
    description="Review your account activity, recent orders and saved products."
  >
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Account dashboard unavailable"
      description="We could not load your account right now. Please try again."
    />

    <AccountDashboard
      v-else-if="dashboard"
      :home="dashboard.home"
      :profile="dashboard.profile"
    />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      title="Loading account"
      description="Your dashboard is being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
const account = useAccount()

useSeoMeta({
  title: 'Account Dashboard',
  description: 'Manage your OZERO account, orders and saved items.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const { data: dashboard, error } = await useAsyncData('account-dashboard', () => account.loadDashboard())
</script>
