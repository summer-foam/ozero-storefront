import { describe, expect, it } from 'vitest'
import { mapLoginResponse, mapVerifyTokenResponse } from '../../../services/adapters/auth.adapter'

describe('auth adapter', () => {
  it('maps login token and backend member fields to the stable auth session shape', () => {
    expect(mapLoginResponse({
      token: 'token-1',
      data: {
        id: 7,
        email: 'shopper@example.com',
        contact: 'Ryo',
        tel: '123',
        company: 'OZERO',
        country: 'US',
      },
    })).toEqual({
      token: 'token-1',
      user: {
        id: '7',
        email: 'shopper@example.com',
      },
    })
  })

  it('unwraps verify-token envelopes and falls back to the provided token', () => {
    expect(mapVerifyTokenResponse({
      msg: 'ok',
      data: {
        token: null,
        memberId: 9,
        account: 'member@example.com',
        contactName: 'Alex',
        countryName: 'Canada',
      },
    }, 'existing-token')).toEqual({
      token: 'existing-token',
      user: {
        id: '9',
        email: 'member@example.com',
      },
    })
  })

  it('uses safe defaults when optional fields are missing', () => {
    expect(mapLoginResponse({
      accessToken: 'token-2',
      user: {
        email: 'safe@example.com',
      },
    })).toEqual({
      token: 'token-2',
      user: {
        id: '',
        email: 'safe@example.com',
      },
    })
  })
})
