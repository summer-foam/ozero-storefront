export const TURNSTILE_SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export interface TurnstileRenderOptions {
  sitekey: string
  action: string
  execution: 'render' | 'execute'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (code?: string) => void
  'timeout-callback': () => void
}

export interface TurnstileClient {
  render(container: HTMLElement, options: TurnstileRenderOptions): string | undefined
  execute(widgetId: string): void
  reset(widgetId: string): void
  remove(widgetId: string): void
}

type TurnstileWindow = Window & { turnstile?: TurnstileClient }

let loading: Promise<TurnstileClient> | undefined

function currentClient(): TurnstileClient | undefined {
  return (window as TurnstileWindow).turnstile
}

export function loadTurnstile(): Promise<TurnstileClient> {
  const available = currentClient()
  if (available) return Promise.resolve(available)
  if (loading) return loading

  loading = new Promise<TurnstileClient>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_SCRIPT_URL}"]`)
    const script = existing ?? document.createElement('script')

    const cleanup = () => {
      script.removeEventListener('load', onLoad)
      script.removeEventListener('error', onError)
    }
    const fail = (message: string) => {
      cleanup()
      script.remove()
      loading = undefined
      reject(new Error(message))
    }
    const onLoad = () => {
      const client = currentClient()
      if (!client) {
        fail('Turnstile loaded without exposing its client API')
        return
      }
      cleanup()
      resolve(client)
    }
    const onError = () => fail('Unable to load Turnstile')

    script.addEventListener('load', onLoad)
    script.addEventListener('error', onError)

    if (!existing) {
      script.src = TURNSTILE_SCRIPT_URL
      script.async = true
      script.defer = true
      document.head.append(script)
    }
  })

  return loading
}
