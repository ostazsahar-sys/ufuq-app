import { useState, useEffect, useCallback } from 'react'
import { auth } from '../lib/auth'
import { db } from '../lib/db'

/**
 * ملف الطالبة: الاسم الثلاثي والصف الدراسي.
 * يُقرأ من قاعدة البيانات الخاصة بالطالبة ويتزامن مع حالة تسجيل الدخول.
 */
export function useProfile() {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = auth.onAuthChange((u) => {
      setUser(u)
      if (!u) {
        setProfile(null)
        setLoading(false)
        return
      }
      setLoading(true)
      db.get('student_profiles', 'me')
        .then((row) => { if (auth.getCurrentUser()?.id === u.id) setProfile(row || null) })
        .catch(() => { if (auth.getCurrentUser()?.id === u.id) setProfile(null) })
        .finally(() => { if (auth.getCurrentUser()?.id === u.id) setLoading(false) })
    })
    return unsub
  }, [])

  const saveProfile = useCallback(async (data) => {
    await db.upsert('student_profiles', data, 'me')
    setProfile((prev) => ({ ...(prev || {}), ...data }))
  }, [])

  const signedIn = !!user
  return { user, profile, loading, signedIn, saveProfile, signIn: () => auth.signIn() }
}
