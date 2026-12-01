// تصدير مؤشرات الأداء بصيغة CSV متوافقة مع بوابة التعلم الذكي (LMS)
// المصدر: سجل النشاط الحقيقي (student_roster + activity) — لا يُنشأ أي رقم تقديري.
import { useState } from 'react'
import { Download, Loader2, CheckCircle2 } from 'lucide-react'
import { db } from '../lib/db'
import { storage } from '../lib/storage'
import { download } from '../lib/download'
import { gradeLabel } from '../levels'

const SCHOOL = 'مدرسة الزوراء ح 3'
const FILE_NAME = 'Ufuq_LMS_Performance_Report.csv'

const TRACK_AR = {
  poetry: 'الشعر',
  prose: 'النثر',
  'exam-poetry': 'الشعر (وزاري)',
  'exam-story': 'السرد (وزاري)',
  'exam-info': 'المعلوماتي (وزاري)',
  lab: 'النحو والبلاغة',
  scan: 'الماسح',
  mixed: 'منوّع',
}
const trackName = (t) => TRACK_AR[t] || t || 'عام'

const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`

export default function LmsExport() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function exportCsv() {
    setBusy(true); setMsg(''); setErr('')
    try {
      const roster = await db.selectAllShared('student_roster')
      if (!roster?.length) {
        setErr('لا توجد سجلات طالبات محفوظة للتصدير بعد.')
        return
      }

      // متوسط ومحاولات كل طالبة في كل مسار (من سجل النشاط الفعلي)
      const rows = await db.groupByShared('activity', ['studentId', 'track'], {
        filters: { kind: 'quiz' },
        agg: 'avg',
        field: 'percent',
        limit: 20000,
      }).catch(() => [])

      const byStudent = new Map()
      for (const r of rows || []) {
        const [sid, track] = Array.isArray(r.key) ? r.key : [r.key, '']
        const cell = byStudent.get(sid) || { sum: 0, n: 0, parts: [] }
        const avg = r.value == null ? null : Math.round(r.value)
        const count = Number(r.count) || 0
        if (avg != null) { cell.sum += avg * (count || 1); cell.n += (count || 1) }
        if (avg != null) cell.parts.push(`${trackName(track)}: ${avg}%`)
        cell.count = (cell.count || 0) + count
        byStudent.set(sid, cell)
      }

      const headers = ['معرف_الطالب', 'اسم_الطالب', 'المدرسة', 'الصف', 'مؤشر_الأداء_العام', 'عدد_المحاولات', 'تفاصيل_المهارات']
      const lines = [headers.map(csvCell).join(',')]

      for (const s of roster) {
        const st = byStudent.get(s.id)
        const overall = st && st.n ? Math.round(st.sum / st.n) : null
        lines.push([
          s.id,
          s.name || 'طالبة',
          SCHOOL,
          gradeLabel(s.grade),
          overall != null ? `${overall}%` : '—',
          st?.count || s.quizzes || 0,
          st?.parts?.length ? st.parts.join(' | ') : 'لا توجد نتائج بعد',
        ].map(csvCell).join(','))
      }

      // BOM لضمان ظهور العربية بشكل سليم في Excel و LMS
      const csv = '\uFEFF' + lines.join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const file = new File([blob], FILE_NAME, { type: 'text/csv;charset=utf-8' })
      const saved = await storage.upload(file, FILE_NAME)
      await download.saveFile(saved.url, FILE_NAME)
      setMsg(`تم تجهيز التقرير (${roster.length} طالبة). إن لم يظهر ملف التنزيل فافتحي التطبيق المنشور وأعيدي المحاولة.`)
    } catch (e) {
      setErr(e?.say || 'تعذّر تصدير التقرير الآن — أعيدي المحاولة.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-2xl p-5">
      <h2 className="font-display text-stone-900 text-base flex items-center gap-2">
        <Download size={17} className="text-primary" /> تصدير مؤشرات الأداء لبوابة التعلم الذكي
      </h2>
      <p className="text-stone-900/50 text-xs mt-1 leading-relaxed">
        ملف CSV جاهز للرفع إلى بوابة التعلم الذكي: معرف الطالبة، واسمها، والمدرسة، والصف، ومؤشر الأداء العام، وعدد المحاولات، وتفاصيل المهارات.
      </p>
      <button
        type="button"
        onClick={exportCsv}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#1b5e20] text-white border border-[#c9a227] px-4 py-2.5 font-display text-sm min-h-[44px] hover:brightness-110 disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        📥 تصدير مؤشرات الأداء (CSV)
      </button>
      {msg && <div className="mt-2 flex items-start gap-1.5 text-emerald-700 text-xs"><CheckCircle2 size={14} className="mt-0.5 shrink-0" /> {msg}</div>}
      {err && <div className="mt-2 text-red-700 text-xs">{err}</div>}
    </section>
  )
}
