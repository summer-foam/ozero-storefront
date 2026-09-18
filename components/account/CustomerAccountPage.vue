<template>
  <AccountLayout :title="$t(`account.portal.${section === 'order' ? 'order' : section}`)" :description="$t('account.portal.description')">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p v-if="account.session.value.user" class="break-all text-sm text-neutral-600">{{ account.session.value.user.email }}</p>
      <UButton v-if="account.session.value.user" type="button" variant="ghost" color="neutral" :loading="logout.submitting.value" :disabled="account.busy.value" @click="logout.signOut(locale)">{{ $t('account.portal.signOut') }}</UButton>
    </div>
    <UAlert v-if="logout.failed.value" color="error" :title="$t('account.portal.error')" class="w-fit max-w-full self-start" />
    <UAlert v-if="account.error.value" color="error" :title="account.error.value" class="w-fit max-w-full self-start" :ui="{ title: 'break-words' }" />
    <UButton v-if="account.error.value" color="neutral" variant="outline" class="self-start" @click="account.load()">{{ $t('account.portal.retry') }}</UButton>
    <UAlert v-if="account.message.value" color="success" :title="account.message.value" />
    <p v-if="account.pending.value" role="status" class="py-8 text-neutral-500">{{ $t('account.portal.loading') }}</p>
    <UButton v-else-if="!account.session.value.user" :to="account.loginUrl.value" color="neutral" class="self-start">{{ $t('account.portal.signIn') }}</UButton>
    <template v-if="account.data.value && account.session.value.user">
      <CustomerProfileForm v-if="account.data.value.profile" :key="account.session.value.sessionKey || ''" :profile="account.data.value.profile" :busy="account.busy.value" :email-challenge="emailChallenge" @save="saveProfile" @start-email="startEmail" @verify-email="verifyEmail" @reset-email="emailChallenge = null" />
      <section v-if="account.data.value.addresses" class="space-y-5">
        <p class="text-sm text-neutral-600">{{ $t('account.portal.addressHelp') }}</p>
        <UButton color="neutral" icon="i-lucide-plus" @click="editAddress(null)">{{ $t('account.portal.addAddress') }}</UButton>
        <div v-if="editingAddress" class="rounded border border-neutral-200 p-5"><CustomerAddressForm :key="selectedAddress?.id || 'new'" :address="selectedAddress" :busy="account.busy.value" @save="saveAddress" @cancel="editingAddress = false" /></div>
        <p v-if="!account.data.value.addresses.length" class="py-6 text-neutral-500">{{ $t('account.portal.noAddresses') }}</p>
        <div class="grid gap-4 md:grid-cols-2">
          <article v-for="address in account.data.value.addresses" :key="address.id" class="space-y-4 rounded border border-neutral-200 p-5">
            <div class="flex items-center justify-between gap-2"><p class="font-semibold">{{ address.firstName }} {{ address.lastName }}</p><UBadge v-if="address.isDefault" variant="soft" color="neutral">{{ $t('account.portal.defaultAddress') }}</UBadge></div>
            <address class="text-sm leading-6 not-italic text-neutral-600"><span v-if="address.company">{{ address.company }}<br></span>{{ address.address1 }}<br><span v-if="address.address2">{{ address.address2 }}<br></span>{{ address.city }}, {{ address.provinceCode }} {{ address.zip }}<br>{{ address.countryCode }}<br>{{ address.phone }}</address>
            <div class="flex flex-wrap gap-2"><UButton color="neutral" variant="outline" @click="editAddress(address)">{{ $t('account.portal.edit') }}</UButton><UButton v-if="!address.isDefault" :disabled="account.busy.value" color="neutral" variant="ghost" @click="defaultAddress(address.id)">{{ $t('account.portal.makeDefault') }}</UButton><UButton :disabled="account.busy.value" color="error" variant="ghost" @click="deleteAddress(address.id)">{{ $t('account.portal.remove') }}</UButton></div>
          </article>
        </div>
      </section>
      <CustomerOrderList v-if="account.data.value.orders" :result="account.data.value.orders" :busy="account.busy.value" @more="loadMore" />
      <CustomerOrderView v-if="account.data.value.order" :order="account.data.value.order" :busy="account.busy.value" :exchange-options="exchangeOptions" @action="orderAction" @buy-again="buyAgain" @refresh="account.load()" @select-exchange="loadExchangeOptions" />
      <CustomerRequestList v-if="account.data.value.requests" :requests="account.data.value.requests" />
    </template>
  </AccountLayout>
</template>

<script setup lang="ts">
const { locale } = useI18n()
const logout = useShopifyLogout()
const props = defineProps<{ section: 'profile' | 'addresses' | 'orders' | 'order' | 'requests'; orderId?: string }>()
const { account, emailChallenge, editingAddress, selectedAddress, exchangeOptions, saveProfile, startEmail, verifyEmail, editAddress, saveAddress, deleteAddress, defaultAddress, loadMore, orderAction, loadExchangeOptions, buyAgain } = useCustomerAccountPage(props)
await account.load()
</script>
