import { sanitizeSearchTerm } from './privacy'

export function createSearchEvents(send: (payload: { searchTerm: string; resultsCount: number }) => void) {
  let completedKey: string | undefined
  return {
    result(input: { key: string; currentKey: string; term: string; count: number; success: boolean; allowed: boolean }) {
      if (!input.success || input.key !== input.currentKey || completedKey === input.key) return
      completedKey = input.key
      const searchTerm = sanitizeSearchTerm(input.term)
      if (input.allowed && searchTerm) send({ searchTerm, resultsCount: input.count })
    },
  }
}
