import { createRestockHandlers } from './routes'
import { restockRuntime } from './runtime'
export const restockHandlers = createRestockHandlers(restockRuntime)
