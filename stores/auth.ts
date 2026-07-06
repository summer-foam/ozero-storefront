import { useCookie } from '#app'
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { AuthSession, AuthUser, RememberedAccount } from '~~/types/auth'

export const AUTH_TOKEN_COOKIE_KEY = 'ozero_auth_token'
export const REMEMBERED_ACCOUNT_COOKIE_KEY = 'ozero_remembered_account'

const AUTH_TOKEN_MAX_AGE = 60 * 60 * 24 * 7
const REMEMBERED_ACCOUNT_MAX_AGE = 60 * 60 * 24 * 365

export const useAuthStore = defineStore('auth', () => {
  const tokenCookie = useCookie<string | null>(AUTH_TOKEN_COOKIE_KEY, {
    maxAge: AUTH_TOKEN_MAX_AGE,
    sameSite: 'lax',
  })
  const rememberedAccountCookie = useCookie<RememberedAccount | null>(REMEMBERED_ACCOUNT_COOKIE_KEY, {
    maxAge: REMEMBERED_ACCOUNT_MAX_AGE,
    sameSite: 'lax',
  })

  const token = ref(tokenCookie.value ?? '')
  const currentUser = ref<AuthUser | null>(null)
  const rememberedAccount = ref<RememberedAccount | null>(rememberedAccountCookie.value ?? null)
  const isAuthenticated = computed(() => !!token.value && currentUser.value !== null)

  function setSession(session: AuthSession) {
    token.value = session.token
    currentUser.value = session.user
    tokenCookie.value = session.token || null
  }

  function clearSession() {
    token.value = ''
    currentUser.value = null
    tokenCookie.value = null
  }

  function rememberAccount(account: RememberedAccount) {
    const next: RememberedAccount = {
      email: account.email,
    }

    rememberedAccount.value = next
    rememberedAccountCookie.value = next
  }

  function logoutLocal() {
    clearSession()
  }

  return {
    token,
    currentUser,
    rememberedAccount,
    isAuthenticated,
    setSession,
    clearSession,
    rememberAccount,
    logoutLocal,
  }
})
