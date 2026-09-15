import type { CustomerOrder } from '~~/types/customer-order'
import type { CustomerReviewPage, CustomerReviewSubmissionResult } from '~~/types/customer-review'
import type { JudgeMeReviewCreateInput } from '~~/services/judge-me/customer-reviews'

export interface AccountReviewSession {
  accessToken: string
  user: { id: string }
}

export interface ReviewSubmissionRecord {
  requestDigest: string
  payloadDigest: string
  status: 'pending' | 'accepted' | 'uncertain'
  updatedAt: number
}

export interface ReviewSubmissionStore {
  digest(value: string): string
  read(id: string): Promise<ReviewSubmissionRecord | null>
  claim(id: string, record: ReviewSubmissionRecord): Promise<boolean>
  write(id: string, record: ReviewSubmissionRecord): Promise<void>
  remove(id: string): Promise<void>
  lock<T>(id: string, work: () => Promise<T>): Promise<T>
}

export interface AccountReviewDependencies {
  store: ReviewSubmissionStore
  orders: { read(accessToken: string, customerId: string, orderId: string): Promise<Pick<CustomerOrder, 'id' | 'number' | 'cancelledAt' | 'paymentStatus' | 'lines'>> }
  identity(accessToken: string, customerId: string): Promise<{ email: string; name: string }>
  judgeMe: {
    list(email: string, page: number): Promise<CustomerReviewPage>
    create(input: JudgeMeReviewCreateInput): Promise<{ outcome: 'accepted' }>
  }
}

export interface AccountReviewService {
  list(session: AccountReviewSession, page: number): Promise<CustomerReviewPage>
  eligible(session: AccountReviewSession, orderId: string): Promise<import('~~/types/customer-review').CustomerReviewEligibility>
  submit(session: AccountReviewSession, value: unknown): Promise<CustomerReviewSubmissionResult>
}
