// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import USelect from '@nuxt/ui/components/Select.vue'
import { describe, expect, it } from 'vitest'
import CustomerAddressForm from '~~/components/account/CustomerAddressForm.vue'
import type { CustomerAddress } from '~~/types/customer-profile'

const address: CustomerAddress = { id: 'gid://shopify/CustomerAddress/1', firstName: '', lastName: '', company: '', address1: '1 Main Road', address2: '', city: 'Berlin', provinceCode: '', countryCode: 'DE', zip: '', phone: '', isDefault: true }
const options = { global: { stubs: { UButton: { template: '<button><slot /></button>' } }, mocks: { $t: (key: string) => key } } }
describe('customer address editor', () => {
  it('displays country and state names but submits their Shopify codes', async () => {
    const wrapper = mount(CustomerAddressForm, { ...options, props: { address: { ...address, countryCode: 'US', provinceCode: '', city: 'Los Angeles' } } })
    const [country, province] = wrapper.findAllComponents(USelect)
    expect(wrapper.get('button#saved-address-countryCode').text()).toContain('United States')
    expect(country!.props('items')).toContainEqual({ label: 'United States', value: 'US' })
    expect(province!.props('items')).toContainEqual({ label: 'California', value: 'CA' })
    province!.vm.$emit('update:modelValue', 'CA')
    await nextTick()
    expect(wrapper.get('button#saved-address-provinceCode').text()).toContain('California')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({ countryCode: 'US', provinceCode: 'CA' })
    wrapper.unmount()
  })
  it('clears a state when changing country and preserves a saved Japanese prefecture on edit', async () => {
    const wrapper = mount(CustomerAddressForm, { ...options, props: { address: { ...address, countryCode: 'US', provinceCode: 'CA' } } })
    const [country, province] = wrapper.findAllComponents(USelect)
    country!.vm.$emit('update:modelValue', 'JP')
    await nextTick()
    expect(province!.props('modelValue')).toBe('')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')).toBeUndefined()
    await wrapper.setProps({ address: { ...address, countryCode: 'JP', provinceCode: 'JP-13' } })
    expect(province!.props('modelValue')).toBe('JP-13')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({ countryCode: 'JP', provinceCode: 'JP-13' })
    country!.vm.$emit('update:modelValue', 'DE')
    await nextTick()
    expect(wrapper.get('#saved-address-provinceCode').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[1]?.[0]).toMatchObject({ countryCode: 'DE', provinceCode: '' })
    wrapper.unmount()
  })
  it('omits the saved address ID and owner fields when editing', async () => {
    const wrapper = mount(CustomerAddressForm, { ...options, props: { address: { ...address, firstName: 'Jane', lastName: 'Doe', zip: '1000' } } })
    await wrapper.get('#saved-address-address1').setValue('2 Main Road')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({ address1: '2 Main Road' })
    expect(wrapper.emitted('save')?.[0]?.[0]).not.toHaveProperty('id')
    await wrapper.setProps({ address: { ...address, id: 'gid://shopify/CustomerAddress/2', firstName: 'Jane', lastName: 'Doe', zip: '1000' } })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[1]?.[0]).not.toHaveProperty('id')
  })
  it('allows an address without optional names or postal code', async () => {
    const wrapper = mount(CustomerAddressForm, { ...options, props: { address } })
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')?.[0]?.[0]).toEqual({ firstName: '', lastName: '', company: '', address1: '1 Main Road', address2: '', city: 'Berlin', provinceCode: '', countryCode: 'DE', zip: '', phone: '', isDefault: true })
    expect(wrapper.get('#saved-address-zip').attributes('required')).toBeUndefined()
  })
})
