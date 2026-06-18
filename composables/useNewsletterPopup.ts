const STORAGE_KEY = 'newsletter_popup_closed'
const DELAY_MS = 8000

export function useNewsletterPopup() {
  const isOpen = ref(false)
  // useLocalStorage is auto-imported via @vueuse/nuxt
  const dismissed = useLocalStorage(STORAGE_KEY, false)

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
    dismissed.value = true
  }

  onMounted(() => {
    if (!dismissed.value) {
      setTimeout(() => {
        isOpen.value = true
      }, DELAY_MS)
    }
  })

  return { isOpen, open, close }
}
