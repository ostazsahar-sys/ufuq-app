import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Loader2, TrendingUp, Target } from 'lucide-react'
import { useLive } from '../lib/useLive'
import { db } from '../lib/db'
import Chart from '../components/Chart'
import FooterCredit from '../components/FooterCredit'
import BadgeShelf from '../components/BadgeShelf'
import Passport from '../components/Passport'
import RemedyCards from '../components/RemedyCards'
import SelfRecord from '../components/SelfRecord'

const SKILL_ORDER = ['فهم', 'إعراب', 'بلاغة', 'تذوق']

const LEVEL_NAME = {
  explorer: 'المكتشف',
  critic: 'الناقد',
  adeeb: 'الأديب',
  mock: 'محاكاة شاملة',
  scan: 'ماسح ضوئي',
  exam: 'تدريبات الاختبارات الشاملة',
}

export default function Progress({ profile }) {
  const navigate = useNavigate()
  const { data: attempts, loading } = useLive('attempts', { order: '-createdAt', limit: 50 })
  const [skillStats, setSkillStats] = useState(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      db.groupBy('skill_scores', 'skill', { agg: 'sum', field: 'correct' }).catch(() => []),
      db.groupBy('skill_scores', 'skill', { agg: 'sum', field: 'total' }).catch(() => []),
    ]).then(([correctRows, totalRows]) => {
      if (!alive) return
      const map = {}
      for (const k of SKILL_ORDER) map[k] = { correct: 0, total: 0 }
      for (const r of correctRows) map[r.key] = { ...(map[r.key] || { total: 0 }), correct: r.value || 0 }
      for (const r of totalRows) map[r.key] = { ...(map[r.key] || { correct: 0 }), total: r.value || 0 }
      setSkillStats(map)
    })
    return () => { alive = false }
    // يُعاد الحساب عند وصول محاولات جديدة
  }, [attempts?.length])

  const rows = attempts || []
  const avg = rows.length ? Math.round(rows.reduce((s, a) => s + (a.percent || 0), 0) / rows.length) : null

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center gap-2 text-primary/70">
        <Loader2 className="animate-spin" size={20} />
        <span className="text-sm font-display">جارٍ تحميل تقرير الأداء…</span>
      </div>
    )
  }

  if (!rows.length) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-2xl mx-auto w-full px-4 md:px-8 py-16 text-center">
          <div className="rise-in w-20 h-20 mx-auto rounded-3xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-5">
            <BarChart3 size={34} />
          </div>
          <h1 className="font-display text-2xl text-stone-900">تقرير الأداء</h1>
          <p className="text-stone-900/50 text-sm mt-3 leading-relaxed max-w-md mx-auto">
            هنا ستجد بيانات بيانية دائمة توضح مستواك في الفهم القرائي والإعراب والبلاغة والتذوق.
            أنجزي اختبارك الأول من المكتبة أو الماسح الضوئي ليبدأ الرسم البياني بالظهور.
          </p>
          <button
            onClick={() => navigate('/library')}
            className="mt-8 bg-primary text-[#1a1408] font-display font-bold rounded-xl px-8 py-3.5 hover:brightness-110 transition min-h-[52px]"
          >
            ابدئي من المكتبة
          </button>
          <div className="text-right"><SelfRecord profile={profile} index={null} attempts={0} /><Passport refreshKey={0} compact /><BadgeShelf refreshKey={0} /></div>
          <FooterCredit className="mt-14" />
        </div>
      </div>
    )
  }

  const chronological = [...rows].reverse().slice(-20)

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in">
          <div className="flex items-center gap-2 text-primary text-xs font-display mb-1.5">
            <BarChart3 size={14} /> قياس المهارات
          </div>
          <h1 className="font-display text-2xl md:text-3xl text-stone-900">تقرير الأداء</h1>
        </header>

        {/* الملخص */}
        <div className="grid grid-cols-3 gap-3 mt-6">
          <div className="rise-in bg-stone-900/[0.04] border border-stone-900/10 rounded-2xl p-4 text-center">
            <div className="text-2xl md:text-3xl font-extrabold text-stone-900">{rows.length}</div>
            <div className="text-stone-900/45 text-[11px] mt-1">اختبار مُنجَز</div>
          </div>
          <div className="rise-in bg-primary/10 border border-primary/25 rounded-2xl p-4 text-center" style={{ animationDelay: '80ms' }}>
            <div className="text-2xl md:text-3xl font-extrabold text-primary">{avg != null ? `${avg}%` : '—'}</div>
            <div className="text-stone-900/45 text-[11px] mt-1">متوسط الدرجات</div>
          </div>
          <div className="rise-in bg-secondary/10 border border-secondary/25 rounded-2xl p-4 text-center" style={{ animationDelay: '160ms' }}>
            <div className="text-2xl md:text-3xl font-extrabold text-secondary">{Math.max(...rows.map((a) => a.percent || 0))}%</div>
            <div className="text-stone-900/45 text-[11px] mt-1">أفضل نتيجة</div>
          </div>
        </div>

        <SelfRecord profile={profile} index={avg} attempts={rows.length} />
        <Passport refreshKey={rows.length} />
        <RemedyCards mode="all" />
        <BadgeShelf refreshKey={rows.length} />

        {/* مستويات المهارة */}
        <section className="rise-in mt-6 bg-stone-900/[0.03] border border-stone-900/8 rounded-3xl p-5 md:p-6" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center gap-2 text-stone-900 font-display text-base mb-4">
            <Target size={16} className="text-primary" /> مستوى الإتقان حسب المهارة
          </div>
          {skillStats ? (
            <Chart
              spec={{
                kind: 'hbar',
                labels: SKILL_ORDER,
                series: [{
                  name: 'نسبة الإتقان %',
                  data: SKILL_ORDER.map((k) => {
                    const s = skillStats[k]
                    return s?.total ? Math.round((s.correct / s.total) * 100) : 0
                  }),
                  color: '#b88620',
                }],
                options: { yMax: 100 },
              }}
            />
          ) : (
            <div className="flex items-center justify-center gap-2 text-stone-900/40 py-6 text-sm">
              <Loader2 className="animate-spin" size={16} /> جارٍ حساب المهارات…
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4">
            {SKILL_ORDER.map((k) => {
              const s = skillStats?.[k]
              return (
                <div key={k} className="text-center text-[11px] text-stone-900/45">
                  {k}: <span className="text-stone-900/70">{s?.total || 0}</span> سؤال
                </div>
              )
            })}
          </div>
        </section>

        {/* تطور الأداء */}
        <section className="rise-in mt-4 bg-stone-900/[0.03] border border-stone-900/8 rounded-3xl p-5 md:p-6" style={{ animationDelay: '260ms' }}>
          <div className="flex items-center gap-2 text-stone-900 font-display text-base mb-4">
            <TrendingUp size={16} className="text-secondary" /> تطور نتائجك عبر الاختبارات
          </div>
          <Chart
            spec={{
              kind: 'line',
              labels: chronological.map((_, i) => `${i + 1}`),
              series: [{ name: 'الدرجة %', data: chronological.map((a) => a.percent || 0), color: '#168264' }],
              options: { yMax: 100 },
            }}
          />
        </section>

        {/* السجل */}
        <section className="rise-in mt-4" style={{ animationDelay: '320ms' }}>
          <h2 className="font-display text-stone-900 text-base mb-3">سجل الاختبارات</h2>
          <div className="space-y-2">
            {rows.slice(0, 15).map((a) => (
              <div key={a.id} className="flex items-center gap-3 bg-stone-900/[0.03] border border-stone-900/8 rounded-xl px-4 py-3">
                <div className={`shrink-0 w-12 h-12 rounded-xl flex flex-col items-center justify-center border ${
                  (a.percent || 0) >= 85 ? 'bg-secondary/12 border-secondary/35 text-secondary'
                  : (a.percent || 0) >= 60 ? 'bg-primary/10 border-primary/30 text-primary'
                  : 'bg-stone-900/[0.04] border-stone-900/12 text-stone-900/50'
                }`}>
                  <div className="text-sm font-extrabold">{a.percent}%</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-stone-900/85 text-sm font-display truncate">{a.title}</div>
                  <div className="text-stone-900/40 text-[11px] mt-0.5">
                    {LEVEL_NAME[a.levelId] || a.levelId || 'اختبار'} · {a.correct}/{a.total}
                    {a.date ? ` · ${new Date(a.date).toLocaleDateString('ar', { month: 'short', day: 'numeric' })}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <FooterCredit className="mt-10" />
      </div>
    </div>
  )
}
