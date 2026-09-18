export const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export interface TurnstileRenderOptions {
  sitekey: string
  action: string
  execution: 'render' | 'execute'
  retry: 'never'
  'refresh-expired': 'never'
  'refresh-timeout'?: 'never'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (code?: string) => void
  'timeout-callback': () => void
  'unsupported-callback': () => void
}

export interface TurnstileClient {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | undefined
  execute(widgetId: string): void
  reset(widgetId: string): void
  remove(widgetId: string): void
}

type TurnstileWindow = Window & { turnstile?: TurnstileClient }

const LOAD_TIMEOUT_MS = 15_000
let loading: Promise<TurnstileClient> | undefined

function currentClient(): TurnstileClient | undefined {
  return (window as TurnstileWindow).turnstile
}

export function loadTurnstile(): Promise<TurnstileClient> {
  const available = currentClient()
  if (available) return Promise.resolve(available)
  if (loading) return loading

  let resolveLoad!: (client: TurnstileClient) => void
  let rejectLoad!: (error: Error) => void
  const pendingLoad = new Promise<TurnstileClient>((resolve, reject) => {
    resolveLoad = resolve
    rejectLoad = reject
  })
  loading = pendingLoad

  let script: HTMLScriptElement | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let settled = false

  const cleanup = () => {
    if (timeout !== undefined) clearTimeout(timeout)
    script?.removeEventListener('load', onLoad)
    script?.removeEventListener('error', onError)
  }
  const fail = (message: string) => {
    if (settled) return
    settled = true
    cleanup()
    script?.remove()
    if (loading === pendingLoad) loading = undefined
    rejectLoad(new Error(message))
  }
  const onLoad = () => {
    if (settled) return
    const client = currentClient()
    if (!client) {
      fail('Turnstile loaded without exposing its client API')
      return
    }
    settled = true
    cleanup()
    if (loading === pendingLoad) loading = undefined
    resolveLoad(client)
  }
  const onError = () => fail('Unable to load Turnstile')

  try {
    let existing: HTMLScriptElement | null
    while ((existing = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SCRIPT_URL}"]`))) {
      existing.remove()
    }
    script = document.createElement('script')
    timeout = setTimeout(() => fail('Turnstile script load timed out'), LOAD_TIMEOUT_MS)

    script.addEventListener('load', onLoad)
    script.addEventListener('error', onError)
    script.src = TURNSTILE_SCRIPT_URL
    script.async = true
    script.defer = true
    document.head.append(script)
  }
  catch {
    fail('Unable to load Turnstile')
  }

  return pendingLoad
}
