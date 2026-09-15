// @vitest-environment nuxt
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import SizeGuide from '~~/components/help/SizeGuide.vue'
import { SIZE_GUIDE_GROUPS } from '~~/data/size-guide.seed'

describe('compact size guide', () => {
  it('hides stale rows during loading and errors, offers retry, and handles an empty backend', async () => {
    const wrapper = await mountSuspended(SizeGuide, { props: { compact: true, groups: [...SIZE_GUIDE_GROUPS], loading: true } })
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).toContain('Loading size chart')
    await wrapper.setProps({ loading: false, error: true })
    expect(wrapper.find('table').exists()).toBe(false)
    await wrapper.findAll('button').find(button => button.text() === 'Try again')!.trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    await wrapper.setProps({ error: false, groups: [] })
    expect(wrapper.text()).toContain('currently unavailable')
    await wrapper.setProps({ groups: [SIZE_GUIDE_GROUPS[2]!] })
    expect(wrapper.findAll('tbody tr')).toHaveLength(6)
    wrapper.unmount()
  })

  it('opens on a populated chart and preserves category and units across measurement tabs', async () => {
    const wrapper = await mountSuspended(SizeGuide, { props: { compact: true, groups: [...SIZE_GUIDE_GROUPS] } })
    expect(wrapper.findAll('tbody tr')).toHaveLength(4)
    expect(wrapper.text()).toContain('100–120')
    const button = (text: string) => wrapper.findAll('button').find(item => item.text() === text)!
    await button('Men').trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(6)
    await button('Imperial · in / lb').trigger('click')
    expect(wrapper.text()).toContain('209.4+')
    await button('How to Measure').trigger('mousedown', { button: 0, ctrlKey: false })
    expect(wrapper.text()).toContain('Measure your height')
    await button('Size Chart').trigger('mousedown', { button: 0, ctrlKey: false })
    expect(wrapper.findAll('tbody tr')).toHaveLength(6)
    expect(wrapper.text()).toContain('209.4+')
    wrapper.unmount()
  })
})
