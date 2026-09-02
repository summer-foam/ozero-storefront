import accountAddresses from '~~/services/mocks/account-addresses.fixture.json'
import accountHome from '~~/services/mocks/account-home.fixture.json'
import accountOrderList from '~~/services/mocks/account-order-list.fixture.json'
import accountProfile from '~~/services/mocks/account-profile.fixture.json'
import accountSavedItems from '~~/services/mocks/account-saved-items.fixture.json'
import { getMockOrderDetailPayload } from '~~/services/mocks/order-detail'
import { listMockProducts } from '~~/services/mock/product.mock'

export interface AccountMockRequest {
  method: string
  path: string
  body?: Record<string, unknown> | null
  query?: Record<string, unknown>
}

export interface AccountMockResponse {
  statusCode: number
  body: Record<string, unknown>
}

const MOCK_TOKEN = 'mock-account-token'
const MOCK_EMAIL = 'shopper@example.com'
const MOCK_PASSWORD = 'password-1'

function normalizePath(path: string): string {
  const next = path.startsWith('/') ? path : `/${path}`
  return next.replace(/\/+$/, '') || '/'
}

function envelope(data: unknown): AccountMockResponse {
  return { statusCode: 200, body: { data } }
}

function message(msg: string, statusCode = 200): AccountMockResponse {
  return { statusCode, body: { msg } }
}

function authUser() {
  return {
    id: accountProfile.id,
    email: accountProfile.email,
  }
}

function login(body: Record<string, unknown> | null | undefined): AccountMockResponse {
  const account = String(body?.Account ?? body?.account ?? body?.email ?? '').trim().toLowerCase()
  const password = String(body?.PassWord ?? body?.password ?? '')

  if (account !== MOCK_EMAIL || password !== MOCK_PASSWORD) {
    return { statusCode: 401, body: { message: 'Invalid account or password.' } }
  }

  return {
    statusCode: 200,
    body: {
      token: MOCK_TOKEN,
      data: authUser(),
    },
  }
}

function orderDetail(query: Record<string, unknown> | undefined): AccountMockResponse {
  return envelope(getMockOrderDetailPayload({
    orderNumber: String(query?.orderNum ?? query?.orderNumber ?? ''),
    email: query?.email ? String(query.email) : undefined,
  }))
}

function memberHomeData() {
  return {
    ...accountHome,
    products: listMockProducts('accountHome'),
  }
}

function savedItemsData() {
  const products = new Map(listMockProducts('accountSaved').map(product => [String(product.keyName), product]))
  return {
    ...accountSavedItems,
    collectVMs: accountSavedItems.collectVMs.map(item => ({
      ...item,
      product: products.get(String(item.product?.keyName)) ?? item.product,
    })),
  }
}

export function handleAccountMockRequest(request: AccountMockRequest): AccountMockResponse {
  const method = request.method.toUpperCase()
  const path = normalizePath(request.path)
  const key = `${method} ${path.toLowerCase()}`

  switch (key) {
    case 'POST /account/login':
      return login(request.body)
    case 'GET /account/verifytoken':
      return {
        statusCode: 200,
        body: {
          token: String(request.query?.token ?? MOCK_TOKEN),
          data: authUser(),
        },
      }
    case 'GET /account/logout':
      return message('Logged out.')
    case 'POST /account/register':
      return message('Registered.')
    case 'POST /account/forgotpassword':
      return message('Password reset instructions sent.')
    case 'GET /account/resetpass':
      return message('Password reset complete.')
    case 'GET /member/getmyinformation':
      return envelope(accountProfile)
    case 'POST /member/updatemyinformation':
      return message('Profile saved.')
    case 'POST /member/changepass':
      return message('Password changed.')
    case 'GET /member/getaddresses':
      return envelope(accountAddresses)
    case 'POST /member/saveaddresses':
      return message('Address saved.')
    case 'DELETE /member/deleteaddress':
      return message('Address deleted.')
    case 'GET /member/getmemberhomedata':
      return envelope(memberHomeData())
    case 'POST /member/getcollect':
      return envelope(savedItemsData())
    case 'POST /member/collect':
      return message('Saved item updated.')
    case 'POST /shoppingcart/insertvisitorscart':
      return message('Guest cart merged.')
    case 'POST /order/getorderdatasource':
      return envelope(accountOrderList)
    case 'GET /order/getorderdetaildatasource':
      return orderDetail(request.query)
    case 'PUT /order/ordercompleted':
      return message('Order marked as received.')
    default:
      return {
        statusCode: 404,
        body: {
          message: `No local mock is configured for ${method} ${path}.`,
        },
      }
  }
}
