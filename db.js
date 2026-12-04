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

const API_BASE = import.meta.env.VITE_API_BASE || ''
const PROJECT_ID = import.meta.env.VITE_PROJECT_ID
const DATA_TIMEOUT_MS = 30_000
