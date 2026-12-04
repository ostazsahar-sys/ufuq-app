/**
 * Database helper — secure data persistence for generated apps.
 * All CRUD operations go through the Whacka API (service-role access).
 * Realtime subscriptions use Supabase client (read-only) as a transitional measure.
 */

import { createClient } from '@supabase/supabase-js'
import { getHeaders } from './_headers.js'
import { getSupabaseToken, getRealtimeTokenFor, replaceRefusedToken } from './_supabase-token.js'
import { bundleRealtimeHome, homeKey, noteRealtimeAnswer, notePageMoved, pageRealtimeHome } from './_realtime-home.js'
import { createReadLayer } from './_read-resilience.js'
import { createChannelShare, appDataTopic, makeAppDataListener, takeRealtimeDropStat } from './_realtime-share.js'
import { realtimeClientOptions, registerRealtimeClient, onRealtimeReauth, holdFittingToken } from './_realtime-options.js'
import { readLiveTransport } from './_live-transport.js'
import { createLiveBroadcast } from './_live-broadcast.js'
import { showReadLimitNotice, hideReadLimitNotice } from './_read-notice.js'
import { unsubscribeHandle } from './_unsubscribe.js'
import { showWriteLimitNotice } from './_write-notice.js'
import { absorbSessionRenewal } from './_session-expiry.js'
import { sdkFetch } from './_fetch.js'
import { throwFromResponse } from './_errors.js'
import { onIdentityCacheClear } from './_identity-cache.js'
import { LIST_DEFAULT_LIMIT } from './_list-limit.js'
import { insertShape, upsertShape, updateShape, groupIdArg, readShape, groupByAgg, expectArg, batchOpShape } from './_call-shape.js'
import { setCachedReadsDropper } from './_live-refresh.js'
import { hasUnsignedPrivateFile, inOrderWithFileLinks } from './_private-files.js'
import { includeOf, createLinkedMarks } from './_include.js'
import { notSavedYet } from './_hold-codes.js'

const getAppUserId = () => null
const takeLiveTransportReport = () => null

const API_BASE = import.meta.env.VITE_API_BASE || ''
const PROJECT_ID = import.meta.env.VITE_PROJECT_ID
const DATA_TIMEOUT_MS = 30_000

async function _rawApiCall(action, params, reqInit) {
  let headers = getHeaders()
  try {
    const rtStat = takeRealtimeDropStat()
    if (rtStat) headers = { ...headers, 'X-Whacka-RT': rtStat }
  } catch { /* observation must never break a read or a write */ }
  try {
    const live = takeLiveTransportReport()
    if (live) headers = { ...headers, 'X-Whacka-Live': live }
  } catch { /* same: observation only */ }

  const res = await sdkFetch(`${API_BASE}/api/app/${PROJECT_ID}/data`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ action, ...params }),
    ...(reqInit && reqInit.keepalive ? { keepalive: true } : {}),
  }, { timeoutMs: DATA_TIMEOUT_MS, route: 'data' })

  absorbSessionRenewal(res)

  if (!res.ok) {
    await throwFromResponse(res, 'Data request failed', 'data')
  }

  const truncated = res.headers.get('X-Whacka-Data-Truncated')
  if (truncated) {
    console.warn(
      `[Whacka] db.${action}('${params?.collection ?? ''}') returned ${truncated} rows — the server caps a single read at 1000 and there are MORE. ` +
      `Computing totals/counts on this array will UNDER-report. Use db.countShared/sumShared/avgShared/groupByShared for stats, or db.selectAll/db.selectAllShared for the complete set.`,
    )
  }

  return res.json()
}

const _READ_ACTIONS = new Set([
  'select', 'selectShared', 'get', 'getShared', 'search', 'searchShared',
  'count', 'countShared', 'sum', 'sumShared', 'avg', 'avgShared',
  'groupBy', 'groupByShared', 'history',
])

function _cacheIdentity() {
  try { return getAppUserId() } catch { return null }
}

const _readLayer = createReadLayer({
  rawCall: _rawApiCall,
  identity: _cacheIdentity,
  onRateLimited: (info) => showReadLimitNotice(info),
  onRecovered: () => hideReadLimitNotice(),
})
onIdentityCacheClear((uid) => _readLayer.forget(uid))
setCachedReadsDropper((collection, noticeAt) => _readLayer.invalidate(collection, noticeAt))

const _linked = createLinkedMarks()

async function _readWith(action, params, collection, options) {
  const include = includeOf(options)
  if (include) params.include = include
  const res = await apiCall(action, params)
  return include ? _linked.mark(res, collection, include) : res
}

function _noExpect(method, options) {
  if (expectArg(options) === undefined) return
  const e = new Error(`db.${method} takes no "expect": a condition is for a shared row that exists — db.updateShared, db.incrementShared, db.deleteShared, or a write inside db.batch.`)
  e.code = 'BAD_REQUEST'
  throw e
}

async function apiCall(action, params, reqInit) {
  if (_READ_ACTIONS.has(action)) return _readLayer.read(action, params)
  let result
  try {
    result = await _rawApiCall(action, params, reqInit)
  } catch (e) {
    if (e && e.status === 429 && e.code !== 'SECRET_ATTEMPTS' && action !== 'checkSecret' && action !== 'readSecret' && action !== 'liveChannels') {
      showWriteLimitNotice({ kind: e.code === 'QUOTA_EXCEEDED' ? 'saveFull' : 'save' })
    }
    if (e && e.status === 503 && notSavedYet(e.code) && action !== 'checkSecret' && action !== 'readSecret' && action !== 'liveChannels') {
      const notice = setTimeout(() => showWriteLimitNotice({ kind: 'saveBusy' }), 0)
      e.queued = () => clearTimeout(notice)
    }
    throw e
  }
  _readLayer.invalidate(params && params.collection)
  return result
}

const _SELECT_ALL_PAGE = 1000
const _SELECT_ALL_MAX = 20000
async function _selectAllLoop(action, tableName, filters, options) {
  const max = (options && options.max) || _SELECT_ALL_MAX
  const out = []
  let after = { createdAt: '1970-01-01T00:00:00.000Z', id: '' }
  for (;;) {
    const res = await _readWith(action, {
      collection: tableName,
      filters,
      limit: _SELECT_ALL_PAGE,
      after,
    }, tableName, options)
    const page = Array.isArray(res) ? res : (res && res.rows) || []
    out.push(...page)
    if (out.length > max) {
      throw new Error(
        `db.${action === 'select' ? 'selectAll' : 'selectAllShared'}('${tableName}') exceeded ${max} rows. ` +
        `A collection this large should use server aggregates (count/sum/avg/groupBy) or filters, not a full load.`,
      )
    }
    const next = Array.isArray(res) ? null : res && res.nextCursor
    if (page.length < _SELECT_ALL_PAGE || !next) return out
    after = next
  }
}

const _GROUPS_MAX = 20000
const _isDateTerm = (t) => !!t && typeof t === 'object' && !Array.isArray(t) && ('day' in t || 'week' in t || 'month' in t)
function _deviceTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' }
}
async function _groupBy(action, tableName, groupField, options) {
  const opts = options || {}
  const params = {
    collection: tableName,
    groupField,
    agg: groupByAgg(opts.agg),
    field: opts.field,
    filters: opts.filters || {},
    order: opts.order,
    limit: opts.limit,
  }
  if (opts.offset !== undefined) params.offset = opts.offset
  else if (typeof opts.limit === 'number' && opts.limit > 1000) params.offset = 0
  const dated = Array.isArray(groupField) ? groupField.some(_isDateTerm) : _isDateTerm(groupField)
  if (dated || opts.tz !== undefined) params.tz = opts.tz || _deviceTimeZone()
  if (opts.weekStart !== undefined) params.weekStart = opts.weekStart
  const res = await apiCall(action, params)
  if (params.offset === undefined || !Array.isArray(res)) return res
  const limit = Math.min(Math.max(Math.floor(typeof opts.limit === 'number' ? opts.limit : 100), 1), _GROUPS_MAX)
  const groups = res.slice()
  groups.next = res.length >= limit ? params.offset + res.length : null
  return groups
}

const _realtimeClients = new Map()

function realtimeClientFor(home) {
  const k = homeKey(home)
  if (_realtimeClients.has(k)) return _realtimeClients.get(k)
  if (!home || !home.url || !home.publishableKey) {
    console.warn('[db] Supabase not configured — realtime disabled')
    const none = Promise.resolve(null)
    _realtimeClients.set(k, none)
    return none
  }
  const p = (async () => {
    const client = createClient(home.url, home.publishableKey, realtimeClientOptions(home))
    registerRealtimeClient(client, home)
    const token = home.kid ? await getRealtimeTokenFor(home) : await getSupabaseToken()
    if (token) {
      try { await client.realtime.setAuth(token) }
      catch (e) { console.warn('[db] setAuth failed, falling back to anon context:', e) }
    }
    return client
  })()
  _realtimeClients.set(k, p)
  return p
}

function getRealtimeClient() {
  return realtimeClientFor(pageRealtimeHome() || bundleRealtimeHome())
}

const _joinSharedChannel = createChannelShare('[db]')

const LIVE_TRANSPORT = readLiveTransport(import.meta.env)
let _liveTransport = LIVE_TRANSPORT === 'pg' ? 'pg' : 'broadcast'
let _liveBroadcast = null
const _liveReports = []
const _liveSubs = new Set()

function liveCode(prefix, value) {
  return prefix + ':' + String(value || 'unknown').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24)
}

function addLiveReport(code) {
  if (!_liveReports.includes(code) && _liveReports.length < 6) _liveReports.push(code)
}

function takeLiveTransportReport() {
  if (_liveReports.length === 0) return null
  const r = _liveReports.join(',')
  _liveReports.length = 0
  return r
}

function _joinPg(client, listener) {
  const name = appDataTopic(PROJECT_ID)
  return _joinSharedChannel(client, name, (fanout) =>
    client.channel(name).on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_data', filter: `project_id=eq.${PROJECT_ID}` },
      fanout,
    ),
  listener)
}

function _getLiveBroadcast() {
  if (_liveBroadcast) return _liveBroadcast
  _liveBroadcast = createLiveBroadcast({
    getClient: (answer) => realtimeClientFor(noteRealtimeAnswer(answer)),
    pgFallback: LIVE_TRANSPORT === 'broadcast-pg',
    fetchTopics: async () => {
      const r = await apiCall('liveChannels', { collection: '*' })
      return r && typeof r === 'object' ? { topics: Array.isArray(r.topics) ? r.topics : [], realtime: r.realtime } : { topics: [] }
    },
    canJoin: async (client) => ((await holdFittingToken(client)) ? null : 'notoken'),
    onTokenRefused: async () => {
      const home = pageRealtimeHome() || bundleRealtimeHome()
      const fresh = await replaceRefusedToken(home)
      if (!fresh) return false
      const client = await realtimeClientFor(home)
      if (!client) return false
      try { await client.realtime.setAuth(fresh) } catch { return false }
      return true
    },
  })
  _liveBroadcast.onLive(() => { addLiveReport('bc') })
  _liveBroadcast.onWait((reason) => { addLiveReport(liveCode('wait', reason)) })
  _liveBroadcast.onRefused((kind) => { addLiveReport(liveCode('rf', kind)) })
  _liveBroadcast.onHealed((kind) => { addLiveReport(liveCode('rh', kind)) })
  _liveBroadcast.onJoinFailed((word) => { addLiveReport(liveCode('er', word)) })
  _liveBroadcast.onClosed((kind) => { addLiveReport(liveCode('cl', kind)) })
  _liveBroadcast.onMoved(() => { notePageMoved(); void _liveBroadcast.refresh() })
  _liveBroadcast.onFallback((reason) => {
    console.warn(`[db] live broadcast unavailable (${reason}); using the database change stream`)
    _liveTransport = 'pg'
    addLiveReport(liveCode('fb', reason))
    for (const sub of [..._liveSubs]) sub.fallback()
  })
  onRealtimeReauth(() => { if (_liveBroadcast) void _liveBroadcast.refresh() })
  return _liveBroadcast
}

function _subscribeAppData(tableName, resolveOpts, callback, readAction) {
  let stopped = false
  const cleanups = []
  const sub = { fallback: () => {} }

  ;(async () => {
    const broadcast = _liveTransport === 'broadcast'
    const client = broadcast ? null : await getRealtimeClient()
    if (stopped || (!broadcast && !client)) return

    const listener = makeAppDataListener(tableName, resolveOpts(), callback)
    const pgListener = makeAppDataListener(tableName, resolveOpts(), inOrderWithFileLinks(
      callback,
      (ev) => !!ev && ev.type !== 'DELETE' && hasUnsignedPrivateFile(ev.data),
      async (ev) => {
        const row = await _rawApiCall(readAction, { collection: tableName, id: ev.data.id })
        return row && typeof row === 'object' ? { ...ev, data: row } : null
      },
    ))
    const joinPg = (client) => { cleanups.push(_joinPg(client, pgListener)) }
    if (broadcast) {
      cleanups.push(_getLiveBroadcast().subscribe(listener))
      sub.fallback = () => {
        if (stopped) return
        void getRealtimeClient().then((c) => { if (!stopped && c) joinPg(c) })
      }
      _liveSubs.add(sub)
    } else {
      joinPg(client)
    }
    if (stopped) { for (const c of cleanups.splice(0)) c() }
  })()

  return unsubscribeHandle(() => {
    stopped = true
    _liveSubs.delete(sub)
    for (const c of cleanups.splice(0)) c()
  })
}

export const db = {
  async insert(tableName, data, id, options) {
    const shaped = insertShape(data, id, options)
    data = shaped.data; id = shaped.id; options = shaped.options
    _noExpect('insert', options)
    const params = { collection: tableName, data: _linked.strip(tableName, data) }
    if (id !== undefined) params.id = id
    if (options?.expiresAt) params.expiresAt = options.expiresAt
    return apiCall('insert', params)
  },

  async insertMany(tableName, rows, options) {
    _noExpect('insertMany', options)
    const params = { collection: tableName, rows: Array.isArray(rows) ? rows.map((r) => _linked.strip(tableName, r)) : rows }
    if (options?.idField) params.idField = options.idField
    if (options?.expiresAt) params.expiresAt = options.expiresAt
    return apiCall('insertMany', params)
  },

  async select(tableName, filters = {}, options) {
    const shaped = readShape(filters, options)
    filters = shaped.filters; options = shaped.options || {}
    return _readWith('select', {
      collection: tableName,
      filters,
      limit: options.limit ?? LIST_DEFAULT_LIMIT,
      order: options.order,
      offset: options.offset,
    }, tableName, options)
  },

  async get(tableName, id, options) {
    return _readWith('get', { collection: tableName, id }, tableName, options)
  },

  async update(tableName, id, data, options) {
    const shaped = updateShape(id, data)
    id = shaped.id; data = shaped.data
    _noExpect('update', options)
    return apiCall('update', { collection: tableName, id, data: _linked.strip(tableName, data) })
  },

  async delete(tableName, id, options) {
    _noExpect('delete', options)
    const res = await apiCall('delete', { collection: tableName, id })
    return !(res && res.deleted === false)
  },

  async upsert(tableName, data, id, options) {
    const shaped = upsertShape(data, id)
    data = shaped.data; id = shaped.id
    if (shaped.options && options === undefined) options = shaped.options
    _noExpect('upsert', options)
    if (!id) throw new Error('db.upsert() requires an id')
    const params = { collection: tableName, data: _linked.strip(tableName, data), id }
    if (options?.expiresAt) params.expiresAt = options.expiresAt
    return apiCall('upsert', params)
  },

  async insertShared(tableName, data, id, options) {
    const shaped = insertShape(data, id, options)
    data = shaped.data; id = shaped.id; options = shaped.options
    _noExpect('insertShared', options)
    const params = { collection: tableName, data: _linked.strip(tableName, data) }
    if (id !== undefined) params.id = id
    if (options?.expiresAt) params.expiresAt = options.expiresAt
    if (options?.groupId) params.groupId = options.groupId
    if (options?.visibleTo) params.visibleTo = options.visibleTo
    if (options?.writableBy) params.writableBy = options.writableBy
    if (options?.writableFields) params.writableFields = options.writableFields
    return apiCall('insertShared', params, options?.keepalive ? { keepalive: true } : undefined)
  },

  async insertManyShared(tableName, rows, options) {
    _noExpect('insertManyShared', options)
    const params = { collection: tableName, rows: Array.isArray(rows) ? rows.map((r) => _linked.strip(tableName, r)) : rows }
    if (options?.idField) { params.idField = options.idField; params.updateOthers = true }
    if (options?.expiresAt) params.expiresAt = options.expiresAt
    if (options?.groupId) params.groupId = options.groupId
    if (options?.visibleTo) params.visibleTo = options.visibleTo
    if (options?.writableBy) params.writableBy = options.writableBy
    if (options?.writableFields) params.writableFields = options.writableFields
    return apiCall('insertManyShared', params)
  },

  async selectShared(tableName, filters = {}, options) {
    const shaped = readShape(filters, options)
    filters = shaped.filters; options = shaped.options || {}
    return _readWith('selectShared', {
      collection: tableName,
      filters,
      limit: options.limit ?? LIST_DEFAULT_LIMIT,
      order: options.order,
      offset: options.offset,
    }, tableName, options)
  },

  async selectAll(tableName, filters = {}, options) {
    const shaped = readShape(filters, options)
    return _selectAllLoop('select', tableName, shaped.filters, shaped.options || {})
  },

  async selectAllShared(tableName, filters = {}, options) {
    const shaped = readShape(filters, options)
    return _selectAllLoop('selectShared', tableName, shaped.filters, shaped.options || {})
  },

  async getShared(tableName, id, options) {
    return _readWith('getShared', { collection: tableName, id }, tableName, options)
  },

  async history(tableName, id, options) {
    const opts = options || {}
    const params = { collection: tableName, id }
    if (opts.limit !== undefined) params.limit = opts.limit
    if (opts.before !== undefined && opts.before !== null) params.before = opts.before
    const res = await apiCall('history', params)
    const entries = res && Array.isArray(res.entries) ? res.entries.slice() : []
    entries.next = res && typeof res.next === 'string' ? res.next : null
    return entries
  },

  async updateShared(tableName, id, data, groupIdOrOptions, options) {
    const shaped = updateShape(id, data)
    id = shaped.id; data = shaped.data
    const groupId = groupIdArg(groupIdOrOptions)
    const params = { collection: tableName, id, data: _linked.strip(tableName, data) }
    if (groupId) params.groupId = groupId
    const expect = expectArg(groupIdOrOptions) ?? expectArg(options)
    if (expect !== undefined) params.expect = expect
    return apiCall('updateShared', params)
  },

  async deleteShared(tableName, id, groupIdOrOptions, options) {
    const groupId = groupIdArg(groupIdOrOptions)
    const params = { collection: tableName, id }
    if (groupId) params.groupId = groupId
    const expect = expectArg(groupIdOrOptions) ?? expectArg(options)
    if (expect !== undefined) params.expect = expect
    const res = await apiCall('deleteShared', params)
    return !(res && res.deleted === false)
  },

  async batch(ops) {
    const list = Array.isArray(ops)
      ? ops.map(batchOpShape).map((op) => (op && typeof op === 'object' && op.data && typeof op.collection === 'string'
        ? (() => { const data = _linked.strip(op.collection, op.data); return data === op.data ? op : { ...op, data } })()
        : op))
      : ops
    const res = await apiCall('batch', { collection: '*', ops: list })
    if (Array.isArray(list)) for (const op of list) if (op && typeof op.collection === 'string') _readLayer.invalidate(op.collection)
    return res && Array.isArray(res.results) ? res.results : res
  },

  async setSecret(tableName, id, secret, value, options) {
    const opts = options || {}
    const params = { collection: tableName, id, secret, value }
    if (opts.current !== undefined) params.current = opts.current
    if (opts.ownerCanRead) params.ownerCanRead = true
    if (opts.groupId) params.groupId = opts.groupId
    const res = await apiCall('setSecret', params)
    return !!(res && res.set)
  },

  async checkSecret(tableName, where, secret, value) {
    return apiCall('checkSecret', { collection: tableName, where, secret, value })
  },

  async readSecret(tableName, id, secret) {
    const res = await apiCall('readSecret', { collection: tableName, id, secret })
    return res && res.value != null ? res.value : null
  },

  async clearSecret(tableName, id, secret, options) {
    const opts = options || {}
    const params = { collection: tableName, id, secret }
    if (opts.current !== undefined) params.current = opts.current
    const res = await apiCall('clearSecret', params)
    return !!(res && res.cleared)
  },

  async upsertShared(tableName, data, id, groupIdOrOptions, legacyOptions) {
    const shaped = upsertShape(data, id)
    data = shaped.data; id = shaped.id
    if (shaped.options && groupIdOrOptions === undefined) groupIdOrOptions = shaped.options
    _noExpect('upsertShared', groupIdOrOptions)
    _noExpect('upsertShared', legacyOptions)
    if (!id) throw new Error('db.upsertShared() requires an id')
    const opts = (groupIdOrOptions && typeof groupIdOrOptions === 'object') ? groupIdOrOptions : (legacyOptions || {})
    const groupId = typeof groupIdOrOptions === 'string' && groupIdOrOptions ? groupIdOrOptions : opts.groupId
    const params = { collection: tableName, data: _linked.strip(tableName, data), id }
    if (groupId) params.groupId = groupId
    if (opts.expiresAt) params.expiresAt = opts.expiresAt
    if (opts.visibleTo) params.visibleTo = opts.visibleTo
    if (opts.writableBy) params.writableBy = opts.writableBy
    if (opts.writableFields) params.writableFields = opts.writableFields
    return apiCall('upsertShared', params)
  },

  async count(tableName, filters = {}) {
    filters = readShape(filters).filters
    const { count } = await apiCall('count', { collection: tableName, filters })
    return count
  },

  async countShared(tableName, filters = {}) {
    filters = readShape(filters).filters
    const { count } = await apiCall('countShared', { collection: tableName, filters })
    return count
  },

  async sum(tableName, field, filters = {}) {
    filters = readShape(filters).filters
    const { value } = await apiCall('sum', { collection: tableName, field, filters })
    return value
  },

  async sumShared(tableName, field, filters = {}) {
    filters = readShape(filters).filters
    const { value } = await apiCall('sumShared', { collection: tableName, field, filters })
    return value
  },

  async avg(tableName, field, filters = {}) {
    filters = readShape(filters).filters
    const { value } = await apiCall('avg', { collection: tableName, field, filters })
    return value
  },

  async avgShared(tableName, field, filters = {}) {
    filters = readShape(filters).filters
    const { value } = await apiCall('avgShared', { collection: tableName, field, filters })
    return value
  },

  async groupBy(tableName, groupField, options = {}) {
    return _groupBy('groupBy', tableName, groupField, options)
  },

  async groupByShared(tableName, groupField, options = {}) {
    return _groupBy('groupByShared', tableName, groupField, options)
  },

  async search(tableName, query, options = {}) {
    return apiCall('search', {
      collection: tableName,
      query,
      fields: options.fields,
      limit: options.limit,
      offset: options.offset,
      order: options.order,
    })
  },

  async searchShared(tableName, query, options = {}) {
    return apiCall('searchShared', {
      collection: tableName,
      query,
      fields: options.fields,
      limit: options.limit,
      offset: options.offset,
      order: options.order,
    })
  },

  async increment(tableName, id, field, by = 1, options) {
    _noExpect('increment', by)
    _noExpect('increment', options)
    return apiCall('increment', { collection: tableName, id, field, by })
  },

  async incrementShared(tableName, id, field, by = 1, options) {
    if (expectArg(by) !== undefined && options === undefined) { options = by; by = typeof options.by === 'number' ? options.by : 1 }
    const params = { collection: tableName, id, field, by }
    const expect = expectArg(options)
    if (expect !== undefined) params.expect = expect
    return apiCall('incrementShared', params)
  },

  async migrateSharedToGroup(tableName, ids, groupId, options) {
    const params = { collection: tableName, ids, groupId }
    if (options?.visibleTo) params.visibleTo = options.visibleTo
    return apiCall('migrateSharedToGroup', params)
  },

  subscribe(tableName, callback) {
    return _subscribeAppData(tableName, () => ({ userId: _cacheIdentity }), callback, 'get')
  },

  subscribeShared(tableName, callback) {
    return _subscribeAppData(tableName, () => ({ sharedOnly: true }), callback, 'getShared')
  },
}
