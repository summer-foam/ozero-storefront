<template>
  <AccountLayout :title="$t('account.reviews.title')" :description="$t('account.reviews.description')">
    <AccountDataState :pending="member.pending && !member.data" :error="member.data ? '' : member.error" :signed-in="!!member.session.user" :login-url="member.loginUrl" :busy="member.busy" @retry="member.load">
      <div class="grid items-start gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section class="min-w-0 space-y-5" :aria-busy="member.pending" aria-labelledby="member-review-list">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="member-review-list" class="text-lg font-medium">{{ $t('account.reviews.reviewHeading') }}</h2>
            <UButton variant="ghost" color="neutral" :disabled="member.busy || member.pending" @click="member.load">{{ $t('account.reviews.check') }}</UButton>
          </div>
          <CustomerReviewList :reviews="member.data?.reviews.reviews ?? []" :has-more="member.data?.reviews.pageInfo.hasNextPage" :busy="member.busy" @load-more="member.loadMoreReviews" />
        </section>
        <section class="min-w-0 space-y-5 border border-neutral-200 p-5 sm:p-6" aria-labelledby="member-review-write">
          <h2 id="member-review-write" class="text-lg font-medium">{{ $t('account.reviews.write') }}</h2>
          <div v-if="member.error" role="alert" class="space-y-3 text-sm text-red-800">
            <p>{{ member.error }}</p>
            <UButton v-if="!member.attempt" color="neutral" variant="outline" :disabled="member.busy" @click="retrySelection">{{ $t('account.extras.retry') }}</UButton>
          </div>
          <template v-if="member.outcome">
            <p role="status" class="text-sm leading-relaxed">{{ $t(member.outcome === 'accepted' ? 'account.reviews.accepted' : 'account.reviews.uncertain') }}</p>
            <UButton v-if="member.outcome === 'accepted'" color="neutral" variant="outline" @click="member.resetDraft">{{ $t('account.reviews.newReview') }}</UButton>
          </template>
          <template v-else>
            <div>
              <label for="review-order" class="block text-sm font-medium"><span id="review-order-label" class="mb-2 block">{{ $t('account.reviews.order') }}</span>
              <select id="review-order" aria-labelledby="review-order-label" :value="member.selectedOrderId" :disabled="member.busy || !!member.attempt" class="w-full border border-neutral-300 bg-white px-3 py-3 text-sm disabled:opacity-60" @change="selectOrder">
                <option value="">{{ $t('account.reviews.chooseOrder') }}</option>
                <option v-for="order in member.eligibleOrders" :key="order.id" :value="order.id">{{ order.number }}</option>
              </select>
              </label>
            </div>
            <p v-if="!member.eligibleOrders.length" class="text-sm text-neutral-600">{{ $t('account.reviews.noOrders') }}</p>
            <UButton v-if="member.data?.orders.pageInfo.hasNextPage" color="neutral" variant="outline" :disabled="member.busy || !!member.attempt" @click="member.loadMoreOrders">{{ $t('account.reviews.moreOrders') }}</UButton>
            <p v-if="member.busy && !member.eligibility" role="status" class="text-sm">{{ $t('account.extras.loading') }}</p>
            <p v-else-if="member.eligibility && !member.eligibility.products.length" class="text-sm text-neutral-600">{{ $t('account.reviews.noProducts') }}</p>
            <CustomerReviewForm v-if="member.eligibility?.products.length" :key="`${member.session.sessionKey}:${member.selectedOrderId}`" :products="member.eligibility.products" :busy="member.busy || member.pending" :locked="!!member.attempt" :initial="member.attempt" @submit="member.submitReview" />
            <div v-if="member.attempt" class="space-y-3">
              <p role="status" class="text-sm text-neutral-600">{{ $t('account.reviews.pendingNotice') }}</p>
              <UButton color="neutral" variant="outline" :loading="member.busy" @click="member.retrySubmission">{{ $t('account.reviews.retrySubmission') }}</UButton>
            </div>
          </template>
        </section>
      </div>
    </AccountDataState>
  </AccountLayout>
</template>

<script setup lang="ts">
const member = useMemberReviews()
const { t } = useI18n()
function selectOrder(event: Event) { void member.selectOrder((event.target as HTMLSelectElement).value) }
function retrySelection() { if (member.selectedOrderId) void member.selectOrder(member.selectedOrderId); else void member.load() }
useSeoMeta({ title: () => t('account.reviews.title'), description: () => t('account.reviews.description'), robots: 'noindex,nofollow' })
</script>
