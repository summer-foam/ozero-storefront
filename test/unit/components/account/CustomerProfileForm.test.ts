// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CustomerProfileForm from '~~/components/account/CustomerProfileForm.vue'

const profile = { id:'1',email:'buyer@example.com',firstName:'Jane',lastName:'Doe',nickname:'JD',birthday:'',gender:'',acceptsMarketing:false }
const options = { global:{stubs:{ UButton:{template:'<button><slot /></button>'}, UAlert:{props:['title'],template:'<div role="alert">{{title}}</div>'}},mocks:{$t:(key:string)=>key}} }
describe('customer profile form', () => {
  it('emits only editable profile fields and never treats email as an unverified profile edit', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile,emailManagementUrl:'/api/shopify/auth/profile?locale=en'}})
    await wrapper.get('#customer-nickname').setValue('Warm hands')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    const submitted = wrapper.emitted('save')?.[0]?.[0]
    expect(submitted).toMatchObject({nickname:'Warm hands',firstName:'Jane'})
    expect(submitted).not.toHaveProperty('email')
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
  })
  it('does not submit a future birthday', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile,emailManagementUrl:'/api/shopify/auth/profile?locale=en'}})
    await wrapper.get('#customer-birthday').setValue('2999-01-01')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    expect(wrapper.emitted('save')).toBeUndefined()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })
  it('opens the native account profile without collecting custom verification codes', () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile,emailManagementUrl:'/api/shopify/auth/profile?locale=ja'}})
    const link = wrapper.get('[data-test="manage-email"]')
    expect(link.attributes('href')).toBe('/api/shopify/auth/profile?locale=ja')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
    expect(wrapper.find('#customer-new-email').exists()).toBe(false)
    expect(wrapper.find('#customer-old-code').exists()).toBe(false)
    expect(wrapper.find('[data-test="email-verify"]').exists()).toBe(false)
  })
})
