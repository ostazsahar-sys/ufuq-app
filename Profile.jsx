import { useState } from 'react'
import { User, GraduationCap, Mail, CheckCircle2, Loader2 } from 'lucide-react'
import { auth } from '../lib/auth'
import { GRADES, gradeLabel } from '../levels'
import FooterCredit from '../components/FooterCredit'

export default function Profile({ user, profile, saveProfile }) {
  const [name, setName] = useState(profile?.name || '')
  const [grade, setGrade] = useState(profile?.grade || null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const dirty = name.trim() !== (profile?.name || '') || Number(grade) !== Number(profile?.grade)

  async function save() {
    if (!name.trim() || !grade || saving) return
    setSaving(true)
    setSaved(false)
    try {
      await saveProfile({ name: name.trim(), grade: Number(grade) })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <h1 className="font-display text-2xl md:text-3xl text-stone-900">الملف الشخصي</h1>
          <p className="text-stone-900/50 text-sm mt-1.5">بياناتك تحدد التخصيص التلقائي للأسئلة والتلميحات والمفاهيم بحسب صفك.</p>
        </header>

        {/* الحساب */}
        <section className="rise-in mt-6 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <User size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-stone-900 font-display text-base truncate">{profile?.name || user?.displayName || 'الطالبة'}</div>
              <div className="flex items-center gap-1 text-stone-900/45 text-xs mt-0.5">
                <Mail size={12} /> <span className="truncate">{user?.email || ''}</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => auth.signIn()}
            className="mt-4 w-full border border-stone-900/15 text-stone-900/70 font-display rounded-xl py-3 text-sm hover:border-primary/50 hover:text-primary transition min-h-[48px]"
          >
            إدارة الحساب (تغيير كلمة السر / تسجيل الخروج)
          </button>
        </section>

        {/* الاسم والصف */}
        <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-2xl p-5" style={{ animationDelay: '80ms' }}>
          <label className="flex items-center gap-2 text-primary text-xs font-display mb-2">
            <User size={13} /> الاسم الثلاثي
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثال: سارة أحمد محمد"
            className="w-full bg-stone-900/[0.04] border border-stone-900/12 rounded-xl px-4 py-3 text-stone-900 font-poetry text-base placeholder:text-stone-900/25 focus:border-primary/50 focus:outline-none"
          />

          <label className="flex items-center gap-2 text-primary text-xs font-display mt-5 mb-2">
            <GraduationCap size={13} /> الأنصبة الدراسية — اختاري صفك
          </label>
          <div className="grid grid-cols-2 gap-2">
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
                {g.label}
              </button>
            ))}
          </div>
          {grade && (
            <p className="text-stone-900/40 text-xs mt-3 leading-relaxed">
              سيُبنى توليد الأسئلة والتلميحات والمفاهيم البلاغية والنحوية على معايير {gradeLabel(grade)}.
            </p>
          )}

          <button
            onClick={save}
            disabled={!dirty || !name.trim() || !grade || saving}
            className="mt-5 w-full bg-primary text-[#1a1408] font-display font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 min-h-[52px]"
          >
            {saving ? <Loader2 className="animate-spin" size={18} /> : saved ? <CheckCircle2 size={18} /> : null}
            {saving ? 'جارٍ الحفظ…' : saved ? 'تم الحفظ ✓' : 'حفظ التعديلات'}
          </button>
        </section>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
