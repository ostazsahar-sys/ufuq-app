// لوحة المتابعة الشاملة: جميع الداخلين (طالب / معلم / أخرى) لكل الصفوف 1–12 + مؤشرات الأداء
import { useEffect, useMemo, useState } from 'react'
import { Users, School, GraduationCap, UserCheck } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ar } from 'date-fns/locale'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { GRADES, gradeLabel, DEFAULT_SCHOOL } from '../levels'

const norm = (v) => (v || '').trim().replace(/\s+/g, ' ')
const ROLE_AR = { student: 'طالب', teacher: 'معلم / معلمة', other: 'أخرى' }

export default function AllEntries({ refreshKey }) {
  const { data: log, loading } = useLiveShared('entries_log', { order: '-lastSeen' })
  const { data: roster } = useLiveShared('student_roster', { order: '-lastSeen' })
  const [perf, setPerf] = useState({})
  const [school, setSchool] = useState('ALL')
  const [grade, setGrade] = useState(0)

  // مؤشر الأداء الحقيقي لكل طالب: متوسط نتائج اختباراته
  useEffect(() => {
    db.groupByShared('activity', 'studentId', { filters: { kind: 'quiz' }, agg: 'avg', field: 'percent', limit: 20000 })
      .then((rows) => {
        const m = {}
        for (const r of rows || []) {
          const id = Array.isArray(r.key) ? r.key[0] : r.key
          if (r.value != null) m[id] = { avg: Math.round(r.value), n: Number(r.count) || 0 }
        }
        setPerf(m)
      })
      .catch(() => {})
  }, [refreshKey])

  // دمج السجل الجديد مع الطالبات المسجّلات سابقًا (قبل إضافة الأدوار)
  const people = useMemo(() => {
    const map = new Map()
    for (const r of roster || []) {
      map.set(r.id, { id: r.id, name: r.name, role: 'student', school: DEFAULT_SCHOOL, grade: Number(r.grade) || 0, lastSeen: r.lastSeen, opens: r.opens || 0 })
    }
    for (const e of log || []) {
      const prev = map.get(e.id) || {}
      map.set(e.id, { ...prev, ...e, school: norm(e.school) || DEFAULT_SCHOOL, grade: Number(e.grade) || prev.grade || 0, opens: Math.max(e.opens || 0, prev.opens || 0) })
    }
    return [...map.values()].sort((a, b) => String(b.lastSeen || '').localeCompare(String(a.lastSeen || '')))
  }, [log, roster])

  const schools = useMemo(() => [...new Set([DEFAULT_SCHOOL, ...people.map((p) => p.school)])], [people])

  const filtered = useMemo(() => people.filter((p) => {
    if (school !== 'ALL' && p.school !== school) return false
    if (!grade) return true
    if (p.role === 'student') return p.grade === grade
    if (p.role === 'teacher') return !(p.teachGrades || []).length || (p.teachGrades || []).map(Number).includes(grade)
    return false
  }), [people, school, grade])

  const students = filtered.filter((p) => p.role === 'student')
  const teachers = filtered.filter((p) => p.role === 'teacher')
  const scored = students.filter((s) => perf[s.id])
  const avg = scored.length ? Math.round(scored.reduce((s, x) => s + perf[x.id].avg, 0) / scored.length) : null

  const gradesText = (p) => {
    if (p.role === 'student') return gradeLabel(p.grade)
    if (p.role === 'teacher') return (p.teachGrades || []).length ? p.teachGrades.map((g) => gradeLabel(g).replace('الصف ', '')).join('، ') : 'جميع الصفوف'
    return '—'
  }
  const roleText = (p) => p.role === 'other' ? `أخرى (${p.otherRole || '—'})` : p.role === 'student' && p.studentNo ? `طالب (${p.studentNo})` : ROLE_AR[p.role] || 'طالب'

  return (
    <section className="rise-in mt-4 bg-white border-2 border-[#c9a227]/60 rounded-2xl p-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-stone-900/8 pb-3">
        <h2 className="font-display text-[#1b5e20] text-lg">📊 لوحة المتابعة الشاملة — جميع الصفوف (1 – 12)</h2>
        <span className="self-start text-[11px] font-display text-[#8a6d0b] bg-[#fef9e7] border border-[#c9a227] rounded-full px-3 py-1">بالميثاق نبلغ الآفاق</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <Kpi icon={School} label="المدرسة" value={school === 'ALL' ? 'جميع المدارس' : school} small />
        <Kpi icon={GraduationCap} label="إجمالي الطلاب المنضمين" value={students.length} />
        <Kpi icon={UserCheck} label="متوسط مؤشر الأداء" value={avg != null ? `${avg}%` : '—'} />
        <Kpi icon={Users} label="المعلمات والمعلمون الداخلون" value={teachers.length} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <label className="text-xs font-display text-stone-900/60">تصفية حسب المدرسة
          <select value={school} onChange={(e) => setSchool(e.target.value)} className="mt-1 w-full bg-white border border-stone-900/15 rounded-xl px-3 py-2.5 text-sm min-h-[44px]">
            <option value="ALL">جميع المدارس</option>
            {schools.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-xs font-display text-stone-900/60">تصفية حسب الصف
          <select value={grade} onChange={(e) => setGrade(Number(e.target.value))} className="mt-1 w-full bg-white border border-stone-900/15 rounded-xl px-3 py-2.5 text-sm min-h-[44px]">
            <option value={0}>جميع الصفوف</option>
            {GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </label>
      </div>

      <h3 className="font-display text-[#1b5e20] text-sm mt-5">🎓 مؤشرات أداء الطلاب الداخلين</h3>
      {students.length === 0 ? (
        <p className="text-stone-900/45 text-sm mt-2 bg-stone-900/[0.03] rounded-xl p-3">لا يوجد طلاب منضمون مطابقون للتصفية الحالية بعد.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
          {students.map((s) => (
            <div key={s.id} className="border border-stone-900/10 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-stone-900 text-sm truncate">{s.name}{s.studentNo ? ` (${s.studentNo})` : ''}</div>
                <div className="text-[11px] text-stone-900/45 truncate">{gradeLabel(s.grade)} — {s.school}</div>
              </div>
              <div className="text-left shrink-0">
                <div className="font-bold text-[#1b5e20] text-sm">{perf[s.id] ? `${perf[s.id].avg}%` : '—'}</div>
                <div className="text-[10px] text-stone-900/45">{perf[s.id] ? `${perf[s.id].n} محاولة` : 'لا نتائج بعد'}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <h3 className="font-display text-[#1b5e20] text-sm mt-5">📋 سجل جميع من دخل التطبيق (معلمات وطلاب وأخرى)</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm min-w-[680px] border border-stone-900/10 rounded-xl overflow-hidden">
          <thead className="bg-[#f0fdf4] text-[#1b5e20] text-xs font-display">
            <tr>
              {['الاسم', 'الدور', 'المدرسة', 'الصف / الصفوف', 'مؤشر الأداء', 'مرات الدخول', 'آخر دخول'].map((h) => <th key={h} className="text-right px-3 py-2 font-bold">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {loading && !people.length ? (
              <tr><td colSpan={7} className="px-3 py-4 text-stone-900/45">جارٍ التحميل…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-4 text-stone-900/45">لا توجد سجلات دخول مطابقة للتصفية الحالية.</td></tr>
            ) : filtered.map((p) => (
              <tr key={p.id} className="border-t border-stone-900/8 hover:bg-[#f0fdf4]/50">
                <td className="px-3 py-2 font-display text-stone-900">{p.name}</td>
                <td className="px-3 py-2 text-stone-900/70">{roleText(p)}</td>
                <td className="px-3 py-2 text-stone-900/70">{p.school}</td>
                <td className="px-3 py-2 text-stone-900/70">{gradesText(p)}</td>
                <td className="px-3 py-2 font-bold text-[#1b5e20]">{p.role === 'student' ? (perf[p.id] ? `${perf[p.id].avg}%` : '—') : p.role === 'teacher' ? 'لوحة متابعة' : '—'}</td>
                <td className="px-3 py-2 text-center text-stone-900/70">{p.opens || 0}</td>
                <td className="px-3 py-2 text-stone-900/60 text-xs">{p.lastSeen ? formatDistanceToNow(new Date(p.lastSeen), { addSuffix: true, locale: ar }) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Kpi({ icon: Icon, label, value, small }) {
  return (
    <div className="bg-[#fdfbf7] border border-stone-900/10 rounded-xl p-3">
      <div className="flex items-center gap-1.5 text-[11px] text-stone-900/55 font-display"><Icon size={13} className="text-[#1b5e20]" /> {label}</div>
      <div className={`font-extrabold text-[#1b5e20] mt-1.5 ${small ? 'text-sm' : 'text-2xl'}`}>{value}</div>
    </div>
  )
}
