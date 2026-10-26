import { createHash } from 'node:crypto'
import { aggregateTracking, trackingSyncReplies } from '~~/services/adapters/seventeen-track-sync.adapter'
import { registrationContext } from '../seventeen-track/context'
import type { TrackingRequest } from '../seventeen-track/service'
import type { TrackingSyncConfig } from './config'
import type { TrackingSyncErrorHandler } from './diagnostics'
import { TrackingWriteRejected, type DiscoveryRecord, type FulfillmentSnapshot, type Observation, type SignalRecord, type TrackingGateway, type TrackingJob, type TrackingSignal, type TrackingStore } from './contracts'

const HOUR = 3600_000, DAY = 24 * HOUR
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const jobId = (id: string) => `fulfillment:${id}`
const trackingKey = (snapshot: FulfillmentSnapshot) => JSON.stringify(snapshot.tracking.map(row => [row.number, row.company.toLowerCase()]).sort())

const progress: Record<string, number> = { CONFIRMED: 0, IN_TRANSIT: 1, OUT_FOR_DELIVERY: 2, READY_FOR_PICKUP: 2, ATTEMPTED_DELIVERY: 2, DELIVERED: 3 }
function blocksEvent(previous: { status: string; happenedAt: string }, next: { status: string; happenedAt: string }) {
  const before = Date.parse(previous.happenedAt), after = Date.parse(next.happenedAt)
  return previous.status === 'DELIVERED' || before > after || (before === after && (progress[previous.status] ?? 0) >= (progress[next.status] ?? 0))
}
export function createTrackingSyncService(options: { store: TrackingStore; gateway: TrackingGateway; request: TrackingRequest; config: TrackingSyncConfig; now?: () => number; onError?: TrackingSyncErrorHandler }) {
  const { store, gateway, request, config } = options, now = options.now || Date.now
  let running = false
  const allowed = (id: string) => /^gid:\/\/shopify\/Fulfillment\/\d+$/.test(id) && (!config.fulfillmentIds.length || config.fulfillmentIds.includes(id))
  async function enqueueFulfillment(id: string) {
    if (!allowed(id)) return
    await store.update(jobId(id), old => {
      if (old?.kind === 'job') return { ...old, dueAt: Math.min(old.dueAt, now()), wake: (old.wake || 0) + 1, terminal: false }
      return { kind: 'job', id: jobId(id), fulfillmentId: id, createdAt: now(), updatedAt: now(), dueAt: now(), attempts: 0, bindings: [], wake: 0 }
    })
  }
  async function enqueueSignal(signal: TrackingSignal) {
    const id = `signal:${digest(JSON.stringify([signal.number, signal.carrier]))}`
    await store.update(id, old => old || { kind: 'signal', id, ...signal, createdAt: now(), dueAt: now() })
  }
  async function save(job: TrackingJob) {
    await store.update(job.id, current => {
      const live = current?.kind === 'job' ? current : job
      return { ...job, wake: live.wake, dueAt: live.wake !== job.wake ? Math.min(live.dueAt, job.dueAt) : job.dueAt }
    })
  }
  async function observe(snapshot: FulfillmentSnapshot, job: TrackingJob): Promise<(Observation | null)[]> {
    const results: (Observation | null)[] = [], seen = new Set<string>()
    const rows = snapshot.tracking.filter(row => { const key = JSON.stringify([row.number, row.company.toLowerCase()]); if (seen.has(key)) return false; seen.add(key); return true })
    const sameBinding = job.trackingKey === trackingKey(snapshot), previous = job.bindings
    job.trackingKey = trackingKey(snapshot); job.bindings = []
    for (const row of rows) {
      if (!/^[a-zA-Z0-9-]{5,50}$/.test(row.number)) { results.push(null); job.problem = 'invalid_number'; continue }
      const carrier = config.carrierCodes[row.company.trim().toLowerCase()] || (sameBinding ? previous.find(item => item.number === row.number)?.carrier : 0) || 0
      const query = { number: row.number, ...(carrier ? { carrier } : {}) }
      // Persist before registering: the callback may arrive immediately.
      const binding = { number: row.number, carrier }; job.bindings.push(binding); await save(job)
      const reply = trackingSyncReplies(await request('gettrackinfo', [query]))
      const accepted = reply.accepted.filter(item => item.number === row.number && (!carrier || item.carrier === carrier))
      if (accepted.length === 1 && accepted[0]!.carrier > 0) {
        binding.carrier = accepted[0]!.carrier; results.push(accepted[0]!.observation); continue
      }
      const rejected = reply.rejected.filter(item => item.number === row.number && (!carrier || !item.carrier || item.carrier === carrier))
      if (!accepted.length && rejected.length === 1 && rejected[0]!.code === -18019902) {
        const registration = trackingSyncReplies(await request('register', [{ ...query, ...registrationContext(snapshot.context), lang: 'en', translation_mode: 'UseDefaultLang' }]))
        const registered = registration.accepted.filter(item => item.number === row.number && (!carrier || item.carrier === carrier))
        const duplicate = registration.rejected.filter(item => item.number === row.number && item.code === -18019901 && (!carrier || !item.carrier || item.carrier === carrier))
        if (registered.length === 1 && registered[0]!.carrier > 0) binding.carrier = registered[0]!.carrier
        else if (duplicate.length !== 1) job.problem = 'registration_rejected'
      } else job.problem = 'tracking_unavailable'
      results.push(null)
    }
    return results
  }
  async function processJob(job: TrackingJob) {
    try {
      const snapshot = await gateway.fulfillment(job.fulfillmentId)
      if (!snapshot || snapshot.orderCancelled || snapshot.status !== 'SUCCESS'
        || (!config.fulfillmentIds.length && Date.parse(snapshot.createdAt) < Date.parse(config.since))) {
        job.terminal = true; job.problem = 'inactive_fulfillment'; job.dueAt = now() + DAY; job.updatedAt = now(); await save(job); return
      }
      if (!snapshot.tracking.length) { job.problem = 'missing_tracking'; job.dueAt = now() + HOUR; await save(job); return }
      if (snapshot.tracking.length > 100 || snapshot.tracking.some(row => !row.number)) throw new Error('Incomplete shipment tracking')
      if (job.intent?.uncertain) {
        if (await gateway.hasEvent(job.fulfillmentId, job.intent.event.message)) {
          job.lastEvent = job.intent.event; job.intent = undefined; job.problem = undefined
        } else {
          job.problem = 'uncertain_write'; job.dueAt = now() + HOUR; await save(job); options.onError?.(undefined, 'reconciliation'); return
        }
      }
      if (job.intent && job.intent.trackingKey !== trackingKey(snapshot)) job.intent = undefined
      job.problem = undefined
      const observations = await observe(snapshot, job), candidate = aggregateTracking(observations)
      job.dueAt = now() + (observations.some(row => !row) ? 5 * 60_000 : 6 * HOUR)
      if (candidate && Date.parse(candidate.happenedAt) >= Date.parse(snapshot.createdAt) && Date.parse(candidate.happenedAt) <= now() + 300_000) {
        const previous = [snapshot.latestEvent, job.lastEvent].filter((item): item is { status: string; happenedAt: string } => !!item)
        const stale = previous.some(item => blocksEvent(item, candidate))
        if (!stale && snapshot.displayStatus !== 'DELIVERED' && job.lastEvent?.status !== candidate.status) {
          const message = `OZERO 17TRACK ${digest(JSON.stringify([snapshot.id, trackingKey(snapshot), candidate.status, candidate.happenedAt]))}`
          const event = { ...candidate, message }
          job.intent = { event, trackingKey: trackingKey(snapshot), uncertain: false }; await save(job)
          const fresh = await gateway.fulfillment(job.fulfillmentId)
          if (!fresh || fresh.orderCancelled || fresh.status !== 'SUCCESS' || trackingKey(fresh) !== trackingKey(snapshot)
            || fresh.displayStatus === 'DELIVERED' || (fresh.latestEvent && blocksEvent(fresh.latestEvent, event))) {
            job.intent = undefined; job.dueAt = now() + 60_000
          } else if (await gateway.hasEvent(job.fulfillmentId, message)) {
            job.lastEvent = event; job.intent = undefined
          } else {
            job.intent.uncertain = true; await save(job)
            try { await gateway.writeEvent(job.fulfillmentId, event) }
            catch (error) { if (error instanceof TrackingWriteRejected) { job.intent = undefined; await save(job) }; throw error }
            job.lastEvent = event; job.intent = undefined
          }
        }
      }
      job.attempts = 0; job.updatedAt = now()
      if (snapshot.displayStatus === 'DELIVERED' || job.lastEvent?.status === 'DELIVERED') { job.terminal = true; job.dueAt = now() + DAY }
      await save(job)
    } catch (error) {
      job.attempts++; job.problem = job.intent?.uncertain ? 'uncertain_write' : 'retry_pending'
      job.dueAt = now() + Math.min(HOUR, 60_000 * 2 ** Math.min(job.attempts - 1, 6))
      await save(job); options.onError?.(error, 'job')
    }
  }
  async function discover() {
    if (config.fulfillmentIds.length) {
      for (const id of config.fulfillmentIds) if (!await store.get(jobId(id))) await enqueueFulfillment(id)
      return
    }
    let record = await store.get<DiscoveryRecord>('discovery')
    if (record && record.dueAt > now()) return
    record ||= { kind: 'discovery', id: 'discovery', since: config.since, startedAt: new Date(now()).toISOString(), cursor: null, dueAt: now() }
    if (!record.cursor) record.startedAt = new Date(now()).toISOString()
    const page = await gateway.discover(record.since, record.cursor)
    for (const id of page.ids) await enqueueFulfillment(id)
    record.cursor = page.cursor
    if (!record.cursor) {
      record.since = new Date(Math.max(Date.parse(config.since), Date.parse(record.startedAt) - 5 * 60_000)).toISOString()
      record.dueAt = now() + HOUR
    }
    await store.put(record)
  }
  async function signals() {
    const jobs = await store.list<TrackingJob>('job')
    for (const signal of await store.list<SignalRecord>('signal')) {
      const matches = jobs.filter(job => allowed(job.fulfillmentId) && job.bindings.some(binding => binding.number === signal.number && (!binding.carrier || binding.carrier === signal.carrier)))
      for (const job of matches) await enqueueFulfillment(job.fulfillmentId)
      if (matches.length || now() - signal.createdAt > 7 * DAY) await store.remove(signal.id)
    }
  }
  async function tick() {
    if (running || !config.enabled) return
    running = true
    try {
      try { await discover() } catch (error) { options.onError?.(error, 'discovery') }
      await signals()
      const jobs = (await store.list<TrackingJob>('job')).filter(job => allowed(job.fulfillmentId)).sort((a, b) => a.dueAt - b.dueAt)
      for (const job of jobs.filter(job => job.terminal && now() - job.updatedAt > 90 * DAY && !config.fulfillmentIds.includes(job.fulfillmentId))) await store.remove(job.id)
      for (const job of jobs.filter(job => !job.terminal && job.dueAt <= now()).slice(0, 20)) await processJob(job)
    } finally { running = false }
  }
  return { enqueueFulfillment, enqueueSignal, tick }
}
