export const useVisitorStore = defineStore('visitor', () => {
  const id = ref<string>('')

  return {
    id
  }
})
