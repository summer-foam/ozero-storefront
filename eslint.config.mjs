// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'
import vuejsAccessibility from 'eslint-plugin-vuejs-accessibility'

export default withNuxt(
  // Accessibility (a11y) static checks on .vue templates — WCAG-oriented lint rules.
  ...vuejsAccessibility.configs['flat/recommended'],

  // Your custom configs here
)
