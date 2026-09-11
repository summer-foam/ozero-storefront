// @vitest-environment nuxt
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import CustomerProfileForm from '~~/components/account/CustomerProfileForm.vue'

const profile = { id:'1',email:'buyer@example.com',firstName:'Jane',lastName:'Doe',nickname:'JD',birthday:'',gender:'',acceptsMarketing:false }
const options = { global:{stubs:{ UButton:{template:'<button><slot /></button>'}, UAlert:{props:['title'],template:'<div role="alert">{{title}}</div>'}},mocks:{$t:(key:string)=>key}} }
describe('customer profile form', () => {
  it('emits only editable profile fields and never treats email as an unverified profile edit', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile}})
    await wrapper.get('#customer-nickname').setValue('Warm hands')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    const submitted = wrapper.emitted('save')?.[0]?.[0]
    expect(submitted).toMatchObject({nickname:'Warm hands',firstName:'Jane'})
    expect(submitted).not.toHaveProperty('email')
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
  })
  it('does not submit a future birthday', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile}})
    await wrapper.get('#customer-birthday').setValue('2999-01-01')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    expect(wrapper.emitted('save')).toBeUndefined()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })
  it('requires both verification codes before emitting an email change', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile,emailChallenge:{requestId:'challenge',expiresAt:Date.now()+600000,resendAt:Date.now()+60000}}})
    await wrapper.get('#customer-old-code').setValue('123456')
    await wrapper.get('[data-test="email-verify"]').trigger('submit')
    expect(wrapper.emitted('verifyEmail')).toBeUndefined()
    await wrapper.get('#customer-new-code').setValue('654321')
    await wrapper.get('[data-test="email-verify"]').trigger('submit')
    expect(wrapper.emitted('verifyEmail')?.[0]?.[0]).toEqual({requestId:'challenge',oldCode:'123456',newCode:'654321'})
  })
  it('preserves the verified target for resend after remount and allows correcting it', async () => {
    const wrapper = mount(CustomerProfileForm, {...options,props:{profile,emailChallenge:{requestId:'challenge',expiresAt:Date.now()+600000,resendAt:0,newEmail:'new@example.com'}}})
    expect((wrapper.get('#customer-new-email').element as HTMLInputElement).value).toBe('new@example.com')
    await wrapper.get('#customer-new-email').element.closest('form')!.dispatchEvent(new Event('submit', {bubbles:true,cancelable:true}))
    expect(wrapper.emitted('startEmail')?.[0]).toEqual(['new@example.com'])
    const reset = wrapper.findAll('button').find(button => button.text() === 'account.portal.changeEmailTarget')!
    await reset.trigger('click')
    expect(wrapper.emitted('resetEmail')).toHaveLength(1)
  })

})
