// ثوابت التطبيق: الصفوف الدراسية ومستويات التعلم الثلاثة

const GRADE_NAMES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر']
export const GRADES = GRADE_NAMES.map((n, i) => ({ value: i + 1, label: `الصف ${n}` }))

export const gradeLabel = (v) => GRADES.find((g) => g.value === Number(v))?.label || '—'

export const DEFAULT_SCHOOL = 'مدرسة الزوراء ح 3'

// الأدوار عند الدخول: طالب / معلم / أخرى (الملفات القديمة بلا دور = طالب)
export const ROLES = [
  { id: 'student', label: 'طالب', icon: '🎓' },
  { id: 'teacher', label: 'معلم', icon: '👩‍🏫' },
  { id: 'other', label: 'أخرى', icon: '🌟' },
]
export const roleOf = (p) => p?.role || 'student'
export const profileReady = (p) =>
  !!p?.name && (roleOf(p) === 'student' ? !!p?.grade : true)
export const profileTag = (p) => {
  const r = roleOf(p)
  if (r === 'teacher') return 'معلم'
  if (r === 'other') return p?.otherRole || 'أخرى'
  return gradeLabel(p?.grade)
}

export const LEVELS = [
  {
    id: 'explorer',
    name: 'المكتشف',
    tag: 'مبتدئ',
    focus: 'الفهم المباشر، المفردات، الصور البلاغية الواضحة، الإعراب الظاهر',
    support: 'تلميحات مساعدة وشروحات مبسطة قبل الحل',
    icon: '🔍',
  },
  {
    id: 'critic',
    name: 'الناقد',
    tag: 'متوسط',
    focus: 'العلاقات بين الأبيات والفقرات، الإعراب المتقدم، الصور المركبة',
    support: 'أسئلة تحليلية مباشرة بدون تلميحات مع تعليل الإجابات',
    icon: '⚖️',
  },
  {
    id: 'adeeb',
    name: 'الأديب',
    tag: 'متقدم',
    focus: 'النقد الأدبي، التذوق البلاغي المعقد، المقارنة بين نصين، والتركيب',
    support: 'أسئلة مفتوحة ومتقدمة تقيس التذوق والمقارنة والنقد',
    icon: '🖋️',
  },
]

export const levelById = (id) => LEVELS.find((l) => l.id === id) || null
