export default defineEventHandler(async () => {
  throw createError({
    statusCode: 501,
    statusMessage: 'Checkout proxy is not implemented yet.'
  })
})
