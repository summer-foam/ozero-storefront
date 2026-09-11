import type { ShopifyAdminClient } from '../shopify/admin'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { EmailCustomerGateway } from './service'

export const ACCOUNT_EMAIL_QUERY = `query AccountEmail($id: ID!) { customer(id: $id) { id defaultEmailAddress { emailAddress } } }`
export const ACCOUNT_EMAIL_UPDATE = `mutation AccountEmailUpdate($input: CustomerInput!) { customerUpdate(input: $input) { customer { id defaultEmailAddress { emailAddress } } userErrors { field message } } }`
interface EmailCustomer { id: string; defaultEmailAddress: { emailAddress: string } | null }

export function createEmailCustomerGateway(admin: ShopifyAdminClient): EmailCustomerGateway {
  const validId = (id: string) => { if (!/^gid:\/\/shopify\/Customer\/\d+$/.test(id)) throw new CustomerAuthError(401, 'Please sign in again.') }
  return {
    async readEmail(customerId) {
      validId(customerId)
      const result = await admin.request<{ customer: EmailCustomer | null }>(ACCOUNT_EMAIL_QUERY, { id: customerId })
      if (result.customer?.id !== customerId || !result.customer.defaultEmailAddress?.emailAddress) throw new CustomerAuthError(502, 'Your email address is temporarily unavailable.')
      return result.customer.defaultEmailAddress.emailAddress
    },
    async updateEmail(customerId, email) {
      validId(customerId)
      const result = await admin.request<{ customerUpdate: { customer: EmailCustomer | null; userErrors: { field?: string[]; message: string }[] } }>(ACCOUNT_EMAIL_UPDATE, { input: { id: customerId, email } })
      const payload = result.customerUpdate
      if (payload?.userErrors?.length) return { ok: false }
      if (payload?.customer?.id !== customerId || payload.customer.defaultEmailAddress?.emailAddress.toLowerCase() !== email.toLowerCase()) throw new CustomerAuthError(502, 'The email update could not be confirmed.')
      return { ok: true }
    },
  }
}
