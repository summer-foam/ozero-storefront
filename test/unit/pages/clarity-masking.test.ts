// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from '~~/app/app.vue'

describe('Clarity private route masking', () => {
  it('toggles data-clarity-mask on the page wrapper and body across SPA navigation', async () => {
    const wrapper = await mountSuspended(App, { route: '/about' })
    const router = useRouter()
    const localePath = useLocalePath()

    expect(wrapper.find('[data-clarity-mask="true"]').exists()).toBe(false)
    await vi.waitFor(() => {
      expect(document.body.getAttribute('data-clarity-mask')).toBeNull()
    })

    await router.push('/login')
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('[data-clarity-mask="true"]').exists()).toBe(true)
      expect(document.body.getAttribute('data-clarity-mask')).toBe('true')
    })

    await router.push(localePath('/orders/track', 'ja'))
    await flushPromises()

    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/ja/orders/track')
      expect(wrapper.find('[data-clarity-mask="true"]').exists()).toBe(true)
      expect(document.body.getAttribute('data-clarity-mask')).toBe('true')
    })

    await router.push('/about')
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('[data-clarity-mask="true"]').exists()).toBe(false)
      expect(document.body.getAttribute('data-clarity-mask')).toBeNull()
    })

    wrapper.unmount()
  })

  it('masks private routes on initial load without waiting for SPA navigation', async () => {
    const wrapper = await mountSuspended(App, { route: '/orders/track' })

    expect(wrapper.find('[data-clarity-mask="true"]').exists()).toBe(true)
    await vi.waitFor(() => {
      expect(document.body.getAttribute('data-clarity-mask')).toBe('true')
    })

    wrapper.unmount()
  })
})
