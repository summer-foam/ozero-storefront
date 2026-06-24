/**
 * Toast notifications — thin, opinionated wrapper over Nuxt UI v4's `useToast()`.
 *
 * Exposes one helper per feedback level (`success` / `error` / `info` /
 * `warning`), each preconfigured with a consistent semantic `color` + Lucide
 * `icon` so callers never repeat those details. Use for transient action
 * feedback (cart add/remove, copy link) — not for fatal page errors, which
 * route through `app/error.vue`.
 *
 * Usage:
 * ```ts
 * const notify = useNotify()
 * notify.success('Added to bag')
 * notify.error('Could not remove item', { description: 'Please try again.' })
 * notify.info('Link copied', { duration: 2000 })
 * ```
 *
 * A bare string is used as the toast `title`. Pass `opts` to add a
 * `description`, override `duration`, attach `actions`, or override any other
 * toast field (including `title`, `color`, `icon`) — opts always win over the
 * per-level defaults.
 *
 * NOTE: requires `<UApp>` mounted at the app root (see `app/app.vue`) for
 * toasts to render.
 */

// The toast payload type isn't re-exported from `@nuxt/ui`'s public types entry,
// so we derive it from the auto-imported `useToast()` return type. This keeps us
// in lockstep with the installed @nuxt/ui version without a fragile deep import.
type ToastApi = ReturnType<typeof useToast>
type ToastInput = Parameters<ToastApi['add']>[0] // Partial<Toast>

/** Per-call overrides: anything on the toast payload except the `title`, which
 *  is supplied positionally as the `message` argument. */
export type NotifyOptions = Omit<ToastInput, 'title'> & { title?: ToastInput['title'] }

interface LevelDefaults {
  color: NonNullable<ToastInput['color']>
  icon: string
}

// Semantic colors are the Nuxt UI v4 set: primary/secondary/success/info/
// warning/error/neutral. Icons are Lucide (the project's default icon set).
const LEVELS = {
  success: { color: 'success', icon: 'i-lucide-circle-check' },
  error: { color: 'error', icon: 'i-lucide-circle-x' },
  info: { color: 'info', icon: 'i-lucide-info' },
  warning: { color: 'warning', icon: 'i-lucide-triangle-alert' },
} satisfies Record<string, LevelDefaults>

export function useNotify() {
  const toast = useToast()

  function notify(level: keyof typeof LEVELS, message: string, opts: NotifyOptions = {}) {
    const defaults = LEVELS[level]
    return toast.add({
      title: message,
      color: defaults.color,
      icon: defaults.icon,
      // opts override the level defaults (title, color, icon, duration, actions…).
      ...opts,
    })
  }

  return {
    success: (message: string, opts?: NotifyOptions) => notify('success', message, opts),
    error: (message: string, opts?: NotifyOptions) => notify('error', message, opts),
    info: (message: string, opts?: NotifyOptions) => notify('info', message, opts),
    warning: (message: string, opts?: NotifyOptions) => notify('warning', message, opts),
  }
}

// TODO(phase2): backend error-shape → user message mapping (envelope `message`
// field, HTTP status, validation arrays) does NOT belong here. Add a dedicated
// `utils/errorMessage.ts` that normalizes API errors to a string, then call
// `useNotify().error(toMessage(err))` at the call site.
