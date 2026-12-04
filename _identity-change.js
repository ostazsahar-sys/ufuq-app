// ─────────────────────────────────────────────
// Who the page acts as — one signal when it changes (delivery ledger P11, 2026-10-19)
// ─────────────────────────────────────────────

import { storeGet } from './_session-store.js'
import { onSessionExpired } from './_session-expiry.js'

const getAppUserId = () => null

const TOKEN_KEY = '__whacka_auth_token'
const USER_KEY = '__whacka_auth_user'

function readId() {
  try { return getAppUserId() || null } catch { return null }
}
// Signed in with an account (not the device's own guest id).
function signedIn() {
  try { return !!(storeGet(TOKEN_KEY) && storeGet(USER_KEY)) } catch { return false }
}

let current = readId()
let currentIsAccount = signedIn()
let leftId = null
let epoch = 0
let accountEpoch = 0
const listeners = new Set()

/** Called after anything that may have changed who is signed in. Never throws. */
export function noteIdentityChange() {
  const next = readId()
  if (next === current) return
  if (currentIsAccount && leftId === null) leftId = current
  current = next
  currentIsAccount = signedIn()
  epoch++
  if (currentIsAccount && leftId !== null) {
    if (next !== leftId) accountEpoch++
    leftId = null
  }
  for (const fn of [...listeners]) {
    try { fn({ epoch, accountEpoch }) } catch { /* a follower never breaks sign-in */ }
  }
}

/** fn({ epoch, accountEpoch }) on every change; returns the unsubscribe. */
export function onIdentityChange(fn) {
  if (typeof fn === 'function') listeners.add(fn)
  return () => listeners.delete(fn)
}

export function identityEpoch() { return epoch }
export function identityAccountEpoch() { return accountEpoch }

onSessionExpired(() => noteIdentityChange())
