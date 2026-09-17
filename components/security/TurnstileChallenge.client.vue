<template>
  <div ref="container" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  loadTurnstile,
  type TurnstileClient,
  type TurnstileRenderOptions,
} from '~~/services/security/turnstile-client'

interface Props {
  siteKey: string
  action: 'contact' | 'guest_order_lookup' | 'newsletter' | 'login'
  mode: 'managed' | 'invisible'
  resetKey?: number
}

interface PendingExecution {
  resolve: (token: string) => void
  reject: (reason: Error) => void
}

const props = defineProps<Props>()
const emit = defineEmits<{
  verified: [token: string]
  expired: []
  error: [error: Error]
}>()

const container = ref<HTMLElement | null>(null)
let client: TurnstileClient | undefined
let widgetId: string | undefined
let ready: Promise<void> | undefined
let pending: PendingExecution | undefined
let disposed = false

function challengeError(message: string): Error {
  const error = new Error(message)
  error.name = 'TurnstileChallengeError'
  return error
}

function rejectPending(error: Error) {
  const execution = pending
  pending = undefined
  execution?.reject(error)
}

function resetWidget() {
  if (client && widgetId) client.reset(widgetId)
}

function startExecution(execution: PendingExecution) {
  if (pending !== execution) return
  if (!client || !widgetId) {
    rejectPending(challengeError('Turnstile challenge is not ready'))
    return
  }

  try {
    client.execute(widgetId)
  }
  catch (reason: unknown) {
    rejectPending(reason instanceof Error ? reason : challengeError('Turnstile challenge failed'))
  }
}

function handleVerified(token: string) {
  if (props.mode === 'managed') {
    emit('verified', token)
    return
  }

  const execution = pending
  if (!execution) return
  pending = undefined
  execution.resolve(token)
  resetWidget()
}

function handleExpired() {
  const error = challengeError('Turnstile challenge expired')
  emit('expired')
  rejectPending(error)
  resetWidget()
}

function handleError(code?: string) {
  const suffix = code ? ` (${code})` : ''
  const error = challengeError(`Turnstile challenge failed${suffix}`)
  emit('error', error)
  rejectPending(error)
  resetWidget()
}

function handleTimeout() {
  const error = challengeError('Turnstile challenge timed out')
  emit('error', error)
  rejectPending(error)
  resetWidget()
}

async function initialize() {
  const loaded = await loadTurnstile()
  if (disposed || !container.value) return

  const options: TurnstileRenderOptions = {
    sitekey: props.siteKey,
    action: props.action,
    execution: props.mode === 'invisible' ? 'execute' : 'render',
    callback: handleVerified,
    'expired-callback': handleExpired,
    'error-callback': handleError,
    'timeout-callback': handleTimeout,
  }
  const renderedWidgetId = loaded.render(container.value, options)
  if (!renderedWidgetId) throw challengeError('Turnstile could not render the challenge')

  client = loaded
  widgetId = renderedWidgetId
}

function execute(): Promise<string> {
  if (props.mode !== 'invisible') {
    return Promise.reject(challengeError('Only Invisible Turnstile challenges can be executed'))
  }
  if (disposed) return Promise.reject(challengeError('Turnstile challenge is unavailable'))
  if (pending) return Promise.reject(challengeError('Turnstile challenge is already executing'))

  const execution = new Promise<string>((resolve, reject) => {
    const current: PendingExecution = { resolve, reject }
    pending = current

    if (client && widgetId) {
      startExecution(current)
      return
    }

    if (!ready) {
      rejectPending(challengeError('Turnstile challenge is not ready'))
      return
    }

    void ready
      .then(() => startExecution(current))
      .catch((reason: unknown) => {
        if (pending !== current) return
        rejectPending(reason instanceof Error ? reason : challengeError('Turnstile challenge failed'))
      })
  })

  return execution
}

function reset() {
  rejectPending(challengeError('Turnstile challenge was reset'))
  resetWidget()
}

watch(() => props.resetKey, (value, previous) => {
  if (value !== previous) reset()
})

onMounted(() => {
  ready = initialize()
  void ready.catch((reason: unknown) => {
    if (disposed) return
    const error = reason instanceof Error ? reason : challengeError('Turnstile challenge failed')
    emit('error', error)
    rejectPending(error)
  })
})

onUnmounted(() => {
  disposed = true
  rejectPending(challengeError('Turnstile challenge was removed'))
  if (client && widgetId) client.remove(widgetId)
  widgetId = undefined
  client = undefined
})

defineExpose({ execute, reset })
</script>
