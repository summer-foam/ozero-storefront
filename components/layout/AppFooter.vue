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
      <div v-for="group in groups" :key="group.id">
        <h2 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">{{ group.title }}</h2>
        <ul class="flex flex-col gap-2 text-xs text-white">
          <li v-for="item in group.links" :key="item.id">
            <component
              :is="item.external ? 'a' : resolveLink"
              v-bind="navigationLinkProps(item)"
              class="hover:text-white"
            >{{ item.label }}</component>
          </li>
        </ul>
      </div>
    </div>
    <div class="flex flex-col items-center gap-2 border-t border-neutral-800 py-4 text-center text-xs text-white">
      <span>{{ $t('common.footer.copyright', { year: new Date().getFullYear() }) }}</span>
      <CookieSettingsButton />
    </div>
  </footer>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { FooterMenuGroup, SiteMenuLink } from '~~/types/navigation'

defineProps<{
  groups: FooterMenuGroup[]
}>()

const localePath = useLocalePath()
const resolveLink = resolveComponent('NuxtLink')

function navigationLinkProps(link: SiteMenuLink) {
  return link.external
    ? { href: link.to, target: '_blank', rel: 'noopener noreferrer' }
    : { to: localePath(link.to) }
}
</script>
