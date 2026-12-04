// نظام الإنذار الذكي والخطط العلاجية
// كل إنذار سجلّ واحد لكل (طالبة × مهارة)؛ تقرؤه الطالبة صاحبته والمعلمة فقط.
import { db } from './db.js'
import { auth } from './auth.js'
import { DASH_GROUP } from './activity.js'

export const ALERTS = 'support_alerts'
export const THRESHOLD = 60      // الحد المعياري للمهارة
export const REMEDY_PASS = 80    // نسبة الإتقان المطلوبة في الاختبار المصغر
const OPTS = { groupId: DASH_GROUP, visibleTo: 'creator-and-admin' }

const AREA_BY_TRACK = {
  'exam-poetry': 'النص الشعري',
  'exam-story': 'النص السردي',
  'exam-info': 'النص المعلوماتي',
  lab: 'النحو والبلاغة',
}
const AREA_BY_SKILL = { إعراب: 'النحو والإعراب', نحو: 'النحو والإعراب', بلاغة: 'البلاغة', فهم: 'الفهم والاستيعاب', تذوق: 'التذوق والتحليل' }

export const STATUS = {
  open: { label: 'إنذار جديد', cls: 'bg-red-50 text-red-700 border-red-200' },
  in_progress: { label: 'في الخطة العلاجية', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  resolved: { label: 'أُتقنت ✓', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
}

function hash(s) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

/** المهارات التي قلّت فيها نسبة الطالبة عن الحد المعياري في هذا التدريب */
export function weakSkills(questions, answers, track) {
  const by = {}
  answers.forEach((a, i) => {
    const q = questions[i] || {}
    const base = q.skill || a.skill || 'فهم'
    const skill = (q.label || base).trim()
    const area = AREA_BY_TRACK[track] || AREA_BY_SKILL[base] || 'مهارات عامة'
    const k = `${area}|${skill}`
    by[k] = by[k] || { skill, area, baseSkill: base, correct: 0, total: 0, sample: q.question || '' }
    by[k].total += 1
    if (a.correct) by[k].correct += 1
  })
  return Object.values(by)
    .map((s) => ({ ...s, percent: Math.round((s.correct / s.total) * 100) }))
    .filter((s) => s.percent < THRESHOLD)
}

/** يُنشئ (أو يجدّد) إنذار التعثر لكل مهارة ضعيفة ويعيد الإنذارات */
export async function raiseAlerts(profile, weak, source) {
  if (!weak?.length || auth.isAppOwner()) return []
  const u = auth.getCurrentUser()
  if (!u || !profile?.grade) return []
  const now = new Date().toISOString()
  const out = []
  for (const w of weak.slice(0, 3)) {
    const id = `${u.id.slice(0, 8)}-${hash(`${w.area}|${w.skill}`)}`
    try {
      const prev = await db.getShared(ALERTS, id).catch(() => null)
      const active = prev && prev.status !== 'resolved'
      const row = {
        studentId: u.id,
        name: (profile.name || '').trim() || 'طالبة',
        grade: Number(profile.grade),
        skill: w.skill, area: w.area, baseSkill: w.baseSkill,
        percent: w.percent, correct: w.correct, total: w.total,
        source: source || 'تدريب', sample: w.sample,
        lastFailAt: now,
        failCount: (prev?.failCount || 0) + 1,
        ...(active ? {} : {
          status: 'open', createdAt: now, plan: null,
          remedyAttempts: 0, remedyBest: 0, resolvedAt: null,
        }),
      }
      await db.upsertShared(ALERTS, row, id, OPTS)
      out.push({ ...(prev || {}), ...row, id })
    } catch { /* لا نعطّل نتيجة الطالبة إن تعذّر الحفظ */ }
  }
  return out
}

export const hessaLine = (skill) =>
  `لاحظتُ أن مهارة «${skill}» تحتاج منكِ لمسة إضافية — وهذا طبيعي تمامًا! جهّزتُ لكِ بطاقة علاجية قصيرة خطوة بخطوة، وبعدها ستتقنينها بإذن الله 🌱`
