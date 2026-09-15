import { expect, it } from 'vitest'
import { cartErrorWarnings } from '~~/utils/cart-market'

it('retains Shopify adjustments from a rejected H3 mutation, excluding malformed entries', () => {
  expect(cartErrorWarnings({ data: { data: { warnings: [null, { code: 'STOCK', message: '수량이 변경되었습니다.', target: 'line-1' }, { code: 'INVALID' }] } } }))
    .toEqual([{ code: 'STOCK', message: '수량이 변경되었습니다.', target: 'line-1' }])
  expect(cartErrorWarnings(new Error('offline'))).toEqual([])
})
