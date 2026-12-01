import { db } from './lib/db'

const IMG = 'https://api.whacka.app/storage/v1/object/public/app-images/0bd47091-0fb1-48cf-a67e-808e3b8ba429/images/'

export const FAHIM = {
  idle: IMG + 'fahim_idle.png',
  happy: IMG + 'fahim_happy.png',
  think: IMG + 'fahim_think.png',
}

// العصور الخمسة لمسار «سفراء الحروف العابرة للعصور»
export const POETRY_ERAS = [
  { key: 'الجاهلي', short: 'الجاهلي', icon: '🐪' },
  { key: 'الإسلامي والأموي', short: 'الإسلامي والأموي', icon: '🕌' },
  { key: 'العباسي', short: 'العباسي', icon: '🏛️' },
  { key: 'الأندلسي والمملوكي', short: 'الأندلسي والمملوكي', icon: '🌿' },
  { key: 'الحديث والمعاصر', short: 'الحديث والمعاصر', icon: '🖋️' },
]
export const MOTTO = 'بالميثاق نبلغ الآفاق'

// شروط الأوسمة
export const BADGES = [
  {
    id: 'hessa',
    name: 'وسام حصة',
    title: 'للتفوق النحوي',
    img: IMG + 'badge_hessa.png',
    ring: 'border-secondary/50',
    text: 'text-secondary',
    rule: 'أجيبي 8 أسئلة إعراب إجابةً صحيحة، بدقة لا تقل عن 75%',
    need: 8,
  },
  {
    id: 'shaheen',
    name: 'وسام شاهين',
    title: 'للذوق البلاغي',
    img: IMG + 'badge_shaheen.png',
    ring: 'border-rose-400/50',
    text: 'text-rose-700',
    rule: 'أجيبي 8 أسئلة بلاغة وتذوق إجابةً صحيحة، بدقة لا تقل عن 75%',
    need: 8,
  },
  {
    id: 'maha',
    name: 'وسام المها',
    title: 'لاجتياز النصوص المعلوماتية',
    img: IMG + 'badge_maha.png',
    ring: 'border-sky-400/50',
    text: 'text-sky-700',
    rule: 'اجتازي 3 اختبارات على نصوص معلوماتية (أو محاكاة شاملة) بدرجة 70% فأكثر',
    need: 3,
  },
  {
    id: 'mawsoua',
    name: 'وسام موسوعة الضاد الكبرى',
    title: 'مسار سفراء الحروف العابرة للعصور',
    img: IMG + 'badge_safeer.png?v=d34463a724',
    ring: 'border-amber-500/60',
    text: 'text-amber-700',
    rule: 'اقرئي وحلّلي قصيدة من كل عصر من العصور الخمسة لتُختم في جوازك الرقمي',
    need: 5,
  },
]

/** أختام الجواز الرقمي: أول قصيدة اجتازت الطالبة تحليلها في كل عصر */
export async function passportStamps() {
  const rows = await db.select('poem_analysis', { passed: true }, { order: 'date', limit: 200 }).catch(() => [])
  const stamps = {}
  for (const r of rows || []) if (r.era && !stamps[r.era]) stamps[r.era] = r
  return stamps
}

/** يحسب تقدّم الطالبة نحو كل وسام من بياناتها المحفوظة */
export async function computeBadgeProgress() {
  const [correctRows, totalRows, infoPass, mockPass, stamps] = await Promise.all([
    db.groupBy('skill_scores', 'skill', { agg: 'sum', field: 'correct' }).catch(() => []),
    db.groupBy('skill_scores', 'skill', { agg: 'sum', field: 'total' }).catch(() => []),
    db.count('attempts', { track: 'info', percent: { gte: 70 } }).catch(() => 0),
    db.count('attempts', { levelId: 'mock', percent: { gte: 70 } }).catch(() => 0),
    passportStamps(),
  ])
  const c = {}, t = {}
  for (const r of correctRows) c[r.key] = Number(r.value) || 0
  for (const r of totalRows) t[r.key] = Number(r.value) || 0

  const nahwC = (c['إعراب'] || 0) + (c['نحو'] || 0)
  const nahwT = (t['إعراب'] || 0) + (t['نحو'] || 0)
  const balC = (c['بلاغة'] || 0) + (c['تذوق'] || 0)
  const balT = (t['بلاغة'] || 0) + (t['تذوق'] || 0)
  const infoN = (infoPass || 0) + (mockPass || 0)
  const eraCount = POETRY_ERAS.filter((e) => stamps?.[e.key]).length

  return {
    hessa: { count: nahwC, accuracy: nahwT ? nahwC / nahwT : 0, eligible: nahwC >= 8 && nahwT > 0 && nahwC / nahwT >= 0.75 },
    shaheen: { count: balC, accuracy: balT ? balC / balT : 0, eligible: balC >= 8 && balT > 0 && balC / balT >= 0.75 },
    maha: { count: infoN, accuracy: null, eligible: infoN >= 3 },
    mawsoua: { count: eraCount, accuracy: null, eligible: eraCount >= POETRY_ERAS.length },
  }
}

/** يقرأ الأوسمة المكتسبة ويمنح المستحق الجديد منها. يعيد { earned, progress, newly } */
export async function syncBadges() {
  const progress = await computeBadgeProgress()
  const owned = await db.select('badges', {}, { limit: 20 }).catch(() => [])
  const earned = {}
  for (const b of owned || []) if (b.badgeId) earned[b.badgeId] = b
  const newly = []
  for (const b of BADGES) {
    if (!earned[b.id] && progress[b.id]?.eligible) {
      const row = { badgeId: b.id, earnedAt: new Date().toISOString() }
      try {
        await db.upsert('badges', row, b.id)
        earned[b.id] = row
        newly.push(b)
      } catch { /* يُعاد المحاولة لاحقًا */ }
    }
  }
  return { earned, progress, newly }
}
