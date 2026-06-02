export const useUiStore = defineStore('ui', () => {
  const isSearchOpen = ref(false)

  return {
    isSearchOpen
  }
})
