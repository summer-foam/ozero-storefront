export function useCurrency() {
  const currency = useState('currency', () => 'USD')

  return {
    currency
  }
}
