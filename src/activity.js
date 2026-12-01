// تسجيل نشاط الطالبات لمركز المؤشرات (لا تقرؤه إلا مالكة التطبيق)
import { db } from './lib/db'
import { auth } from './lib/auth'

export const DASH_GROUP = 'key:teacher-dashboard'
const OPTS = { groupId: DASH_GROUP, visibleTo: 'creator-and-admin' }
const FIELD = { open: 'opens', lesson: 'lessons', quiz: 'quizzes', lab: 'labs' }

export function localDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

let openedThisSession = false

export async function logActivity(kind, profile, extra = {}) {
  try {
    if (auth.isAppOwner()) return
    const u = auth.getCurrentUser()
    const role = profile?.role || 'student'
    if (!u || !profile?.name) return
    if (kind === 'open') {
      if (openedThisSession) return
      openedThisSession = true
    }
    const now = new Date()
    const at = now.toISOString()
    // سجل جميع الداخلين (طالب / معلم / أخرى) — يُقرأ في مركز المؤشرات فقط
    if (kind === 'open') {
      await db.upsertShared('entries_log', {
        name: profile.name.trim(), role, school: profile.school || 'مدرسة الزوراء ح 3',
        grade: Number(profile.grade) || 0, teachGrades: profile.teachGrades || [],
        otherRole: profile.otherRole || '', studentNo: profile.studentNo || '', lastSeen: at,
      }, u.id, OPTS)
      await db.incrementShared('entries_log', u.id, 'opens', 1)
    }
    if (role !== 'student' || !profile?.grade) return
    const grade = Number(profile.grade)
    const name = (profile.name || '').trim() || 'طالبة'
    await db.insertShared('activity', {
      kind, studentId: u.id, name, grade, at,
      day: localDay(now), hour: now.getHours(), weekday: now.getDay(),
      ...extra,
    }, undefined, OPTS)
    await db.upsertShared('student_roster', { name, grade, lastSeen: at, lastKind: kind }, u.id, OPTS)
    if (FIELD[kind]) await db.incrementShared('student_roster', u.id, FIELD[kind], 1)
  } catch {
    // لا نعطّل تجربة الطالبة إن تعذّر التسجيل
  }
}
