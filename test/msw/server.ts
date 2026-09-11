import { setupServer } from 'msw/node'

// Each HTTP test registers its own handlers; unexpected requests remain errors.
export const server = setupServer()
