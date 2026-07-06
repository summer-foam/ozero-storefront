import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useEmailDomainCompletion } from '../../../composables/useEmailDomainCompletion'

function tabEvent() {
  return {
    key: 'Tab',
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent & { preventDefault: ReturnType<typeof vi.fn> }
}

describe('useEmailDomainCompletion', () => {
  it('suggests the matching email domain completion', () => {
    const email = ref('name@gm')
    const completion = useEmailDomainCompletion(email)

    expect(completion.suggestion.value).toBe('name@gmail.com')
  })

  it('accepts the suggestion when Tab is pressed', () => {
    const email = ref('name@out')
    const completion = useEmailDomainCompletion(email)
    const event = tabEvent()

    completion.handleKeydown(event)

    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(email.value).toBe('name@outlook.com')
  })

  it('does not intercept Tab for a complete email address', () => {
    const email = ref('name@gmail.com')
    const completion = useEmailDomainCompletion(email)
    const event = tabEvent()

    completion.handleKeydown(event)

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(email.value).toBe('name@gmail.com')
    expect(completion.suggestion.value).toBe('')
  })

  it('does not force completion before an at sign is typed', () => {
    const email = ref('name')
    const completion = useEmailDomainCompletion(email)
    const event = tabEvent()

    completion.handleKeydown(event)

    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(email.value).toBe('name')
    expect(completion.suggestion.value).toBe('')
  })
})
