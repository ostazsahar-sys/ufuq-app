import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Activity, Users, CalendarDays, RefreshCw, Search, Lock, Flame, Clock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ar } from 'date-fns/locale'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { realtime } from '../lib/realtime'
import { useLiveShared } from '../lib/useLive'
import Chart from '../components/Chart'
import { GRADES, gradeLabel } from '../levels'
import { localDay } from '../activity'
import TeacherAssign from '../components/TeacherAssign'
import StructurePerformance from '../components/StructurePerformance'
import SupportLog from '../components/SupportLog'
import { FamilyNotesPanel } from '../components/SelfRecord'
import LmsExport from '../components/LmsExport'
import AllEntries from '../components/AllEntries'

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const BANDS = Array.from({ length: 12 }, (_, i) => i * 2) // فترات كل ساعتين
const shortGrade = (g) => ({ 9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر' }[Number(g)] || '—')

function periodName(h) {
  if (h >= 7 && h < 14) return 'وقت الدوام المدرسي (الاستراحة)'
  if (h >= 14 && h < 18) return 'بعد الظهر'
  if (h >= 18 && h < 23) return 'المساء'
  return 'الليل المتأخر'
}
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(0, 0, 0, 0); return d }
const keyArr = (k) => (Array.isArray(k) ? k : [k])

export default function Dashboard() {
  const isOwner = auth.isAppOwner()
  const [online, setOnline] = useState([])
  const [stats, setStats] = useState(null)
  const [heat, setHeat] = useState({})
  const [heatMode, setHeatMode] = useState('all')
  const [loading, setLoading] = useState(false)
  const [gradeFilter, setGradeFilter] = useState(0)
  const [q, setQ] = useState('')
  const { data: roster, loading: rosterLoading } = useLiveShared('student_roster', { order: '-lastSeen' })

  // نبض الضاد: من على التطبيق الآن
  useEffect(() => {
    if (!isOwner) return
    const room = realtime.presence('nabd-aldad', { teacher: true })
    room.onSync((users) => setOnline(users.filter((u) => !(u.teacher || u.userInfo?.teacher))))
    return () => room.leave()
  }, [isOwner])

  const loadStats = useCallback(async () => {
    setLoading(true)
    try {
      const today = localDay()
      const weekStart = daysAgo(6).toISOString()
      const twoWeeks = daysAgo(13).toISOString()
      const [todayIds, weekIds, todayOpens, enrolled, gradeWeek, perDay] = await Promise.all([
        db.groupByShared('activity', 'studentId', { filters: { day: today }, limit: 20000 }),
        db.groupByShared('activity', 'studentId', { filters: { at: { gte: weekStart } }, limit: 20000 }),
        db.countShared('activity', { day: today, kind: 'open' }),
        db.groupByShared('student_roster', 'grade'),
        db.groupByShared('activity', ['grade', 'studentId'], { filters: { at: { gte: weekStart } }, limit: 20000 }),
        db.groupByShared('activity', ['day', 'studentId'], { filters: { at: { gte: twoWeeks } }, limit: 20000 }),
      ])
      const activeByGrade = {}
      for (const r of gradeWeek) { const g = Number(keyArr(r.key)[0]); activeByGrade[g] = (activeByGrade[g] || 0) + 1 }
      const enrolledByGrade = {}
      for (const r of enrolled) enrolledByGrade[Number(r.key)] = r.count
      const dayCounts = {}
      for (const r of perDay) { const d = String(keyArr(r.key)[0]); dayCounts[d] = (dayCounts[d] || 0) + 1 }
      const days = Array.from({ length: 14 }, (_, i) => localDay(daysAgo(13 - i)))
      const totalEnrolled = enrolled.reduce((s, r) => s + r.count, 0)
      setStats({
        todayActive: todayIds.length, weekActive: weekIds.length, todayOpens, totalEnrolled,
        grades: GRADES.map((g) => ({ ...g, enrolled: enrolledByGrade[g.value] || 0, active: activeByGrade[g.value] || 0 })),
        trend: { labels: days.map((d) => d.slice(5).replace('-', '/')), data: days.map((d) => dayCounts[d] || 0) },
      })
    } catch {
      setStats((s) => s || { error: true })
    } finally {
      setLoading(false)
    }
  }, [])

  const loadHeat = useCallback(async (mode) => {
    try {
      const filters = { at: { gte: daysAgo(29).toISOString() } }
      if (mode === 'practice') filters.kind = { in: ['quiz', 'lab'] }
      const rows = await db.groupByShared('activity', ['weekday', 'hour'], { filters, limit: 500 })
      const m = {}
      for (const r of rows) {
        const [w, h] = keyArr(r.key).map(Number)
        const k = `${w}:${Math.floor(h / 2) * 2}`
        m[k] = (m[k] || 0) + r.count
      }
      setHeat(m)
    } catch { setHeat({}) }
  }, [])

  useEffect(() => { if (isOwner) loadStats() }, [isOwner, loadStats])
  useEffect(() => { if (isOwner) loadHeat(heatMode) }, [isOwner, heatMode, loadHeat])

  // تحديث المؤشرات تلقائيًا عند وصول نشاط جديد (بلا استطلاع دوري)
  const latest = roster?.[0]?.lastSeen
  const firstLatest = useRef(null)
  useEffect(() => {
    if (!isOwner || !latest) return
    if (firstLatest.current === null) { firstLatest.current = latest; return }
    const t = setTimeout(() => { loadStats(); loadHeat(heatMode) }, 4000)
    return () => clearTimeout(t)
  }, [latest]) // eslint-disable-line react-hooks/exhaustive-deps

  const onlineIds = useMemo(() => new Set(online.map((u) => u.id)), [online])
  const onlineByGrade = useMemo(() => {
    const m = {}
    for (const u of online) { const g = Number(u.grade ?? u.userInfo?.grade); m[g] = (m[g] || 0) + 1 }
    return m
  }, [online])

  const heatMax = Math.max(1, ...Object.values(heat))
  const peak = useMemo(() => {
    let best = null
    for (const [k, v] of Object.entries(heat)) if (!best || v > best.v) best = { k, v }
    if (!best) return null
    const [w, h] = best.k.split(':').map(Number)
    return { day: DAYS[w], h, period: periodName(h + 1) }
  }, [heat])

  const list = useMemo(() => (roster || []).filter((r) =>
    (!gradeFilter || Number(r.grade) === gradeFilter) && (!q.trim() || (r.name || '').includes(q.trim()))
  ), [roster, gradeFilter, q])

  if (!isOwner) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
        <Lock className="text-primary/50" size={36} />
        <div className="font-display text-stone-900">مركز المؤشرات خاص بمعلمة التطبيق</div>
        <p className="text-stone-900/50 text-sm">سجّلي الدخول بحساب مالكة التطبيق لعرض لوحة المتابعة.</p>
        <button onClick={() => auth.signIn()} className="mt-2 bg-primary text-white font-display rounded-xl px-6 py-3 min-h-[48px]">تسجيل الدخول</button>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-6 md:py-10">
        <header className="rise-in flex items-start justify-between gap-3">
          <div>
            <div className="text-primary/70 text-xs font-display flex items-center gap-1.5"><Activity size={14} /> للمعلمة فقط</div>
            <h1 className="font-display text-2xl md:text-3xl text-stone-900 mt-1">مركز المؤشرات</h1>
            <p className="text-stone-900/50 text-sm mt-1">متابعة دخول الطالبات ونشاطهن داخل التطبيق.</p>
          </div>
          <button onClick={() => { loadStats(); loadHeat(heatMode) }} className="shrink-0 border border-stone-900/12 rounded-xl px-3 flex items-center gap-1.5 text-stone-900/60 text-sm font-display hover:border-primary/40 hover:text-primary min-h-[44px]">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> تحديث
          </button>
        </header>

        {/* عداد نبض الضاد */}
        <section className="rise-in mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="col-span-2 lg:col-span-1 relative overflow-hidden bg-gradient-to-br from-secondary/20 to-white border border-secondary/35 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-secondary text-xs font-display">
              <span className="relative flex w-2.5 h-2.5"><span className="absolute inset-0 rounded-full bg-secondary animate-ping opacity-60" /><span className="relative w-2.5 h-2.5 rounded-full bg-secondary" /></span>
              نبض الضاد — متصلات الآن
            </div>
            <div className="text-5xl font-extrabold text-stone-900 mt-3">{online.length}</div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {GRADES.map((g) => (
                <span key={g.value} className="text-[11px] bg-white/80 border border-secondary/20 rounded-full px-2 py-0.5 text-stone-900/60">{shortGrade(g.value)}: {onlineByGrade[g.value] || 0}</span>
              ))}
            </div>
          </div>
          <StatCard icon={Users} label="نشطات اليوم" value={stats?.todayActive} sub={stats ? `من ${stats.totalEnrolled} طالبة مسجّلة` : ''} />
          <StatCard icon={CalendarDays} label="نشطات هذا الأسبوع" value={stats?.weekActive} sub={stats?.totalEnrolled ? `معدل الدخول ${Math.round((stats.weekActive / stats.totalEnrolled) * 100)}%` : ''} />
          <StatCard icon={Flame} label="مرات فتح التطبيق اليوم" value={stats?.todayOpens} sub="جلسات الدخول" />
        </section>

        <AllEntries refreshKey={latest} />
        <SupportLog />
        <FamilyNotesPanel />
        <LmsExport />

        {stats?.error && <p className="text-red-700 text-sm mt-3">تعذّر تحميل المؤشرات الآن — اضغطي «تحديث».</p>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          {/* مقارنة الصفوف */}
          <section className="rise-in bg-white border border-stone-900/10 rounded-2xl p-5">
            <h2 className="font-display text-stone-900 text-base">معدل الدخول الأسبوعي حسب الصف</h2>
            <div className="mt-4 space-y-3">
              {(stats?.grades || GRADES.map((g) => ({ ...g, enrolled: 0, active: 0 }))).map((g) => {
                const pct = g.enrolled ? Math.round((g.active / g.enrolled) * 100) : 0
                return (
                  <div key={g.value}>
                    <div className="flex justify-between text-sm"><span className="font-display text-stone-900/80">{g.label}</span><span className="text-stone-900/50">{g.active}/{g.enrolled} · <b className="text-primary">{pct}%</b></span></div>
                    <div className="h-2.5 bg-stone-900/[0.06] rounded-full mt-1.5 overflow-hidden"><div className="h-full bg-gradient-to-l from-primary to-secondary rounded-full transition-all duration-700" style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* الدخول اليومي */}
          <section className="rise-in bg-white border border-stone-900/10 rounded-2xl p-5">
            <h2 className="font-display text-stone-900 text-base">الطالبات النشطات يوميًا — آخر 14 يومًا</h2>
            {stats?.trend ? (
              <Chart className="mt-3" spec={{ kind: 'bar', labels: stats.trend.labels, series: [{ name: 'طالبات نشطات', data: stats.trend.data, color: '#0f766e' }] }} />
            ) : <div className="h-40 animate-pulse bg-stone-900/[0.04] rounded-xl mt-3" />}
          </section>
        </div>

        {/* خريطة الحرارة */}
        <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-2xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-stone-900 text-base">خريطة الحرارة — أوقات النشاط (آخر 30 يومًا)</h2>
              {peak && <p className="text-sm text-secondary mt-1"><Clock size={13} className="inline -mt-0.5" /> الذروة: يوم {peak.day} بين {peak.h}:00 و{peak.h + 2}:00 — {peak.period}</p>}
            </div>
            <div className="flex gap-1 bg-stone-900/[0.04] p-1 rounded-xl">
              {[{ k: 'all', l: 'كل النشاط' }, { k: 'practice', l: 'حل التدريبات' }].map((m) => (
                <button key={m.k} onClick={() => setHeatMode(m.k)} className={`px-3 py-2 rounded-lg text-xs font-display min-h-[40px] ${heatMode === m.k ? 'bg-white text-primary shadow-sm' : 'text-stone-900/50'}`}>{m.l}</button>
              ))}
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[560px]">
              <div className="grid gap-1" style={{ gridTemplateColumns: '64px repeat(12, minmax(0, 1fr))' }}>
                <div />
                {BANDS.map((b) => <div key={b} className="text-[10px] text-stone-900/40 text-center">{b}–{b + 2}</div>)}
                {DAYS.map((d, w) => (
                  <Row key={d} label={d} cells={BANDS.map((b) => heat[`${w}:${b}`] || 0)} max={heatMax} />
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-3 text-[11px] text-stone-900/45">
            أقل <span className="w-4 h-3 rounded bg-primary/10" /><span className="w-4 h-3 rounded bg-primary/40" /><span className="w-4 h-3 rounded bg-primary/70" /><span className="w-4 h-3 rounded bg-primary" /> أكثر
          </div>
        </section>

        <StructurePerformance refreshKey={latest} />

        <TeacherAssign />

        {/* سجل الدخول الفردي */}
        <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-2xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h2 className="font-display text-stone-900 text-base">سجل الدخول الفردي ({list.length})</h2>
            <div className="relative md:w-64">
              <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-900/35" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي باسم الطالبة" className="w-full bg-stone-900/[0.04] border border-stone-900/10 rounded-xl pr-9 pl-3 py-2.5 text-sm focus:outline-none focus:border-primary/50" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {[{ value: 0, label: 'كل الصفوف' }, ...GRADES].map((g) => (
              <button key={g.value} onClick={() => setGradeFilter(g.value)} className={`text-xs font-display rounded-full px-3 py-1.5 border min-h-[34px] ${gradeFilter === g.value ? 'bg-primary/12 border-primary text-primary' : 'border-stone-900/10 text-stone-900/55 hover:border-primary/40'}`}>{g.label}</button>
            ))}
          </div>

          {rosterLoading ? (
            <div className="h-32 animate-pulse bg-stone-900/[0.04] rounded-xl mt-4" />
          ) : list.length === 0 ? (
            <p className="text-stone-900/45 text-sm mt-5 text-center py-6">لا توجد بيانات دخول بعد — ستظهر الطالبات هنا فور استخدامهن التطبيق.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm min-w-[620px]">
                <thead>
                  <tr className="text-stone-900/45 text-xs font-display border-b border-stone-900/8">
                    <th className="text-right py-2 font-normal">الطالبة</th>
                    <th className="text-right py-2 font-normal">الصف</th>
                    <th className="text-right py-2 font-normal">آخر ظهور</th>
                    <th className="text-center py-2 font-normal">مرات الدخول</th>
                    <th className="text-center py-2 font-normal">دروس</th>
                    <th className="text-center py-2 font-normal">اختبارات</th>
                    <th className="text-center py-2 font-normal">المختبر</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => {
                    const on = onlineIds.has(r.id)
                    return (
                      <tr key={r.id} className="border-b border-stone-900/5 hover:bg-primary/[0.03]">
                        <td className="py-2.5"><div className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full shrink-0 ${on ? 'bg-secondary' : 'bg-stone-900/15'}`} /><span className="text-stone-900 font-display">{r.name}</span></div></td>
                        <td className="py-2.5 text-stone-900/60">{gradeLabel(r.grade)}</td>
                        <td className="py-2.5 text-stone-900/60">{on ? <span className="text-secondary font-display">متصلة الآن</span> : r.lastSeen ? formatDistanceToNow(new Date(r.lastSeen), { addSuffix: true, locale: ar }) : '—'}</td>
                        <td className="py-2.5 text-center font-bold text-stone-900">{r.opens || 0}</td>
                        <td className="py-2.5 text-center text-stone-900/70">{r.lessons || 0}</td>
                        <td className="py-2.5 text-center text-stone-900/70">{r.quizzes || 0}</td>
                        <td className="py-2.5 text-center text-stone-900/70">{r.labs || 0}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-white border border-stone-900/10 rounded-2xl p-5">
      <div className="flex items-center gap-2 text-primary text-xs font-display"><Icon size={15} /> {label}</div>
      <div className="text-4xl font-extrabold text-stone-900 mt-3">{value ?? '—'}</div>
      {sub && <div className="text-stone-900/45 text-xs mt-1.5">{sub}</div>}
    </div>
  )
}

function Row({ label, cells, max }) {
  return (
    <>
      <div className="text-[11px] text-stone-900/55 font-display flex items-center">{label}</div>
      {cells.map((v, i) => {
        const a = v ? 0.12 + (v / max) * 0.88 : 0
        return (
          <div
            key={i}
            title={`${v} نشاط`}
            className="h-7 rounded-md border border-stone-900/5 flex items-center justify-center text-[10px] font-bold"
            style={{ backgroundColor: v ? `rgb(var(--color-primary) / ${a.toFixed(2)})` : 'rgba(28,25,23,0.03)', color: a > 0.55 ? '#fff' : 'rgba(28,25,23,0.55)' }}
          >
            {v || ''}
          </div>
        )
      })}
    </>
  )
}
