// Shared by cart reads/writes and checkout preparation. This only coordinates
// this Node process. Multiple workers/instances require a distributed lock;
// Shopify/admin/hosted checkout changes outside this BFF remain external writers.
const pending = new Map<string, Promise<unknown>>()

export async function withShopifyCartLock<T>(cartId: string, work: () => Promise<T>): Promise<T> {
  // The secret is authentication material, not cart identity. Different secret
  // representations for the same cart must use the same coordination key.
  const key = cartId.split('?')[0]!
  const previous = pending.get(key) ?? Promise.resolve()
  const next = previous.catch(() => {}).then(work)
  pending.set(key, next)
  try { return await next } finally { if (pending.get(key) === next) pending.delete(key) }
}
