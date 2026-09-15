import { createAccountReviewHandlers } from './routes'
import { accountReviewRuntime } from './runtime'

export const accountReviewHandlers = createAccountReviewHandlers(accountReviewRuntime)
