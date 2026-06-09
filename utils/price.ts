export function formatPrice(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency
  }).format(amount)
}

export function formatPriceLabel(amount: number, currency = 'USD') {
  return `${currency} ${amount}`
}
