import { useState, useEffect, useCallback } from 'react'
import { Layers, RefreshCw } from 'lucide-react'
import { db } from './db.js'
import Chart from './Chart.jsx'
import { GRADES } from './levels.js'

const PARTS = [
  { track: 'exam-poetry', name: 'الشعر', color: '#b45309' },
  { track: 'exam-story', name: 'السرد', color: '#047857' },
  { track: 'exam-info', name: 'المعلوماتي', color: '#0369a1' },
]

// مستويات الدعم متعدد المستويات (MTSS)
function tier(avg) {
  if (avg == null) return { label: 'لا بيانات', cls: 'bg-stone-900/[0.04] text-stone-900/40 border-stone-900/10' }
  if (avg >= 80) return { label: 'المستوى 1 — تعليم أساسي', cls: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30' }
  if (avg >= 60) return { label: 'المستوى 2 — دعم موجّه', cls: 'bg-amber-500/10 text-amber-700 border-amber-500/30' }
  return { label: 'المستوى 3 — دعم مكثّف', cls: 'bg-red-500/10 text-red-700 border-red-500/30' }
}

export default function StructurePerformance({ refreshKey }) {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const rows = await db.groupByShared('activity', ['grade', 'track'], {
        filters: { kind: 'quiz', track: { in: PARTS.map((p) => p.track) } },
        agg: 'avg', field: 'percent', limit: 200,
      })
      const m = {}
      for (const r of rows) {
        const [g, t] = Array.isArray(r.key) ? r.key : [r.key]
        m[`${Number(g)}:${t}`] = { avg: r.value == null ? null : Math.round(r.value), count: r.count }
      }
      setData(m)
    } catch {
      setData((d) => d || {})
    } finally { setBusy(false) }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  const cell = (g, t) => data?.[`${g}:${t}`] || null

  // أضعف جزء لكل صف
  const weakest = (g) => {
    let w = null
    for (const p of PARTS) { const c = cell(g, p.track); if (c?.avg != null && (!w || c.avg < w.avg)) w = { ...p, avg: c.avg } }
    return w
  }

  const hasAny = data && Object.keys(data).length > 0

  return (
    <section className="rise-in mt-4 bg-white border border-stone-900/10 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-stone-900 text-base flex items-center gap-2"><Layers size={17} className="text-primary" /> مؤشرات الأداء الهيكلي — تدريبات الاختبارات الشاملة</h2>
          <p className="text-stone-900/50 text-xs mt-1">متوسط درجات كل جزء من الهيكل الوزاري لكل صف، مع مستوى الدعم المقترح (MTSS).</p>
        </div>
        <button onClick={load} className="shrink-0 w-10 h-10 rounded-xl border border-stone-900/10 flex items-center justify-center text-stone-900/50 hover:text-primary hover:border-primary/40" aria-label="تحديث">
          <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>

      {!data ? (
        <div className="h-48 animate-pulse bg-stone-900/[0.04] rounded-xl mt-4" />
      ) : !hasAny ? (
        <p className="text-stone-900/45 text-sm text-center py-8">لا توجد نتائج بعد — ستظهر هنا فور حل الطالبات لتدريبات الاختبارات الشاملة.</p>
      ) : (
        <>
          <Chart
            className="mt-4"
            spec={{
              kind: 'bar',
              labels: GRADES.map((g) => g.label),
              series: PARTS.map((p) => ({ name: p.name, color: p.color, data: GRADES.map((g) => cell(g.value, p.track)?.avg || 0) })),
              options: { yMax: 100 },
            }}
          />
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {GRADES.map((g) => {
              const w = weakest(g.value)
              return (
                <div key={g.value} className="rounded-xl border border-stone-900/8 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-stone-900 text-sm">{g.label}</span>
                    {w && w.avg < 80 && <span className="text-[11px] font-display text-red-700">يحتاج دعمًا: {w.name}</span>}
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {PARTS.map((p) => {
                      const c = cell(g.value, p.track)
                      const t = tier(c?.avg)
                      return (
                        <div key={p.track} className="flex items-center gap-2 text-xs">
                          <span className="w-16 shrink-0 font-display" style={{ color: p.color }}>{p.name}</span>
                          <span className="w-12 shrink-0 font-bold text-stone-900">{c?.avg != null ? `${c.avg}%` : '—'}</span>
                          <span className={`flex-1 min-w-0 truncate rounded-full border px-2 py-0.5 ${t.cls}`}>{t.label}</span>
                          <span className="shrink-0 text-stone-900/35">{c?.count || 0} محاولة</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
