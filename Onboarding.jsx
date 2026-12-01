import { useState } from 'react'
import { LogIn, GraduationCap, User, Loader2, Sparkles, Feather, Camera, BarChart3 } from 'lucide-react'
import { auth } from '../lib/auth'
import { GRADES, ROLES, DEFAULT_SCHOOL } from '../levels'
import FooterCredit from '../components/FooterCredit'

const FEATURES = [
  { icon: Camera, text: 'ماسح ضوئي ذكي: صوّري الصفحة فيأتيك الشرح والبلاغة والإعراب واختبار فوري' },
  { icon: Feather, text: 'مكتبة بثلاثة مسارات: الشعر عبر العصور، النثر الأدبي، والنصوص المعلوماتية' },
  { icon: BarChart3, text: 'ثلاثة مستويات تراعي الفروق الفردية: المكتشف، الناقد، والأديب — مع تقرير أداء دائم' },
]

export default function Onboarding({ signedIn, user, saveProfile }) {
  const [name, setName] = useState('')
  const [grade, setGrade] = useState(null)
  const [role, setRole] = useState('student')
  const [school, setSchool] = useState(DEFAULT_SCHOOL)
  const [studentNo, setStudentNo] = useState('')
  const [teachGrades, setTeachGrades] = useState([])
  const [otherRole, setOtherRole] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const canSubmit = name.trim() && (role !== 'student' || grade)
  const toggleTG = (v) => setTeachGrades((a) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]))

  async function submit() {
    if (!canSubmit || busy) return
    setBusy(true)
    setErr('')
    try {
      const base = { name: name.trim(), role, school: school.trim() || DEFAULT_SCHOOL }
      if (role === 'student') await saveProfile({ ...base, grade: Number(grade), studentNo: studentNo.trim().toUpperCase() })
      else if (role === 'teacher') await saveProfile({ ...base, grade: 0, teachGrades: [...teachGrades].sort((a, b) => a - b) })
      else await saveProfile({ ...base, grade: 0, otherRole: otherRole.trim() || 'أخرى' })
    } catch {
      setErr('تعذّر حفظ البيانات — حاولي مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-xl mx-auto w-full px-5 md:px-8 py-10 md:py-16 min-h-full flex flex-col justify-center">
        {/* الشعار */}
        <div className="text-center rise-in">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-primary/10 border border-primary/30 text-primary mb-4 glow-pulse">
            <span className="font-poetry text-4xl">أُ</span>
          </div>
          <h1 className="font-display text-4xl md:text-5xl text-stone-900 tracking-wide">أُفُق</h1>
          <p className="text-primary/70 text-sm md:text-base mt-2 font-display">تحليل النصوص الشعرية والنثرية بالعربية</p>
          <p className="text-stone-900/40 text-xs mt-1.5">جميع الصفوف (1 – 12) • بالميثاق نبلغ الآفاق</p>
        </div>

        {!signedIn ? (
          <div className="mt-10 rise-in" style={{ animationDelay: '120ms' }}>
            <div className="space-y-2.5 mb-8">
              {FEATURES.map((f, i) => (
                <div key={i} className="flex items-start gap-3 bg-stone-900/[0.03] border border-stone-900/8 rounded-xl px-4 py-3">
                  <f.icon size={17} className="text-primary shrink-0 mt-0.5" />
                  <span className="text-stone-900/65 text-sm leading-relaxed">{f.text}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => auth.signIn()}
              className="w-full bg-primary text-[#1a1408] font-display font-bold rounded-2xl py-4 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition min-h-[56px] text-base"
            >
              <LogIn size={20} /> تسجيل الدخول بالبريد الإلكتروني
            </button>
            <p className="text-stone-900/35 text-[11px] text-center mt-3 leading-relaxed">
              البريد الموحّد أو الخاص — حسابك يحفظ تقدمك واختباراتك عبر الأجهزة.
            </p>
          </div>
        ) : (
          <div className="mt-10 rise-in" style={{ animationDelay: '120ms' }}>
            <div className="flex items-center gap-2 text-secondary text-xs font-display mb-4">
              <Sparkles size={14} /> مرحبًا {user?.email} — أكملي بياناتك لتخصيص المحتوى
            </div>

            <div className="grid grid-cols-3 gap-2 mb-5">
              {ROLES.map((r) => (
                <button key={r.id} onClick={() => setRole(r.id)}
                  className={`rounded-xl border py-3 font-display text-sm min-h-[48px] transition ${role === r.id ? 'bg-primary text-[#1a1408] border-primary' : 'bg-stone-900/[0.03] border-stone-900/10 text-stone-900/60 hover:border-primary/40'}`}>
                  {r.icon} {r.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-primary text-xs font-display mb-2">
              <User size={13} /> الاسم الكامل
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: سارة أحمد محمد"
              className="w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-xl px-4 py-3 text-stone-900 font-poetry text-base placeholder:text-stone-900/25 focus:border-primary/50 focus:outline-none"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <div>
                <label className="text-primary text-xs font-display">اسم المدرسة</label>
                <input value={school} onChange={(e) => setSchool(e.target.value)} className="mt-1.5 w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-xl px-4 py-3 text-stone-900 text-sm focus:border-primary/50 focus:outline-none" />
              </div>
              {role === 'student' && (
                <div>
                  <label className="text-primary text-xs font-display">الرقم المدرسي (اختياري)</label>
                  <input value={studentNo} onChange={(e) => setStudentNo(e.target.value)} placeholder="مثال: ZHR-101" dir="ltr" className="mt-1.5 w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-xl px-4 py-3 text-stone-900 text-sm text-right focus:border-primary/50 focus:outline-none" />
                </div>
              )}
              {role === 'other' && (
                <div>
                  <label className="text-primary text-xs font-display">تحديد الصفة</label>
                  <input value={otherRole} onChange={(e) => setOtherRole(e.target.value)} placeholder="ولي أمر / موجه / إداري" className="mt-1.5 w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-xl px-4 py-3 text-stone-900 text-sm focus:border-primary/50 focus:outline-none" />
                </div>
              )}
            </div>

            {role === 'teacher' && (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="flex items-center gap-2 text-primary text-xs font-display"><GraduationCap size={13} /> الصفوف التي تدرّسها</span>
                  <button onClick={() => setTeachGrades(teachGrades.length === GRADES.length ? [] : GRADES.map((g) => g.value))} className="text-[11px] font-display text-primary border border-primary/40 rounded-full px-3 py-1.5 hover:bg-primary/10">تحديد / إلغاء الكل</button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {GRADES.map((g) => (
                    <button key={g.value} onClick={() => toggleTG(g.value)}
                      className={`rounded-xl border py-2.5 px-1 font-display text-xs min-h-[44px] transition ${teachGrades.includes(g.value) ? 'bg-primary/15 border-primary text-primary' : 'bg-stone-900/[0.03] border-stone-900/10 text-stone-900/60 hover:border-primary/40'}`}>
                      {g.label.replace('الصف ', '')}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {role === 'student' && (<>
            <label className="flex items-center gap-2 text-primary text-xs font-display mt-5 mb-2">
              <GraduationCap size={13} /> اختر صفك الدراسي (من الأول إلى الثاني عشر)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setGrade(g.value)}
                  className={`rounded-xl border py-3 px-3 font-display text-sm transition min-h-[48px] ${
                    Number(grade) === g.value
                      ? 'bg-primary/15 border-primary text-primary'
                      : 'bg-stone-900/[0.03] border-stone-900/10 text-stone-900/60 hover:border-primary/40'
                  }`}
                >
                  {g.label.replace('الصف ', '')}
                </button>
              ))}
            </div>
            </>)}

            {err && <div className="text-xs text-red-700 mt-3">{err}</div>}

            <button
              onClick={submit}
              disabled={!canSubmit || busy}
              className="mt-6 w-full bg-primary text-[#1a1408] font-display font-bold rounded-2xl py-4 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 min-h-[56px] text-base"
            >
              {busy ? <Loader2 className="animate-spin" size={18} /> : null}
              ادخلي إلى أُفُق
            </button>
          </div>
        )}

        <FooterCredit className="mt-12" />
      </div>
    </div>
  )
}
