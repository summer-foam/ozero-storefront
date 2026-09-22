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
  generation?: number
  resolve: (token: string) => void
  reject: (reason: Error) => void
}

const props = defineProps<Props>()
const emit = defineEmits<{
  ready: []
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
let generation = 0
let widgetGeneration = 0
let widgetExecuted = false

function challengeError(message: string): Error {
  const error = new Error(message)
  error.name = 'TurnstileChallengeError'
  return error
}

function rejectPending(error: Error, expectedGeneration?: number) {
  const execution = pending
  if (!execution || (expectedGeneration !== undefined && execution.generation !== expectedGeneration)) return
  pending = undefined
  execution.reject(error)
}

function resetWidget(expectedGeneration?: number) {
  if (client && widgetId && (expectedGeneration === undefined || widgetGeneration === expectedGeneration)) {
    client.reset(widgetId)
  }
}

function removeWidget() {
  const ownedClient = client
  const ownedWidgetId = widgetId
  widgetId = undefined
  widgetGeneration = 0
  widgetExecuted = false
  if (ownedClient && ownedWidgetId) ownedClient.remove(ownedWidgetId)
}

function isCurrentGeneration(expectedGeneration: number) {
  return !disposed && widgetGeneration === expectedGeneration
}

function pendingFor(expectedGeneration: number) {
  return pending?.generation === expectedGeneration ? pending : undefined
}

function handleVerified(expectedGeneration: number, token: string) {
  if (!isCurrentGeneration(expectedGeneration)) return
  if (props.mode === 'managed') {
    emit('verified', token)
    return
  }

  const execution = pendingFor(expectedGeneration)
  if (!execution) return
  pending = undefined
  execution.resolve(token)
  resetWidget(expectedGeneration)
}

function handleExpired(expectedGeneration: number) {
  if (!isCurrentGeneration(expectedGeneration)) return
  const error = challengeError('Turnstile challenge expired')
  if (props.mode === 'invisible') {
    const execution = pendingFor(expectedGeneration)
    if (!execution) return
    pending = undefined
    emit('expired')
    execution.reject(error)
  }
  else {
    emit('expired')
  }
  resetWidget(expectedGeneration)
}

function handleError(expectedGeneration: number, code?: string) {
  if (!isCurrentGeneration(expectedGeneration)) return
  const suffix = code ? ` (${code})` : ''
  const error = challengeError(`Turnstile challenge failed${suffix}`)
  if (props.mode === 'invisible') {
    const execution = pendingFor(expectedGeneration)
    if (!execution) return
    pending = undefined
    emit('error', error)
    execution.reject(error)
  }
  else {
    emit('error', error)
  }
  resetWidget(expectedGeneration)
}

function handleTimeout(expectedGeneration: number) {
  if (!isCurrentGeneration(expectedGeneration)) return
  const error = challengeError('Turnstile challenge timed out')
  if (props.mode === 'invisible') {
    const execution = pendingFor(expectedGeneration)
    if (!execution) return
    pending = undefined
    emit('error', error)
    execution.reject(error)
  }
  else {
    emit('error', error)
  }
  resetWidget(expectedGeneration)
}

function handleUnsupported(expectedGeneration: number) {
  if (!isCurrentGeneration(expectedGeneration)) return
  const error = challengeError('Turnstile is not supported by this browser')
  if (props.mode === 'invisible') {
    const execution = pendingFor(expectedGeneration)
    if (!execution) return
    pending = undefined
    emit('error', error)
    execution.reject(error)
  }
  else {
    emit('error', error)
  }
  resetWidget(expectedGeneration)
}

function renderWidget(expectedGeneration: number) {
  if (!client || !container.value || disposed) throw challengeError('Turnstile challenge is not ready')
  widgetGeneration = expectedGeneration
  widgetId = undefined

  const options: TurnstileRenderOptions = {
    sitekey: props.siteKey,
    action: props.action,
    execution: props.mode === 'invisible' ? 'execute' : 'render',
    retry: 'never',
    'refresh-expired': 'never',
    callback: token => handleVerified(expectedGeneration, token),
    'expired-callback': () => handleExpired(expectedGeneration),
    'error-callback': code => handleError(expectedGeneration, code),
    'timeout-callback': () => handleTimeout(expectedGeneration),
    'unsupported-callback': () => handleUnsupported(expectedGeneration),
  }
  // Interactive timeout refresh only applies to Managed widgets.
  if (props.mode === 'managed') options['refresh-timeout'] = 'never'
  const renderedWidgetId = client.render(container.value, options)
  if (!renderedWidgetId) throw challengeError('Turnstile could not render the challenge')

  widgetId = renderedWidgetId
  widgetExecuted = false
  emit('ready')
}

async function initialize() {
  const loaded = await loadTurnstile()
  if (disposed || !container.value) return

  client = loaded
  renderWidget(++generation)
}

function ensureInitialized() {
  if (!ready) {
    ready = initialize()
    void ready.catch((reason: unknown) => {
      if (disposed) return
      const error = reason instanceof Error ? reason : challengeError('Turnstile challenge failed')
      emit('error', error)
      rejectPending(error)
    })
  }
  return ready
}

function startExecution(execution: PendingExecution) {
  if (pending !== execution || disposed) return
  if (!client || !container.value) {
    rejectPending(challengeError('Turnstile challenge is not ready'))
    return
  }

  try {
    if (!widgetId || widgetExecuted) {
      removeWidget()
      execution.generation = ++generation
      renderWidget(execution.generation)
    }
    else {
      execution.generation = widgetGeneration
    }

    if (!widgetId) throw challengeError('Turnstile challenge is not ready')
    widgetExecuted = true
    client.execute(widgetId)
  }
  catch (reason: unknown) {
    if (pending !== execution) return
    rejectPending(reason instanceof Error ? reason : challengeError('Turnstile challenge failed'))
  }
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

    void ensureInitialized()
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
  if (props.mode === 'managed') ensureInitialized()
})

onUnmounted(() => {
  disposed = true
  rejectPending(challengeError('Turnstile challenge was removed'))
  removeWidget()
  client = undefined
})

defineExpose({ execute, reset })
</script>
