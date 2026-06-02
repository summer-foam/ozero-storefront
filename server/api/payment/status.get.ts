export default defineEventHandler(async () => {
  throw createError({
    statusCode: 501,
    statusMessage: 'Payment status proxy is not implemented yet.'
  })
})
