import { join } from 'node:path'
import { readJudgeMeRuntimeConfig } from '~~/config/judge-me-runtime'
import { readCustomerOrder } from '~~/services/shopify/customer-orders'
import { createJudgeMeCustomerReviewClient, readReviewCustomerIdentity } from '~~/services/judge-me/customer-reviews'
import { customerConfig } from '../shopify/customer-session'
import { createAccountReviewService } from './service'
import { createReviewSubmissionStore } from './storage'

function createRuntime() {
  const customer = customerConfig()
  return createAccountReviewService({
    store: createReviewSubmissionStore(customer.sessionDir ? join(customer.sessionDir, 'account-reviews') : '', customer.sessionSecret),
    orders: { read: readCustomerOrder },
    identity: readReviewCustomerIdentity,
    judgeMe: createJudgeMeCustomerReviewClient(readJudgeMeRuntimeConfig()),
  })
}

let singleton: ReturnType<typeof createRuntime> | undefined
export function accountReviewRuntime() { return singleton ??= createRuntime() }
