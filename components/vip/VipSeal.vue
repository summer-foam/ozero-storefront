<script setup lang="ts">
const props = defineProps<{ label: string, disabled?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const seal = ref<HTMLButtonElement>()
const progress = ref(0)
let frame = 0
let pointer: number | null = null
let mode: 'trace' | 'hold' | null = null
let started = 0
let angle = 0
let travelled = 0
let downX = 0
let downY = 0
let movement = 0
let opened = false
const pressed = ref(false)
function cancel() {
  cancelAnimationFrame(frame)
  const captured = pointer
  pointer = null
  if (captured !== null && seal.value?.hasPointerCapture(captured)) seal.value.releasePointerCapture(captured)
  mode = null
  pressed.value = false
  if (!opened) progress.value = 0
}
function open() {
  if (props.disabled || opened) return
  opened = true
  cancel()
  progress.value = 1
  emit('open')
}
function down(event: PointerEvent) {
  if (props.disabled || opened || pointer !== null || !event.isPrimary || event.button !== 0 || !seal.value) return
  const rect = seal.value.getBoundingClientRect()
  const x = event.clientX - rect.left - rect.width / 2
  const y = event.clientY - rect.top - rect.height / 2
  pointer = event.pointerId
  downX = event.clientX
  downY = event.clientY
  movement = 0
  pressed.value = true
  seal.value.setPointerCapture(pointer)
  mode = Math.hypot(x, y) > rect.width * .34 ? 'trace' : 'hold'
  angle = Math.atan2(y, x)
  travelled = 0
  started = performance.now()
  if (mode === 'hold') {
    const tick = (now: number) => {
      if (pointer === null || opened) return
      progress.value = Math.min(1, (now - started) / 1100)
      if (progress.value >= 1) open()
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
}
function move(event: PointerEvent) {
  if (event.pointerId !== pointer || opened || !seal.value) return
  movement = Math.max(movement, Math.hypot(event.clientX - downX, event.clientY - downY))
  if (mode === 'hold' && movement > 12) return cancel()
  const rect = seal.value.getBoundingClientRect()
  const x = event.clientX - rect.left - rect.width / 2
  const y = event.clientY - rect.top - rect.height / 2
  const distance = Math.hypot(x, y) / rect.width
  if (distance > .7) return cancel()
  if (mode !== 'trace') return
  const next = Math.atan2(y, x)
  let delta = next - angle
  if (delta > Math.PI) delta -= 2 * Math.PI
  if (delta < -Math.PI) delta += 2 * Math.PI
  angle = next
  if (distance < .3 || Math.abs(delta) > .8) return
  travelled = Math.max(0, travelled + delta)
  progress.value = Math.min(1, travelled / (2 * Math.PI * .94))
  if (progress.value >= 1) open()
}
function up(event: PointerEvent) {
  if (event.pointerId !== pointer || opened || !seal.value) return
  const rect = seal.value.getBoundingClientRect()
  const distance = Math.hypot(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2)
  movement = Math.max(movement, Math.hypot(event.clientX - downX, event.clientY - downY))
  const tap = movement <= 12 && distance <= rect.width / 2
  cancel()
  if (tap) open()
}
function lost(event: PointerEvent) { if (event.pointerId === pointer) cancel() }
function visibility() { if (document.hidden) cancel() }
onMounted(() => { window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', visibility) })
onBeforeUnmount(() => { cancel(); window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', visibility) })
defineExpose({ focus: () => seal.value?.focus({ preventScroll: true }) })
</script>
<template>
  <button
id="seal" ref="seal" type="button" class="seal" :class="{ 'is-pressed': pressed }" :disabled="disabled" :aria-label="label" aria-describedby="gesture-hint"
    @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="lost" @lostpointercapture="lost"
    @click="(event) => { if (event.detail === 0) open() }" @contextmenu.prevent>
    <svg viewBox="0 0 160 160" aria-hidden="true"><circle class="track" cx="80" cy="80" r="76" /><circle class="progress" cx="80" cy="80" r="76" pathLength="100" :style="{ strokeDashoffset: 100 * (1 - progress) }" /><circle class="start" cx="80" cy="4" r="2" /></svg>
    <span class="seal-type" aria-hidden="true"><small>PRIVATELY RESERVED</small><VipEmblem :size="64" /><span class="year">KOREA · 2026</span></span>
  </button>
</template>
