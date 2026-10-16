// @vitest-environment nuxt

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from '~~/app/app.vue'
import AuthShell from '~~/components/auth/AuthShell.vue'

const authShellStubs = {
  Transition: false,
  NuxtImg: {
    props: ['src', 'alt'],
    template: '<img :src="src" :alt="alt" />',
  },
  UButton: {
    template: '<button><slot /></button>',
  },
}

describe('auth page transitions', () => {
  it.each(['/login', '/register'])('keeps a mobile back action outside the hidden artwork on %s', async (route) => {
    const wrapper = await mountSuspended(App, { route })
    const back = wrapper.get('[data-auth-mobile-back]')

    expect(back.attributes('aria-label')).toBe('Go back')
    expect(back.classes()).toContain('lg:hidden')
    expect(back.element.closest('.hidden')).toBeNull()
    await back.trigger('click')

    await vi.waitFor(() => {
      expect(useRouter().currentRoute.value.path).toBe('/')
    })
    wrapper.unmount()
  })

  it('returns home from the auth shell even when another auth route is in browser history', async () => {
    const wrapper = await mountSuspended(App, { route: '/login' })
    const router = useRouter()

    await router.push('/register')
    await flushPromises()
    await wrapper.get('button[aria-label="Go back"]').trigger('click')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/')
    })
    wrapper.unmount()
  })

  it('keeps the auth shell mounted while moving between auth routes', async () => {
    const wrapper = await mountSuspended(App, { route: '/login' })
    const shell = wrapper.find('[data-auth-shell]')

    expect(shell.exists()).toBe(true)
    expect(wrapper.text()).toContain('Built for warm returns.')

    const shellElement = shell.element

    await useRouter().push('/register')
    await flushPromises()

    expect(wrapper.find('[data-auth-shell]').element).toBe(shellElement)
    expect(wrapper.text()).toContain('Built for warm returns.')

    await useRouter().push('/forgot-password')
    await flushPromises()

    expect(wrapper.findAll('[data-auth-shell]')).toHaveLength(1)
    expect(wrapper.find('[data-auth-shell]').element).toBe(shellElement)
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/login'))
    expect(wrapper.text()).toContain('Built for warm returns.')
    expect(wrapper.text()).not.toContain('Reset your password')

    await useRouter().push('/register/')
    await flushPromises()

    expect(wrapper.text()).toContain('Built for warm returns.')

    await useRouter().push('/forgot-password/')
    await flushPromises()

    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe('/login'))
    expect(wrapper.text()).toContain('Built for warm returns.')

    wrapper.unmount()
  })

  it('runs synchronized hero and form transitions when the auth page key changes', async () => {
    const wrapper = mount(AuthShell, {
      props: {
        pageKey: '/login',
        eyebrow: 'OZERO account',
        title: 'Built for warm returns.',
        description: 'Sign in to your account.',
      },
      slots: {
        default: '<form>Sign in</form>',
      },
      global: { stubs: authShellStubs },
    })
    const classHistory: string[] = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        classHistory.push(record.oldValue ?? '')
        classHistory.push((record.target as Element).getAttribute('class') ?? '')
      }
    })
    observer.observe(wrapper.element, {
      attributes: true,
      attributeFilter: ['class'],
      attributeOldValue: true,
      subtree: true,
    })

    await wrapper.setProps({
      pageKey: '/register',
      title: 'Start with a warmer checkout.',
      description: 'Create an account.',
    })

    await vi.waitFor(() => {
      expect(classHistory.some(value => value.includes('auth-hero-leave-active'))).toBe(true)
      expect(classHistory.some(value => value.includes('auth-form-leave-active'))).toBe(true)
      expect(classHistory.some(value => value.includes('auth-hero-enter-active'))).toBe(true)
      expect(classHistory.some(value => value.includes('auth-form-enter-active'))).toBe(true)
    }, { timeout: 500 })

    observer.disconnect()
    wrapper.unmount()
  })

  it('does not run auth content transitions when entering or leaving the auth layout', async () => {
    const wrapper = await mountSuspended(App, { route: '/about' })
    const router = useRouter()

    expect(wrapper.find('[data-auth-shell]').exists()).toBe(false)
    await router.push('/login')
    await flushPromises()

    expect(wrapper.find('[data-auth-shell]').exists()).toBe(true)
    await router.push('/about')
    await flushPromises()

    expect(wrapper.find('[data-auth-shell]').exists()).toBe(false)
    wrapper.unmount()
  })
})
