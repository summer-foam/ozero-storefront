import type { Ref } from 'vue'
import { computed } from 'vue'

const EMAIL_DOMAINS = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
]

export function useEmailDomainCompletion(email: Ref<string>) {
  const suggestion = computed(() => {
    const value = email.value.trim()
    const atIndex = value.lastIndexOf('@')

    if (atIndex <= 0) return ''

    const account = value.slice(0, atIndex)
    const partialDomain = value.slice(atIndex + 1).toLowerCase()

    if (!partialDomain) return ''

    const domain = EMAIL_DOMAINS.find(item => item.startsWith(partialDomain))
    if (!domain || domain === partialDomain) return ''

    return `${account}@${domain}`
  })

  function complete() {
    if (!suggestion.value) return false

    email.value = suggestion.value
    return true
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Tab' || event.shiftKey || !suggestion.value) return false

    event.preventDefault()
    return complete()
  }

  return {
    suggestion,
    complete,
    handleKeydown,
  }
}
