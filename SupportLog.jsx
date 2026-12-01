import { useMemo, useRef, useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BellRing, Printer, X, Search, ShieldAlert } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { ar } from 'date-fns/locale'
import { db } from '../lib/db'
import { print } from '../lib/print'
import { useLiveShared } from '../lib/useLive'
import { GRADES, gradeLabel } from '../levels'
import { ALERTS, STATUS, THRESHOLD, REMEDY_PASS } from '../support'
import { MOTTO } from '../badges'

const weekAgo = () => { const d = new Date(); d.setDate(d.getDate() - 7); return d }
const fmt = (s) => (s ? format(new Date(s), 'd/M/yyyy') : '—')

export default function SupportLog() {
  const { data, loading } = useLiveShared(ALERTS, { order: '-lastFailAt' })
  const [range, setRange] = useState('week')
  const [grade, setGrade] = useState(0)
  const [q, setQ] = useState('')
  const [report, setReport] = useState(null) // studentId
  const [skillTop, setSkillTop] = useState([])

  const since = weekAgo().toISOString()
  const rows = useMemo(() => (data || []).filter((r) =>
    (range === 'all' || (r.lastFailAt || '') >= since || (r.resolvedAt || '') >= since) &&
    (!grade || Number(r.grade) === grade) &&
    (!q.trim() || (r.name || '').includes(q.trim()))
  ), [data, range, grade, q, since])

  // أكثر المهارات تعثرًا — من الخادم
  useEffect(() => {
    const filters = range === 'week' ? { lastFailAt: { gte: since } } : {}
    if (grade) filters.grade = grade
    db.groupByShared(ALERTS, 'skill', { filters, limit: 6 }).then((r) => setSkillTop(r || [])).catch(() => setSkillTop([]))
  }, [range, grade, data?.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const students = useMemo(() => {
    const m = new Map()
    for (const r of rows) {
      const s = m.get(r.studentId) || { id: r.studentId, name: r.name, grade: r.grade, items: [] }
      s.items.push(r)
      m.set(r.studentId, s)
    }
    return [...m.values()]
  }, [rows])

  const fresh = (data || []).filter((r) => r.status === 'open' && Date.now() - new Date(r.lastFailAt).getTime() < 86400000)
  const count = (st) => rows.filter((r) => r.status === st).length
  const reportStudent = report && { ...(students.find((s) => s.id === report) || {}), items: (data || []).filter((r) => r.studentId === report) }

  return (
    <section className="rise-in mt-4 bg-white border border-red-200/70 rounded-2xl p-5">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-stone-900 text-base flex items-center gap-2"><ShieldAlert size={18} className="text-red-600" /> سجل الدعم العلاجي والإنذارات</h2>
          <p className="text-stone-900/50 text-xs mt-1">إنذار تعثر فوري عند نتيجة أقل من {THRESHOLD}% في مهارة، ومتابعة الخطط العلاجية (الإتقان {REMEDY_PASS}%).</p>
        </div>
        <div className="flex gap-1 bg-stone-900/[0.04] p-1 rounded-xl self-start">
          {[{ k: 'week', l: 'التقرير الأسبوعي' }, { k: 'all', l: 'كل السجل' }].map((m) => (
            <button key={m.k} onClick={() => setRange(m.k)} className={`px-3 py-2 rounded-lg text-xs font-display min-h-[40px] ${range === m.k ? 'bg-white text-primary shadow-sm' : 'text-stone-900/50'}`}>{m.l}</button>
          ))}
        </div>
      </div>

      {/* إشعارات فورية */}
      {fresh.length > 0 && (
        <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 p-3.5">
          <div className="flex items-center gap-2 text-red-700 font-display text-sm"><BellRing size={16} className="animate-pulse" /> إنذارات تعثر جديدة خلال 24 ساعة ({fresh.length})</div>
          <div className="mt-2 space-y-1.5">
            {fresh.slice(0, 5).map((r) => (
              <div key={r.id} className="text-sm text-stone-900/80 flex flex-wrap gap-x-2">
                <b className="font-display">{r.name}</b><span className="text-stone-900/50">{gradeLabel(r.grade)}</span>
                <span>— {r.skill} ({r.area}) بنسبة <b className="text-red-700">{r.percent}%</b></span>
                <span className="text-stone-900/40 text-xs">{formatDistanceToNow(new Date(r.lastFailAt), { addSuffix: true, locale: ar })}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 md:gap-3 mt-4">
        {['open', 'in_progress', 'resolved'].map((st) => (
          <div key={st} className={`rounded-2xl border p-3 ${STATUS[st].cls}`}>
            <div className="text-2xl md:text-3xl font-extrabold">{count(st)}</div>
            <div className="text-[11px] font-display mt-0.5">{st === 'open' ? 'إنذارات لم تبدأ' : st === 'in_progress' ? 'في الخطة العلاجية' : 'أُتقنت وأُلغي إنذارها'}</div>
          </div>
        ))}
      </div>

      {skillTop.length > 0 && (
        <div className="mt-4">
          <div className="text-xs text-stone-900/50 font-display mb-2">أكثر المهارات تعثرًا</div>
          <div className="flex flex-wrap gap-1.5">
            {skillTop.map((s) => <span key={String(s.key)} className="text-xs bg-red-50 border border-red-200 text-red-800 rounded-full px-3 py-1">{String(s.key)} · {s.count}</span>)}
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-2 mt-4">
        <div className="relative md:w-64">
          <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-900/35" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي باسم الطالبة" className="w-full bg-stone-900/[0.04] border border-stone-900/10 rounded-xl pr-9 pl-3 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[{ value: 0, label: 'كل الصفوف' }, ...GRADES].map((g) => (
            <button key={g.value} onClick={() => setGrade(g.value)} className={`text-xs font-display rounded-full px-3 py-1.5 border min-h-[36px] ${grade === g.value ? 'bg-primary/12 border-primary text-primary' : 'border-stone-900/10 text-stone-900/55 hover:border-primary/40'}`}>{g.label}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-28 animate-pulse bg-stone-900/[0.04] rounded-xl mt-4" />
      ) : students.length === 0 ? (
        <p className="text-stone-900/45 text-sm text-center py-8">{range === 'week' ? 'لا إنذارات هذا الأسبوع — أداء مطمئن 🌿' : 'لا إنذارات بعد.'}</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-4">
          {students.map((s) => {
            const done = s.items.filter((r) => r.status === 'resolved').length
            const pct = Math.round((done / s.items.length) * 100)
            return (
              <div key={s.id} className="border border-stone-900/10 rounded-2xl p-4 hover:border-primary/30 transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-stone-900 truncate">{s.name}</div>
                    <div className="text-xs text-stone-900/45">{gradeLabel(s.grade)} · {s.items.length} مهارة</div>
                  </div>
                  <button onClick={() => setReport(s.id)} className="shrink-0 flex items-center gap-1.5 text-xs font-display border border-stone-900/12 rounded-xl px-3 hover:border-primary/40 hover:text-primary min-h-[40px]">
                    <Printer size={14} /> تقرير فردي
                  </button>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex-1 h-2 bg-stone-900/[0.06] rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} /></div>
                  <span className="text-[11px] text-stone-900/55">{done}/{s.items.length} خطط منجزة</span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {s.items.map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-sm">
                      <span className={`shrink-0 text-[10px] font-display border rounded-full px-2 py-0.5 ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label}</span>
                      <span className="flex-1 min-w-0 truncate text-stone-900/80">{r.skill} <span className="text-stone-900/40 text-xs">· {r.area}</span></span>
                      <span className="shrink-0 text-xs text-stone-900/50">{r.percent}%{r.remedyAttempts ? ` ← ${r.remedyBest}%` : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {reportStudent && <ReportModal student={reportStudent} onClose={() => setReport(null)} />}
    </section>
  )
}

function ReportModal({ student, onClose }) {
  const ref = useRef(null)
  const done = student.items.filter((r) => r.status === 'resolved').length
  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end md:items-center justify-center md:p-6" onClick={onClose}>
      <div className="w-full max-w-3xl bg-white rounded-t-3xl md:rounded-3xl max-h-[92vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 p-4 border-b border-stone-900/8">
          <div className="font-display text-stone-900">التقرير الفردي — {student.name}</div>
          <div className="flex gap-2">
            <button onClick={() => print.printElement(ref, { title: `تقرير الدعم العلاجي — ${student.name}` })} className="bg-primary text-white font-display text-sm rounded-xl px-4 flex items-center gap-1.5 min-h-[44px]"><Printer size={15} /> طباعة</button>
            <button onClick={onClose} className="w-11 h-11 rounded-xl border border-stone-900/10 flex items-center justify-center" aria-label="إغلاق"><X size={18} /></button>
          </div>
        </div>
        <div className="overflow-y-auto p-4 md:p-6">
          <div ref={ref} dir="rtl" className="bg-white text-stone-900 p-2">
            <div className="flex items-start justify-between border-b-2 border-stone-800 pb-3">
              <div>
                <div className="text-xl font-bold">تقرير الدعم العلاجي الفردي</div>
                <div className="text-sm mt-1">محفظة أداء الطالبة — مادة اللغة العربية</div>
              </div>
              <div className="text-left text-sm">
                <div className="font-bold">أُفُق</div>
                <div>تاريخ التقرير: {fmt(new Date().toISOString())}</div>
              </div>
            </div>
            <table className="w-full text-sm mt-4">
              <tbody>
                <tr><td className="py-1 font-bold w-32">اسم الطالبة:</td><td>{student.name}</td><td className="py-1 font-bold w-24">الصف:</td><td>{gradeLabel(student.grade)}</td></tr>
                <tr><td className="py-1 font-bold">عدد الإنذارات:</td><td>{student.items.length}</td><td className="py-1 font-bold">المنجزة:</td><td>{done} من {student.items.length}</td></tr>
              </tbody>
            </table>
            <table className="w-full text-sm mt-4 border-collapse">
              <thead>
                <tr className="bg-stone-100">
                  {['المهارة', 'المجال', 'نتيجة الإنذار', 'تاريخ الإنذار', 'محاولات العلاج', 'أفضل نتيجة', 'الحالة'].map((h) => (
                    <th key={h} className="border border-stone-400 p-1.5 text-right font-bold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {student.items.map((r) => (
                  <tr key={r.id}>
                    <td className="border border-stone-400 p-1.5">{r.skill}</td>
                    <td className="border border-stone-400 p-1.5">{r.area}</td>
                    <td className="border border-stone-400 p-1.5">{r.percent}%</td>
                    <td className="border border-stone-400 p-1.5">{fmt(r.createdAt || r.lastFailAt)}</td>
                    <td className="border border-stone-400 p-1.5">{r.remedyAttempts || 0}</td>
                    <td className="border border-stone-400 p-1.5">{r.remedyAttempts ? `${r.remedyBest}%` : '—'}</td>
                    <td className="border border-stone-400 p-1.5">{r.status === 'resolved' ? `أُتقنت (${fmt(r.resolvedAt)})` : STATUS[r.status]?.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-5 text-sm">
              <div className="font-bold">ملاحظات المعلمة:</div>
              <div className="border-b border-dotted border-stone-500 h-7" /><div className="border-b border-dotted border-stone-500 h-7" />
            </div>
            <div className="grid grid-cols-2 gap-6 mt-6 text-sm">
              <div>توقيع المعلمة: ....................</div>
              <div>اطلاع ولي الأمر: ....................</div>
            </div>
            <div className="text-center text-sm mt-6 font-bold">﴿ {MOTTO} ﴾</div>
          </div>
        </div>
      </div>
    </div>,
    document.getElementById('app-shell') || document.body,
  )
}
