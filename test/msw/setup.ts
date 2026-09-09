import { afterAll, afterEach, beforeAll } from 'vitest'
import { config } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import common from '../../i18n/locales/en/common.json'
import commerce from '../../i18n/locales/en/commerce.json'
import account from '../../i18n/locales/en/account.json'
import content from '../../i18n/locales/en/content.json'
import copy from '../../i18n/locales/en/copy.json'
import { server } from './server'

// Plain Vue Test Utils mounts do not install the Nuxt app, so provide the same
// English fallback catalog globally. Tests that need locale switching can
// still install their own i18n instance explicitly.
const testI18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en: { ...common, ...commerce, ...account, ...content, ...copy } },
})
config.global.plugins = [...(config.global.plugins ?? []), testI18n]

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})
