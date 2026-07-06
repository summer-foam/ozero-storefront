<template>
  <AccountLayout
    title="Address Book"
    description="Manage shipping addresses used for checkout."
  >
    <UAlert
      v-if="loadError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Address book unavailable"
      description="We could not load your addresses right now. Please try again."
    />

    <AccountAddressBook
      v-else-if="addressBook"
      :addresses="addressBook.addresses"
      :profile="addressBook.profile"
      :saving="saving"
      :deleting="deleting"
      :error="saveError"
      :message="saveMessage"
      @save="saveAddress"
      @delete="deleteAddress"
    />

    <EmptyState
      v-else
      icon="i-lucide-loader"
      title="Loading addresses"
      description="Your address book is being prepared."
      class="border border-neutral-200"
    />
  </AccountLayout>
</template>

<script setup lang="ts">
import type { SaveAccountAddressRequest } from '~~/services/api/member'

const account = useAccount()
const saving = ref(false)
const deleting = ref(false)
const saveError = ref('')
const saveMessage = ref('')

useSeoMeta({
  title: 'Address Book',
  description: 'Manage saved OZERO shipping addresses.',
  robots: 'noindex,nofollow',
})

await account.ensureAccountSession()

const {
  data: addressBook,
  error: loadError,
  refresh,
} = await useAsyncData('account-address-book', async () => {
  const [profile, addresses] = await Promise.all([
    account.loadProfile(),
    account.loadAddresses(0),
  ])

  return { profile, addresses }
})

async function saveAddress(body: SaveAccountAddressRequest) {
  saving.value = true
  saveError.value = ''
  saveMessage.value = ''
  try {
    await account.submitAddress(body)
    saveMessage.value = 'Your address has been saved.'
    await refresh()
  }
  catch (error) {
    saveError.value = error instanceof Error && error.message
      ? error.message
      : 'Please check the address and try again.'
  }
  finally {
    saving.value = false
  }
}

async function deleteAddress(id: string | number) {
  deleting.value = true
  saveError.value = ''
  saveMessage.value = ''
  try {
    await account.deleteAddress(id)
    saveMessage.value = 'Your address has been deleted.'
    await refresh()
  }
  catch (error) {
    saveError.value = error instanceof Error && error.message
      ? error.message
      : 'Please try deleting the address again.'
  }
  finally {
    deleting.value = false
  }
}
</script>
