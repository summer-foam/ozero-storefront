<template>
  <footer class="bg-neutral-950 text-white">
    <div class="container grid grid-cols-2 gap-8 py-12 sm:grid-cols-5">
      <div class="col-span-2 sm:col-span-1">
        <NuxtImg
          src="/logo/logo-w.svg"
          alt="OZERO"
          height="32"
          class="mb-4 h-8 w-auto"
        />
        <p class="text-xs leading-relaxed text-white">Engineered for warmth, grip, and everyday comfort.</p>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Shop</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li><NuxtLink class="hover:text-white" to="/collections/winter-gloves">Winter Gloves</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/collections/beanie-scarf">Beanie & Scarf</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/collections/sport">Sport Gloves</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/collections/work">Work Gloves</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/collections/accessories">Accessories</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/collections/sale">Sale</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Help</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li><NuxtLink class="hover:text-white" to="/orders/track">Track Order</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/faq">FAQ</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/policies/shipping">Shipping</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/policies/returns">Returns</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/contact">Contact Us</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Company</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li><NuxtLink class="hover:text-white" to="/about">About</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/blog">Blog</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/policies/privacy">Privacy Policy</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/policies/terms">Terms</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Legal</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li><NuxtLink class="hover:text-white" to="/policies/cookies">Cookie Policy</NuxtLink></li>
          <li><NuxtLink class="hover:text-white" to="/policies/accessibility">Accessibility</NuxtLink></li>
          <li>
            <button type="button" class="text-left hover:text-white" @click="openPreferenceCenter">
              Cookie Preferences
            </button>
          </li>
          <li>
            <button type="button" class="text-left hover:text-white" @click="openDoNotSellShare">
              Do Not Sell or Share
            </button>
          </li>
        </ul>
      </div>
    </div>
    <div class="border-t border-neutral-800 py-4 text-center text-xs text-white">
      © {{ new Date().getFullYear() }} OZERO. All rights reserved.
    </div>
  </footer>
</template>

<script setup lang="ts">
const { openPreferenceCenter, savePreferences, categories } = useCookieConsent()

function openDoNotSellShare() {
  savePreferences({
    preferences: categories.value.preferences,
    analytics: categories.value.analytics,
    marketing: false,
    doNotSellOrShare: true,
  })
  openPreferenceCenter()
}
</script>
