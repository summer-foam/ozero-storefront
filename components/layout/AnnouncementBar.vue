<template>
  <!--
    Hover/focus pause the auto-rotating announcements (WCAG 2.2.2 Pause/Stop/Hide).
    These are progressive-enhancement handlers on a non-interactive landmark, not a
    user-operated control, so no interactive role applies.
  -->
  <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -->
  <div
    v-if="visible && items.length"
    class="relative z-[60] bg-brand text-white shadow-[0_1px_0_0_var(--color-brand)]"
    role="region"
    :aria-label="$t('copy.siteAnnouncements_124lily')"
    @mouseenter="pause"
    @mouseleave="resume"
    @focusin="pause"
    @focusout="resume"
  >
    <div class="container relative flex h-9 items-center justify-center">
      <Transition name="ab-fade" mode="out-in">
        <component
          :is="active.cta ? (active.cta.external ? 'a' : resolveLink) : 'span'"
          :key="active.id"
          v-bind="linkProps(active)"
          class="px-10 text-center text-xs tracking-[0.08em]"
          :style="active.textColor ? { color: active.textColor } : undefined"
        >
          {{ active.text }}<template v-if="active.subText"> — {{ active.subText }}</template>
        </component>
      </Transition>

      <UButton
        icon="i-lucide-x"
        variant="ghost"
        size="xs"
        :aria-label="$t('copy.dismissAnnouncement_10f7npq')"
        class="absolute right-0 !text-white hover:!bg-white/10"
        @click="dismiss"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { Announcement } from '~~/types/announcement'

const props = defineProps<{
  items: Announcement[]
}>()

const { items, current, visible, dismiss, pause, resume } = useAnnouncementBar(() => props.items)

const resolveLink = resolveComponent('NuxtLink')

const active = computed<Announcement>(
  () => items.value[current.value] ?? items.value[0] ?? { id: 'empty', text: '', subText: '', textColor: '', cta: null },
)

function linkProps(item: Announcement) {
  if (!item.cta) return {}
  return item.cta.external
    ? { href: item.cta.to, target: '_blank', rel: 'noopener noreferrer', class: 'underline-offset-2 hover:underline' }
    : { to: item.cta.to, class: 'underline-offset-2 hover:underline' }
}
</script>

<style scoped>
.ab-fade-enter-active,
.ab-fade-leave-active {
  transition: opacity 0.4s ease;
}
.ab-fade-enter-from,
.ab-fade-leave-to {
  opacity: 0;
}
</style>
