<template>
  <nav :aria-label="$t('copy.checkoutProgress_1ktwy5g')" class="mx-auto max-w-md">
    <ol class="grid grid-cols-4 items-start">
      <li
        v-for="(step, index) in steps"
        :key="step.id"
        class="relative flex flex-col items-center gap-2 text-center"
      >
        <span
          v-if="index < steps.length - 1"
          class="absolute left-1/2 top-3 h-px w-full bg-neutral-300"
          aria-hidden="true"
        />
        <button
          type="button"
          class="relative z-10 flex size-6 items-center justify-center rounded-full border text-xs font-semibold transition-colors"
          :class="stepClass(step.id)"
          :aria-current="step.id === currentStep ? 'step' : undefined"
          @click="emit('select', step.id)"
        >
          {{ index + 1 }}
        </button>
        <span
          class="relative z-10 text-xs"
          :class="step.id === currentStep ? 'font-semibold text-neutral-950' : 'text-neutral-600'"
        >
          {{ step.label }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import type { CheckoutStep } from '~~/types/checkout'

const props = defineProps<{
  steps: readonly { id: CheckoutStep, label: string }[]
  currentStep: CheckoutStep
}>()

const emit = defineEmits<{
  select: [step: CheckoutStep]
}>()

function stepClass(step: CheckoutStep): string {
  const currentIndex = props.steps.findIndex(item => item.id === props.currentStep)
  const index = props.steps.findIndex(item => item.id === step)
  if (index < currentIndex) return 'border-brand bg-brand text-white'
  if (step === props.currentStep) return 'border-brand bg-white text-brand'
  return 'border-neutral-500 bg-white text-neutral-600'
}
</script>
