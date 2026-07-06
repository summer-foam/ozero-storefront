import type { ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest } from '~~/types/auth'
import {
  forgotPassword as forgotPasswordApi,
  login as loginApi,
  logout as logoutApi,
  register as registerApi,
  resetPassword as resetPasswordApi,
  verifyToken as verifyTokenApi,
} from '~~/services/api/auth'

interface AuthRedirectOptions {
  redirectTo?: string | false
}

async function mergeGuestCartIfAvailable() {
  const visitorId = useVisitorId()
  const visitorsLogo = visitorId.value

  if (!visitorsLogo) return

  const cartApi = await import('~~/services/api/cart')
  const insertVisitorsCart = (cartApi as Record<string, unknown>).insertVisitorsCart

  if (typeof insertVisitorsCart === 'function') {
    await insertVisitorsCart(visitorsLogo)
  }
}

async function navigateAfterAuth(redirectTo: string | false | undefined) {
  if (redirectTo === false) return
  await navigateTo(redirectTo || '/account')
}

export function useAuth() {
  const authStore = useAuthStore()

  async function login(request: LoginRequest, options: AuthRedirectOptions = {}) {
    const session = await loginApi(request)
    authStore.setSession(session)
    authStore.rememberAccount({
      email: session.user.email || request.email,
    })
    await mergeGuestCartIfAvailable()
    await navigateAfterAuth(options.redirectTo)
    return session
  }

  async function register(request: RegisterRequest, options: AuthRedirectOptions = {}) {
    await registerApi(request)
    const session = await loginApi({
      email: request.email,
      password: request.passWord,
    })
    authStore.setSession(session)
    authStore.rememberAccount({
      email: session.user.email || request.email,
    })
    await mergeGuestCartIfAvailable()
    await navigateAfterAuth(options.redirectTo)
    return session
  }

  async function logout(options: AuthRedirectOptions = {}) {
    try {
      await logoutApi()
    } finally {
      authStore.logoutLocal()
    }

    if (options.redirectTo === false) return
    await navigateTo(options.redirectTo || '/login')
  }

  async function verifyToken(token = authStore.token) {
    if (!token) return null

    const session = await verifyTokenApi(token)
    authStore.setSession(session)
    return session
  }

  return {
    currentUser: authStore.currentUser,
    rememberedAccount: authStore.rememberedAccount,
    token: authStore.token,
    isAuthenticated: authStore.isAuthenticated,
    login,
    register,
    logout,
    verifyToken,
    forgotPassword: forgotPasswordApi,
    resetPassword: resetPasswordApi,
  }
}
