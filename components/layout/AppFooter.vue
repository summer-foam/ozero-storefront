<template>
  <footer class="bg-neutral-950 text-white">
    <div class="container grid grid-cols-2 gap-8 py-12 sm:grid-cols-4">
      <div class="col-span-2 sm:col-span-1">
        <NuxtImg
          src="/logo/logo-w.svg"
          alt="OZERO"
          height="32"
          class="mb-4 h-8 w-auto"
        />
        <p class="text-xs leading-relaxed text-white">{{ $t('common.footer.tagline') }}</p>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">{{ $t('common.footer.shop') }}</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li v-for="item in shopLinks" :key="item.to"><NuxtLink class="hover:text-white" :to="localePath(item.to)">{{ $t(item.label) }}</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">{{ $t('common.footer.help') }}</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li v-for="item in helpLinks" :key="item.to"><NuxtLink class="hover:text-white" :to="localePath(item.to)">{{ $t(item.label) }}</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">{{ $t('common.footer.company') }}</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li v-for="item in companyLinks" :key="item.to"><NuxtLink class="hover:text-white" :to="localePath(item.to)">{{ $t(item.label) }}</NuxtLink></li>
        </ul>
      </div>
    </div>
    <div class="border-t border-neutral-800 py-4 text-center text-xs text-white">
      {{ $t('common.footer.copyright', { year: new Date().getFullYear() }) }}
    </div>
  </footer>
</template>

<script setup lang="ts">
const localePath = useLocalePath()
const shopLinks = [
  { to: '/collections/winter-gloves', label: 'common.footer.winterGloves' },
  { to: '/collections/beanie-scarf', label: 'common.nav.beanieScarf' },
  { to: '/collections/sport', label: 'common.footer.sportGloves' },
  { to: '/collections/work', label: 'common.footer.workGloves' },
  { to: '/collections/accessories', label: 'common.footer.accessories' },
  { to: '/collections/sale', label: 'common.nav.sale' },
]
const helpLinks = [
  { to: '/orders/track', label: 'common.footer.trackOrder' },
  { to: '/faq', label: 'common.footer.faq' },
  { to: '/policies/shipping', label: 'common.footer.shipping' },
  { to: '/policies/returns', label: 'common.footer.returns' },
  { to: '/contact', label: 'common.footer.contact' },
]
const companyLinks = [
  { to: '/about', label: 'common.footer.about' },
  { to: '/blog', label: 'common.nav.blog' },
  { to: '/policies/privacy', label: 'common.footer.privacy' },
  { to: '/policies/terms', label: 'common.footer.terms' },
]
</script>
