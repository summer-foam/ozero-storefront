import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../../../stores/auth'
import type { AuthUser, RememberedAccount } from '../../../types/auth'

const cookieMocks = vi.hoisted(() => ({
  jar: {} as Record<string, { value: unknown }>,
  navigateTo: vi.fn(),
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    verifyToken: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
  cartApi: {
    insertVisitorsCart: vi.fn(),
  },
}))

vi.mock('#app', () => ({
  useCookie: (key: string) => {
    cookieMocks.jar[key] ??= { value: null }
    return cookieMocks.jar[key]
  },
  navigateTo: cookieMocks.navigateTo,
}))

vi.mock('#app/composables/cookie', () => ({
  useCookie: (key: string) => {
    cookieMocks.jar[key] ??= { value: null }
    return cookieMocks.jar[key]
  },
}))

vi.mock('#app/composables/router', () => ({
  navigateTo: cookieMocks.navigateTo,
}))

vi.mock('../../../services/api/auth', () => cookieMocks.authApi)
vi.mock('~~/services/api/auth', () => cookieMocks.authApi)
vi.mock('../../../services/api/cart', () => cookieMocks.cartApi)
vi.mock('~~/services/api/cart', () => cookieMocks.cartApi)

vi.stubGlobal('navigateTo', cookieMocks.navigateTo)
vi.stubGlobal('useVisitorId', () => ({ value: 'visitor-1' }))

const user: AuthUser = {
  id: 'user-1',
  email: 'shopper@example.com',
}

describe('useAuthStore', () => {
  beforeEach(() => {
    for (const key of Object.keys(cookieMocks.jar)) {
      Reflect.deleteProperty(cookieMocks.jar, key)
    }
    cookieMocks.navigateTo.mockReset()
    Object.values(cookieMocks.authApi).forEach(mock => mock.mockReset())
    Object.values(cookieMocks.cartApi).forEach(mock => mock.mockReset())
    cookieMocks.jar.ozero_visitor_id = { value: 'visitor-1' }
    setActivePinia(createPinia())
  })

  it('persists token and current user when setting a session', () => {
    const store = useAuthStore()

    store.setSession({ token: 'token-1', user })

    expect(store.token).toBe('token-1')
    expect(store.currentUser).toEqual(user)
    expect(store.isAuthenticated).toBe(true)
    expect(cookieMocks.jar.ozero_auth_token?.value).toBe('token-1')
  })

  it('persists remembered account email without a password or profile fields', () => {
    const store = useAuthStore()

    store.rememberAccount({
      email: 'shopper@example.com',
      contact: 'Ryo',
      country: 'US',
      password: 'do-not-store',
    } as RememberedAccount & { contact: string, country: string, password: string })

    expect(store.rememberedAccount).toEqual({
      email: 'shopper@example.com',
    })
    expect(JSON.stringify(cookieMocks.jar.ozero_remembered_account?.value)).not.toContain('do-not-store')
    expect(JSON.stringify(cookieMocks.jar.ozero_remembered_account?.value)).not.toContain('Ryo')
  })

  it('clears token and user on local logout while preserving remembered account', () => {
    const store = useAuthStore()

    store.setSession({ token: 'token-1', user })
    store.rememberAccount({ email: 'shopper@example.com', contact: 'Ryo' })
    store.logoutLocal()

    expect(store.token).toBe('')
    expect(store.currentUser).toBeNull()
    expect(store.isAuthenticated).toBe(false)
    expect(cookieMocks.jar.ozero_auth_token?.value).toBeNull()
    expect(store.rememberedAccount).toEqual({
      email: 'shopper@example.com',
    })
  })
})

describe('useAuth composable', () => {
  beforeEach(() => {
    for (const key of Object.keys(cookieMocks.jar)) {
      Reflect.deleteProperty(cookieMocks.jar, key)
    }
    cookieMocks.navigateTo.mockReset()
    Object.values(cookieMocks.authApi).forEach(mock => mock.mockReset())
    Object.values(cookieMocks.cartApi).forEach(mock => mock.mockReset())
    cookieMocks.jar.ozero_visitor_id = { value: 'visitor-1' }
    setActivePinia(createPinia())
  })

  it('registers, logs in, merges guest cart by visitor id string, remembers account, and redirects', async () => {
    cookieMocks.authApi.register.mockResolvedValue({ message: 'Registered.' })
    cookieMocks.authApi.login.mockResolvedValue({ token: 'token-1', user })

    const { useAuth } = await import('../../../composables/useAuth')
    const auth = useAuth()

    await expect(auth.register({
      email: 'shopper@example.com',
      passWord: 'password-1',
      rePassWord: 'password-1',
    }, { redirectTo: '/account/orders' })).resolves.toEqual({ token: 'token-1', user })

    expect(cookieMocks.authApi.register).toHaveBeenCalledOnce()
    expect(cookieMocks.authApi.login).toHaveBeenCalledWith({
      email: 'shopper@example.com',
      password: 'password-1',
    })
    expect(cookieMocks.cartApi.insertVisitorsCart).toHaveBeenCalledWith('visitor-1')
    expect(cookieMocks.navigateTo).toHaveBeenCalledWith('/account/orders')
    expect(useAuthStore().token).toBe('token-1')
    expect(useAuthStore().rememberedAccount).toEqual({
      email: 'shopper@example.com',
    })
  })

  it('logs out locally and navigates to login by default unless disabled or overridden', async () => {
    cookieMocks.authApi.logout.mockResolvedValue({ message: 'Logged out.' })

    const { useAuth } = await import('../../../composables/useAuth')
    const auth = useAuth()
    useAuthStore().setSession({ token: 'token-1', user })

    await auth.logout()
    expect(cookieMocks.navigateTo).toHaveBeenLastCalledWith('/login')
    expect(auth.currentUser).toBeNull()
    expect(auth.token).toBe('')

    await auth.logout({ redirectTo: false })
    expect(cookieMocks.navigateTo).toHaveBeenCalledTimes(1)

    await auth.logout({ redirectTo: '/account/login' })
    expect(cookieMocks.navigateTo).toHaveBeenLastCalledWith('/account/login')
  })
})
