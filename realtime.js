/**
 * Realtime helper — presence (online users) for generated apps.
 * Built on Supabase Realtime channels.
 */

import { createClient } from '@supabase/supabase-js'
import { getSupabaseToken, getRealtimeTokenFor, replaceRefusedToken } from './_supabase-token.js'
import { tokenRefusal } from './_live-broadcast.js'
import { realtimeClientOptions, registerRealtimeClient } from './_realtime-options.js'
import { joinPresenceRoom } from './_presence-share.js'
import { appRealtimeHome } from './_realtime-ask.js'
import { presenceTopic, privateChannels } from './_realtime-home.js'

const getAppUserId = () => null

let _clientPromise = null
let _home = null
const rooms = new Map()
const PROJECT_ID = import.meta.env.VITE_PROJECT_ID

function getClient() {
  if (_clientPromise) return _clientPromise
  _clientPromise = (async () => {
    const home = await appRealtimeHome()
    if (!home.url || !home.publishableKey) {
      console.warn('[realtime] Supabase not configured')
      return null
    }
    _home = home
    const client = createClient(home.url, home.publishableKey, realtimeClientOptions(home))
    registerRealtimeClient(client, home)
    const token = home.kid ? getRealtimeTokenFor(home) : getSupabaseToken()
    Promise.resolve(token).then((t) => {
      if (t) client.realtime.setAuth(t).catch(() => {})
    }).catch(() => {})
    return client
  })()
  return _clientPromise
}

function deferredPresence(ready) {
  const regs = { onSync: new Map(), onJoin: new Map(), onLeave: new Map() }
  let real = null
  let left = false
  let info = null
  const attach = (method, cb) => {
    regs[method].set(cb, real ? real[method](cb) : null)
    return () => {
      const off = regs[method].get(cb)
      regs[method].delete(cb)
      if (typeof off === 'function') off()
    }
  }
  ready.then((handle) => {
    if (!handle) return
    if (left) { handle.leave(); return }
    real = handle
    for (const method of Object.keys(regs)) {
      for (const cb of [...regs[method].keys()]) regs[method].set(cb, handle[method](cb))
    }
    if (info) void handle.updateInfo(info)
  }).catch(() => {})
  return {
    leave() {
      left = true
      if (real) real.leave()
    },
    onSync: (cb) => attach('onSync', cb),
    onJoin: (cb) => attach('onJoin', cb),
    onLeave: (cb) => attach('onLeave', cb),
    getUsers: () => (real ? real.getUsers() : []),
    async updateInfo(newInfo) {
      if (left) return
      if (real) return real.updateInfo(newInfo)
      info = { ...newInfo }
    },
  }
}

export const realtime = {
  presence(channelName, userInfo = {}) {
    return deferredPresence(getClient().then((client) => (client
      ? joinPresenceRoom({
        rooms,
        client,
        channelKey: presenceTopic(_home, PROJECT_ID, channelName),
        isPrivate: privateChannels(_home),
        channelName,
        userId: getAppUserId(),
        userInfo,
        onChannelError: (err) => {
          if (!tokenRefusal(err)) return
          void replaceRefusedToken(_home).then((fresh) => {
            if (fresh) Promise.resolve(client.realtime.setAuth(fresh)).catch(() => {})
          }).catch(() => {})
        },
      })
      : null)))
  },
}
