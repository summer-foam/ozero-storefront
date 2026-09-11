import { defineEventHandler } from 'h3'
import { rejectLegacyPayment } from '~~/server/utils/legacy-payment'

export default defineEventHandler(rejectLegacyPayment)
