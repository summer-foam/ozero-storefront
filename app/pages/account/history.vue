<template>
  <AccountLayout :title="$t('account.history.title')" :description="$t('account.history.description')">
    <AccountDataState :pending="history.pending" :error="history.error" :signed-in="!!history.session.user" :login-url="history.loginUrl" :busy="history.busy" @retry="history.load">
      <BrowsingHistoryList :items="history.data?.items ?? []" :busy="history.busy" @remove="history.remove" @clear="history.clear" />
    </AccountDataState>
  </AccountLayout>
</template>

<script setup lang="ts">
const history = useBrowsingHistory()
const { t } = useI18n()
useSeoMeta({ title: () => t('account.history.title'), description: () => t('account.history.description'), robots: 'noindex,nofollow' })
</script>
